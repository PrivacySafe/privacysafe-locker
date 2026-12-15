/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const zlib = require('zlib');
const M = require('./metadata.js');
const seg = (marker, text) => { const body = Buffer.from(text, 'latin1'); const len = body.length + 2; return Buffer.concat([Buffer.from([0xFF, marker, len >> 8, len & 255]), body]); };
function jpeg() {
  return Buffer.concat([Buffer.from([0xFF, 0xD8]), seg(0xE0, 'JFIF\0\x01\x01'), seg(0xE1, 'Exif\0\0GPS 41.3N 72.8W SecretPhone'),
    seg(0xE1, 'http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>Jane</x:xmpmeta>'), seg(0xE2, 'ICC_PROFILE\0color'), seg(0xED, 'Photoshop 3.0\0IPTC Jane'),
    seg(0xFE, 'a private comment'), Buffer.from([0xFF, 0xDA, 0, 2, 0x11, 0x22, 0xFF, 0xD9])]);
}
const chunk = (type, data) => { const t = Buffer.from(type, 'latin1'), d = Buffer.from(data, 'latin1'), len = Buffer.alloc(4), crc = Buffer.alloc(4);
  len.writeUInt32BE(d.length); crc.writeUInt32BE(zlib.crc32(Buffer.concat([t, d]))); return Buffer.concat([len, t, d, crc]); };
function png() {
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', '\0\0\0\x01\0\0\0\x01\x08\x02\0\0\0'),
    chunk('tEXt', 'Author\0Jane'), chunk('iTXt', 'GPS\0\0\0\0\0 41.3N'), chunk('eXIf', 'MM\0*SecretPhone'), chunk('tIME', '\x07\xea\x0b\x0f\x03\x04\x05'),
    chunk('IDAT', 'x\x9cc\xf8\x0f\x00\x01\x01\x01\x00'), chunk('IEND', '')]);
}
test('JPEG: EXIF/GPS, XMP, IPTC and comments go; JFIF, color profile and image data stay', () => {
  const r = M.strip(new Uint8Array(jpeg()), 'image/jpeg'), s = Buffer.from(r.bytes).toString('latin1');
  assert.strictEqual(r.removed, 4);
  for (const leak of ['GPS', 'SecretPhone', 'Jane', 'private comment', 'xmpmeta']) assert.ok(!s.includes(leak), leak);
  for (const keep of ['JFIF', 'ICC_PROFILE', '\x11\x22\xff\xd9']) assert.ok(s.includes(keep), keep);
});
test('PNG: text, EXIF and time chunks go; image chunks stay intact', () => {
  const r = M.strip(new Uint8Array(png()), 'image/png'), s = Buffer.from(r.bytes).toString('latin1');
  assert.strictEqual(r.removed, 4);
  for (const leak of ['Jane', '41.3N', 'SecretPhone', 'tIME']) assert.ok(!s.includes(leak), leak);
  for (const keep of ['IHDR', 'IDAT', 'IEND']) assert.ok(s.includes(keep), keep);
});
test('other or damaged files are left alone', () => {
  assert.strictEqual(M.strip(new Uint8Array([1, 2, 3]), 'image/jpeg'), null);
  assert.strictEqual(M.strip(new Uint8Array(jpeg().subarray(0, 30)), 'image/jpeg'), null);
  assert.strictEqual(M.strip(new Uint8Array(10), 'image/gif'), null);
  assert.ok(!M.supported('image/gif'));
});
test('WebP: EXIF and XMP chunks go, flags cleared, sizes fixed; image and color profile stay', () => {
  const ck = (t, d) => { const data = Buffer.from(d, 'latin1'), h = Buffer.alloc(8); h.write(t, 0, 'latin1'); h.writeUInt32LE(data.length, 4); return Buffer.concat([h, data, data.length & 1 ? Buffer.from([0]) : Buffer.alloc(0)]); };
  const body = Buffer.concat([ck('VP8X', '\x2c\0\0\0\0\0\0\0\0\0'), ck('ICCP', 'color'), ck('VP8 ', 'imagedata!'), ck('EXIF', 'MM\0*GPS 41.3N SecretPhone'), ck('XMP ', '<x:xmpmeta>Jane</x:xmpmeta>')]);
  const head = Buffer.alloc(12); head.write('RIFF', 0); head.writeUInt32LE(body.length + 4, 4); head.write('WEBP', 8);
  const r = M.strip(new Uint8Array(Buffer.concat([head, body])), 'image/webp'), out = Buffer.from(r.bytes), s = out.toString('latin1');
  assert.strictEqual(r.removed, 2);
  for (const leak of ['GPS', 'SecretPhone', 'Jane']) assert.ok(!s.includes(leak), leak);
  for (const keep of ['ICCP', 'color', 'imagedata!']) assert.ok(s.includes(keep), keep);
  assert.strictEqual(out.readUInt32LE(4), out.length - 8, 'RIFF size updated');
  assert.strictEqual(out[20] & 0x0C, 0, 'EXIF and XMP flags cleared');
  assert.strictEqual(out[20] & 0x20, 0x20, 'color profile flag kept');
  assert.ok(M.supported('image/webp'));
});

