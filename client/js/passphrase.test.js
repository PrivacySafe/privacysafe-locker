/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Per-Locker passphrase, run against the real encryption worker code with Web Crypto:
 * the public ID ignores the passphrase, the link alone doesn't open a passphrase Locker
 * (and says so), a wrong passphrase is reported as such, typing differences don't
 * matter, and Lockers without a passphrase work exactly as before.
 */
'use strict';
const TEST_NAMESPACE='n1-00005000-'+'A'.repeat(22)+'.';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm');

function worker() {
  const out = [];
  const ctx = {crypto: globalThis.crypto, Blob, TextEncoder, TextDecoder, DataView, Uint8Array, Math, JSON, Error, Number, String, Set, Object, Array, Date, Promise, console,
    postMessage: (m) => out.push(m)};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'encryption.js'), 'utf8'), ctx);
  const call = async (msg) => { out.length = 0; await ctx.plkDispatch(msg); return out.filter((m) => m.type !== 'progress').pop(); };
  return {call, ctx};
}
const seed = () => crypto.getRandomValues(new Uint8Array(32));
async function lock(w, text, passphrase) {
  const r = await w.call({action: 'encrypt-v2', namespace:TEST_NAMESPACE, id: 1, file: new Blob([text]), filename: 'note.txt', mime: 'text/plain', seed: seed(), maxPlain: 1e6, passphrase});
  assert.ok(!r.error, r.error);
  return {blob: new Blob([new Uint8Array([80, 83, 70, 0]), r.encrypted]), seed: r.seed, ident: r.ident};
}
const open = (w, l, passphrase) => w.call({action: 'decrypt-v2', id: 2, file: l.blob, seed: l.seed, passphrase});

test('a passphrase Locker opens only with the link and the passphrase; the ID ignores it', async () => {
  const w = worker(), l = await lock(w, 'meet at noon', 'apple river candle stone march yellow');
  assert.match(l.seed, /^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.\+[A-Za-z0-9_-]{43}$/, 'marked so the recipient is asked before downloading');
  const id = await w.call({action: 'ident', id: 3, seed: l.seed});
  assert.strictEqual(id.ident, l.ident, 'public ID comes from the link secret alone');
  assert.match((await open(w, l)).error, /NEEDS_PASSPHRASE/);
  assert.match((await open(w, l, 'apple river candle stone march green')).error, /WRONG_PASSPHRASE/);
  const ok = await open(w, l, 'apple river candle stone march yellow');
  assert.strictEqual(await ok.decrypted.text(), 'meet at noon');
});

test('typing differences do not matter: capitals, spaces, dashes, emoji variation marks', async () => {
  const w = worker(), l = await lock(w, 'x', 'apple river candle stone march yellow');
  for (const typed of ['Apple River Candle Stone March Yellow', 'apple-river-candle-stone-march-yellow', ' apple  river candle\nstone march yellow ', 'APPLERIVERCANDLESTONEMARCHYELLOW'])
    assert.ok(!(await open(w, l, typed)).error, typed);
  const e = await lock(w, 'y', '\u2B50\uFE0F\u{1F98A}\u{1F333}');
  assert.ok(!(await open(w, e, '\u2B50 \u{1F98A} \u{1F333}')).error, 'emoji with or without variation marks and spaces');
});

test('Lockers without a passphrase are unchanged, and a stray passphrase is refused', async () => {
  const w = worker(), l = await lock(w, 'plain');
  assert.strictEqual(await (await open(w, l)).decrypted.text(), 'plain');
  assert.match((await open(w, l, 'anything')).error, /WRONG_PASSPHRASE/);
});

