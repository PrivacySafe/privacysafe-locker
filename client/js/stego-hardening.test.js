/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Hide or reveal hardening (AUD-029 to AUD-031): PNG structure checks (unknown critical chunks,
 * image data split into two runs, transparency) are refused rather than silently changing the image;
 * JPEG dimensions are read before any decoding and anything unreadable is refused; text scanning is
 * bounded and an over-long text is reported as not checked; the passphrase rule accepts four words
 * as typed without making four emojis a standalone key. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), zlib = require('node:zlib');
const P = require('./stego-png.js'), T = require('./stego-text.js');
function crc(buf) { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xFFFFFFFF; for (const b of buf) x = t[(x ^ b) & 255] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); }
function png(extra, splitIdat) {
  const w = 4, h = 4, ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc(h * (w * 3 + 1)), z = zlib.deflateSync(raw), half = z.length >> 1;
  const idat = splitIdat ? [chunk('IDAT', z.subarray(0, half)), chunk('tEXt', Buffer.from('a\0b')), chunk('IDAT', z.subarray(half))] : [chunk('IDAT', z)];
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr)].concat(extra || [], idat, [chunk('IEND', Buffer.alloc(0))])));
}
test('AUD-029: a well-formed PNG is read; transparency, unknown critical chunks and split image data are refused', async () => {
  assert.equal((await P.decode(png())).width, 4);
  await assert.rejects(P.decode(png([chunk('tRNS', Buffer.alloc(6))])), /transparent/);
  await assert.rejects(P.decode(png([chunk('ZZZZ', Buffer.alloc(1))])), /damaged/);
  await assert.rejects(P.decode(png([], true)), /damaged/);
  assert.equal((await P.decode(png([chunk('tEXt', Buffer.from('k\0v'))]))).height, 4, 'ancillary chunks are fine');
});
test('AUD-029: JPEG size comes from the header before any decoding; anything unreadable is refused', () => {
  const src = fs.readFileSync(path.join(__dirname, 'stego-worker.js'), 'utf8'), fn = src.slice(src.indexOf('function jpegSize'), src.indexOf('const PNG_SIG'));
  const ctx = {}; vm.createContext(ctx); vm.runInContext(fn + '; this.jpegSize = jpegSize;', ctx);
  const sof = (w, h) => new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0, 4, 0, 0, 0xFF, 0xFF, 0xC0, 0, 11, 8, h >> 8, h & 255, w >> 8, w & 255, 1, 1, 0x11, 0]);   // SOF0, one component: length 11 exactly
  assert.deepEqual({...ctx.jpegSize(sof(4000, 3000))}, {width: 4000, height: 3000}, 'fill bytes and an APP segment are skipped');
  assert.equal(ctx.jpegSize(new Uint8Array([0xFF, 0xD8, 0xFF, 0xDA, 0, 2])), null, 'image data before a frame header');
  assert.equal(ctx.jpegSize(sof(4000, 3000).subarray(0, 12)), null, 'truncated');
  assert.equal(ctx.jpegSize(new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0, 200, 1, 2])), null, 'a length past the end');
  assert.equal(ctx.jpegSize(sof(0, 10)), null, 'zero width');
  assert.equal(ctx.jpegSize(new Uint8Array([0x47, 0x49, 0x46, 0x38])), null, 'not a JPEG');
  assert.ok(/if \(!size\) throw Error\('Use a PNG or JPEG photo'\)/.test(src) && src.indexOf("if (!size) throw") < src.indexOf('createImageBitmap(file)'), 'refused before the decoder runs');
});
test('AUD-030: text scanning is bounded, and an over-long text is reported as not checked', () => {
  const big = 'a'.repeat(200001);
  assert.deepEqual(T.inspect(big), {findings: [], skipped: true});
  assert.throws(() => T.reveal(big), /too long/);
  assert.equal(T.inspect('plain').findings.length, 0);
});
test('AUD-031: passphrase rule: 12+ characters or four words as typed; four emojis alone are refused', () => {
  const ctx = {crypto: crypto.webcrypto, TextEncoder, TextDecoder, Uint8Array, Uint32Array, DataView, ArrayBuffer, JSON, Math, Date, Error, Object, String, Array, Number, Promise, RegExp, Symbol, Set, Map};
  vm.createContext(ctx); for (const f of ['encryption.js', 'stego-core.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), ctx);
  const ok = (s) => { try { ctx.pssCheck({mode: 'passphrase', carrier: 'png', secret: s}); return true; } catch (_) { return false; } };
  assert.equal(ok('ant bee cat dog'), true, 'four short generated-style words');
  assert.equal(ok('correct horse battery staple'), true);
  assert.equal(ok('🍎🍐🍊🍋'), false, 'no weak standalone emoji passphrase');
  assert.equal(ok('short'), false);
  assert.equal(ok('twelve chars'), false, '11 characters once spaces are ignored');
  assert.equal(ok('twelve-letter words'), true);
});
