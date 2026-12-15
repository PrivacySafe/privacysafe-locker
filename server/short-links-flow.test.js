/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * Zero-knowledge short links through the real routes: what is stored, resolution that never
 * uses up an open, deletion with the Locker (deletion, last open, expiry, crash leftovers),
 * malformed fields, and the browser's lookup derivation pinned against Node's own HKDF. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http'), crypto = require('node:crypto'), vm = require('node:vm');
const {create_app, init_defaults} = require('./server');
const meta = require('./locker-meta'), lifecycle = require('./lifecycle'), shortLinks = require('./short-links');

function multipart(parts) {
  const boundary = 'proof' + crypto.randomBytes(6).toString('hex');
  const body = Buffer.concat([...parts.map(([n, v, file]) => Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${n}"${file ? '; filename="encrypted.psf"' : ''}\r\n${file ? 'Content-Type: application/octet-stream\r\n' : ''}\r\n`), Buffer.from(v), Buffer.from('\r\n')])), Buffer.from(`--${boundary}--\r\n`)]);
  return {headers: {'Content-Type': 'multipart/form-data; boundary=' + boundary, 'Content-Length': body.length}, body};
}
function envelope() {
  const hdr = Buffer.alloc(24); hdr.write('PLK3', 0, 'ascii'); hdr.writeUInt32BE(1048576, 4); hdr.writeUInt32BE(4112, 8);
  crypto.randomBytes(8).copy(hdr, 12); hdr.writeUInt32BE(1, 20);
  return Buffer.concat([hdr, crypto.randomBytes(4112), crypto.randomBytes(262144), crypto.randomBytes(16)]);
}
function request(port, method, p, opts) {
  opts = opts || {};
  return new Promise((resolve, reject) => {
    const r = http.request({port, method, path: p, headers: opts.headers || {}}, res => {
      const chunks = []; res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('latin1')}));
    }); r.on('error', reject); r.end(opts.body);
  });
}
function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-short-'));
  const config = {delete_key: crypto.randomBytes(32).toString('hex'), maximum_file_size: 1048576,
    path: {store: path.join(dir, 'store'), client: path.join(__dirname, '..', 'client')},
    access: {enabled: false}, public_origin: 'https://locker.example.test', short_links: {enabled: true, domain: 'locker.example.test'},
    upload_rate_limit: {enabled: true, max_requests: 1000, window_seconds: 60}};
  init_defaults(config);
  for (const d of [config.path.store, config.path.temp, config.path.reservations, config.path.short_links]) fs.mkdirSync(d, {recursive: true});
  const server = create_app(config).listen(0);
  const port = server.address().port;
  const ident = () => require('./identifier-namespace').issue(config).namespace + crypto.randomBytes(16).toString('base64url');
  const upload = (fields) => request(port, 'POST', '/up', multipart(fields));
  const listing = () => fs.readdirSync(config.path.short_links).sort();
  return {dir, config, port, ident, upload, listing, done: () => { server.close(); fs.rmSync(dir, {recursive: true, force: true}); }};
}
const L = () => crypto.randomBytes(16).toString('base64url');