// A minimal ISO base media file: ftyp, mdat (media) and moov with phone-style location.
const box = (type, ...parts) => { const body = Buffer.concat(parts.map((p) => Buffer.isBuffer(p) ? p : Buffer.from(p, 'latin1'))); const h = Buffer.alloc(8); h.writeUInt32BE(body.length + 8); h.write(type, 4, 'latin1'); return Buffer.concat([h, body]); };
function video(moovFirst) {
  const xyz = box('\xa9xyz', Buffer.from([0x00, 0x12, 0x15, 0xc7]), '+40.7128-074.0060+010.000/');
  const loci = box('loci', Buffer.alloc(4), Buffer.from([0x15, 0xc7]), 'Home\0', Buffer.from([0]), Buffer.from([0x00, 0x4a, 0x00, 0x00, 0x00, 0x28, 0xb6, 0x00, 0x00, 0x00, 0x0a, 0x00]), 'earth\0', '\0');
  const keys = box('meta', Buffer.alloc(4), box('ilst', box('data', Buffer.alloc(8), '+51.5007-000.1246/')));
  const moov = box('moov', box('mvhd', Buffer.alloc(100)), box('udta', xyz, loci), keys);
  const mdat = box('mdat', 'MEDIA+40.0000-070.0000/BYTES');
  const ftyp = box('ftyp', 'isom', Buffer.alloc(4), 'isomiso2mp41');
  return moovFirst ? Buffer.concat([ftyp, moov, mdat]) : Buffer.concat([ftyp, mdat, moov]);
}
test('MP4 and MOV: recording location blanked in place; size, structure and media untouched', () => {
  for (const first of [true, false]) {
    const src = video(first), r = M.strip(new Uint8Array(src), 'video/mp4'), out = Buffer.from(r.bytes), s = out.toString('latin1');
    assert.strictEqual(out.length, src.length, 'same size');
    for (const leak of ['40.7128', '074.0060', '51.5007', '000.1246']) assert.ok(!s.includes(leak), leak);
    assert.ok(s.includes('+00.0000-000.0000+000.000/'), 'coordinates become zeros, same length');
    assert.ok(s.includes('MEDIA+40.0000-070.0000/BYTES'), 'media data (mdat) never touched');
    const at = s.indexOf('loci') + 4 + 4 + 2 + 5 + 1;
    assert.deepStrictEqual([...out.subarray(at, at + 12)], new Array(12).fill(0), 'loci coordinates zeroed');
    assert.ok(s.includes('earth'), 'the rest of loci intact');
    assert.strictEqual(r.removed, 3);
  }
  for (const t of ['video/quicktime', 'audio/mp4', 'video/3gpp']) assert.ok(M.supported(t), t);
  assert.strictEqual(M.strip(new Uint8Array(Buffer.from('not a video at all')), 'video/mp4'), null);
});
test('MP4 with a 64-bit box size is walked correctly', () => {
  const v = video(true), ftypLen = v.readUInt32BE(0), moov = Buffer.from(v.subarray(ftypLen)); // moov + mdat after ftyp
  const big = Buffer.alloc(16); big.writeUInt32BE(1); big.write('free', 4, 'latin1'); big.writeUInt32BE(0, 8); big.writeUInt32BE(16, 12);
  const file = Buffer.concat([v.subarray(0, ftypLen), big, moov]);
  const out = Buffer.from(M.strip(new Uint8Array(file), 'video/mp4').bytes).toString('latin1');
  assert.ok(!out.includes('40.7128'));
});
