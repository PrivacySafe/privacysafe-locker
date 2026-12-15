/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Segmented upload sessions (D55): segments must arrive in order and add up to the declared
// size; anything else ends the session, leaves nothing behind, and publishes nothing.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { create_app, init_defaults } = require('./server.js');
const ns = require('./identifier-namespace');

function payload() { const h = Buffer.alloc(24); h.write('PLK3', 0); h.writeUInt32BE(1048576, 4); h.writeUInt32BE(4112, 8); h.writeUInt32BE(1, 20); return Buffer.concat([h, Buffer.alloc(4112), Buffer.alloc(262144), Buffer.alloc(16)]); }
function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-session-'));
  const config = {
    delete_key: 'a'.repeat(64), maximum_file_size: 1000000,
    path: { store: path.join(dir, 'store'), client: path.join(__dirname, '..', 'client') },
    access: { enabled: false }, short_links: { enabled: false }
  };
  init_defaults(config);
  for (const d of [config.path.store, config.path.temp, config.path.reservations]) fs.mkdirSync(d, { recursive: true });
  return config;
}
function body(config, tail) {
  const boundary = 'LockerSegment' + Math.random().toString(16).slice(2);
  const ident = ns.issue(config).namespace + (tail || 'AAAAAAAAAAAAAAAAAAAAAA');
  const b = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="ident"\r\n\r\n${ident}\r\n`),
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="blob"\r\nContent-Type: application/octet-stream\r\n\r\n`),
    payload(), Buffer.from(`\r\n--${boundary}--\r\n`)]);
  return { type: 'multipart/form-data; boundary=' + boundary, b };
}
function call(port, p, headers, data) {
  return new Promise((resolve, reject) => {
    const h = Object.assign({ 'Content-Length': data ? data.length : 0 }, headers);
    if (data) h['Content-Type'] = 'application/octet-stream';
    const req = http.request({ port, method: 'POST', path: p, headers: h }, (res) => {
      let d = ''; res.on('data', (c) => d += c);
      res.on('end', () => { let j = null; try { j = JSON.parse(d); } catch (e) { /* empty */ } resolve({ status: res.statusCode, json: j, cache: res.headers['cache-control'] }); });
    });
    req.on('error', reject); req.end(data);
  });
}
const begin = (port, x) => call(port, '/up/begin', { 'X-Locker-Upload-Length': String(x.b.length), 'X-Locker-Upload-Type': x.type });
const seg = (port, s, off, chunk) => call(port, '/up/segment', { 'X-Locker-Upload-Session': s, 'X-Locker-Upload-Offset': String(off) }, chunk);
const fin = (port, s) => call(port, '/up/finish', { 'X-Locker-Upload-Session': s });
const temps = (config) => fs.readdirSync(config.path.temp);
async function serve(f) {
  const config = setup(); const server = create_app(config).listen(0);
  try { await f(server.address().port, config); } finally { server.close(); }
}
const settle = () => new Promise((r) => setTimeout(r, 150));

test('a session in order publishes the Locker, like one request', () => serve(async (port, config) => {
  const x = body(config); const st = await begin(port, x);
  assert.strictEqual(st.status, 200); assert.match(st.json.session, /^[A-Za-z0-9_-]{43}$/); assert.strictEqual(st.cache, 'no-store');
  const third = Math.ceil(x.b.length / 3);
  for (let off = 0; off < x.b.length; off += third) assert.strictEqual((await seg(port, st.json.session, off, x.b.subarray(off, off + third))).status, 204);
  const done = await fin(port, st.json.session);
  assert.strictEqual(done.status, 200, JSON.stringify(done.json)); assert.match(done.json.delkey, /^[0-9a-f]{64}$/);
  assert.strictEqual((await fin(port, st.json.session)).status, 404, 'a finished session is gone');
}));

test('segments out of order end the session and leave nothing behind', () => serve(async (port, config) => {
  const x = body(config, 'BBBBBBBBBBBBBBBBBBBBBB'); const st = await begin(port, x);
  assert.strictEqual((await seg(port, st.json.session, 0, x.b.subarray(0, 1000))).status, 204);
  assert.strictEqual((await seg(port, st.json.session, 5000, x.b.subarray(5000, 6000))).status, 409);
  assert.strictEqual((await seg(port, st.json.session, 1000, x.b.subarray(1000, 2000))).status, 404);
  await settle(); assert.deepStrictEqual(temps(config), []);
}));

test('more bytes than declared are refused', () => serve(async (port, config) => {
  const x = body(config, 'CCCCCCCCCCCCCCCCCCCCCC'); const st = await begin(port, x);
  const r = await seg(port, st.json.session, 0, Buffer.concat([x.b, Buffer.alloc(10)]));
  assert.strictEqual(r.status, 413); await settle(); assert.deepStrictEqual(temps(config), []);
}));

test('finishing an incomplete session is refused and publishes nothing', () => serve(async (port, config) => {
  const x = body(config, 'DDDDDDDDDDDDDDDDDDDDDD'); const st = await begin(port, x);
  await seg(port, st.json.session, 0, x.b.subarray(0, x.b.length - 1));
  assert.strictEqual((await fin(port, st.json.session)).status, 409);
  await settle(); assert.deepStrictEqual(temps(config), []);
  assert.deepStrictEqual(fs.readdirSync(config.path.store).filter((f) => !fs.statSync(path.join(config.path.store, f)).isDirectory()), []);
}));

test('abort ends the session; unknown or missing sessions are refused', () => serve(async (port, config) => {
  const x = body(config, 'EEEEEEEEEEEEEEEEEEEEEE'); const st = await begin(port, x);
  await seg(port, st.json.session, 0, x.b.subarray(0, 1000));
  assert.strictEqual((await call(port, '/up/abort', { 'X-Locker-Upload-Session': st.json.session })).status, 204);
  assert.strictEqual((await seg(port, st.json.session, 1000, x.b.subarray(1000, 2000))).status, 404);
  assert.strictEqual((await fin(port, 'x'.repeat(43))).status, 404);
  assert.strictEqual((await call(port, '/up/segment', {}, Buffer.alloc(5))).status, 404);
  await settle(); assert.deepStrictEqual(temps(config), []);
}));

test('begin requires a declared size and a multipart type', () => serve(async (port, config) => {
  assert.strictEqual((await call(port, '/up/begin', { 'X-Locker-Upload-Type': 'multipart/form-data; boundary=abc' })).status, 411);
  assert.strictEqual((await call(port, '/up/begin', { 'X-Locker-Upload-Length': '0', 'X-Locker-Upload-Type': 'multipart/form-data; boundary=abc' })).status, 411);
  assert.strictEqual((await call(port, '/up/begin', { 'X-Locker-Upload-Length': '100', 'X-Locker-Upload-Type': 'text/plain' })).status, 400);
  assert.strictEqual((await call(port, '/up/begin', { 'X-Locker-Upload-Length': '100', 'X-Locker-Upload-Type': 'multipart/form-data; boundary=a b' })).status, 400);
}));

test('a declared size over the limit is refused at begin', () => serve(async (port, config) => {
  const r = await call(port, '/up/begin', { 'X-Locker-Upload-Length': String(config.maximum_file_size * 4), 'X-Locker-Upload-Type': 'multipart/form-data; boundary=abc' });
  assert.strictEqual(r.status, 413, JSON.stringify(r.json)); await settle(); assert.deepStrictEqual(temps(config), []);
}));