test('upload with a short link stores only the Locker ID under a code and a lookup value', async () => {
  const s = setup(); try {
    const id = s.ident(), lookup = L();
    const r = await s.upload([['ident', id], ['short', '1'], ['short_lookup', lookup], ['file', envelope(), true]]);
    assert.equal(r.status, 200, r.body);
    const out = JSON.parse(r.body);
    assert.match(out.short_code, /^[A-Za-z0-9_-]{16}$/); assert.equal(out.short_lookup, true);
    assert.deepEqual(s.listing(), [out.short_code, lookup, id].sort());
    for (const name of [out.short_code, lookup]) assert.equal(fs.readFileSync(path.join(s.config.path.short_links, name), 'utf8'), id + '\n');
    assert.deepEqual(fs.readFileSync(path.join(s.config.path.short_links, id), 'utf8').trim().split('\n').sort(), [out.short_code, lookup].sort());
    for (const name of s.listing()) assert.equal(fs.statSync(path.join(s.config.path.short_links, name)).mtimeMs, 0, 'no modification time kept');
    // Resolution: both forms give the Locker's ID; nothing else, nothing cached.
    for (const key of [out.short_code, lookup]) {
      const g = await request(s.port, 'GET', '/api/short/' + key);
      assert.equal(g.status, 200); assert.deepEqual(JSON.parse(g.body), {ident: id});
      assert.equal(g.headers['cache-control'], 'no-store'); assert.equal(g.headers['referrer-policy'], 'no-referrer');
    }
    // Keyless links still redirect on the same origin, with no fragment; lookups are never paths.
    const red = await request(s.port, 'GET', '/s/' + out.short_code, {headers: {Host: 'locker.example.test'}});
    assert.equal(red.status, 302); assert.equal(red.headers.location, '/?s=' + out.short_code);
    assert.equal((await request(s.port, 'GET', '/s/' + lookup, {headers: {Host: 'locker.example.test'}})).status, 404);
    // Refusals are never cached or passed on as a referrer either (unknown code, other host).
    for (const [p, host] of [['/s/AAAAAAAAAAAAAAAA', 'locker.example.test'], ['/s/' + out.short_code, 'elsewhere.example'], ['/api/short/' + L(), 'locker.example.test']]) {
      const r = await request(s.port, 'GET', p, {headers: {Host: host}});
      assert.equal(r.status, 404); assert.equal(r.headers['cache-control'], 'no-store', p); assert.equal(r.headers['referrer-policy'], 'no-referrer', p);
    }
    assert.equal((await request(s.port, 'GET', '/api/short/' + L())).status, 404, 'unknown lookup');
    assert.equal((await request(s.port, 'GET', '/api/short/..%2F..%2Fpasswd')).status, 404);
  } finally { s.done(); }
});

test('resolution never uses up an open; the last open deletes the short-link records at once', async () => {
  const s = setup(); try {
    const id = s.ident(), lookup = L();
    const out = JSON.parse((await s.upload([['ident', id], ['views', '1'], ['short', '1'], ['short_lookup', lookup], ['file', envelope(), true]])).body);
    for (let i = 0; i < 5; i++) assert.equal((await request(s.port, 'GET', '/api/short/' + lookup)).status, 200);
    assert.equal(meta.read(s.config, id).opened, 0, 'resolving five times used no open');
    const dl = await request(s.port, 'GET', '/store/' + id);
    assert.equal(dl.status, 200);
    assert.deepEqual(s.listing(), [], 'records deleted with the Locker after its last open');
    for (const key of [out.short_code, lookup]) assert.equal((await request(s.port, 'GET', '/api/short/' + key)).status, 404);
  } finally { s.done(); }
});

test('deleting a Locker deletes its short-link records at once; expiry too', async () => {
  const s = setup(); try {
    const a = s.ident(), b = s.ident();
    const ra = JSON.parse((await s.upload([['ident', a], ['short', '1'], ['short_lookup', L()], ['file', envelope(), true]])).body);
    await s.upload([['ident', b], ['short', '1'], ['short_lookup', L()], ['file', envelope(), true]]);
    const del = await request(s.port, 'POST', '/del', {headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ident: a, delkey: ra.delkey})});
    assert.equal(del.status, 200, del.body);
    assert.ok(s.listing().every(n => fs.readFileSync(path.join(s.config.path.short_links, n), 'utf8').includes(b) || n === b), 'only the other Locker\'s records remain');
    assert.equal(s.listing().length, 3);
    // Expired: unavailable at once, removed by the expiry sweep.
    const m = meta.read(s.config, b); m.expires = Date.now() - 1000; meta.write(s.config, b, m);
    const code = s.listing().find(n => n.length === 16);
    assert.equal((await request(s.port, 'GET', '/api/short/' + code)).status, 404, 'expired: not resolved');
    lifecycle.removeExpired(s.config);
    assert.deepEqual(s.listing(), []);
  } finally { s.done(); }
});

