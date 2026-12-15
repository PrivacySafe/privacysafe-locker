/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * The web server's copy of the administrator rules in force, in three files that are always
 * written together:
 *   admin.geo   nginx: each CIDR block with an id for its end time ("p" = no end).
 *   admin.map   nginx: for each id, a pattern that matches only while the clock ($msec) is before
 *               that end time. A timed rule therefore stops blocking at its end time inside the
 *               running nginx, without a reload and even if the guard, the helper or the reload
 *               itself fails.
 *   admin.json  Apache's helper (it checks each range's end time at lookup) and the expiry timer.
 * The generation id (a hash of the content) lets abuse-status tell what was generated from what
 * nginx actually loaded. Only rules in force are written; nothing about removed rules is kept. */
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// A pattern for "a decimal number with as many digits as n, smaller than n" (both whole seconds).
function lessThan(n) {
  const s = String(n), alts = [];
  for (let i = 0; i < s.length; i++) {
    const d = s.charCodeAt(i) - 48;
    if (d === 0) continue;
    const rest = s.length - i - 1;
    alts.push(s.slice(0, i) + (d === 1 ? '0' : '[0-' + (d - 1) + ']') + (rest ? '[0-9]{' + rest + '}' : ''));
  }
  return alts.length ? '(?:' + alts.join('|') + ')' : null;
}
// ranges: [[cidr, end in ms or null]], already merged and free of expired entries.
function render(ranges, now) {
  const live = ranges.filter(([, e]) => e === null || e > now);
  const body = JSON.stringify(live);
  const generation = crypto.createHash('sha256').update(body).digest('hex').slice(0, 16);
  const ends = [...new Set(live.filter(([, e]) => e !== null).map(([, e]) => Math.ceil(e / 1000)))].sort((a, b) => a - b);
  const id = new Map(ends.map((s, i) => [s, 'g' + generation.slice(0, 6) + 'e' + i]));
  const head = '# PrivacySafe Locker: administrator blocks in force, generation ' + generation + '. Written by the guard; do not edit (use privacysafe-locker-admin).\n';
  const geo = head + live.map(([c, e]) => c + ' ' + (e === null ? 'p' : id.get(Math.ceil(e / 1000))) + ';').join('\n') + (live.length ? '\n' : '');
  const lines = ['"~^p:" 1;'];
  for (const s of ends) { const re = lessThan(s); if (re) lines.push('"~^' + id.get(s) + ':' + re + '[.]" 1;'); }
  const map = head + lines.join('\n') + '\n';
  const json = JSON.stringify({v: 2, generation, generated: new Date(now).toISOString(), ranges: live}) + '\n';
  return {geo, map, json, generation, count: live.length, next_end: ends.length ? ends[0] * 1000 : null};
}
function writeAtomic(file, body, mode) {
  const tmp = file + '.' + process.pid + '.' + crypto.randomBytes(4).toString('hex');
  const fd = fs.openSync(tmp, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, mode);
  try { fs.writeSync(fd, body); fs.fchmodSync(fd, mode); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, file);
}
// Map first, then the JSON, then the geo file: the reload unit watches the geo and map files,
// and ids carry the generation, so a mixed pair matches nothing rather than the wrong end time.
function write(dir, r) {
  writeAtomic(path.join(dir, 'admin.map'), r.map, 0o640);
  writeAtomic(path.join(dir, 'admin.json'), r.json, 0o640);
  writeAtomic(path.join(dir, 'admin.geo'), r.geo, 0o640);
}
function read(dir) {
  try {
    const d = JSON.parse(fs.readFileSync(path.join(dir, 'admin.json'), 'utf8'));
    return {generation: d.generation || null, generated: d.generated || null, ranges: Array.isArray(d.ranges) ? d.ranges : []};
  } catch (_) { return {generation: null, generated: null, ranges: []}; }
}
// What the reload unit recorded in its root-owned folder (file "nginx"): one line,
// "loaded|failed|inactive <generation> <unix time>". Previous answers are overwritten, never kept.
function loadState(stateDir) {
  try {
    const t = fs.readFileSync(path.join(stateDir, 'nginx'), 'utf8').trim().split(/\s+/);
    if (!['loaded', 'failed', 'inactive'].includes(t[0])) return null;
    return {status: t[0], generation: /^[0-9a-f]{16}$/.test(t[1] || '') ? t[1] : null, at: /^\d{1,12}$/.test(t[2] || '') ? new Date(Number(t[2]) * 1000).toISOString() : null};
  } catch (_) { return null; }
}
module.exports = {lessThan, render, write, read, loadState, writeAtomic};
