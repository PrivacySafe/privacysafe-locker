#!/usr/bin/env node
/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Ends timed administrator rules without the guard (privacysafe-locker-guard-expire.timer runs
 * this every 30 seconds, as the guard's own user, with no privileges). It never adds anything:
 *   - the web server's policy files lose every range whose end time has passed (nginx is then
 *     reloaded by the path unit; nginx already stopped enforcing them at their end time);
 *   - the saved rules (rules.json) and the timed rules kept in memory (volatile.json) lose every
 *     rule that has ended, so an ended rule is not kept in any file.
 * The kernel's entries carry their own timeouts and need nothing from here. Nothing is printed
 * about addresses; the exit status says whether anything changed (0) or failed (1).
 * While the guard runs it does all this itself, so this program then leaves everything alone
 * (it checks for the guard's administrator socket first, and checks each file again just before
 * replacing it). */
'use strict';
const fs = require('fs');
const path = require('path');
const P = require('./policy');
const PF = require('./policy-files');

function pruneRules(file, now, mode) {
  let doc;
  try { doc = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return 0; throw e; }
  const before = fs.statSync(file).mtimeMs;
  const rules = Array.isArray(doc.rules) ? doc.rules : [];
  const keep = rules.filter((r) => r && (r.expires === null || (Number.isSafeInteger(r.expires) && r.expires > now)));
  if (keep.length === rules.length) return 0;
  if (fs.statSync(file).mtimeMs !== before) return 0;   // changed meanwhile: next run
  if (!keep.length && path.basename(file) === 'volatile.json') { fs.unlinkSync(file); return rules.length; }
  PF.writeAtomic(file, JSON.stringify(Object.assign({}, doc, {rules: keep})) + '\n', mode);
  return rules.length - keep.length;
}
function run(config, now) {
  const out = {policy_ranges_removed: 0, rules_removed: 0};
  const cur = PF.read(config.policy_dir);
  const live = cur.ranges.filter(([, e]) => e === null || (Number.isFinite(e) && e > now));
  if (live.length !== cur.ranges.length) {
    PF.write(config.policy_dir, PF.render(live, now));
    out.policy_ranges_removed = cur.ranges.length - live.length;
  }
  out.rules_removed += pruneRules(path.join(config.state_dir, 'rules.json'), now, 0o600);
  out.rules_removed += pruneRules(path.join(config.policy_dir, 'volatile.json'), now, 0o600);
  return out;
}
function guardRunning(sock) {
  return new Promise((resolve) => {
    const c = require('net').connect(sock);
    const t = setTimeout(() => { c.destroy(); resolve(false); }, 500);
    c.on('connect', () => { clearTimeout(t); c.destroy(); resolve(true); });
    c.on('error', () => { clearTimeout(t); resolve(false); });
  });
}
module.exports = {run, pruneRules, guardRunning};
if (require.main === module) {
  (async () => {
    let raw = {};
    try { raw = JSON.parse(fs.readFileSync(process.argv.find((a, i) => i > 1 && !a.startsWith('--')) || '/etc/privacysafe-locker/abuse.conf', 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw Error('abuse.conf: ' + e.message); }
    const config = P.settings(raw);
    if (!process.argv.includes('--force') && await guardRunning(config.admin_socket)) { if (process.argv.includes('--verbose')) process.stdout.write('{"guard":"running"}\n'); return; }
    const r = run(config, Date.now());
    if (process.argv.includes('--verbose')) process.stdout.write(JSON.stringify(r) + '\n');
  })().catch((e) => { process.stderr.write('policy-expire: ' + (e.code || e.message) + '\n'); process.exit(1); });
}