test('malformed or unasked lookup values are refused before anything is stored; failed uploads leave nothing', async () => {
  const s = setup(); try {
    for (const fields of [[['short_lookup', L()]], [['short', '1'], ['short_lookup', 'short']], [['short', '1'], ['short_lookup', L() + 'x']], [['short', '1'], ['short_lookup', L()], ['short_lookup', L()]]]) {
      const r = await s.upload([['ident', s.ident()], ...fields, ['file', envelope(), true]]);
      assert.equal(r.status, 400, JSON.stringify(fields) + r.body);
    }
    const bad = await s.upload([['ident', s.ident()], ['short', '1'], ['short_lookup', L()], ['file', Buffer.from('not a Locker'), true]]);
    assert.equal(bad.status, 400);
    assert.deepEqual(fs.readdirSync(s.config.path.store), []); assert.deepEqual(s.listing(), []);
  } finally { s.done(); }
});

test('a crash between deleting the ciphertext and its records: the next sweep removes them', async () => {
  const s = setup(); try {
    const id = s.ident();
    await s.upload([['ident', id], ['short', '1'], ['short_lookup', L()], ['file', envelope(), true]]);
    fs.unlinkSync(path.join(s.config.path.store, id));   // then the process stopped
    assert.equal(s.listing().length, 3);
    meta.eraseOrphans(s.config);
    assert.deepEqual(s.listing(), [], 'erased with the orphaned limits');
    // A record with no list (or a list with no Locker) is removed by cleanup.
    fs.writeFileSync(path.join(s.config.path.short_links, L()), id + '\n'); fs.writeFileSync(path.join(s.config.path.short_links, id), 'x\n');
    shortLinks.cleanup(s.config);
    assert.deepEqual(s.listing(), []);
  } finally { s.done(); }
});

// The lookup derivation the browser uses (client/js/encryption.js), pinned to its specification:
// HKDF-SHA-512, salt "PrivacySafe Locker PLK3 short-link lookup", its own label, 128 bits.
async function lookupInBrowserCode(part) {
  const src = fs.readFileSync(path.join(__dirname, '..', 'client/js/encryption.js'), 'utf8');
  const ctx = {Blob, TextEncoder, TextDecoder, Uint8Array, Uint32Array, DataView, ArrayBuffer, JSON, Math, Date, crypto: crypto.webcrypto, postMessage() {}};
  vm.createContext(ctx); vm.runInContext(src, ctx);
  return ctx.plkLookup(part);
}
const b64 = (b) => Buffer.from(b).toString('base64url');
test('the lookup value is an independent, domain-separated HKDF output of the link secret', async () => {
  const secret = crypto.randomBytes(32), part = b64(secret);
  const expect = b64(crypto.hkdfSync('sha512', secret, 'PrivacySafe Locker PLK3 short-link lookup', 'short-link lookup', 16));
  assert.equal(await lookupInBrowserCode(part), expect);
  assert.equal(await lookupInBrowserCode('+' + part), expect, 'the passphrase marker does not change it');
  assert.match(expect, /^[A-Za-z0-9_-]{22}$/);
  // Not the public ID or the key: those use the namespace salt and other labels.
  const ns = 'n1-00005000-' + 'A'.repeat(22) + '.';
  const id = b64(crypto.hkdfSync('sha512', secret, 'PrivacySafe Locker PLK3 key derivation\0' + ns, 'public storage identifier', 16));
  const key = b64(crypto.hkdfSync('sha512', secret, 'PrivacySafe Locker PLK3 key derivation\0' + ns, 'file-encryption AES-256-GCM', 32));
  assert.notEqual(expect, id); assert.ok(!key.startsWith(expect));
  // Passphrase-only links: from the locator and salt, under their own label.
  const loc = crypto.randomBytes(16), salt = crypto.randomBytes(16), pp = '~' + b64(loc) + b64(salt);
  assert.equal(await lookupInBrowserCode(pp), b64(crypto.hkdfSync('sha512', Buffer.concat([loc, salt]), 'PrivacySafe Locker PLK3 short-link lookup', 'short-link lookup, passphrase only', 16)));
  // Noncanonical encodings (the same 256 bits spelled differently, with the unused low bits set)
  // are refused, so one secret has exactly one link.
  const alt = part.slice(0, 42) + 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.indexOf(part[42]) ^ 1)];
  for (const bad of ['', 'n1-00005000-' + part, part.slice(1), part + 'A', '~' + part, alt, '*' + part.slice(1)]) await assert.rejects(lookupInBrowserCode(bad), String(bad));
});

