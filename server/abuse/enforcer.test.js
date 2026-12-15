/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * The enforcement helper against a model of the kernel sets: its fixed request set, field
 * validation, the service-wide ceiling, verified removal, the ruleset it builds, that no address
 * ever appears in nft's arguments, and its memory-backed staging folder. Synthetic addresses only. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const P = require('./policy'), E = require('./enforcer'), NFT = require('./nft');

function model() {
  const sets = new Map(), argv = [];
  const set = (n) => { if (!sets.has(n)) sets.set(n, new Map()); return sets.get(n); };
  const nft = async (args) => {
    argv.push(args.slice());
    if (args[0] === '-j' && args[1] === 'list' && args[2] === 'set') {
      const elem = [...set(args[5])].map(([k, v]) => ({elem: {val: k.includes('/') ? {prefix: {addr: k.split('/')[0], len: Number(k.split('/')[1])}} : k, expires: v.expires, comment: v.comment}}));
      return {ok: true, out: JSON.stringify({nftables: [{set: {name: args[5], elem}}]}), err: ''};
    }
    if (args[0] === '-j' && args[1] === 'list' && args[2] === 'counters') return {ok: true, out: '{"nftables":[{"counter":{"name":"auto_drops","packets":7}}]}', err: ''};
    if (args[0] === '-j' && args[1] === 'list' && args[2] === 'table') return {ok: true, out: JSON.stringify({nftables: [{set: {name: 'auto4', flags: ['timeout']}}, {set: {name: 'auto6', flags: ['timeout']}}, {rule: {expr: [{match: {left: {fib: {}}}}, {match: {left: {payload: {field: 'dport'}}}}]}}]}), err: ''};
    if (args[0] === '--version') return {ok: true, out: 'nftables v1.0.9', err: ''};
    return {ok: true, out: '', err: ''};
  };
  const nftFile = async (text) => {
    for (const line of text.split('\n')) {
      let m;
      if ((m = /^add element inet privacysafe_locker (\w+) \{ (.*) \}$/.exec(line))) {
        for (const part of m[2].split(', ')) { const mm = /^(\S+)(?: timeout (\d+)s)?(?: comment "([a-z-]+)")?$/.exec(part); set(m[1]).set(mm[1], {expires: mm[2] ? Number(mm[2]) : null, comment: mm[3] || null}); }
      } else if ((m = /^destroy element inet privacysafe_locker (\w+) \{ (\S+) \}$/.exec(line))) set(m[1]).delete(m[2]);
      else if ((m = /^flush set inet privacysafe_locker (\w+)$/.exec(line))) set(m[1]).clear();
    }
    return {ok: true, out: '', err: ''};
  };
  return {sets, argv, nft, nftFile, set};
}
async function make(over) {
  const m = model();
  const e = E.createEnforcer({config: P.settings(Object.assign({maximum_active_automatic_blocks: 128}, over || {})), nft: m.nft, nftFile: m.nftFile, stage: '/dev/shm'});
  await e.setup();
  return {m, e};
}

test('fixed requests only; every field validated; nothing else is accepted', async () => {
  const {m, e} = await make();
  const r = await e.handle({op: 'auto-add', items: [['192.0.2.1', 300, 'request-flood'], ['127.0.0.1', 300, 'request-flood'], ['192.0.2.2', 59, 'request-flood'], ['192.0.2.3', 86401, 'request-flood'],
    ['192.0.2.4', 300, 'made-up'], ['192.0.2.5/24', 300, 'request-flood'], ['192.0.2.6; flush ruleset', 300, 'request-flood'], ['192.0.2.7', 300], 'x', ['::ffff:192.0.2.8', 600, 'upload-flood']]});
  assert.deepEqual(r, {added: 2, existing: 0, invalid: 8, refused_capacity: 0});
  assert.deepEqual([...m.set('auto4').keys()].sort(), ['192.0.2.1', '192.0.2.8']);
  for (const bad of [{op: 'flush-ruleset'}, {op: 'auto-add', items: Array(4097).fill(['192.0.2.9', 300, 'request-flood'])}, {op: 'auto-remove', ranges: ['0.0.0.0/0x']},
    {op: 'admin-replace', admin: [['127.0.0.0/8', 0]], trusted: []}, {op: 'admin-replace', admin: [['0.0.0.0/0', 0]], trusted: []}, {op: 'admin-replace', admin: [['192.0.2.0/24', -1]], trusted: []},
    {op: 'mode', name: 'off'}, {op: 'auto-add', items: 'x'}, [], null, {op: 'admin-replace', admin: [], trusted: Array(257).fill('192.0.2.0/24')}])
    await assert.rejects(e.handle(bad), JSON.stringify(bad).slice(0, 60));
  for (const args of m.argv) for (const a of args) assert.ok(!/\d+\.\d+\.\d+\.\d+|::/.test(a), 'no address in nft arguments: ' + args.join(' '));
});