test('scrypt matches the RFC 7914 test vectors and Node at the real cost', async () => {
  const w = worker(), sc = (p, salt, N, r, pp, len) => w.ctx.plkScrypt(new TextEncoder().encode(p), new TextEncoder().encode(salt), N, r, pp, len);
  const hex = (u) => Buffer.from(u).toString('hex');
  assert.strictEqual(hex(await sc('', '', 16, 1, 1, 64)), '77d6576238657b203b19ca42c18a0497f16b4844e3074ae8dfdffa3fede21442fcd0069ded0948f8326a753a0fc81f17e8d3e0fb2e0d3628cf35e20c38d18906');
  assert.strictEqual(hex(await sc('password', 'NaCl', 1024, 8, 16, 64)), 'fdbabe1c9d3472007856e7190d01e9fe7c6ad7cbc8237830e77376634b3731622eaf30d92e22a3886ff109279d9830dac727afb94a83ee6d8360cbdfa2cc0640');
  assert.strictEqual(hex(await sc('pleaseletmein', 'SodiumChloride', 16384, 8, 1, 64)), '7023bdcb3afd7348461c06cd81fd38ebfda8fbba904f8e3ea9b543f6545da1f2d5432955613f0fcf62d49705242a9af9e61e85dc0d651e40dfcf017b45575887');
  const P = vm.runInContext('PLK_SCRYPT', w.ctx);
  assert.deepStrictEqual({N: P.N, r: P.r, p: P.p}, {N: 131072, r: 8, p: 1});
  const mine = await sc('apple river candle stone march yellow', 'per-locker salt', P.N, P.r, P.p, 32);
  const node = require('crypto').scryptSync('apple river candle stone march yellow', 'per-locker salt', 32, {N: P.N, r: P.r, p: P.p, maxmem: 512 * 1024 * 1024});
  assert.strictEqual(hex(mine), node.toString('hex'), 'same as Node at N=131072, r=8 (128 MiB)');
});

test('passphrase only: the link holds no key, and opens only with the passphrase', async () => {
  const w = worker();
  const r = await w.call({action: 'encrypt-v2', namespace:TEST_NAMESPACE, id: 1, file: new Blob(['drop it']), filename: 'n.txt', mime: 'text/plain', seed: crypto.getRandomValues(new Uint8Array(32)), maxPlain: 1e6,
    passphrase: 'sunset copper violin harbor quiet maple orbit lantern', passphraseOnly: true});
  assert.ok(!r.error, r.error);
  assert.match(r.seed, /^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.~[A-Za-z0-9_-]{44}$/, 'a locator and a salt, no key');
  assert.strictEqual(r.ident, TEST_NAMESPACE+r.seed.slice(36, 58), 'the public ID is the random locator');
  const l = {blob: new Blob([new Uint8Array([80, 83, 70, 0]), r.encrypted]), seed: r.seed};
  assert.strictEqual((await w.call({action: 'ident', id: 2, seed: l.seed})).ident, r.ident);
  assert.match((await open(w, l)).error, /NEEDS_PASSPHRASE/);
  assert.match((await open(w, l, 'sunset copper violin harbor quiet maple orbit')).error, /WRONG_PASSPHRASE/);
  assert.strictEqual(await (await open(w, l, 'Sunset-Copper-Violin-Harbor-Quiet-Maple-Orbit-Lantern')).decrypted.text(), 'drop it');
});

test('every passphrase-only Locker has its own salt: the same passphrase never gives the same key', async () => {
  const w = worker(), mk = async () => {
    const r = await w.call({action: 'encrypt-v2', namespace:TEST_NAMESPACE, id: 1, file: new Blob(['x']), filename: 'n.txt', mime: 'text/plain', seed: crypto.getRandomValues(new Uint8Array(32)), maxPlain: 1e6, passphrase: 'same words here for both lockers', passphraseOnly: true});
    return {blob: new Blob([new Uint8Array([80, 83, 70, 0]), r.encrypted]), seed: r.seed};
  };
  const a = await mk(), b = await mk();
  assert.notStrictEqual(a.seed.slice(58), b.seed.slice(58), 'different salts');
  const swapped = {blob: a.blob, seed: a.seed.slice(0, 58) + b.seed.slice(58)};
  assert.match((await open(w, swapped, 'same words here for both lockers')).error, /WRONG_PASSPHRASE/, 'another Locker\u2019s salt does not open it');
  for (const bad of ['~short', '~' + 'A'.repeat(43) + '!', '~' + 'A'.repeat(45)]) assert.ok((await w.call({action: 'ident', id: 4, seed: bad})).error, bad);
});
