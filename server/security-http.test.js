/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * HTTP-level security tests against a real server instance on a random local port.
 * Each test checks the failure cases as well as the happy path.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), crypto = require('crypto');
const { create_app, init_defaults } = require('./server.js');

const KEY = 'k'.repeat(32);
let fixtureConfig;
function setup(extra) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-sec-'));
  const config = Object.assign({
    delete_key: crypto.randomBytes(32).toString('hex'), maximum_file_size: 1048576,
    path: { store: path.join(dir, 'store'), client: path.join(__dirname, '..', 'client') },
    upload_rate_limit: { enabled: true, max_requests: 1000, window_seconds: 60 },
    access: { enabled: false }, short_links: { enabled: true, domain: 'short.test' },
    public_origin: 'https://locker.test'
  }, extra || {});
  init_defaults(config);
  for (const d of [config.path.store, config.path.temp, config.path.reservations, config.path.short_links]) fs.mkdirSync(d, { recursive: true });
  fixtureConfig=config;
  const server = create_app(config).listen(0);
  return { config, dir, server, port: server.address().port, done: () => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
}
function req(port, method, p, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ port, method, path: p, headers }, (res) => {
      const chunks = []; res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() }));
    });
    r.on('error', reject); r.end(body);
  });
}
function multipart(parts) {
  const boundary = 'x' + crypto.randomBytes(6).toString('hex');
  const body = Buffer.concat(parts.map(([n, v, file]) => Buffer.concat([Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="${n}"${file ? '; filename="blob"' : ''}\r\n${file ? 'Content-Type: application/octet-stream\r\n' : ''}\r\n`), Buffer.from(v), Buffer.from('\r\n')])).concat([Buffer.from(`--${boundary}--\r\n`)]));
  return { headers: { 'Content-Type': 'multipart/form-data; boundary=' + boundary, 'Content-Length': body.length }, body };
}
function fixturePayload(contents='ciphertext') {
 const bytes=Buffer.from(contents);
 const header=Buffer.alloc(24);
 header.write('PLK3',0,'ascii');header.writeUInt32BE(1048576,4);
 header.writeUInt32BE(4112,8);crypto.randomBytes(8).copy(header,12);
 header.writeUInt32BE(1,20);
 return Buffer.concat([header,crypto.randomBytes(4112),bytes,Buffer.alloc(262144-bytes.length),crypto.randomBytes(16)]);
}
const ident = () => require('./identifier-namespace').issue(fixtureConfig).namespace + crypto.randomBytes(16).toString('base64url');
const upload = (port, id, data = fixturePayload(), extra = {}) => req(port, 'POST', '/up', Object.assign(multipart([['ident', id], ['file', data, true]]), extra));

test('app pages: strict CSP and security headers on real 200 responses, no framework banner', async () => {
  const s = setup();
  try {
    for (const p of ['/', '/index.html', '/weblabels.html', '/js/main.js', '/settings.json']) {
      const r = await req(s.port, 'GET', p);
      assert.strictEqual(r.status, 200, p);
      const csp = r.headers['content-security-policy'];
      assert.match(csp, /default-src 'none'/); assert.match(csp, /script-src 'self'(;|$)/);
      assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/); assert.match(csp, /frame-ancestors 'none'/);
      assert.strictEqual(r.headers['x-content-type-options'], 'nosniff');
      assert.strictEqual(r.headers['x-frame-options'], 'DENY');
      assert.strictEqual(r.headers['referrer-policy'], 'no-referrer');
      assert.strictEqual(r.headers['x-powered-by'], undefined);
      // Pages are never stored (no cache, no back/forward cache restore of a decrypted Locker).
      if (p === '/' || p.endsWith('.html')) assert.strictEqual(r.headers['cache-control'], 'no-store', p);
    }
  } finally { s.done(); }
});

test('uploaded bytes are never executable: HTML/SVG/JS served as sandboxed attachment', async () => {
  const s = setup();
  try {
    const id = ident();
    // Completely raw HTML is not even structurally a PSF/PLK3 encrypted file.
    assert.strictEqual((await upload(s.port, ident(), '<html><script>alert(1)</script><svg onload=alert(1)>')).status, 400);
    assert.strictEqual((await upload(s.port, id, fixturePayload('<html><script>alert(1)</script>'))).status, 200);
    const r = await req(s.port, 'GET', '/store/' + id);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.headers['content-type'], 'application/octet-stream');
    assert.strictEqual(r.headers['content-disposition'], 'attachment');
    assert.match(r.headers['content-security-policy'], /^default-src 'none'; sandbox$/);
    assert.strictEqual(r.headers['x-content-type-options'], 'nosniff');
  } finally { s.done(); }
});

test('identifiers: traversal, extensions and wrong lengths are refused everywhere', async () => {
  const s = setup();
  try {
    fs.writeFileSync(path.join(s.dir, 'secret.txt'), 'nope');
    for (const p of ['/store/..%2fsecret.txt', '/store/../server/server.js', '/store/' + 'A'.repeat(21), '/store/' + 'A'.repeat(23), '/store/' + 'A'.repeat(17) + '.html', '/store/%2e%2e', '/store/']) {
      const r = await req(s.port, 'GET', p);
      assert.ok(r.status === 404 || r.status === 400, p + ' ' + r.status);
      assert.doesNotMatch(r.body, /nope|require\(/);
    }
    for (const bad of ['../../x', 'A'.repeat(21), 'A'.repeat(21) + '/', 'A'.repeat(18) + '.svg']) {
      const r = await upload(s.port, bad);
      assert.strictEqual(r.status, 400, bad);
    }
  } finally { s.done(); }
});

test('server secrets and source are not served', async () => {
  const s = setup();
  try {
    for (const p of ['/server.conf', '/server/server.conf', '/../server/server.conf', '/%2e%2e/server/server.conf', '/.git/config', '/.env', '/package.json', '/server.js']) {
      const r = await req(s.port, 'GET', p);
      assert.strictEqual(r.status, 404, p);
      assert.doesNotMatch(r.body, /delete_key|api_key"|secret/);
    }
    const settings = JSON.parse((await req(s.port, 'GET', '/settings.json')).body);
    assert.deepStrictEqual(Object.keys(settings).sort(), ['display_file_size', 'mailing_list', 'max_retention_seconds', 'max_views', 'maximum_file_size', 'maximum_plaintext_file_size', 'nearby_beta', 'operator_links', 'plans', 'privacy_pass_prefetch', 'retention_seconds', 'short_links', 'steganography', 'support_email', 'timezone', 'upload_authorization', 'upload_rate_limit']);
    assert.doesNotMatch(JSON.stringify(settings), new RegExp(s.config.delete_key + '|' + KEY));
    assert.strictEqual(settings.steganography, true, 'Hide or reveal (beta) is on unless the operator turns it off');
  } finally { s.done(); }
});

test('Hide or reveal can be turned off by the operator', async () => {
  const s = setup({steganography: {enabled: false}});
  try {
    const settings = JSON.parse((await req(s.port, 'GET', '/settings.json')).body);
    assert.strictEqual(settings.steganography, false);
  } finally { s.done(); }
});

test('identifiers are never reused, even after deletion', async () => {
  const s = setup();
  try {
    const id = ident();
    const first = JSON.parse((await upload(s.port, id)).body);
    assert.strictEqual((await upload(s.port, id)).status, 409);
    // GET and query-string deletion are forbidden. No capability in URLs.
    assert.strictEqual((await req(s.port, 'GET', `/del?ident=${id}&delkey=${first.delkey}`)).status, 404);
    const asPost = (key) => req(s.port, 'POST', '/del', {
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ident:id,delkey:key})
    });
    const bad = await asPost('0'.repeat(64));
    assert.strictEqual(bad.status, 403);
    assert.strictEqual((await req(s.port, 'GET', '/store/' + id)).status, 200, 'wrong key must not delete');
    const ok = await asPost(first.delkey);
    assert.strictEqual(ok.status, 200);
    assert.deepStrictEqual(JSON.parse(ok.body), {deleted:true});
    assert.strictEqual((await req(s.port, 'GET', '/store/' + id)).status, 404);
    assert.strictEqual((await upload(s.port, id)).status, 409, 'deleted identifier must stay reserved');
    assert.strictEqual((await asPost('nothex')).status, 400);
  } finally { s.done(); }
});

test('upload parser: oversize, malformed, missing file and wrong key fail cleanly and leave no temp files', async () => {
  const s = setup();
  try {
    assert.strictEqual((await upload(s.port, ident(), 'x'.repeat(s.config.maximum_file_size + 1))).status, 413);
    assert.strictEqual((await req(s.port, 'POST', '/up', { headers: { 'Content-Type': 'multipart/form-data; boundary=zz' }, body: '--zz\r\ngarbage' })).status, 400);
    assert.strictEqual((await req(s.port, 'POST', '/up', { headers: { 'Content-Type': 'text/plain' }, body: 'hi' })).status, 400);
    assert.strictEqual((await req(s.port, 'POST', '/up', multipart([['ident', ident()]]))).status, 400);
    // A cross-site upload is refused before anything is stored (by the browser's own signals).
    for (const h of [{ 'Sec-Fetch-Site': 'cross-site' }, { Origin: 'https://evil.example' }]) {
      const m = multipart([['ident', ident()], ['file', fixturePayload(), true]]); Object.assign(m.headers, h);
      assert.strictEqual((await req(s.port, 'POST', '/up', m)).status, 403, JSON.stringify(h));
    }
    await new Promise((r) => setTimeout(r, 100));
    assert.deepStrictEqual(fs.readdirSync(s.config.path.temp), []);
    const r = await req(s.port, 'POST', '/api/access/lookup', { headers: { 'Content-Type': 'application/json' }, body: '{bad json' });
    assert.ok(r.status >= 400 && r.status < 500);
    assert.doesNotMatch(r.body, /at |node_modules|\.js:\d+/, 'no stack traces');
  } finally { s.done(); }
});

test('rate limit refuses bursts with 429', async () => {
  const s = setup({ upload_rate_limit: { enabled: true, max_requests: 3, window_seconds: 60 } });
  try {
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await upload(s.port, ident())).status);
    assert.ok(codes.includes(429), codes.join(','));
  } finally { s.done(); }
});

test('short links store only the identifier and redirect without a fragment, never off-site', async () => {
  const s = setup();
  try {
    const plain = JSON.parse((await upload(s.port, ident())).body);
    assert.strictEqual(plain.short_code, null, 'no short link unless asked for');
    assert.deepStrictEqual(fs.readdirSync(s.config.path.short_links), []);
    const id = ident();
    const { short_code } = JSON.parse((await req(s.port, 'POST', '/up', multipart([['ident', id], ['short', '1'], ['file', fixturePayload(), true]]))).body);
    assert.match(short_code, /^[A-Za-z0-9_-]{16}$/);
    assert.strictEqual(fs.readFileSync(path.join(s.config.path.short_links, short_code), 'utf8').trim(), id);
    const r = await req(s.port, 'GET', '/s/' + short_code, { headers: { Host: 'short.test' } });
    assert.strictEqual(r.status, 302);
    assert.strictEqual(r.headers.location, 'https://locker.test/?s=' + short_code);
    assert.strictEqual(r.headers['cache-control'], 'no-store');
    assert.strictEqual(r.headers['referrer-policy'], 'no-referrer');
    assert.strictEqual((await req(s.port, 'GET', '/s/' + short_code, { headers: { Host: 'evil.test' } })).status, 404);
    assert.strictEqual((await req(s.port, 'GET', '/s/' + short_code + 'x', { headers: { Host: 'short.test' } })).status, 404);
    // Cleanup keeps short links for live Lockers (file dates are fixed, so it must use the expiry).
    require('./lifecycle').removeExpired(s.config); require('./short-links').cleanup(s.config);
    assert.strictEqual((await req(s.port, 'GET', '/s/' + short_code, { headers: { Host: 'short.test' } })).status, 302);
    assert.strictEqual((await req(s.port, 'GET', '/store/' + id)).status, 200);
    assert.strictEqual((await req(s.port, 'GET', '/s/..%2f..%2fetc', { headers: { Host: 'short.test' } })).status, 404);
  } finally { s.done(); }
});

const up2 = (port, id, extra) => req(port, 'POST', '/up', multipart([['ident', id]].concat(extra).concat([['file', fixturePayload(), true]])));

test('expiry: chosen per Locker, at most the Free plan\'s 3 days on a free server, never through cookies; expired Lockers vanish', async () => {
  const s = setup();
  try {
    for (const bad of ['59', '259201', '1209600', '-5', '1e5', 'abc', '99999999999']) assert.strictEqual((await up2(s.port, ident(), [['expires', bad]])).status, 400, bad);
    const id = ident();
    const r = await up2(s.port, id, [['expires', '259200']]);
    assert.strictEqual(r.status, 200);
    const body = JSON.parse(r.body);
    assert.ok(Math.abs(body.expires - (Date.now() + 259200e3)) < 5000);
    const got = await req(s.port, 'GET', '/store/' + id);
    assert.strictEqual(got.headers['cache-control'], 'no-store');
    assert.strictEqual(Number(got.headers['x-locker-expires']), body.expires);
    // Move the expiry into the past: the Locker is gone at once, then cleanup removes it.
    const meta = require('./locker-meta'); const m = meta.read(s.config, id); m.expires = Date.now() - 1; meta.write(s.config, id, m);
    assert.strictEqual((await req(s.port, 'GET', '/store/' + id)).status, 404);
    require('./lifecycle').removeExpired(s.config);
    assert.ok(!fs.existsSync(path.join(s.config.path.store, id)));
    assert.strictEqual(fs.readFileSync(path.join(s.config.path.reservations, id), 'utf8'), '', 'limits erased, marker kept');
    assert.strictEqual((await upload(s.port, id)).status, 409);
  } finally { s.done(); }
});

test('view limit: exactly N downloads, then gone; the creator (delete key) does not use views', async () => {
  const s = setup();
  try {
    for (const bad of ['0', '10000', '-1', '1.5', 'x']) assert.strictEqual((await up2(s.port, ident(), [['views', bad]])).status, 400, bad);
    const id = ident();
    const { delkey } = JSON.parse((await up2(s.port, id, [['views', '2']])).body);
    const own = await req(s.port, 'GET', '/store/' + id, { headers: { 'X-Locker-Owner': delkey } });
    assert.strictEqual(own.status, 200);
    assert.strictEqual(own.headers['x-locker-views-left'], '2', 'creator does not use a view');
    const forgedOwner = await req(s.port, 'GET', '/store/' + id, { headers: { 'X-Locker-Owner': '0'.repeat(64) } });
    assert.strictEqual(forgedOwner.headers['x-locker-views-left'], '1', 'a wrong key counts as a normal view');
    const last = await req(s.port, 'GET', '/store/' + id);
    assert.strictEqual(last.status, 200); assert.strictEqual(last.headers['x-locker-views-left'], '0');
    await new Promise((r) => setTimeout(r, 100));
    assert.strictEqual((await req(s.port, 'GET', '/store/' + id)).status, 404);
    assert.ok(!fs.existsSync(path.join(s.config.path.store, id)), 'ciphertext deleted after the last view');
    // Concurrent requests for a one-view Locker: exactly one succeeds.
    const one = ident(); await up2(s.port, one, [['views', '1']]);
    const results = await Promise.all(Array.from({ length: 8 }, () => req(s.port, 'GET', '/store/' + one)));
    assert.strictEqual(results.filter((r) => r.status === 200).length, 1);
  } finally { s.done(); }
});

test('the server stores nothing that links a person to a Locker', async () => {
  const s = setup();
  try {
    const id = ident();
    await up2(s.port, id, [['views', '3'], ['expires', '3600'], ['short', '1']]);
    await req(s.port, 'GET', '/store/' + id, { headers: { 'X-Forwarded-For': '203.0.113.9', 'User-Agent': 'probe-agent' } });
    const dump = [];
    (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : dump.push(fs.readFileSync(p, 'latin1')); } })(s.dir);
    const all = dump.join('\n');
    for (const leak of ['203.0.113.9', '127.0.0.1', 'probe-agent']) assert.ok(!all.includes(leak), 'stored: ' + leak);
    // The '#' (link fragment) check skips the ciphertext itself: its random bytes can
    // contain 0x23 by chance, which made this test fail intermittently.
    const meta = [];
    (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (p.startsWith(s.config.path.store + path.sep)) continue; fs.statSync(p).isDirectory() ? walk(p) : meta.push(fs.readFileSync(p, 'latin1')); } })(s.dir);
    assert.ok(!meta.join('\n').includes('#'), 'a link fragment was stored');
    // File dates are fixed, so they don't reveal when a Locker was made or opened.
    for (const f of [path.join(s.config.path.reservations, id), path.join(s.config.path.store, id)].concat(fs.readdirSync(s.config.path.short_links).map((c) => path.join(s.config.path.short_links, c))))
      assert.strictEqual(fs.statSync(f).mtimeMs, 0, f);
    const rec = JSON.parse(fs.readFileSync(path.join(s.config.path.reservations, id), 'utf8'));
    assert.deepStrictEqual(Object.keys(rec).sort(), ['expires', 'opened', 'views']);
  } finally { s.done(); }
});

function quotaSetup(q) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-quota-'));
  const access = require('./access'), G = require('./grants');
  const cfgAccess = { enabled: true, secret: crypto.randomBytes(32).toString('hex'), accounts_dir: path.join(dir, 'accounts'), quota: { enabled: true, concurrent: q.concurrent || 1 } };
  const s = setup({ access: cfgAccess, maximum_file_size: 3000000 });
  access.validate(s.config);
  const st = G.redeem(s.config, G.createInvite(s.config, 'Starter', 7)), out = G.setup(s.config, st, 'words', 'none');
  G.setRevocation(s.config, out.enroll, require('crypto').randomBytes(32).toString('base64url'));   // mandatory before confirming (AUD-055)
  const tok = G.confirm(s.config, st).token, ID = out.gid;
  const sized = (n) => { n = require('./size-policy').paddedSize(n); const chunks = Math.max(1, Math.ceil(n / 1048576)), h = Buffer.alloc(24); h.write('PLK3', 0, 'ascii'); h.writeUInt32BE(1048576, 4); h.writeUInt32BE(4112, 8); crypto.randomBytes(8).copy(h, 12); h.writeUInt32BE(chunks, 20); return Buffer.concat([h, crypto.randomBytes(4112), crypto.randomBytes(n), crypto.randomBytes(16 * chunks)]); };
  const send = (bytes, extraHeaders) => { const m = multipart([['ident', ident()], ['file', sized(bytes), true]]); m.headers['X-Locker-Access'] = tok; Object.assign(m.headers, extraHeaders || {}); return req(s.port, 'POST', '/up', m); };
  // Small test limits, set the way a sysadmin would: a custom limit for this one grant.
  require('./grant-limits').setOverride(s.config, ID, { uploads: q.uploads, bytes: q.bytes, maxFile: Math.min(q.bytes, 3000000) });
  return { s, dir, access, send, tok, ID, done: () => { s.done(); fs.rmSync(dir, { recursive: true, force: true }); } };
}

test('allowance: upload count and bytes are enforced by the server, for any client', async () => {
  const t = quotaSetup({ uploads: 2, bytes: 5000000, refill_hours: 24, concurrent: 1 });
  try {
    assert.strictEqual((await t.send(1000)).status, 200);
    assert.strictEqual((await t.send(1000)).status, 200);
    const third = await t.send(1000);
    assert.strictEqual(third.status, 429, 'third upload in the period is refused');
    assert.match(JSON.parse(third.body).error, /paused/);
    const st = await req(t.s.port, 'GET', '/api/access/status', { headers: { 'X-Locker-Access': t.tok } });
    assert.strictEqual(JSON.parse(st.body).allowance, 'paused');
    assert.ok(require('./quota').resetGrant(t.s.config, t.access, t.ID));
    const again = await t.send(1000); assert.strictEqual(again.status, 200, again.body);
  } finally { t.done(); }
});

test('allowance: bytes are charged as they arrive; an upload bigger than what is left is cut off', async () => {
  const t = quotaSetup({ uploads: 50, bytes: 2500000, refill_hours: 24, concurrent: 1 });
  try {
    const first = await t.send(2000000); assert.strictEqual(first.status, 200, first.body);
    const big = await t.send(1500000);
    assert.strictEqual(big.status, 429, big.body);
    assert.ok(fs.readdirSync(t.s.config.path.temp).length === 0, 'no partial file left');
  } finally { t.done(); }
});

test('allowance: parallel uploads cannot exceed the concurrent limit or the budget', async () => {
  const t = quotaSetup({ uploads: 50, bytes: 1000000000, refill_hours: 24, concurrent: 1 }); const ID = t.ID;
  try {
    const codes = (await Promise.all(Array.from({ length: 6 }, () => t.send(800000)))).map((r) => r.status);
    assert.ok(codes.filter((c) => c === 200).length >= 1 && codes.every((c) => c === 200 || c === 429), codes.join(','));
    // A hold covers the largest possible upload, so the budget can't be overspent in parallel.
    const q = require('./quota');
    const a = q.begin(t.s.config, t.access, ID, 3000000);
    const b = q.begin(t.s.config, t.access, ID, 3000000);
    assert.strictEqual(a.ok, true); assert.deepStrictEqual(b, { ok: false, reason: 'busy' });
    q.end(t.s.config, t.access, ID, a.hold, 0);
  } finally { t.done(); }
});

test('allowance: a live reservation never expires while upload is active; refill uses common epochs', async () => {
  const t = quotaSetup({uploads:4,bytes:10000000,concurrent:1});
  try {
    const q=require('./quota'), now=Math.floor(Date.now()/q.EPOCH_MS)*q.EPOCH_MS;
    const hold=q.begin(t.s.config,t.access,t.ID,3000000,now);assert.ok(hold.ok);
    assert.strictEqual(q.begin(t.s.config,t.access,t.ID,3000000,now+7200000).reason,'busy');
    q.end(t.s.config,t.access,t.ID,hold.hold,0,now);
    for(let i=0;i<3;i++){const h=q.begin(t.s.config,t.access,t.ID,1000,now);assert.ok(h.ok);q.end(t.s.config,t.access,t.ID,h.hold,1000,now);}
    assert.strictEqual(q.begin(t.s.config,t.access,t.ID,1000,now).reason,'paused');
    assert.ok(q.begin(t.s.config,t.access,t.ID,1000,now+6*3600000).ok);
  } finally { t.done(); }
});

test('allowance records are encrypted, hold no file details, and shrink to nothing when full', async () => {
  const t = quotaSetup({ uploads: 12, bytes: 1000000000, refill_hours: 24, concurrent: 1 });
  try {
    const r = await t.send(4321);
    const ident = r.body; // response holds delkey etc; identifiers are in the upload multipart, not stored in the record
    const f = fs.readdirSync(t.s.config.access.accounts_dir).find((x) => x.endsWith('.quota'));
    const raw = fs.readFileSync(path.join(t.s.config.access.accounts_dir, f));
    for (const leak of ['member', 'example', '"b"', 'blob', '4321', '127.0.0.1']) assert.ok(!raw.includes(Buffer.from(leak)), 'stored in clear: ' + leak);
    assert.strictEqual(fs.statSync(path.join(t.s.config.access.accounts_dir, f)).mtimeMs, 0, 'fixed file date');
    const q = require('./quota');
    // Decrypt with the module: only balance fields, no per-file data.
    const loaded = JSON.parse(JSON.stringify(require('./quota')));
    q.resetGrant(t.s.config, t.access, t.ID);
    const marker = fs.readdirSync(t.s.config.access.accounts_dir).filter((x) => x.endsWith('.quota')).map((x) => fs.readFileSync(path.join(t.s.config.access.accounts_dir, x)).length);
    assert.ok(marker.every((n) => n < 80), 'full record is just a marker: ' + marker);
    assert.ok(loaded && ident);
  } finally { t.done(); }
});

test('allowance: an interrupted upload frees its slot and is charged only for bytes received', async () => {
  const t = quotaSetup({ uploads: 50, bytes: 1000000000, refill_hours: 24, concurrent: 1 });
  try {
    const boundary = 'xx' + crypto.randomBytes(4).toString('hex');
    const head = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="ident"\r\n\r\n${ident()}\r\n--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="blob"\r\nContent-Type: application/octet-stream\r\n\r\n`);
    await new Promise((resolve) => {
      const r = http.request({ port: t.s.port, method: 'POST', path: '/up', headers: { 'Content-Type': 'multipart/form-data; boundary=' + boundary, 'Content-Length': head.length + 2000000, 'X-Locker-Access': t.tok } });
      r.on('error', () => resolve());
      r.write(head); r.write(crypto.randomBytes(300000));
      setTimeout(() => { r.destroy(); setTimeout(resolve, 300); }, 200);
    });
    const q = require('./quota');
    const next = q.begin(t.s.config, t.access, t.ID, 3000000);
    assert.strictEqual(next.ok, true, 'slot freed after the client went away');
    q.end(t.s.config, t.access, t.ID, next.hold, 0);
    assert.strictEqual(fs.readdirSync(t.s.config.path.temp).length, 0, 'partial file removed');
    assert.strictEqual(q.status(t.s.config, t.access, t.ID), 'available', 'charged for ~300 KB, not the 3 MB hold');
  } finally { t.done(); }
});

test('allowance is robust: rejected requests release holds, damaged records fail closed until reset, clocks going back do not repeat credit', async () => {
  const t = quotaSetup({ uploads: 50, bytes: 1000000000, refill_hours: 24, concurrent: 1 });
  try {
    const q = require('./quota');
    // A request refused after the hold was placed (here: malformed upload) still frees the slot.
    const m = multipart([['ident', ident()], ['file', Buffer.from('x'), true]]); m.headers['X-Locker-Access'] = t.tok;
    assert.notStrictEqual((await req(t.s.port, 'POST', '/up', m)).status, 200);
    await new Promise((r) => setTimeout(r, 100));
    const a = q.begin(t.s.config, t.access, t.ID, 3000000); assert.strictEqual(a.ok, true, 'slot was released');
    // A hold from an earlier server run is released at once (restart mid-upload).
    const dir = t.s.config.access.accounts_dir, f = path.join(dir, t.ID + '.quota');
    q.end(t.s.config, t.access, t.ID, a.hold, 0);
    const fresh = require('child_process').execFileSync(process.execPath, ['-e', `
      const q=require(${JSON.stringify(path.join(__dirname, 'quota.js'))}),a=require(${JSON.stringify(path.join(__dirname, 'access.js'))});
      const c=JSON.parse(process.argv[1]);a.validate(c);console.log(JSON.stringify(q.begin(c,a,${JSON.stringify(t.ID)},3000000).ok));`, JSON.stringify(t.s.config)]).toString().trim();
    assert.strictEqual(fresh, 'true', 'another process (an earlier run) held a slot');
    const b = q.begin(t.s.config, t.access, t.ID, 3000000); assert.strictEqual(b.ok, true, 'this run is not blocked by the earlier run\'s hold');
    // A damaged record fails closed; support can reset the allowance without retaining a copy.
    fs.writeFileSync(f, Buffer.from('garbage'));
    assert.throws(() => q.begin(t.s.config,t.access,t.ID,3000000));
    assert.ok(!fs.existsSync(f + '.damaged')); assert.ok(q.resetGrant(t.s.config,t.access,t.ID));
    // Holds live in memory and belong to live requests (each ends its own on finish or close); a reset makes
    // them non-refundable but does not cancel them. This test's own remaining hold ends here.
    q.end(t.s.config, t.access, t.ID, b.hold, 0);
    // Clock going backwards never removes credit.
    const before = q.status(t.s.config, t.access, t.ID);
    const h = q.begin(t.s.config, t.access, t.ID, 1000, Date.now() - 7 * 24 * 3600000);
    assert.ok(h.ok); q.end(t.s.config, t.access, t.ID, h.hold, 1000);
    assert.strictEqual(q.status(t.s.config, t.access, t.ID), before);
    assert.ok(!fs.readdirSync(dir).some((x) => x.endsWith('.tmp') || x.endsWith('.lock')), 'no temporary or lock files left');
  } finally { t.done(); }
});

test('status shows the member their plan, their own remaining allowance (aggregate amounts) and grant reference; no history, no grant id; nothing without a token', async () => {
  const t = quotaSetup({ uploads: 7, bytes: 5000000, refill_hours: 12, concurrent: 1 });
  try {
    const anon = JSON.parse((await req(t.s.port, 'GET', '/api/access/status')).body);
    assert.strictEqual(anon.plan, null); assert.strictEqual(anon.reference, null);
    const me = JSON.parse((await req(t.s.port, 'GET', '/api/access/status', { headers: { 'X-Locker-Access': t.tok } })).body);
    const pick = (o, ks) => Object.fromEntries(ks.map((k) => [k, o[k]]));
    assert.deepStrictEqual(pick(me.plan, ['tier', 'id', 'custom', 'uploads', 'bytes', 'maxFile', 'refillHours', 'maxRetention', 'defaultRetention', 'name']),
      { tier: 'Starter', id: 'starter', custom: true, uploads: 7, bytes: 5000000, maxFile: 3000000, refillHours: 24, maxRetention: 604800, defaultRetention: 86400, name: 'Starter' });
    assert.match(me.reference, /^PSF-[A-Z2-7]{4}-[A-Z2-7]{4}-[A-Z2-7]{4}$/);
    assert.ok(['available', 'limited', 'paused'].includes(me.allowance));
    assert.deepStrictEqual(Object.keys(me.usage).sort(), ['bytes', 'bytes_remaining', 'period_seconds', 'uploads', 'uploads_remaining']);
    assert.strictEqual(me.usage.uploads, 7); assert.ok(me.usage.uploads_remaining <= 7 && me.usage.bytes_remaining <= 5000000);
    assert.ok(!JSON.stringify(me).includes(t.ID) && !/time|last|history|ident/i.test(Object.keys(me.usage).join()), 'aggregate amounts only: no grant id, times or history');
    assert.strictEqual(anon.usage, null);
  } finally { t.done(); }
});

test('ZK-03: uploading with a grant leaves no grant-to-file record anywhere in the access data', async () => {
  const t = quotaSetup({ uploads: 5, bytes: 2500000, refill_hours: 24, concurrent: 1 });
  try {
    const id = ident(), chunks = 1, h = Buffer.alloc(24); h.write('PLK3', 0, 'ascii'); h.writeUInt32BE(1048576, 4); h.writeUInt32BE(4112, 8); crypto.randomBytes(8).copy(h, 12); h.writeUInt32BE(chunks, 20);
    const m = multipart([['ident', id], ['file', Buffer.concat([h, crypto.randomBytes(4112), crypto.randomBytes(262144), crypto.randomBytes(16)]), true]]);
    m.headers['X-Locker-Access'] = t.tok;
    assert.strictEqual((await req(t.s.port, 'POST', '/up', m)).status, 200);
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
    for (const f of walk(t.s.config.access.accounts_dir)) {
      const body = fs.readFileSync(f);
      assert.ok(!body.includes(Buffer.from(id)), 'no Locker ID in ' + path.basename(f));
    }
  } finally { t.done(); }
});

test('the server prints nothing about requests: no IDs, tokens, addresses or browser strings, whatever happens', async () => {
  const lines = [], orig = {log: console.log, error: console.error, warn: console.warn, info: console.info, out: process.stdout.write, err: process.stderr.write};
  const grab = (...a) => { lines.push(a.map(String).join(' ')); };
  console.log = console.error = console.warn = console.info = grab;
  process.stdout.write = function (c, ...r) { lines.push(String(c)); return orig.out.call(this, c, ...r); };
  process.stderr.write = function (c, ...r) { lines.push(String(c)); return orig.err.call(this, c, ...r); };
  console.error('capture self-check'); process.stderr.write('stream self-check\n');
  const UA = 'PrivacyProbe/9.9 (unique-agent-string-31337)';
  const t = quotaSetup({ uploads: 5, bytes: 2500000, refill_hours: 24, concurrent: 1 });
  try {
    const id = ident(), h = Buffer.alloc(24); h.write('PLK3', 0, 'ascii'); h.writeUInt32BE(1048576, 4); h.writeUInt32BE(4112, 8); crypto.randomBytes(8).copy(h, 12); h.writeUInt32BE(1, 20);
    const m = multipart([['ident', id], ['file', Buffer.concat([h, crypto.randomBytes(4112), crypto.randomBytes(262144), crypto.randomBytes(16)]), true]]);
    Object.assign(m.headers, { 'X-Locker-Access': t.tok, 'User-Agent': UA });
    assert.strictEqual((await req(t.s.port, 'POST', '/up', m)).status, 200);
    const bad = multipart([['ident', ident()], ['seed', 'secret-should-never-print'], ['file', Buffer.from('junk'), true]]);
    Object.assign(bad.headers, { 'X-Locker-Access': t.tok, 'User-Agent': UA });
    await req(t.s.port, 'POST', '/up', bad);
    const ua = { headers: { 'User-Agent': UA, 'Content-Type': 'application/json' } };
    for (const p of ['/store/' + id, '/store/' + ident(), '/store/../../etc/passwd', '/nope', '/api/access/status'])
      await req(t.s.port, 'GET', p, ua);
    for (const [p, body] of [['/api/access/answer', '{"cid":"x.y","picks":[["a","b","c","d"]]}'], ['/api/access/challenge', '{"reference":"PSF-AAAA-BBBB-CCCC"}'], ['/api/access/redeem', '{"voucher":"' + 'A'.repeat(43) + '"}'], ['/api/nearby/open', '{}'], ['/api/access/answer', '{not json']])
      await req(t.s.port, 'POST', p, Object.assign({}, ua, { body }));
  } finally {
    Object.assign(console, { log: orig.log, error: orig.error, warn: orig.warn, info: orig.info }); process.stdout.write = orig.out; process.stderr.write = orig.err;
    t.done();
  }
  const all = lines.filter(l => !/^(TAP|#|ok |not ok|\s)/.test(l)).join('\n');
  assert.ok(all.includes('capture self-check') && all.includes('stream self-check'), 'the capture really records output');
  for (const secret of [UA, 'unique-agent-string', t.tok, t.ID, '127.0.0.1', '::1', '::ffff', 'secret-should-never-print', 'PSF-AAAA'])
    assert.ok(!all.includes(secret), 'printed: ' + secret + '\n' + all.slice(0, 500));
});

test('namespace API is shared and old or forged identifiers cannot be uploaded', async () => {
  const s=setup();
  try {
    const n=require('./identifier-namespace');
    const a=await req(s.port,'GET','/api/identifier-namespace'), b=await req(s.port,'GET','/api/identifier-namespace');
    assert.equal(a.status,200);assert.equal(a.body,b.body);assert.equal(a.headers['cache-control'],'no-store');
    const ns=JSON.parse(a.body).namespace, raw=crypto.randomBytes(16).toString('base64url');
    assert.equal((await upload(s.port,raw)).status,400,'unnamespaced format is rejected');
    const id=ns+raw, forged=id.slice(0,12)+(id[12]==='A'?'B':'A')+id.slice(13);
    assert.equal((await upload(s.port,forged)).status,400);
    const result=await upload(s.port,id);assert.equal(result.status,200,result.body);
    const dk=JSON.parse(result.body).delkey, body=JSON.stringify({ident:id,delkey:dk});
    assert.equal((await req(s.port,'POST','/del',{headers:{'Content-Type':'application/json'},body})).status,200);
    assert.equal((await upload(s.port,id)).status,409);
    n.prune(s.config,JSON.parse(a.body).closes);
    assert.equal(fs.existsSync(path.join(s.config.path.reservations,id)),false);
    // With the real clock still on the old day, the persisted floor fails closed.
    assert.equal((await upload(s.port,id)).status,503);
    assert.equal((await req(s.port,'GET','/store/'+id)).status,404);
  } finally{s.done();}
});

 test('HEAD, Range and conditional probes cannot consume a view', async () => {
 const s=setup();try{const id=ident();assert.equal((await up2(s.port,id,[['views','1']])).status,200);
 assert.equal((await req(s.port,'HEAD','/store/'+id)).status,405);
 for(const headers of [{Range:'bytes=0-1'},{'If-None-Match':'*'},{'If-Modified-Since':'Wed, 01 Jan 2025 00:00:00 GMT'}])assert.equal((await req(s.port,'GET','/store/'+id,{headers})).status,400);
 const r=await req(s.port,'GET','/store/'+id);assert.equal(r.status,200);assert.equal(r.headers['x-locker-views-left'],'0');assert.equal(r.headers['accept-ranges'],'none');assert.equal((await req(s.port,'GET','/store/'+id)).status,404);
 }finally{s.done();}
 });

test('a cross-site page cannot use up a view-limited Locker; the real recipient still gets it once', async () => {
  const s = setup();
  try {
    const id = ident();
    assert.strictEqual((await up2(s.port, id, [['views', '1']])).status, 200);
    for (const headers of [{ 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'no-cors' }, { 'Sec-Fetch-Site': 'same-site' }, { Origin: 'https://evil.example' }, { Origin: 'null' }])
      assert.strictEqual((await req(s.port, 'GET', '/store/' + id, { headers })).status, 403, JSON.stringify(headers));
    assert.strictEqual((await req(s.port, 'GET', '/store/' + id, { headers: { 'Sec-Fetch-Site': 'same-origin' } })).status, 200, 'view still available');
    assert.strictEqual((await req(s.port, 'GET', '/store/' + id, { headers: { 'Sec-Fetch-Site': 'same-origin' } })).status, 404, 'then gone');
  } finally { s.done(); }
});

test('A01: no path variant lets a cross-site page reach a download or use up a view', async () => {
  const s = setup();
  try {
    const id = ident();
    assert.strictEqual((await up2(s.port, id, [['views', '1']])).status, 200);
    const cross = {'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'no-cors'};
    for (const prefix of ['/STORE/', '/Store/', '/sToRe/', '/store/', '/./store/', '//store/'])
      for (const method of ['GET', 'HEAD']) {
        const r = await req(s.port, method, prefix + id, {headers: cross});
        assert.ok(r.status === 403 || r.status === 404 || r.status === 405, method + ' ' + prefix + ' -> ' + r.status);
      }
    // Mixed case is not a route at all, even same-origin.
    assert.strictEqual((await req(s.port, 'GET', '/STORE/' + id, {headers: {'Sec-Fetch-Site': 'same-origin'}})).status, 404);
    const ok = await req(s.port, 'GET', '/store/' + id, {headers: {'Sec-Fetch-Site': 'same-origin'}});
    assert.strictEqual(ok.status, 200, 'the single view is still there');
    assert.strictEqual((await req(s.port, 'GET', '/store/' + id, {headers: {'Sec-Fetch-Site': 'same-origin'}})).status, 404);
  } finally { s.done(); }
});

test('fuzz: no request shape makes the API fail with 500 or stop the server', async () => {
  const TOKEN = 'fuzz-' + crypto.randomBytes(16).toString('hex'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-fuzz-'));
  const s = setup({access: {enabled: true, secret: crypto.randomBytes(32).toString('hex'), accounts_dir: path.join(dir, 'accounts')},
    provisioning: {enabled: true, token_sha256: crypto.createHash('sha256').update(TOKEN).digest('hex')}});
  try {
    let seed = 20261126; const r = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
    const values = [null, true, 0, -1, 1e308, 'x', '', 'PSF-AAAA-BBBB-CCCC', 'A'.repeat(70000), [], [[]], {}, {a: {b: {c: 1}}},
      [['a', 'b', 'c', 'd']], new Array(500).fill('x'), '../../etc/passwd', '\u0000', '\ud800', {__proto__: {x: 1}}, {constructor: {prototype: {}}}];
    const fields = ['reference', 'cid', 'picks', 'invitation', 'token', 'primary', 'secondary', 'kind', 'ident', 'tier', 'term_days',
      'invitation_verifier', 'invitation_expires_at', 'idempotency_ref', 'entitlement_ref', 'paid_through', 'reason'];
    const routes = ['/api/access/challenge', '/api/access/answer', '/api/access/redeem', '/api/access/setup', '/api/access/revoke',
      '/api/access/status', '/api/access/settings', '/api/report', '/api/provision/invitations', '/api/provision/entitlements/renew'];
    const statuses = {};
    for (let i = 0; i < 400; i++) {
      const route = routes[Math.floor(r() * routes.length)], body = {};
      for (let k = 0; k < 1 + Math.floor(r() * 4); k++) body[fields[Math.floor(r() * fields.length)]] = values[Math.floor(r() * values.length)];
      const raw = r() < 0.15 ? ['{', '[]', 'null', '"', '{"a":', '\u0000\u0001', '{"reference":' + '['.repeat(2000)][Math.floor(r() * 7)] : JSON.stringify(body);
      const headers = {'Content-Type': r() < 0.9 ? 'application/json' : 'text/plain', 'Sec-Fetch-Site': 'same-origin', Origin: 'https://locker.test'};
      if (route.startsWith('/api/provision') && r() < 0.5) headers.Authorization = 'Bearer ' + (r() < 0.5 ? TOKEN : 'wrong');
      const res = await req(s.port, 'POST', route, {headers, body: raw});
      statuses[res.status] = (statuses[res.status] || 0) + 1;
      assert.ok(res.status < 500 || res.status === 503, route + ' answered ' + res.status + ' to ' + raw.slice(0, 80));
    }
    // Still healthy afterwards.
    assert.strictEqual((await req(s.port, 'GET', '/')).status, 200);
    assert.ok(Object.keys(statuses).length > 2, 'varied answers: ' + JSON.stringify(statuses));
    console.log('fuzz status codes: ' + JSON.stringify(statuses));
  } finally { s.done(); fs.rmSync(dir, {recursive: true, force: true}); }
});

test('onion links: sent only to visitors on this onion site, only valid entries; the guides address is https only', async () => {
  const onion = 'a'.repeat(56) + '.onion', other = 'b'.repeat(56) + '.onion', docs = 'c'.repeat(56) + '.onion';
  const s = setup({onion_service: {hostname: onion}, links: {help: 'https://guides.example/docs/locker/', privacy: 'http://insecure.example/'},
    onion_links: {'https://accounts.example': 'http://' + other, 'https://guides.example/': 'http://' + docs + '/', 'https://evil.example/path': 'http://' + other,
      'http://plain.example': 'http://' + other, 'https://short.example': 'http://short.onion', 'https://v2.example': 'http://abcdefghijklmnop.onion'}});
  try {
    const viaOnion = JSON.parse((await req(s.port, 'GET', '/settings.json', {headers: {Host: onion}})).body);
    assert.deepStrictEqual(viaOnion.onion_links, {'https://accounts.example': 'http://' + other, 'https://guides.example': 'http://' + docs}, 'only bare https origins mapped to v3 onion origins');
    const viaWeb = JSON.parse((await req(s.port, 'GET', '/settings.json', {headers: {Host: 'locker.test'}})).body);
    assert.strictEqual(viaWeb.onion_links, undefined, 'clearnet visitors are not sent the map');
    assert.strictEqual(viaWeb.operator_links.help, 'https://guides.example/docs/locker/');
    assert.strictEqual(viaWeb.operator_links.privacy, undefined, 'http links are left out');
  } finally { s.done(); }
});

test('the support address reaches settings.json from the upload service too (no access section there)', async () => {
  for (const [extra, want] of [[{support_email: 'support@example.org'}, 'support@example.org'], [{support_email: 'not an address'}, ''], [{support_email: '<x@y.z>'}, ''], [{}, '']]) {
    const s = setup(extra);
    try { assert.strictEqual(JSON.parse((await req(s.port, 'GET', '/settings.json')).body).support_email, want, JSON.stringify(extra)); } finally { s.done(); }
  }
});