test('the ceiling is service-wide (IPv4 and IPv6 together); duplicates are skipped', async () => {
  const {e} = await make();
  const items = [];
  for (let i = 0; i < 100; i++) items.push(['198.51.100.' + i, 300, 'request-flood'], ['2001:db8::' + i.toString(16), 300, 'request-flood']);
  const r = await e.handle({op: 'auto-add', items});
  assert.equal(r.added, 128); assert.equal(r.refused_capacity, 72);
  assert.equal((await e.handle({op: 'auto-add', items: [['198.51.100.1', 300, 'request-flood']]})).existing, 1);
  const c = await e.handle({op: 'counts'});
  assert.equal(c.automatic[4] + c.automatic[6], 128); assert.equal(c.capacity, 128); assert.equal(c.counters.auto_drops, 7);
});

test('removal is confirmed by reading the kernel back; flush empties the automatic sets', async () => {
  const {m, e} = await make();
  await e.handle({op: 'auto-add', items: [['203.0.113.1', 300, 'request-flood'], ['203.0.113.200', 300, 'request-flood'], ['192.0.2.1', 300, 'request-flood']]});
  m.set('rate4').set('203.0.113.1', {expires: 30});
  let r = await e.handle({op: 'auto-remove', ranges: ['203.0.113.0/25']});
  assert.deepEqual(r, {removed: 1, remaining: 0});
  assert.ok(!m.set('rate4').has('203.0.113.1'), 'its throttle meter entry goes too');
  assert.equal(e._mirror.has('203.0.113.1'), false);
  r = await e.handle({op: 'auto-flush'});
  assert.deepEqual(r, {removed: 2, remaining: 0});
  assert.equal(e.active(), 0);
});

test('administrator sets: replaced as a whole and counted back', async () => {
  const {m, e} = await make();
  let r = await e.handle({op: 'admin-replace', admin: [['192.0.2.0/24', 600], ['2001:db8::/32', 0]], trusted: ['198.51.100.0/24']});
  assert.deepEqual(r, {applied: true, admin_elements: 2, trusted_elements: 1});
  r = await e.handle({op: 'admin-replace', admin: [], trusted: []});
  assert.equal(r.admin_elements, 0); assert.equal(m.set('admin4').size + m.set('admin6').size + m.set('trusted4').size, 0);
});

test('the ruleset: local traffic only, scoped, throttles that block no one, no logging', () => {
  const c = P.settings({destination_addresses: ['192.0.2.10']});
  const t = NFT.ruleset(c, 1);
  assert.match(t, /fib daddr type != local accept/); assert.match(t, /th dport != @ports accept/); assert.match(t, /ip daddr != @dest4 accept/); assert.match(t, /meta nfproto ipv6 accept/);
  assert.match(t, /auto4 \{ type ipv4_addr; flags timeout; size 65536; \}/);
  assert.ok(!/\blog\b/.test(t), 'no logging');
  assert.ok(!/add @auto/.test(t), 'the kernel never adds automatic blocks by itself (unverified packets are never grounds)');
  assert.match(t, /add @rate4 \{ ip saddr limit rate over 30\/second burst 90 packets \} counter name "throttle_drops" drop/);
  const h = NFT.ruleset(P.settings({scope: 'host'}), 1);
  assert.ok(!/th dport != @ports/.test(h) && /fib daddr type != local accept/.test(h), 'host scope: every port, still never forwarded traffic');
});

test('staging folder: memory-backed, private, owned, not a link', () => {
  const shm = fs.mkdtempSync('/dev/shm/psl-enf-'); fs.chmodSync(shm, 0o750);
  try {
    const st = E.stagingDir(shm);
    assert.equal(fs.statSync(st).mode & 0o777, 0o700);
    fs.writeFileSync(path.join(st, '.nft-leftover'), 'x');
    E.stagingDir(shm); assert.equal(fs.existsSync(path.join(st, '.nft-leftover')), false, 'leftovers from a crash are removed');
    fs.chmodSync(shm, 0o770); assert.throws(() => E.stagingDir(shm), /open to others/); fs.chmodSync(shm, 0o750);
    const link = shm + '-link'; fs.symlinkSync(shm, link); assert.throws(() => E.stagingDir(link), /not a directory/); fs.unlinkSync(link);
  } finally { fs.rmSync(shm, {recursive: true, force: true}); }
  const disk = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-enf-'));
  try {
    if (fs.statfsSync(disk).type !== 0x01021994) assert.throws(() => E.stagingDir(disk), /not memory-backed/);
  } finally { fs.rmSync(disk, {recursive: true, force: true}); }
});
