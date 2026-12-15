/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Regression test: the client sends its multipart parts (ident and file, plus optional
// expires, views and short). busboy's 'parts' limit trips when the count REACHES it, so a
// limit equal to the real count once rejected every upload with "Too many fields". A real
// upload must succeed; more than seven parts must still be refused.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
function payload() { const h=Buffer.alloc(24);h.write('PLK3',0);h.writeUInt32BE(1048576,4);h.writeUInt32BE(4112,8);h.writeUInt32BE(1,20);return Buffer.concat([h,Buffer.alloc(4112),Buffer.alloc(262144),Buffer.alloc(16)]); }
const { create_app, init_defaults } = require('./server.js');

function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-parts-'));
  const config = {
    delete_key: 'a'.repeat(64), maximum_file_size: 1000000,
    path: { store: path.join(dir, 'store'), client: path.join(__dirname, '..', 'client') },
    access: { enabled: false }, short_links: { enabled: false }
  };
  init_defaults(config);
  for (const d of [config.path.store, config.path.temp, config.path.reservations]) fs.mkdirSync(d, { recursive: true });
  return { config, dir };
}
function post(port, parts) {
  const boundary = 'b' + Math.random().toString(16).slice(2);
  const body = Buffer.concat(parts.map(([name, value, file]) => Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"${file ? '; filename="blob"' : ''}\r\n` +
      (file ? 'Content-Type: application/octet-stream\r\n' : '') + `\r\n`),
    Buffer.from(value), Buffer.from('\r\n')
  ])).concat([Buffer.from(`--${boundary}--\r\n`)]));
  return new Promise((resolve, reject) => {
    const req = http.request({ port, method: 'POST', path: '/up', headers: { 'Content-Type': 'multipart/form-data; boundary=' + boundary, 'Content-Length': body.length } }, (res) => {
      let d = ''; res.on('data', (c) => d += c); res.on('end', () => resolve({ status: res.statusCode, body: d }));
    });
    req.on('error', reject); req.end(body);
  });
}

test('the client\'s parts are accepted; more than seven parts are refused', async () => {
  const { config } = setup();
  const server = create_app(config).listen(0);
  const port = server.address().port;
  try {
    const ok = await post(port, [['ident', require('./identifier-namespace').issue(config).namespace+'AAAAAAAAAAAAAAAAAAAAAA'], ['file', payload(), true]]);
    assert.strictEqual(ok.status, 200, ok.body);
    assert.match(JSON.parse(ok.body).delkey, /^[0-9a-f]{64}$/);
    const extra = await post(port, [['ident', require('./identifier-namespace').issue(config).namespace+'BBBBBBBBBBBBBBBBBBBBBB'], ['a', '1'], ['b', '1'], ['c', '1'], ['d', '1'], ['e', '1'], ['f', '1'], ['file', payload(), true]]);
    assert.strictEqual(extra.status, 400, extra.body);
  } finally { server.close(); }
});
