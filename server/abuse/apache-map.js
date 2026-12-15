#!/usr/bin/env node
/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Apache RewriteMap program (prg:) for HTTP-level enforcement without a kernel firewall: Apache
 * writes one client address per line, and this answers "block" or "ok" on one line.
 *   - Administrator blocks: checked here, against the guard's compiled copy of the rules in force
 *     (admin.json in the memory-backed policy folder), so they stay enforced when the guard is
 *     down. Each range carries its own end time, checked at lookup.
 *   - Automatic blocks: asked of the local guard. If it can't answer quickly, the answer is "ok"
 *     for automatic blocks only: a guard failure never takes the site down (its other limits
 *     still apply; abuse-doctor and verify-install.sh report it).
 * Nothing is stored or logged; one line in, one line out. */
'use strict';
const http = require('http'), fs = require('fs');
const N = require('./net-addr'), RG = require('./ranges');
const SOCKET = process.env.LOCKER_GUARD_EVENTS || '/run/privacysafe-locker-guard/events.sock';
const POLICY = process.env.LOCKER_GUARD_POLICY || '/run/privacysafe-locker-guard-policy/admin.json';
const agent = new http.Agent({keepAlive: true, maxSockets: 1});
const queue = []; let busy = false, buf = '';
let table = null, tableKey = '', checkedAt = 0;
function policy() {
  const now = Date.now();
  if (now - checkedAt < 2000 && table) return table;
  checkedAt = now;
  try {
    const st = fs.statSync(POLICY), k = st.mtimeMs + ':' + st.size;
    if (k !== tableKey) {
      const doc = JSON.parse(fs.readFileSync(POLICY, 'utf8'));
      const rules = (doc.ranges || []).map(([cidr, exp]) => ({ranges: [N.network(cidr)].filter(Boolean), expires: exp === null ? null : Number(exp)}));
      table = RG.compile(rules, [], now); tableKey = k;
    }
  } catch (_) { if (!table) table = RG.compile([], [], now); }
  return table;
}
function adminBlocked(addr) { const a = N.address(addr); return !!a && !N.special(N.network(a.text)) && RG.lookup(policy(), a, Date.now()); }
function ask(addr) {
  return new Promise((resolve) => {
    if (!/^[0-9a-fA-F:.]{2,45}$/.test(addr)) return resolve('ok');
    if (adminBlocked(addr)) return resolve('block');
    let settled = false; const done = (v) => { if (!settled) { settled = true; resolve(v); } };
    const req = http.request({socketPath: SOCKET, method: 'GET', path: '/check', agent, timeout: 500, headers: {'X-Locker-Peer': addr}}, (res) => { res.resume(); done(res.statusCode === 403 ? 'block' : 'ok'); });
    req.on('timeout', () => { req.destroy(); done('ok'); }); req.on('error', () => done('ok')); req.end();
  });
}
async function drain() {
  if (busy) return; busy = true;
  while (queue.length) process.stdout.write((await ask(queue.shift())) + '\n');
  busy = false;
}
if (require.main === module) {
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => {
    buf += d; if (buf.length > 65536) buf = '';
    let i; while ((i = buf.indexOf('\n')) >= 0) { queue.push(buf.slice(0, i).trim()); buf = buf.slice(i + 1); }
    drain();
  });
}
module.exports = {ask, adminBlocked};
