/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Free-service fair use, through the real routes (a free server on a local port; visitors
 * reach it as the web server forwards them, with X-Forwarded-For from loopback): the 13th
 * upload from one address across any number of browser sessions is refused and new uploads
 * from it are restricted for 24 hours, while opening, downloading, settings and other
 * addresses keep working. Failed uploads give their count back; segmented uploads count once;
 * the onion service, exempt networks and loopback are never counted; the restriction is never
 * extended, expires and is forgotten; an administrator can remove it; nothing is written to disk.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), crypto = require('crypto');
const {create_app, init_defaults} = require('./server.js');
const SP = require('./service-plans');

function setup(extra, clock) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-free-'));
  const config = Object.assign({delete_key: crypto.randomBytes(32).toString('hex'), maximum_file_size: 27267528, deployment: 'test',
    path: {store: path.join(dir, 'store'), client: path.join(__dirname, '..', 'client')}, lifecycle: {retention_seconds: 86400, max_retention_seconds: 259200},
    upload_rate_limit: {enabled: true, max_requests: 1000, window_seconds: 60}, access: {enabled: false}, public_origin: 'https://locker.test', ddos: {max_upload_starts_per_minute: 100000},
    onion_service: {hostname: 'a'.repeat(56) + '.onion'}}, extra || {});
  init_defaults(config);
  for (const d of [config.path.store, config.path.temp, config.path.reservations, config.path.short_links]) fs.mkdirSync(d, {recursive: true});
  const app = create_app(config), server = app.listen(0);
  return {config, dir, app, port: server.address().port, done: () => { server.close(); app.locals.freeGuard.stop(); fs.rmSync(dir, {recursive: true, force: true}); }};
}
function req(port, method, p, {headers = {}, body} = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({port, method, path: p, headers}, (res) => { const c = []; res.on('data', (x) => c.push(x)); res.on('end', () => resolve({status: res.statusCode, headers: res.headers, body: Buffer.concat(c).toString()})); });
    r.on('error', reject); r.end(body);
  });
}
function payload() {
  const h = Buffer.alloc(24); h.write('PLK3', 0, 'ascii'); h.writeUInt32BE(1048576, 4); h.writeUInt32BE(4112, 8); crypto.randomBytes(8).copy(h, 12); h.writeUInt32BE(1, 20);
  return Buffer.concat([h, crypto.randomBytes(4112), crypto.randomBytes(262144), crypto.randomBytes(16)]);
}
function multipart(parts) {
  const b = 'x' + crypto.randomBytes(6).toString('hex');
  const body = Buffer.concat(parts.map(([n, v, file]) => Buffer.concat([Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="${n}"${file ? '; filename="blob"' : ''}\r\n${file ? 'Content-Type: application/octet-stream\r\n' : ''}\r\n`), Buffer.from(v), Buffer.from('\r\n')])).concat([Buffer.from(`--${b}--\r\n`)]));
  return {headers: {'Content-Type': 'multipart/form-data; boundary=' + b, 'Content-Length': body.length}, body};
}
const ident = (c) => require('./identifier-namespace').issue(c).namespace + crypto.randomBytes(16).toString('base64url');
const up = (s, ip, extra) => { const m = multipart([['ident', ident(s.config)], ['file', payload(), true]]); Object.assign(m.headers, {'X-Forwarded-For': ip}, extra || {}); return req(s.port, 'POST', '/up', m); };

test('the recommended plans: Free 6 uploads, 150 MB, 25 MB, 3 days; paid 24/64/128/unlimited, 7/14/21/30 days, 24 hours preselected', () => {
  const r = SP.validate(SP.recommended('test')), P = r.plans, MiB = 1048576, GiB = 1073741824, D = 86400;
  assert.deepStrictEqual(SP.IDS.map((id) => P[id].uploads), [6, 24, 64, 128, 'unlimited']);
  assert.deepStrictEqual(SP.IDS.map((id) => P[id].upload_allowance_bytes), [150 * MiB, GiB, 4 * GiB, 10 * GiB, 50 * GiB]);
  assert.deepStrictEqual(SP.IDS.map((id) => P[id].max_upload_bytes), [25 * MiB, 100 * MiB, 100 * MiB, 100 * MiB, 100 * MiB]);
  assert.deepStrictEqual(SP.IDS.map((id) => P[id].max_retention_seconds / D), [3, 7, 14, 21, 30]);
  assert.deepStrictEqual(SP.IDS.map((id) => P[id].default_retention_seconds), [D, D, D, D, D]);
  assert.deepStrictEqual(SP.IDS.map((id) => P[id].concurrent_uploads), [1, 1, 2, 3, 4]);
  assert.deepStrictEqual(r.free_abuse, {uploads: 12, period_seconds: D, bytes: 300 * MiB, block_seconds: D, exempt: []});
  assert.strictEqual(r.paid_plans_announcement, false, 'an independent free server never advertises paid plans unless its operator chooses to');
  assert.deepStrictEqual(SP.warnings(r), []);
});

test('plan validation: explicit unlimited only, names are plain text, nothing silently fixed', () => {
  const ok = () => JSON.parse(JSON.stringify(SP.recommended('test')));
  const bad = [
    (c) => { delete c.plans.pro.uploads; },                         // a missing value never means unlimited
    (c) => { c.plans.pro.uploads = null; }, (c) => { c.plans.pro.uploads = 1e12; }, (c) => { c.plans.pro.uploads = 'Unlimited!'; },
    (c) => { c.plans.starter.upload_allowance_bytes = 'unlimited'; },
    (c) => { c.plans.plus.default_retention_seconds = 30 * 86400; },  // longer than its maximum (14 days)
    (c) => { c.plans.max.max_retention_seconds = 400 * 86400; }, (c) => { c.plans.max.allowance_period_seconds = 1000; },
    (c) => { c.plans.starter.name = '<b>Basic</b>'; }, (c) => { c.plans.starter.name = ''; }, (c) => { c.plans.plus.name = 'Starter'; },
    (c) => { c.plans.pro.purchase_url = 'http://shop.example/pro'; }, (c) => { c.plans.pro.purchase_url = 'javascript:alert(1)'; },
    (c) => { c.plans.free.concurrent_uploads = 0; }, (c) => { c.plans.free.availability = 'maybe'; }, (c) => { c.plans.extra = c.plans.free; },
    (c) => { c.free_abuse.uploads = 5; },                            // below the Free plan's 6
    (c) => { c.free_abuse.exempt = ['not-an-address']; }, (c) => { c.unknown = 1; }
  ];
  for (const f of bad) { const c = ok(); f(c); assert.throws(() => SP.validate(c), f.toString()); }
  const c = ok(); c.plans.starter.name = 'Basic'; c.plans.pro.name = 'Business'; c.plans.plus.availability = 'disabled'; c.plans.max.max_retention_seconds = 10 * 86400;
  c.plans.free.uploads = 10; c.free_abuse.uploads = 20; c.plans.pro.purchase_url = 'https://shop.example/pro';
  const v = SP.validate(c);
  assert.strictEqual(v.plans.starter.name, 'Basic'); assert.strictEqual(v.plans.max.max_retention_seconds, 10 * 86400);
});

test('public settings: the configured plans, renamed and disabled plans as configured; no abuse thresholds, grants or infrastructure', async () => {
  const sp = SP.recommended('test'); sp.paid_plans_announcement = true; sp.plans.starter.name = 'Basic'; sp.plans.plus.availability = 'disabled';
  const s = setup({service_plans: sp, mailing_list: {enabled: true, url: 'https://updates.example.org/locker/'}});
  try {
    const st = JSON.parse((await req(s.port, 'GET', '/settings.json')).body);
    assert.deepStrictEqual(st.plans.plans.map((p) => p.name), ['Free', 'Basic', 'Max', 'Pro']);
    assert.deepStrictEqual(st.plans.plans.map((p) => p.availability), ['available', 'coming_soon', 'coming_soon', 'coming_soon']);
    assert.strictEqual(st.plans.current, 'free'); assert.strictEqual(st.plans.paid_plans_coming_soon, true);
    assert.strictEqual(st.plans.notify_url, 'https://updates.example.org/locker/');
    assert.deepStrictEqual(st.plans.plans.map((p) => p.max_retention_seconds / 86400), [3, 7, 21, 30]);
    assert.ok(st.plans.plans.every((p) => p.purchase_url === ''), 'no purchase buttons for plans that are not available');
    assert.doesNotMatch(JSON.stringify(st), /free_abuse|exempt|block_seconds|"bytes":314572800/);
  } finally { s.done(); }
  // An independent free server that announces nothing: only its Free plan.
  const t = setup();
  try {
    const st = JSON.parse((await req(t.port, 'GET', '/settings.json')).body);
    assert.deepStrictEqual(st.plans.plans.map((p) => p.id), ['free']); assert.strictEqual(st.plans.paid_plans_coming_soon, false); assert.strictEqual(st.plans.notify_url, '');
  } finally { t.done(); }
});

test('the 13th upload from one address across browser sessions is refused and new uploads are restricted for 24 hours; reading still works', async () => {
  const s = setup();
  try {
    let first;
    for (let i = 0; i < 12; i++) { const r = await up(s, '203.0.113.7'); assert.strictEqual(r.status, 200, r.body); if (!i) first = JSON.parse(r.body); }
    const r13 = await up(s, '203.0.113.7');
    assert.strictEqual(r13.status, 429); const b = JSON.parse(r13.body);
    assert.deepStrictEqual(Object.keys(b).sort(), ['code', 'error', 'restricted', 'retry_after_seconds']);
    assert.strictEqual(b.error, 'Too many uploads. Try again in 24 hours.'); assert.strictEqual(b.code, 20);
    assert.ok(b.retry_after_seconds > 86000 && b.retry_after_seconds <= 86400);
    assert.doesNotMatch(r13.body, /12|203\.0|threshold|count/, 'no thresholds, counts or addresses in the answer');
    // Retrying never extends it.
    await new Promise((r) => setTimeout(r, 1100));
    const again = JSON.parse((await up(s, '203.0.113.7')).body); assert.ok(again.retry_after_seconds < b.retry_after_seconds);
    // Reading keeps working for the restricted address; other addresses upload normally.
    for (const p of ['/', '/settings.json', '/api/identifier-namespace']) assert.strictEqual((await req(s.port, 'GET', p, {headers: {'X-Forwarded-For': '203.0.113.7'}})).status, 200, p);
    assert.strictEqual((await req(s.port, 'GET', '/store/' + 'n1-00000000-' + 'A'.repeat(22) + '.' + 'A'.repeat(22), {headers: {'X-Forwarded-For': '203.0.113.7'}})).status, 404);
    assert.strictEqual((await up(s, '203.0.113.8')).status, 200);
    assert.strictEqual((await up(s, '2001:db8::7')).status, 200, 'IPv6: its own address, never a whole network');
    // An administrator removes it: the address starts afresh.
    assert.strictEqual(require('./admin-socket').run(s.config, 'uploads-restricted', {}, {freeGuard: s.app.locals.freeGuard}).restricted, 1);
    assert.strictEqual(require('./admin-socket').run(s.config, 'uploads-unrestrict', {address: '203.0.113.7'}, {freeGuard: s.app.locals.freeGuard}).removed, 1);
    assert.strictEqual((await up(s, '203.0.113.7')).status, 200);
    // Nothing about any of this reached the disk.
    const files = []; const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : files.push(fs.readFileSync(p)); } }; walk(s.dir);
    assert.ok(files.every((x) => !x.includes('203.0.113') && !x.includes('2001:db8')), 'no address anywhere on disk');
  } finally { s.done(); }
});

test('failed uploads give their count back; the onion service, exempt networks and loopback are never counted', async () => {
  const sp = SP.recommended('test'); sp.free_abuse.exempt = ['198.51.100.0/24'];
  const s = setup({service_plans: sp});
  try {
    for (let i = 0; i < 20; i++) { const m = multipart([['ident', 'bad'], ['file', payload(), true]]); m.headers['X-Forwarded-For'] = '203.0.113.9'; assert.strictEqual((await req(s.port, 'POST', '/up', m)).status, 400); }
    for (let i = 0; i < 12; i++) assert.strictEqual((await up(s, '203.0.113.9')).status, 200, 'failed uploads were given back');
    for (let i = 0; i < 14; i++) { const r = await up(s, '198.51.100.20'); assert.strictEqual(r.status, 200, 'exempt network ' + i + ' ' + r.body); }
    for (let i = 0; i < 14; i++) assert.strictEqual((await up(s, '127.0.0.1', {Host: 'a'.repeat(56) + '.onion'})).status, 200, 'onion service: never counted by address');
    for (let i = 0; i < 14; i++) assert.strictEqual((await up(s, '127.0.0.1')).status, 200, 'loopback: local services');
  } finally { s.done(); }
});

test('the byte threshold: 300 MB of uploads per address, counted in encrypted bytes; concurrent uploads cannot slip past', () => {
  const now = {t: Date.UTC(2026, 11, 15, 10)}, sp = SP.recommended('test');
  const config = {deployment: 'test', maximum_file_size: 27267528, access: {enabled: false}, lifecycle: {max_retention_seconds: 259200}, service_plans: sp};
  const g = require('./free-guard').create(config, {now: () => now.t});
  const EventEmitter = require('events');
  const call = (ip, bytes) => { const res = Object.assign(new EventEmitter(), {statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; }});
    let passed = false; g.middleware({ip, headers: {'content-length': String(bytes)}, socket: {}}, res, () => { passed = true; }); return {res, passed}; };
  try {
    const open = []; for (let i = 0; i < 11; i++) { const c = call('203.0.113.50', 27000000); assert.ok(c.passed, 'upload ' + (i + 1)); open.push(c.res); }
    // 11 x 27 MB in flight: the 12th would pass 300 MB of encrypted bytes.
    const c12 = call('203.0.113.50', 27000000); assert.ok(!c12.passed); assert.strictEqual(c12.res.statusCode, 429);
    for (const r of open) r.emit('finish');
    // Restricted for exactly 24 hours, then forgotten.
    now.t += 86400000 - 1000; assert.ok(!call('203.0.113.50', 1000).passed);
    now.t += 2000; assert.ok(call('203.0.113.50', 1000).passed, 'expired: the address starts afresh');
    // Concurrency: 12 started at once, none finished: the 13th is refused.
    const many = []; for (let i = 0; i < 12; i++) many.push(call('203.0.113.51', 1000));
    assert.ok(many.every((c) => c.passed)); assert.ok(!call('203.0.113.51', 1000).passed);
  } finally { g.stop(); }
});

test('bounded memory and key rotation: fingerprints only, keys replaced every 24 hours and erased after 48', () => {
  const now = {t: Date.UTC(2026, 11, 15, 10)};
  const config = {deployment: 'test', maximum_file_size: 27267528, access: {enabled: false}, lifecycle: {max_retention_seconds: 259200}};
  const g = require('./free-guard').create(config, {now: () => now.t});
  const EventEmitter = require('events');
  const call = (ip) => { const res = Object.assign(new EventEmitter(), {statusCode: 200, setHeader() {}, status(c) { this.statusCode = c; return this; }, json() { return this; }}); let ok = false; g.middleware({ip, headers: {'content-length': '1000'}, socket: {}}, res, () => { ok = true; }); res.emit('finish'); return ok; };
  try {
    for (let i = 0; i < 12; i++) assert.ok(call('203.0.113.60'));
    assert.ok(!call('203.0.113.60'));
    for (const k of g._entries.keys()) assert.match(k, /^[A-Za-z0-9_-]{22}$/, 'a keyed fingerprint, never the address');
    now.t += 25 * 3600000;   // after the key rotation and the block's end: the old counts no longer apply
    assert.ok(call('203.0.113.60'));
    now.t += 2 * 86400000; g.sweep(); assert.ok(call('203.0.113.61')); g.sweep();
    assert.ok(g.size() <= 2);
  } finally { g.stop(); }
});
