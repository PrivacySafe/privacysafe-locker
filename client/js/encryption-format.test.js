/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Runs the real encryption worker (encryption.js) in Node's Web Crypto and checks the
 * properties the PLK3 format relies on.
 */
'use strict';
const TEST_NAMESPACE='n1-00005000-'+'A'.repeat(22)+'.';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
function worker() {
  const out = [];
  const ctx = { crypto: globalThis.crypto, Blob, TextEncoder, TextDecoder, DataView, Uint8Array, Set, JSON, Math, Number, String, Object, Error, Date, Promise,
    postMessage: (m) => out.push(m) };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'encryption.js'), 'utf8'), ctx);
  const call = async (msg) => { out.length = 0; await ctx.plkDispatch(msg); return out.filter((m) => m.type !== 'progress').pop(); };
  return call;
}
const seed = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
async function encrypt(call, name, bytes, s = seed()) {
  const r = await call({ action: 'encrypt-v2', namespace:TEST_NAMESPACE, id: 1, seed: s, filename: name, mime: 'text/plain', maxPlain: 101000000, maxCipher: 109057704, file: new Blob([bytes]) });
  assert.ok(r && r.encrypted, r && r.error);
  const body = Buffer.from(await r.encrypted.arrayBuffer());
  return { s:r.seed, r, file: new Blob([Buffer.from('PSF\0'), body]), body };
}
test('round trip, and the header no longer reveals the file name length', async () => {
  const call = worker();
  const lens = new Set();
  for (const name of ['a.txt', 'a-much-longer-holiday-photo-name-from-2026.txt', 'x'.repeat(150) + '.txt']) {
    const { s, file, body } = await encrypt(call, name, Buffer.from('hello locker'));
    lens.add(body.readUInt32BE(8));
    const d = await call({ action: 'decrypt-v2', id: 2, seed: s, file });
    assert.ok(d.decrypted, d.error); assert.strictEqual(Buffer.from(await d.decrypted.arrayBuffer()).toString(), 'hello locker');
    assert.strictEqual(d.header.name, name);
  }
  assert.deepStrictEqual([...lens], [4096 + 16], 'all three names fit the same padded size');
});
test('a wrong key, a flipped bit, a swapped or dropped chunk all fail', async () => {
  const call = worker();
  const data = Buffer.alloc(2 * 1048576 + 10, 7);
  const { s, body } = await encrypt(call, 'big.bin', data);
  const dec = async (b, k = s) => call({ action: 'decrypt-v2', id: 3, seed: k, file: new Blob([Buffer.from('PSF\0'), b]) });
  assert.ok((await dec(body)).decrypted);
  assert.ok((await dec(body, TEST_NAMESPACE+seed())).error, 'wrong key');
  const flip = Buffer.from(body); flip[flip.length - 100] ^= 1; assert.ok((await dec(flip)).error, 'flipped bit');
  const metaLen = body.readUInt32BE(8), start = 24 + metaLen, C = 1048576 + 16;
  const swapped = Buffer.concat([body.subarray(0, start), body.subarray(start + C, start + 2 * C), body.subarray(start, start + C), body.subarray(start + 2 * C)]);
  assert.ok((await dec(swapped)).error, 'swapped chunks');
  assert.ok((await dec(body.subarray(0, body.length - 30))).error, 'truncated');
  const hdr = Buffer.from(body); hdr.writeUInt32BE(2, 20); assert.ok((await dec(hdr)).error, 'edited chunk count');
});
test('the public identifier is derived separately from the key and differs per file', async () => {
  const call = worker();
  const name = 'quarterly-board-minutes-confidential.txt';
  const a = await encrypt(call, name, Buffer.from('x')), b = await encrypt(call, name, Buffer.from('x'));
  assert.notStrictEqual(a.r.ident, b.r.ident);
  assert.match(a.r.ident, /^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22}$/);
  assert.ok(!a.body.includes(Buffer.from(a.s)), 'secret not in the file');
  assert.ok(!a.body.includes(Buffer.from(name)), 'file name not in the clear');
  assert.ok(!a.body.includes(Buffer.from(a.r.ident)), 'identifier not in the file');
});

test('size padding: the stored size reveals only a size step, never the exact size', async () => {
  const call = worker();
  const sizes = {};
  for (const n of [0, 1, 1000, 60000, 65536, 262144]) sizes[n] = (await encrypt(call, 'f', Buffer.alloc(n, 1))).body.length;
  assert.strictEqual(new Set(Object.values(sizes)).size, 1, 'everything up to 256 KiB is stored at one size');
  const a = (await encrypt(call, 'f', Buffer.alloc(3000000, 1))).body.length, b = (await encrypt(call, 'f', Buffer.alloc(3010000, 2))).body.length;
  assert.strictEqual(a, b, 'nearby sizes land on the same step');
  for (const n of [70000, 1048576, 1048577, 3000000, 5555555]) {
    const { s, file, body } = await encrypt(call, 'f', Buffer.alloc(n, 9));
    assert.ok(body.length <= Math.max(262144, n * 1.125) + 8000, n + ' overhead too large: ' + body.length);
    const d = await call({ action: 'decrypt-v2', id: 9, seed: s, file });
    assert.strictEqual(d.decrypted.size, n, 'exact size back after decryption');
    assert.strictEqual(d.header.size, n);
  }
});
test('padding never pushes a file past the server ceiling', async () => {
  const call = worker();
  const n = 3 * 1048576 + 5;
  const r = await call({ action: 'encrypt-v2', namespace:TEST_NAMESPACE, id: 5, seed: seed(), filename: 'x', mime: 'x', maxPlain: n, maxCipher: n + 8192, file: new Blob([Buffer.alloc(n)]) });
  assert.match(r.error, /Padded file exceeds/); assert.ok(!r.encrypted);
});
