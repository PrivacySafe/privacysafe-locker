/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * "Hide or reveal" (experimental): the PSS1 format with the real worker code (encryption.js +
 * stego-core.js), checked byte for byte against an independent Node implementation (published test
 * vectors); the text and PNG carriers; malformed input; limits. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const T = require('./stego-text.js'), P = require('./stego-png.js');
const ctx = {crypto: crypto.webcrypto, TextEncoder, TextDecoder, Uint8Array, Uint32Array, DataView, ArrayBuffer, Blob, JSON, Math, Date, Error, Object, String, Array, Number, Promise, postMessage() {}};
vm.createContext(ctx);
for (const f of ['encryption.js', 'stego-core.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), ctx);
const seal = (o) => ctx.pssSeal(o), open = (o) => ctx.pssOpen(o);
const hex = (b) => Buffer.from(b).toString('hex');
const KEY = new Uint8Array(32).map((_, i) => i), SALT = new Uint8Array(16).fill(7), NONCE = new Uint8Array(12).fill(9);

// Independent reference: Node's scrypt, HKDF and AES-GCM.
function reference({mode, secret, carrier, type, content, total}) {
  const norm = String(secret).normalize('NFKC').toLowerCase().replace(/[\s\u200D\uFE0E\uFE0F\-_.,;:'"\u2018\u2019\u201C\u201D]+/g, '');
  const base = mode === 'key' ? Buffer.from(secret) : crypto.scryptSync(Buffer.from(norm), Buffer.concat([Buffer.from('PrivacySafe Locker PSS1 passphrase salt\0'), Buffer.from(SALT)]), 32, {N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024});
  const key = Buffer.from(crypto.hkdfSync('sha512', base, Buffer.from(SALT), Buffer.from('PrivacySafe Locker PSS1 key|' + mode + '|' + carrier), 32));
  const body = Buffer.from(content), plain = Buffer.alloc(total - 44); plain[0] = {text: 1, link: 2, secret: 3}[type]; plain.writeUInt16BE(body.length, 1); body.copy(plain, 3);
  const c = crypto.createCipheriv('aes-256-gcm', key, Buffer.from(NONCE)); c.setAAD(Buffer.from('PSS1|' + mode + '|' + carrier + '|' + total));
  return Buffer.concat([Buffer.from(SALT), Buffer.from(NONCE), c.update(plain), c.final(), c.getAuthTag()]);
}

test('PSS1 test vector, key mode: matches an independent implementation byte for byte', async () => {
  const opts = {mode: 'key', secret: KEY, carrier: 'png', type: 'text', content: 'Meet at the north entrance at 6:30.', _salt: SALT, _nonce: NONCE};
  const out = await seal(opts);
  assert.equal(out.length, 128);
  assert.equal(hex(out), reference(Object.assign({total: 128}, opts)).toString('hex'));
  assert.equal(hex(out).slice(0, 56), '07'.repeat(16) + '09'.repeat(12));
  const r = await open({mode: 'key', secret: KEY, carrier: 'png', bytes: out});
  assert.equal(r.type, 'text'); assert.equal(r.content, opts.content); assert.equal(r.length, 128);
});
test('PSS1 test vector, passphrase mode (scrypt N=2^17 r=8 p=1): matches the independent implementation', async () => {
  const opts = {mode: 'passphrase', secret: 'Correct Horse Battery-Staple', carrier: 'text', type: 'link', content: 'https://locker.example.org/#n1-…', _salt: SALT, _nonce: NONCE};
  const out = await seal(opts);
  assert.equal(hex(out), reference(Object.assign({total: 128}, opts)).toString('hex'));
  // Same phrase however it is typed (case, spaces, hyphens); a different phrase fails generically.
  assert.equal((await open({mode: 'passphrase', secret: 'correct horse battery staple', carrier: 'text', bytes: out})).content, opts.content);
  await assert.rejects(open({mode: 'passphrase', secret: 'correct horse battery stable', carrier: 'text', bytes: out}), /No hidden message found/);
});
test('PSS1: wrong key, tampering anywhere, truncation, and carrier or mode mix-ups all fail the same way', async () => {
  const out = await seal({mode: 'key', secret: KEY, carrier: 'png', type: 'secret', content: 'x'.repeat(100)});
  assert.equal(out.length, 256);
  const other = new Uint8Array(KEY); other[0] ^= 1;
  await assert.rejects(open({mode: 'key', secret: other, carrier: 'png', bytes: out}), /No hidden message found/);
  for (const i of [0, 15, 16, 27, 28, 100, 239, 240, 255]) { const t = new Uint8Array(out); t[i] ^= 0x40; await assert.rejects(open({mode: 'key', secret: KEY, carrier: 'png', bytes: t}), /No hidden message found/, 'byte ' + i); }
  await assert.rejects(open({mode: 'key', secret: KEY, carrier: 'png', bytes: out.slice(0, 200)}), /No hidden message found/);
  await assert.rejects(open({mode: 'key', secret: KEY, carrier: 'text', bytes: out}), /No hidden message found/, 'carrier is bound');
  await assert.rejects(seal({mode: 'none', secret: KEY, carrier: 'png', type: 'text', content: 'x'}), /Unsupported protection/);
  await assert.rejects(seal({mode: 'key', secret: KEY, carrier: 'gif', type: 'text', content: 'x'}), /Unsupported carrier/);
  await assert.rejects(seal({mode: 'key', secret: new Uint8Array(16), carrier: 'png', type: 'text', content: 'x'}), /256 bits/);
  await assert.rejects(seal({mode: 'passphrase', secret: 'too short', carrier: 'png', type: 'text', content: 'x'}), /too short/);
});
test('PSS1: sizes come from eight fixed buckets; nothing in the payload is fixed or recognizable', async () => {
  for (const [n, want] of [[0, 128], [81, 128], [82, 256], [16000, 16384]])   // a bucket holds its size minus 47 bytes (44 overhead + 3 header) assert.equal((await seal({mode: 'key', secret: KEY, carrier: 'png', type: 'text', content: 'a'.repeat(n)})).length, want, n + ' bytes');
  await assert.rejects(seal({mode: 'key', secret: KEY, carrier: 'png', type: 'text', content: 'a'.repeat(16341)}), /Too large/);
  await assert.rejects(seal({mode: 'key', secret: KEY, carrier: 'text', type: 'text', content: 'a'.repeat(500), max: 512}), /Too large/);
  const a = await seal({mode: 'key', secret: KEY, carrier: 'png', type: 'text', content: 'same'}), b = await seal({mode: 'key', secret: KEY, carrier: 'png', type: 'text', content: 'same'});
  let same = 0; for (let i = 0; i < a.length; i++) same += a[i] === b[i]; assert.ok(same < 10, 'fresh salt and nonce each time');
});

test('text carrier: hidden after the first whole grapheme; visible text unchanged; joiners never used', async () => {
  const payload = await seal({mode: 'key', secret: KEY, carrier: 'text', type: 'text', content: 'hello', max: 512});
  for (const cover of ['See you at the meetup!', '👩‍👩‍👧 family picnic on Sunday', 'مرحبا بكم في الاجتماع', 'नमस्ते दोस्तों', 'e\u0301clair au café']) {
    const out = T.hide(cover, payload);
    assert.equal(T.visible(out), cover, 'visible text is unchanged');
    assert.deepEqual(T.reveal(out), payload);
    assert.ok(out.startsWith([...new Intl.Segmenter(undefined, {granularity: 'grapheme'}).segment(cover)][0].segment), 'first grapheme kept whole: ' + cover);
    assert.equal((out.match(/[\u200C\u200D]/g) || []).length, (cover.match(/[\u200C\u200D]/g) || []).length, 'joiners untouched');
    assert.equal((await open({mode: 'key', secret: KEY, carrier: 'text', bytes: T.reveal(out)})).content, 'hello');
    assert.deepEqual(T.reveal(out.normalize('NFC')), payload, 'survives NFC normalization');
  }
  assert.throws(() => T.hide('', payload), /visible text/);
  assert.throws(() => T.hide('already\u2062here', payload), /already contains/);
  assert.equal(T.reveal('nothing hidden'), null);
  assert.throws(() => T.reveal('broken\u2061\u2062\u2063'), /damaged/);
  const i = T.inspect('a\u200Bb\u202Ec\u2062👩‍👩‍👧');
  assert.deepEqual(i.findings.map(f => f.kind).sort(), ['direction', 'joiner', 'locker', 'zero-width']);
});

function gradient(w, h, ch) {
  const d = new Uint8Array(w * h * ch);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * ch; d[o] = (x * 255 / w) | 0; d[o + 1] = (y * 255 / h) | 0; d[o + 2] = ((x + y) * 3) & 255; if (ch === 4) d[o + 3] = x < 20 ? 128 : 255; }
  return {width: w, height: h, channels: ch, data: d};
}
test('PNG carrier: lossless round trip, hidden message recovered, transparency untouched, no metadata', async () => {
  for (const ch of [3, 4]) {
    const img = gradient(320, 240, ch), file = await P.encode(img), back = await P.decode(file);
    assert.deepEqual(Buffer.from(back.data), Buffer.from(img.data), 'lossless');
    const payload = await seal({mode: 'key', secret: KEY, carrier: 'png', type: 'link', content: 'https://locker.example.org/#n1-test', max: P.capacity(back)});
    const before = Buffer.from(back.data); P.embed(back, payload);
    const carrier = await P.encode(back), read = await P.decode(carrier);
    let changed = 0, alphaChanged = 0, transparentTouched = 0;
    for (let i = 0; i < before.length; i++) { const d = Math.abs(before[i] - read.data[i]); if (d) { changed++; assert.equal(d, 1, 'at most one level'); if (ch === 4 && i % 4 === 3) alphaChanged++; if (ch === 4 && before[i - (i % 4) + 3] !== 255) transparentTouched++; } }
    assert.equal(alphaChanged, 0); assert.equal(transparentTouched, 0); assert.ok(changed > 0 && changed <= payload.length * 8);
    assert.equal((await open({mode: 'key', secret: KEY, carrier: 'png', bytes: P.extract(read, 16384)})).content, 'https://locker.example.org/#n1-test');
    const chunks = []; for (let at = 8; at < carrier.length;) { const len = carrier.readUInt32BE ? 0 : 0; const l = (carrier[at] << 24 | carrier[at + 1] << 16 | carrier[at + 2] << 8 | carrier[at + 3]) >>> 0; chunks.push(String.fromCharCode(...carrier.subarray(at + 4, at + 8))); at += 12 + l; }
    assert.deepEqual(chunks, ['IHDR', 'IDAT', 'IEND'], 'no metadata chunks');
  }
});
test('PNG carrier: capacity is enforced before embedding; ordinary changes to the image destroy the message', async () => {
  const small = gradient(40, 30, 3); assert.equal(P.capacity(small), Math.floor(40 * 30 * 3 / 8));
  assert.throws(() => P.embed(small, new Uint8Array(P.capacity(small) + 1)), /too large/);
  const img = gradient(200, 150, 3), payload = await seal({mode: 'key', secret: KEY, carrier: 'png', type: 'text', content: 'fragile'});
  P.embed(img, payload);
  const edited = {width: img.width, height: img.height, channels: 3, data: img.data.map(v => Math.min(255, v + 1))};   // a mild brightness change
  await assert.rejects(open({mode: 'key', secret: KEY, carrier: 'png', bytes: P.extract(edited, 16384)}), /No hidden message found/);
});
test('PNG reader: malformed, unsupported and oversized files are refused before large allocations', async () => {
  const good = await P.encode(gradient(16, 16, 3));
  await assert.rejects(P.decode(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9])), /Not a PNG/);
  const badCrc = new Uint8Array(good); badCrc[30] ^= 1; await assert.rejects(P.decode(badCrc), /damaged/);
  const truncated = good.slice(0, good.length - 20); await assert.rejects(P.decode(truncated), /damaged/);
  const hdr = (w, h, depth, color, interlace) => { const d = new Uint8Array(13); new DataView(d.buffer).setUint32(0, w); new DataView(d.buffer).setUint32(4, h); d[8] = depth; d[9] = color; d[12] = interlace; return d; };
  async function withHeader(d, idatRaw) {
    const img = await P.encode(gradient(16, 16, 3)); const out = new Uint8Array(img); out.set(d, 16);
    let c = 0xFFFFFFFF; for (let i = 12; i < 29; i++) { c ^= out[i]; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; }
    new DataView(out.buffer).setUint32(29, (c ^ 0xFFFFFFFF) >>> 0); return out;
  }
  await assert.rejects(P.decode(await withHeader(hdr(16, 16, 16, 2, 0))), /Only 8-bit/);
  await assert.rejects(P.decode(await withHeader(hdr(16, 16, 8, 3, 0))), /Only 8-bit/);
  await assert.rejects(P.decode(await withHeader(hdr(16, 16, 8, 2, 1))), /Only 8-bit/);
  await assert.rejects(P.decode(await withHeader(hdr(20001, 10, 8, 2, 0))), /too large/);
  await assert.rejects(P.decode(await withHeader(hdr(4000, 4000, 8, 2, 0))), /too large/);
  // A decompression bomb: a header for 16x16 with image data that inflates far beyond it.
  const bomb = await P.encode(gradient(512, 512, 3)), b = new Uint8Array(bomb); b.set(hdr(16, 16, 8, 2, 0), 16);
  let c = 0xFFFFFFFF; for (let i = 12; i < 29; i++) { c ^= b[i]; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; } new DataView(b.buffer).setUint32(29, (c ^ 0xFFFFFFFF) >>> 0);
  await assert.rejects(P.decode(b), /larger than it says|damaged/);
  await assert.rejects(P.decode(new Uint8Array(21 * 1024 * 1024)), /too large/);
});

test('PNG carrier: the largest message (16 KiB bucket) hides and reveals', async () => {
  const img = gradient(260, 200, 3); assert.ok(P.capacity(img) >= 16384);
  const msg = 'x'.repeat(16384 - 47);
  const payload = await seal({mode: 'key', secret: KEY, carrier: 'png', type: 'text', content: msg});
  assert.equal(payload.length, 16384);
  P.embed(img, payload);   // needs 131,072 change decisions: more than one random request may give
  const back = await P.decode(await P.encode(img));
  assert.equal((await open({mode: 'key', secret: KEY, carrier: 'png', bytes: P.extract(back, 16384)})).content, msg);
});
