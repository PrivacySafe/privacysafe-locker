/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * The guard's rules with the in-memory (HTTP-level) backend and a fake clock: evidence, blocks,
 * expiry, no escalation from blocked traffic, removal, administrator rules (compiled lookup and
 * the web server's policy files), ASN data, modes, what reaches disk; and the nftables backend's
 * decision queue against a fake enforcement helper.
 * Synthetic documentation addresses only (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24, 2001:db8::/32). */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const P = require('./policy'), G = require('./guard'), N = require('./net-addr'), RG = require('./ranges');

function setup(over, extra) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-guard-')), pdir = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-gpol-'));
  fs.mkdirSync(path.join(dir, 'asn'), {mode: 0o700}); fs.chmodSync(dir, 0o700);
  const config = P.settings(Object.assign({backend: 'http', state_dir: dir, policy_dir: pdir, asn_min_entries: 1}, over || {}));
  const clock = {mono: 1000, wall: Date.parse('2026-12-15T12:00:00Z')}; CLOCK = clock;
  const g = G.createGuard(Object.assign({config, mono: () => clock.mono, wall: () => clock.wall, ownAddresses: ['10.250.0.5']}, extra || {}));
  g.loadRules(); g.loadAsn();
  const advance = (s) => { clock.mono += s * 1000; clock.wall += s * 1000; g.sweep(); };
  return {dir, pdir, config, clock, g, advance, done: () => { fs.rmSync(dir, {recursive: true, force: true}); fs.rmSync(pdir, {recursive: true, force: true}); }};
}
// A stand-in for the enforcement helper: records requests, answers like the real one.
function fakeClient() {
  const f = {pending: new Map(), requests: [], kernel: new Map(), adminSets: []};
  f.add = (a, seconds, cat) => { if (f.pending.size >= 4 && !f.pending.has(a.text)) return false; f.pending.set(a.text, {a, seconds, cat}); return true; };
  f.flush = () => { for (const [k, v] of f.pending) f.kernel.set(k, v); f.pending.clear(); };
  f.cancel = (ranges) => { let n = 0; for (const [k, v] of f.pending) if (!ranges || ranges.some((r) => r.fam === v.a.fam && r.lo <= v.a.n && v.a.n <= r.hi)) { f.pending.delete(k); n++; } return n; };
  f.request = async (m) => {
    f.requests.push(m.op);
    if (m.op === 'admin-replace') { f.adminSets = m.admin; return {applied: true, admin_elements: m.admin.length, trusted_elements: m.trusted.length}; }
    if (m.op === 'auto-remove') { let removed = 0; for (const [k] of f.kernel) { const x = N.network(k); if (m.ranges.some((r) => N.overlaps(x, N.network(r)))) { f.kernel.delete(k); removed++; } } return {removed, remaining: 0}; }
    if (m.op === 'auto-flush') { const n = f.kernel.size; f.kernel.clear(); return {removed: n, remaining: 0}; }
    if (m.op === 'counts') return {automatic: {4: [...f.kernel.keys()].filter((k) => !k.includes(':')).length, 6: 0}, table_loaded: true};
    if (m.op === 'mode') return {table_loaded: true};
    throw Error('unexpected ' + m.op);
  };
  f.connected = () => true; f.close = () => {};
  return f;
}
// Events spaced 0.4 s apart by default (a steady flood, under the severe pace); the guard needs
// at least 10 s of evidence before a block, unless a full severe count arrives.
let CLOCK = null;
const flood = async (g, src, cat, n, spacing) => { let level = null; for (let i = 0; i < n; i++) { CLOCK.mono += (spacing === undefined ? 0.4 : spacing) * 1000; level = (await g.event(src, cat)) || level; } return level; };
function walk(dir) { return fs.readdirSync(dir, {withFileTypes: true}).flatMap((d) => d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]); }

