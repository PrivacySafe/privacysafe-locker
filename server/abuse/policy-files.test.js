/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const PF = require('./policy-files');
const PE = require('./policy-expire');

test('the end-time pattern matches exactly the earlier times', () => {
  for (let i = 0; i < 4000; i++) {
    const n = 1000000000 + Math.floor(Math.random() * 8999999999);
    const re = new RegExp('^' + PF.lessThan(n) + '$');
    for (const d of [-1000000, -86400, -61, -10, -1, 0, 1, 2, 59, 3600, 999999]) {
      const x = n + d;
      if (String(x).length !== String(n).length) continue;
      assert.strictEqual(re.test(String(x)), x < n, n + ' vs ' + x);
    }
  }
});
test('the nginx files pair every range with its end time, and permanent ones with p', () => {
  const now = 1797400000000;
  const r = PF.render([['192.0.2.0/24', null], ['198.51.100.7/32', now + 600000], ['2001:db8::/48', now + 600000], ['203.0.113.0/24', now - 1]], now);
  assert.strictEqual(r.count, 3);
  assert.match(r.geo, /^192\.0\.2\.0\/24 p;$/m);
  const id = /^198\.51\.100\.7\/32 (g[0-9a-f]{6}e0);$/m.exec(r.geo)[1];
  assert.match(r.geo, new RegExp('^2001:db8::/48 ' + id + ';$', 'm'));
  assert.doesNotMatch(r.geo + r.map + r.json, /203\.0\.113/);   // ended: not written anywhere
  const line = r.map.split('\n').find((l) => l.includes(id));
  const re = new RegExp(line.slice(2, line.indexOf('" 1;')));
  assert.ok(re.test(id + ':' + Math.floor((now + 599000) / 1000) + '.123'));
  assert.ok(!re.test(id + ':' + Math.ceil((now + 600000) / 1000) + '.000'));
  assert.ok(!re.test(id + ':' + Math.floor((now + 700000) / 1000) + '.000'));
  assert.strictEqual(JSON.parse(r.json).generation, r.generation);
});
test('the expiry program removes ended ranges and rules and keeps the rest', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pe-')), pol = path.join(d, 'policy'), st = path.join(d, 'state');
  fs.mkdirSync(pol); fs.mkdirSync(st);
  const t0 = Date.now();
  PF.write(pol, PF.render([['192.0.2.0/24', null], ['198.51.100.7/32', t0 + 50]], t0));
  fs.writeFileSync(path.join(st, 'rules.json'), JSON.stringify({v: 1, rules: [{type: 'network', value: '192.0.2.0/24', expires: null}, {type: 'ip', value: '198.51.100.7', expires: t0 + 50}], trusted: []}));
  fs.writeFileSync(path.join(pol, 'volatile.json'), JSON.stringify({v: 1, rules: [{type: 'ip', value: '198.51.100.8', expires: t0 + 50}]}));
  const r = PE.run({policy_dir: pol, state_dir: st}, t0 + 100);
  assert.deepStrictEqual(r, {policy_ranges_removed: 1, rules_removed: 2});
  const all = fs.readdirSync(pol).map((f) => fs.readFileSync(path.join(pol, f), 'utf8')).join('') + fs.readFileSync(path.join(st, 'rules.json'), 'utf8');
  assert.doesNotMatch(all, /198\.51\.100\.[78]/);
  assert.match(all, /192\.0\.2\.0\/24/);
  assert.ok(!fs.existsSync(path.join(pol, 'volatile.json')));
  assert.deepStrictEqual(PE.run({policy_dir: pol, state_dir: st}, t0 + 200), {policy_ranges_removed: 0, rules_removed: 0});
  assert.deepStrictEqual(fs.readdirSync(pol).sort(), ['admin.geo', 'admin.json', 'admin.map']);   // no leftovers or copies
  fs.rmSync(d, {recursive: true});
});
test('the reload state is read, and anything else is ignored', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-'));
  assert.strictEqual(PF.loadState(d), null);
  fs.writeFileSync(path.join(d, 'nginx'), 'failed 0123456789abcdef 1797400000\n');
  assert.deepStrictEqual(PF.loadState(d), {status: 'failed', generation: '0123456789abcdef', at: new Date(1797400000000).toISOString()});
  fs.writeFileSync(path.join(d, 'nginx'), 'whatever\n');
  assert.strictEqual(PF.loadState(d), null);
  fs.rmSync(d, {recursive: true});
});
test('the reload script loads a good policy, records a failed test, and never loads it', {skip: process.platform !== 'linux' || process.getuid() !== 0 ? 'needs root on GNU/Linux' : false}, () => {
  const {execFileSync, spawnSync} = require('child_process');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-')), pol = path.join(d, 'policy'), st = path.join(d, 'state'), bin = path.join(d, 'bin');
  fs.mkdirSync(pol); fs.mkdirSync(bin);
  const src = fs.readFileSync(path.join(__dirname, '../../deploy/abuse-policy-reload.sh'), 'utf8');
  assert.ok(src.includes('D=/run/privacysafe-locker-guard-policy\n') && src.includes('S=/run/privacysafe-locker-policy-state\n'));
  fs.writeFileSync(path.join(d, 'reload.sh'), src.replace('D=/run/privacysafe-locker-guard-policy\n', 'D=' + pol + '\n').replace('S=/run/privacysafe-locker-policy-state\n', 'S=' + st + '\n'));
  // Stand-ins for nginx and systemctl, steered by files; each reload is counted.
  fs.writeFileSync(path.join(bin, 'nginx'), '#!/bin/sh\n[ ! -e ' + d + '/bad ]\n', {mode: 0o755});
  fs.writeFileSync(path.join(bin, 'systemctl'), '#!/bin/sh\ncase "$1" in is-active) [ ! -e ' + d + '/down ] ;; reload) echo x >> ' + d + '/reloads ;; esac\n', {mode: 0o755});
  const r = PF.render([['198.51.100.7/32', Date.now() + 600000]], Date.now()); PF.write(pol, r);
  const run = () => spawnSync('/bin/sh', [path.join(d, 'reload.sh')], {env: {PATH: bin + ':/usr/bin:/bin'}});
  const reloads = () => (fs.existsSync(d + '/reloads') ? fs.readFileSync(d + '/reloads', 'utf8').split('\n').length - 1 : 0);
  assert.strictEqual(run().status, 0);
  assert.deepStrictEqual([PF.loadState(st).status, PF.loadState(st).generation, reloads()], ['loaded', r.generation, 1]);
  fs.writeFileSync(d + '/bad', '');
  assert.notStrictEqual(run().status, 0, 'a failed test fails the unit');
  assert.deepStrictEqual([PF.loadState(st).status, reloads()], ['failed', 1], 'never reloaded with a configuration that fails the test');
  fs.rmSync(d + '/bad'); fs.writeFileSync(d + '/down', '');
  assert.strictEqual(run().status, 0);
  assert.strictEqual(PF.loadState(st).status, 'inactive');
  assert.deepStrictEqual(fs.readdirSync(st), ['nginx'], 'one line, overwritten: no history and no leftovers');
  assert.strictEqual(fs.statSync(path.join(st, 'nginx')).mode & 0o777, 0o644);
  execFileSync('rm', ['-rf', d]);
});