// Tor: on the onion site, short links resolve and redirect on that same origin (never through
// the public internet); the compact link is built on whatever origin the page is on.
function onionAddress() {
  const pub = crypto.randomBytes(32), ver = Buffer.from([3]);
  const sum = crypto.createHash('sha3-256').update(Buffer.concat([Buffer.from('.onion checksum'), pub, ver])).digest().subarray(0, 2);
  const bytes = Buffer.concat([pub, sum, ver]), abc = 'abcdefghijklmnopqrstuvwxyz234567'; let bits = '', out = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  for (let i = 0; i < bits.length; i += 5) out += abc[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];
  return out + '.onion';
}
test('Tor: short links on the onion origin stay on the onion origin', async () => {
  const onion = onionAddress();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-short-onion-'));
  const config = {delete_key: crypto.randomBytes(32).toString('hex'), maximum_file_size: 1048576,
    path: {store: path.join(dir, 'store'), client: path.join(__dirname, '..', 'client')},
    access: {enabled: false}, public_origin: 'https://locker.example.test', onion_service: {hostname: onion}, short_links: {enabled: true, domain: 'locker.example.test'},
    upload_rate_limit: {enabled: true, max_requests: 100, window_seconds: 60}};
  init_defaults(config);
  for (const d of [config.path.store, config.path.temp, config.path.reservations, config.path.short_links]) fs.mkdirSync(d, {recursive: true});
  const server = create_app(config).listen(0), port = server.address().port;
  try {
    const id = require('./identifier-namespace').issue(config).namespace + crypto.randomBytes(16).toString('base64url'), lookup = L();
    const up = await request(port, 'POST', '/up', multipart([['ident', id], ['short', '1'], ['short_lookup', lookup], ['file', envelope(), true]]));
    const out = JSON.parse(up.body);
    const red = await request(port, 'GET', '/s/' + out.short_code, {headers: {Host: onion}});
    assert.equal(red.status, 302); assert.equal(red.headers.location, '/?s=' + out.short_code, 'relative: stays on the onion origin');
    const g = await request(port, 'GET', '/api/short/' + lookup, {headers: {Host: onion}});
    assert.equal(g.status, 200); assert.deepEqual(JSON.parse(g.body), {ident: id});
  } finally { server.close(); fs.rmSync(dir, {recursive: true, force: true}); }
});

test('a short-link domain of its own: /s/CODE on it (and its www name) goes to the Locker site; the site and onion stay relative', async () => {
  const s = setup(); try {
    s.config.short_links = {enabled: true, domain: 'ex.to', www: true};
    s.config.onion_service = {hostname: 'a'.repeat(56) + '.onion'};
    const id = s.ident();
    const out = JSON.parse((await s.upload([['ident', id], ['short', '1'], ['file', envelope(), true]])).body);
    for (const host of ['ex.to', 'www.ex.to']) {
      const r = await request(s.port, 'GET', '/s/' + out.short_code, {headers: {Host: host}});
      assert.equal(r.status, 302); assert.equal(r.headers.location, 'https://locker.example.test/?s=' + out.short_code, host);
      assert.equal(r.headers['cache-control'], 'no-store'); assert.equal(r.headers['referrer-policy'], 'no-referrer');
    }
    for (const host of ['locker.example.test', 'a'.repeat(56) + '.onion']) {
      const r = await request(s.port, 'GET', '/s/' + out.short_code, {headers: {Host: host}});
      assert.equal(r.status, 302); assert.equal(r.headers.location, '/?s=' + out.short_code, host + ': same origin, never the short domain');
    }
    assert.equal((await request(s.port, 'GET', '/s/' + out.short_code, {headers: {Host: 'other.to'}})).status, 404);
    const settings = JSON.parse((await request(s.port, 'GET', '/settings.json', {headers: {Host: 'locker.example.test'}})).body);
    assert.deepEqual(settings.short_links, {domain: 'ex.to'}, 'browsers learn the short domain only');
  } finally { s.done(); }
});
