/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * The Apache RewriteMap helper: one address in, "block" or "ok" out. Administrator blocks come from
 * the guard's compiled policy file, so they hold while the guard is down; automatic blocks come
 * from the guard and fail open without it. Synthetic addresses only. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), {spawn} = require('child_process');
function ask(socket, lines, policy) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [path.join(__dirname, 'apache-map.js')], {env: Object.assign({}, process.env, {LOCKER_GUARD_EVENTS: socket, LOCKER_GUARD_POLICY: policy || '/nonexistent/admin.json'})});
    let out = ''; p.stdout.on('data', (d) => { out += d; if (out.split('\n').length > lines.length) { p.kill(); resolve(out.trim().split('\n')); } });
    p.stdin.write(lines.join('\n') + '\n');
  });
}
test('administrator blocks hold without the guard; automatic blocks fail open', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-map-'));
  const conf = path.join(dir, 'abuse.conf');
  fs.writeFileSync(conf, JSON.stringify({backend: 'http', state_dir: path.join(dir, 'state'), events_socket: path.join(dir, 'ev.sock'), admin_socket: path.join(dir, 'ad.sock'), policy_dir: path.join(dir, 'policy'),
    thresholds: {'protocol-abuse': {events: 3, severe_events: 3}}}));
  const pol = path.join(dir, 'policy', 'admin.json');
  const g = spawn(process.execPath, [path.join(__dirname, 'guard.js'), conf], {stdio: ['ignore', 'pipe', 'ignore']});
  await new Promise((r) => g.stdout.once('data', r));
  try {
    await new Promise((resolve, reject) => {
      const s = require('net').connect(path.join(dir, 'ad.sock'), () => s.write(JSON.stringify({cmd: 'block', args: {type: 'ip', value: '192.0.2.80', seconds: 600}}) + '\n'));
      s.on('data', () => {}); s.on('end', resolve); s.on('error', reject);
    });
    // an automatic block of 192.0.2.90 (three protocol-abuse events)
    for (let i = 0; i < 3; i++) await new Promise((resolve) => { const r = require('http').request({socketPath: path.join(dir, 'ev.sock'), method: 'POST', path: '/event'}, (x) => { x.resume(); x.on('end', resolve); }); r.end(JSON.stringify({src: '192.0.2.90', category: 'protocol-abuse'})); });
    assert.deepEqual(await ask(path.join(dir, 'ev.sock'), ['192.0.2.80', '192.0.2.81', 'not an address', '::ffff:192.0.2.80', '192.0.2.90'], pol), ['block', 'ok', 'ok', 'block', 'block']);
    assert.equal(JSON.parse(fs.readFileSync(pol, 'utf8')).ranges.length, 1, 'the policy file holds administrator rules only');
  } finally { g.kill(); }
  assert.deepEqual(await ask(path.join(dir, 'missing.sock'), ['192.0.2.80', '192.0.2.90', '192.0.2.81'], pol), ['block', 'ok', 'ok'], 'guard down: administrator block holds, automatic fails open');
  fs.rmSync(dir, {recursive: true, force: true});
});