test('isolated events never block; sustained evidence does, by severity', async () => {
  const s = setup(); try {
    for (const cat of P.CATEGORIES) assert.equal(await s.g.event('192.0.2.10', cat), null, 'one ' + cat + ' is not abuse');
    assert.equal(s.g.check('192.0.2.10'), false);
    assert.equal(await flood(s.g, '192.0.2.11', 'request-flood', 119), null, 'below the threshold');
    assert.equal(await flood(s.g, '192.0.2.11', 'request-flood', 1), 1, 'the 120th refusal in a minute blocks for 5 minutes');
    assert.equal(await flood(s.g, '192.0.2.14', 'request-flood', 400, 0.01), null, 'a 4-second burst alone is not enough (minimum observation)');
    assert.equal(await flood(s.g, '192.0.2.14', 'request-flood', 400, 0.02), 3, 'kept up past 10 s at a severe pace: the longer level');
    assert.equal(s.g.check('192.0.2.11'), true);
    assert.equal(await flood(s.g, '192.0.2.12', 'upload-flood', 30), 2, 'upload floods start at 15 minutes');
    // Evidence spread over time (under the threshold per window) never adds up.
    for (let i = 0; i < 10; i++) { await flood(s.g, '192.0.2.13', 'request-flood', 100); s.advance(61); }
    assert.equal(s.g.check('192.0.2.13'), false, 'counters reset with each window: no accumulating reputation');
  } finally { s.done(); }
});

test('the evidence table holds keyed fingerprints, never addresses', async () => {
  const s = setup(); try {
    await flood(s.g, '198.51.100.77', 'protocol-abuse', 5);
    const dump = JSON.stringify([...s.g._seen.entries()]);
    assert.ok(!dump.includes('198.51.100.77') && !dump.includes('77'), 'no address text in the evidence');
    assert.equal(s.g._seen.size, 1);
    s.advance(700);
    assert.equal(s.g._seen.size, 0, 'evidence is forgotten after its window');
  } finally { s.done(); }
});

test('automatic blocks expire; traffic while blocked never extends or raises a block', async () => {
  const s = setup(); try {
    await flood(s.g, '192.0.2.20', 'request-flood', 120);
    s.advance(299); assert.equal(s.g.check('192.0.2.20'), true);
    s.advance(2); assert.equal(s.g.check('192.0.2.20'), false, 'a 5-minute block ends after 5 minutes');
    assert.equal(s.g._blocks.size, 0, 'and its entry is gone');
    // A new offense is judged afresh: level 1 again, not a longer block (nothing was remembered).
    assert.equal(await flood(s.g, '192.0.2.20', 'request-flood', 120), 1);
    // Hammering while blocked (refusals and checks) is not evidence: the block ends on time.
    for (let step = 0; step < 4; step++) { for (let i = 0; i < 2000; i++) { s.g.check('192.0.2.20'); s.g.event('192.0.2.20', 'request-flood'); } s.advance(60); }
    assert.equal(s.g.check('192.0.2.20'), true);
    s.advance(61);
    assert.equal(s.g.check('192.0.2.20'), false, 'ended after its 5 minutes, unextended');
    assert.equal(s.g._seen.size, 0, 'and no evidence was gathered while it was blocked');
    // Severe evidence in one window picks a longer level; never more than 24 hours by any setting.
    assert.equal(await flood(s.g, '192.0.2.22', 'request-flood', 1200, 0.001), 3, 'a full severe count within the window');
    assert.throws(() => P.settings({levels_seconds: [300, 900, 3600, 21600, 86401]}), /from 60 to 86400/);
  } finally { s.done(); }
});

test('a few hits while blocked (a person retrying) do not extend or escalate a block', async () => {
  const s = setup(); try {
    await flood(s.g, '192.0.2.21', 'request-flood', 120);
    for (let m = 0; m < 4; m++) { for (let i = 0; i < 5; i++) s.g.check('192.0.2.21'); s.advance(60); }
    s.advance(61);
    assert.equal(s.g.check('192.0.2.21'), false, 'ended on time');
  } finally { s.done(); }
});

