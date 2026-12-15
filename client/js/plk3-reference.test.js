// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// An independent PLK3 decryptor, written only from docs/CRYPTOGRAPHY.md with Node's own crypto
// (HKDF-SHA-512, AES-256-GCM, scrypt), must open files made by the real encryption worker in all
// three link forms, recover the exact public identifier, and refuse any changed byte. If the
// specification and the code ever disagree, this fails.
'use strict';
const {test} = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const NS = 'n1-00005000-' + 'A'.repeat(22) + '.';

// ---- the real worker ----
function worker() {
  const got = [], ctx = {Blob, TextEncoder, TextDecoder, Uint8Array, DataView, ArrayBuffer, JSON, Math, crypto: crypto.webcrypto, postMessage(o) { got.push(o); }};
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, 'encryption.js'), 'utf8'), ctx);
  return {ctx, got};
}
async function encrypt(w, bytes, opts) {
  w.got.length = 0;
  await w.ctx.plkDispatch(Object.assign({action: 'encrypt-v2', id: 1, file: new Blob([bytes]), filename: 'report.pdf', mime: 'application/pdf', maxPlain: 64 * 1048576, namespace: NS, seed: crypto.randomBytes(32)}, opts));
  const r = w.got.find(x => x.encrypted || x.error); if (r.error) throw Error(r.error);
  return {container: Buffer.from(await r.encrypted.arrayBuffer()), seed: r.seed, ident: r.ident};
}

// ---- the reference, from the specification only ----
const b64 = (b) => Buffer.from(b).toString('base64url'), unb64 = (s) => Buffer.from(s, 'base64url');
const hkdf = (ikm, salt, info, n) => Buffer.from(crypto.hkdfSync('sha512', ikm, salt, Buffer.from(info), n));
const norm = (p) => String(p || '').normalize('NFKC').toLowerCase().replace(/[\s\u200D\uFE0E\uFE0F\-_.,;:'"\u2018\u2019\u201C\u201D]+/g, '');
const scrypt = (pw, salt) => crypto.scryptSync(Buffer.from(pw), salt, 32, {N: 131072, r: 8, p: 1, maxmem: 256 * 1048576});
function keys(link, passphrase) {
  const ns = link.slice(0, NS.length), rest = link.slice(NS.length), salt = Buffer.from('PrivacySafe Locker PLK3 key derivation\0' + ns);
  if (rest[0] === '~') {   // passphrase only: no key in the link
    const locator = unb64(rest.slice(1, 23)), passSalt = unb64(rest.slice(23));
    const s2 = Buffer.concat([Buffer.from('PrivacySafe Locker passphrase-only salt\0' + ns), passSalt, locator]);
    return {key: hkdf(scrypt(norm(passphrase), s2), salt, 'file-encryption AES-256-GCM, passphrase only', 32), ident: ns + b64(locator)};
  }
  const seed = unb64(rest.replace(/^\+/, '')), ident = ns + b64(hkdf(seed, salt, 'public storage identifier', 16));
  if (!passphrase) return {key: hkdf(seed, salt, 'file-encryption AES-256-GCM', 32), ident};
  const stretched = scrypt(norm(passphrase), hkdf(seed, salt, 'passphrase salt', 16));
  return {key: hkdf(Buffer.concat([seed, stretched]), salt, 'file-encryption AES-256-GCM with passphrase', 32), ident};
}
function open(container, key) {
  const h = container.subarray(0, 24);
  assert.equal(h.subarray(0, 4).toString('latin1'), 'PLK3');
  const chunk = h.readUInt32BE(4), metaLen = h.readUInt32BE(8), prefix = h.subarray(12, 20), records = h.readUInt32BE(20);
  const rec = (index, data) => {
    const iv = Buffer.concat([prefix, Buffer.alloc(4)]); iv.writeUInt32BE(index, 8);
    const aad = Buffer.concat([h, Buffer.alloc(4)]); aad.writeUInt32BE(index, 24);
    const d = crypto.createDecipheriv('aes-256-gcm', key, iv); d.setAAD(aad); d.setAuthTag(data.subarray(data.length - 16));
    return Buffer.concat([d.update(data.subarray(0, data.length - 16)), d.final()]);
  };
  let pos = 24; const meta = JSON.parse(rec(0, container.subarray(pos, pos + metaLen)).toString('utf8')); pos += metaLen;
  assert.equal(container.length, pos + meta.padded + records * 16, 'exact length');
  const out = [];
  for (let i = 0; i < records; i++) { const n = Math.min(chunk, meta.padded - i * chunk) + 16; out.push(rec(i + 1, container.subarray(pos, pos + n))); pos += n; }
  return {meta, plain: Buffer.concat(out).subarray(0, meta.size), padding: Buffer.concat(out).subarray(meta.size)};
}

test('the reference decrypts the worker’s files in all three link forms, with the same identifier', async () => {
  const w = worker();
  for (const [size, opts, pass] of [[0, {}, null], [5000, {}, null], [3 * 1048576 + 17, {}, null], [70000, {passphrase: 'Orbit Velvet-Canyon lantern'}, 'orbit velvet canyon lantern'], [1234, {passphrase: 'only the phrase here', passphraseOnly: true}, 'Only The Phrase Here']]) {
    const data = crypto.randomBytes(size), e = await encrypt(w, data, opts), k = keys(e.seed, pass);
    assert.equal(k.ident, e.ident, 'identifier for ' + size);
    const o = open(e.container, k.key);
    assert.ok(o.plain.equals(data), 'content for ' + size); assert.equal(o.meta.name, 'report.pdf'); assert.equal(o.meta.mime, 'application/pdf');
    assert.ok(o.padding.every(b => b === 0), 'padding is zeros, authenticated');
    assert.ok(o.meta.padded >= 262144 && o.meta.padded >= size, 'padded to at least 256 KiB');
    assert.ok(e.container.readUInt32BE(8) - 16 === 4096, 'metadata padded to a fixed bucket');
  }
});
test('the reference refuses any changed header or record byte', async () => {
  const w = worker(), e = await encrypt(w, crypto.randomBytes(1048576 + 5), {}), k = keys(e.seed);
  for (const at of [5, 13, 21, 24 + 3, 24 + 300, e.container.length - 1]) {
    const bad = Buffer.from(e.container); bad[at] ^= 1;
    assert.throws(() => open(bad, k.key), undefined, 'byte ' + at);
  }
});