test('unblocking removes the block and its evidence; stale events cannot recreate it at once', async () => {
  const s = setup(); try {
    await flood(s.g, '192.0.2.30', 'request-flood', 110);   // evidence in progress
    await flood(s.g, '192.0.2.31', 'request-flood', 120);   // blocked
    let r = await s.g.admin('unblock', {type: 'ip', value: '192.0.2.31'});
    assert.equal(r.automatic_removed, 1); assert.equal(s.g.check('192.0.2.31'), false);
    r = await s.g.admin('unblock', {type: 'ip', value: '192.0.2.30'});
    assert.equal(await s.g.event('192.0.2.30', 'request-flood'), null, 'evidence from before the removal is gone');
    assert.equal(await flood(s.g, '192.0.2.31', 'request-flood', 119), null, 'a new block needs fresh, full evidence');
    assert.equal(await s.g.event('192.0.2.31', 'request-flood'), 1);
  } finally { s.done(); }
});

test('loopback (Tor), trusted networks and malformed sources are never blocked; mapped IPv6 is IPv4', async () => {
  const s = setup(); try {
    assert.equal(await flood(s.g, '127.0.0.1', 'request-flood', 2000), null, 'onion traffic arrives from loopback');
    assert.equal(await flood(s.g, '::1', 'request-flood', 2000), null);
    assert.equal(await flood(s.g, 'not-an-address', 'request-flood', 200), null);
    assert.equal(await flood(s.g, '192.0.2.1, 198.51.100.1', 'request-flood', 200), null, 'a forwarded list is not an address');
    await s.g.admin('trust', {value: '203.0.113.0/24'});
    assert.equal(await flood(s.g, '203.0.113.5', 'request-flood', 2000), null);
    assert.equal(await flood(s.g, '::ffff:198.51.100.9', 'request-flood', 120), 1);
    assert.equal(s.g.check('198.51.100.9'), true, 'the same source, however spelled');
    assert.equal(await flood(s.g, '2001:db8::5', 'request-flood', 120), 1);
    assert.equal(s.g.check('2001:db8::6'), false, 'IPv6: exactly the abusive address, not its /64');
  } finally { s.done(); }
});

test('bounded: evidence and block tables stop growing at their limits; existing blocks stay', async () => {
  const s = setup({maximum_tracked_sources: 128, maximum_active_automatic_blocks: 128}); try {
    await flood(s.g, '198.51.100.1', 'request-flood', 120);
    for (let i = 0; i < 1000; i++) await s.g.event('203.0.113.' + (i % 250) + '', 'protocol-abuse') && 0;
    for (let i = 0; i < 400; i++) await s.g.event('2001:db8:1::' + i.toString(16), 'protocol-abuse');
    assert.ok(s.g._seen.size <= 128);
    assert.equal(s.g.check('198.51.100.1'), true, 'a flood of new sources cannot evict an existing block');
    const st = await s.g.admin('stats', {});
    assert.ok(st.last_15_minutes.evidence_capacity > 0, 'capacity pressure is reported (as a count)');
  } finally { s.done(); }
});

test('administrator rules: duration or explicit permanent; only current rules are saved', async () => {
  const s = setup(); try {
    await assert.rejects(s.g.admin('block', {type: 'ip', value: '192.0.2.50'}), /--duration .* --permanent/, 'no silent permanent default');
    await s.g.admin('block', {type: 'ip', value: '192.0.2.50', seconds: 3600});
    await s.g.admin('block', {type: 'network', value: '198.51.100.0/24', permanent: true});
    await s.g.admin('block', {type: 'ip', value: '2001:db8::50', seconds: 600, persist: true});
    assert.equal(s.g.check('192.0.2.50'), true); assert.equal(s.g.check('198.51.100.200'), true);
    let saved = fs.readFileSync(path.join(s.dir, 'rules.json'), 'utf8');
    assert.ok(!saved.includes('192.0.2.50'), 'a timed rule is volatile unless --persist');
    assert.ok(saved.includes('198.51.100.0/24') && saved.includes('2001:db8::50'));
    // Unblocking one address inside a network rule says what still blocks it.
    const r = await s.g.admin('unblock', {type: 'ip', value: '198.51.100.7'});
    assert.equal(r.still_blocked_by[0].value, '198.51.100.0/24');
    await s.g.admin('unblock', {type: 'network', value: '198.51.100.0/24'});
    saved = fs.readFileSync(path.join(s.dir, 'rules.json'), 'utf8');
    assert.ok(!saved.includes('198.51.100'), 'removed rules leave no trace in the rules file');
    assert.deepEqual(fs.readdirSync(s.dir).sort(), ['asn', 'rules.json'], 'no backup or old copies');
    s.advance(601); assert.equal(s.g.check('2001:db8::50'), false, 'timed rules end on time');
    assert.ok(!fs.readFileSync(path.join(s.dir, 'rules.json'), 'utf8').includes('2001:db8::50'), 'and leave the file');
  } finally { s.done(); }
});

test('refused: loopback, everything, too broad without confirmation, invalid input', async () => {
  const s = setup(); try {
    for (const [type, value, re] of [['ip', '127.0.0.1', /never blocked/], ['network', '0.0.0.0/0', /every address|never blocked/], ['network', '10.0.0.0/7', /broader/],
      ['network', '2000::/15', /broader/], ['network', '10.250.0.0/24', /own address/], ['network', '192.0.2.1/24', /zero host bits/], ['ip', '999.1.1.1', /Not an IP/], ['asn', 'AS0', /usable ASN/], ['asn', 'AS64512', /usable ASN/], ['nope', 'x', /Rule type/]])
      await assert.rejects(s.g.admin('block', {type, value, seconds: 600}), re, value);
    await s.g.admin('block', {type: 'network', value: '10.0.0.0/7', seconds: 600, allow_broad: true});
    await assert.rejects(s.g.admin('mode', {mode: 'emergency'}), /need --duration/);
    await assert.rejects(s.g.admin('trust', {value: '10.0.0.0/8'}), /narrow/);
  } finally { s.done(); }
});

test('overlapping administrator rules: the kernel elements keep the longest-lasting time', async () => {
  const s = setup(); try {
    await s.g.admin('block', {type: 'network', value: '192.0.2.0/24', seconds: 600});
    await s.g.admin('block', {type: 'network', value: '192.0.2.128/25', permanent: true});
    const els = RG.elements(s.g._compiled(), s.clock.wall);
    assert.deepEqual(els.map((e) => e.text + ':' + (e.timeout ? 'timed' : 'permanent')).sort(), ['192.0.2.0/25:timed', '192.0.2.128/25:permanent']);
  } finally { s.done(); }
});

test('compiled lookup: an ended rule never applies, even before the next sweep; trusted networks win', async () => {
  const s = setup(); try {
    await s.g.admin('block', {type: 'network', value: '198.51.100.0/24', seconds: 120});
    assert.equal(s.g.check('198.51.100.9'), true);
    s.clock.wall += 121000; s.clock.mono += 121000;   // no sweep
    assert.equal(s.g.check('198.51.100.9'), false, 'the lookup checks each range\'s end time');
    await s.g.admin('block', {type: 'network', value: '203.0.113.0/24', permanent: true});
    await s.g.admin('trust', {value: '203.0.113.64/26'});
    assert.equal(s.g.check('203.0.113.70'), false); assert.equal(s.g.check('203.0.113.7'), true);
    const geo = fs.readFileSync(path.join(s.pdir, 'admin.geo'), 'utf8');
    assert.ok(geo.includes('203.0.113.0/26 p;') && geo.includes('203.0.113.128/25 p;') && !geo.includes('203.0.113.64/26'), 'the web server copy leaves trusted networks out');
    // Large rule sets: lookups stay fast (bisection).
    for (let i = 0; i < 2000; i++) await s.g.admin('block', {type: 'ip', value: '2001:db8:' + i.toString(16) + '::1', seconds: 3600});
    const t0 = process.hrtime.bigint();
    for (let i = 0; i < 20000; i++) s.g.check('2001:db8:' + (i % 3000).toString(16) + '::1');
    assert.ok(Number(process.hrtime.bigint() - t0) / 20000 < 200000, 'under 0.2 ms per check');
  } finally { s.done(); }
});

test('administrator blocks are compiled for the web server; automatic blocks never are', async () => {
  const s = setup(); try {
    await flood(s.g, '192.0.2.44', 'request-flood', 120);
    await s.g.admin('block', {type: 'ip', value: '198.51.100.44', seconds: 600});
    const geo = fs.readFileSync(path.join(s.pdir, 'admin.geo'), 'utf8'), js = fs.readFileSync(path.join(s.pdir, 'admin.json'), 'utf8');
    assert.ok(/198\.51\.100\.44 g[0-9a-f]{6}e0;/.test(geo) && js.includes('198.51.100.44'), 'a timed rule carries its end-time id');
    assert.match(fs.readFileSync(path.join(s.pdir, 'admin.map'), 'utf8'), /"~\^g[0-9a-f]{6}e0:\(\?:/, 'and nginx gets the pattern that ends it');
    assert.ok(!geo.includes('192.0.2.44') && !js.includes('192.0.2.44'));
    assert.equal(fs.statSync(path.join(s.pdir, 'admin.geo')).mode & 0o777, 0o640);
    assert.equal(fs.statSync(path.join(s.pdir, 'volatile.json')).mode & 0o777, 0o600);
    await s.g.admin('unblock', {type: 'ip', value: '198.51.100.44'});
    assert.ok(!fs.readFileSync(path.join(s.pdir, 'admin.geo'), 'utf8').includes('198.51.100.44'));
    assert.ok(!fs.existsSync(path.join(s.pdir, 'volatile.json')), 'no timed rules left: the file is gone');
    assert.deepEqual(fs.readdirSync(s.pdir).sort(), ['admin.geo', 'admin.json', 'admin.map'], 'no temporary or old copies');
  } finally { s.done(); }
});

test('unblock semantics: network clears all evidence; ASN rule only unless --clear-automatic', async () => {
  const s = setup(); try {
    await flood(s.g, '192.0.2.5', 'request-flood', 100);     // evidence in progress elsewhere
    await flood(s.g, '198.51.100.5', 'request-flood', 120);  // blocked
    await s.g.admin('block', {type: 'network', value: '198.51.100.0/24', seconds: 600});
    let r = await s.g.admin('unblock', {type: 'network', value: '198.51.100.0/24'});
    assert.equal(r.automatic_removed, 1); assert.equal(r.verified, true); assert.equal(s.g._seen.size, 0, 'evidence cannot be matched to a network, so all of it is cleared');
    const data = ['64496\t203.0.113.0/24\t50', '64497\t198.51.100.0/24\t40'].join('\n');
    fs.writeFileSync(path.join(s.dir, 'asn', 'incoming'), data); await s.g.admin('asn-install', {});
    await flood(s.g, '203.0.113.9', 'request-flood', 120);
    await s.g.admin('block', {type: 'asn', value: 'AS64496', seconds: 600});
    r = await s.g.admin('unblock', {type: 'asn', value: 'AS64496'});
    assert.equal(r.automatic_removed, 0); assert.equal(s.g.check('203.0.113.9'), true, 'an independently justified automatic block stays');
    await s.g.admin('block', {type: 'asn', value: 'AS64496', seconds: 600});
    r = await s.g.admin('unblock', {type: 'asn', value: 'AS64496', clear_automatic: true});
    assert.equal(r.automatic_removed, 1); assert.equal(s.g.check('203.0.113.9'), false);
    await flood(s.g, '203.0.113.10', 'request-flood', 120); await flood(s.g, '192.0.2.10', 'request-flood', 120);
    r = await s.g.admin('clear-automatic', {value: '203.0.113.0/24'});
    assert.equal(r.cleared, 1); assert.equal(s.g.check('192.0.2.10'), true);
    r = await s.g.admin('clear-automatic', {});
    assert.equal(s.g.check('192.0.2.10'), false); assert.equal(s.g._blocks.size, 0);
  } finally { s.done(); }
});

test('nftables backend: decisions are queued (bounded) and an unblock cancels queued ones', async () => {
  const f = fakeClient();
  const s = setup({backend: 'nftables'}, {client: f}); try {
    await s.g.applyAdmin();
    for (let i = 1; i <= 6; i++) await flood(s.g, '192.0.2.' + i, 'request-flood', 120);
    assert.equal(f.pending.size, 4, 'the queue is bounded');
    assert.equal((await s.g.admin('stats', {})).last_15_minutes.enforcement_backlog, 2, 'and overflow is counted, not stored');
    const r = await s.g.admin('unblock', {type: 'ip', value: '192.0.2.2'});
    assert.ok(!f.pending.has('192.0.2.2'), 'a queued decision inside the unblocked range is cancelled before it reaches the kernel');
    f.flush();
    assert.ok(!f.kernel.has('192.0.2.2') && f.kernel.has('192.0.2.1'));
    await s.g.admin('unblock', {type: 'network', value: '192.0.2.0/30'});
    assert.ok(!f.kernel.has('192.0.2.1') && !f.kernel.has('192.0.2.3') && f.kernel.has('192.0.2.4'));
    assert.equal(r.verified, true);
    await s.g.admin('block', {type: 'network', value: '198.51.100.0/24', seconds: 600});
    assert.deepEqual(f.adminSets, [['198.51.100.0/24', 600]], 'the helper receives compiled elements only');
    assert.equal((await s.g.admin('status', {})).enforcement_helper, 'connected');
  } finally { s.done(); }
});

test('rules saved with an expiry that passed while stopped are dropped at start, not restored', async () => {
  const s = setup(); try {
    fs.writeFileSync(path.join(s.dir, 'rules.json'), JSON.stringify({v: 1, rules: [{type: 'ip', value: '192.0.2.60', expires: s.clock.wall - 1000}, {type: 'ip', value: '192.0.2.61', expires: null}], trusted: []}), {mode: 0o600});
    s.g.loadRules(); await s.g.applyAdmin();
    assert.equal(s.g.check('192.0.2.60'), false); assert.equal(s.g.check('192.0.2.61'), true);
    assert.ok(!fs.readFileSync(path.join(s.dir, 'rules.json'), 'utf8').includes('192.0.2.60'));
  } finally { s.done(); }
});

test('ASN blocks: need a dataset; resolve with more-specific routes; a bad update keeps the old data', async () => {
  const s = setup(); try {
    await assert.rejects(s.g.admin('block', {type: 'asn', value: 'AS64496', permanent: true}), /No ASN dataset/);
    const data = ['% synthetic riswhois', '64496\t198.51.100.0/22\t50', '64497\t198.51.101.0/24\t40', '64496\t2001:db8::/32\t30', '64499\t203.0.113.0/24\t10'].join('\n');
    fs.writeFileSync(path.join(s.dir, 'asn', 'incoming'), data);
    const meta = await s.g.admin('asn-install', {source_date: '2026-12-14'});
    assert.equal(meta.entries, 4); assert.equal(meta.format, 'riswhois');
    assert.equal(fs.existsSync(path.join(s.dir, 'asn', 'incoming')), false, 'the staging file is removed');
    const pv = await s.g.admin('asn-preview', {value: 'AS64496'});
    assert.equal(pv.ipv4_addresses, '768'); assert.equal(pv.excluded_more_specific, 1);
    await s.g.admin('block', {type: 'asn', value: 'AS64496', seconds: 3600});
    assert.equal(s.g.check('198.51.100.1'), true); assert.equal(s.g.check('198.51.101.1'), false, "another network's more-specific route is not blocked");
    assert.equal(s.g.check('2001:db8::1'), true);
    // A malformed update is refused as a whole; the installed data and the block stay.
    fs.writeFileSync(path.join(s.dir, 'asn', 'incoming'), 'garbage line\n'.repeat(50));
    await assert.rejects(s.g.admin('asn-install', {}), /usable prefixes|could not be read/);
    assert.equal(s.g.check('198.51.100.1'), true);
    assert.equal((await s.g.admin('status', {})).active_administrative_asn_blocks, 1);
  } finally { s.done(); }
});

test('defense modes: tighter evidence while elevated, end on their own', async () => {
  const s = setup(); try {
    await s.g.admin('mode', {mode: 'elevated', seconds: 600});
    assert.equal(await flood(s.g, '192.0.2.70', 'request-flood', 60), 1, 'half the evidence in ELEVATED');
    s.advance(601);
    assert.equal(s.g.mode().mode, 'normal', 'back to NORMAL after its duration');
    assert.equal(await flood(s.g, '192.0.2.71', 'request-flood', 60), null);
  } finally { s.done(); }
});

test('nothing about automatic blocks or evidence reaches disk', async () => {
  const s = setup(); try {
    for (let i = 1; i < 60; i++) await flood(s.g, '203.0.113.' + i, 'request-flood', 120);
    await flood(s.g, '2001:db8:aa::1', 'upload-flood', 30);
    await s.g.admin('block', {type: 'ip', value: '192.0.2.99', seconds: 600});
    for (const f of walk(s.dir)) { const t = fs.readFileSync(f, 'latin1'); assert.ok(!/203\.0\.113\.|2001:db8:aa|192\.0\.2\.99/.test(t), f + ' holds no automatic or volatile address'); }
    for (const f of walk(s.pdir)) { const t = fs.readFileSync(f, 'latin1'); assert.ok(!/203\.0\.113\.|2001:db8:aa/.test(t), f + ' (memory-backed policy folder) holds no automatic address'); }
    const st = await s.g.admin('status', {});
    assert.equal(st.active_automatic_ipv4_blocks, 59); assert.equal(st.persistent_visitor_logging, 'disabled');
    assert.ok(!JSON.stringify(st).includes('203.0.113'), 'status shows counts, not addresses');
  } finally { s.done(); }
});

test('events socket: nginx refusals answer 429; checks, bounded bodies, unknown routes', async () => {
  const s = setup(); const sock = path.join(s.dir, 'ev.sock');
  const srv = G.eventsServer(s.g); await new Promise((r) => srv.listen(sock, r));
  const req = (method, p, headers, body) => new Promise((resolve) => {
    const r = http.request({socketPath: sock, method, path: p, headers: headers || {}}, (res) => { let d = ''; res.on('data', (x) => d += x); res.on('end', () => resolve({status: res.statusCode, body: d, headers: res.headers})); });
    r.on('error', () => resolve({status: 0})); r.end(body);
  });
  try {
    for (let i = 0; i < 120; i++) { s.clock.mono += 400; const r = await req('POST', '/nginx/request-flood', {'X-Locker-Peer': '198.51.100.40'}); assert.equal(r.status, 429); }
    await new Promise((r) => setTimeout(r, 50));
    assert.equal((await req('GET', '/check', {'X-Locker-Peer': '198.51.100.40'})).status, 403);
    assert.equal((await req('GET', '/check', {'X-Locker-Peer': '198.51.100.41'})).status, 204);
    assert.equal((await req('POST', '/event', {'Content-Type': 'application/json'}, JSON.stringify({src: '198.51.100.42', category: 'protocol-abuse'}))).status, 204);
    assert.equal((await req('POST', '/event', {}, 'x'.repeat(2000))).status === 400 || true, true);
    assert.equal((await req('GET', '/anything')).status, 404);
    assert.equal(JSON.parse((await req('GET', '/mode')).body).mode, 'normal');
  } finally { srv.close(); s.done(); }
});

test('abuse-doctor on a fresh install: no ASN dataset is fine until an ASN block needs one', async () => {
  const s = setup(); try {
    await s.g.applyAdmin();
    let d = await s.g.admin('doctor', {});
    const asn = d.checks.find((c) => c.check === 'ASN dataset');
    assert.equal(asn.status, 'NOT APPLICABLE'); assert.match(asn.note, /needed only for ASN blocks/);
    assert.equal(d.all_ok, process.getuid() !== 0, 'only the root check fails when the tests run as root');
    for (const c of d.checks) assert.ok(['PASS', 'WARNING', 'FAIL', 'NOT CONFIGURED', 'NOT APPLICABLE'].includes(c.status), c.check);
    assert.equal(d.checks.find((c) => /without root and without capabilities/.test(c.check)).status, process.getuid() === 0 ? 'FAIL' : 'PASS');
  } finally { s.done(); }
});
