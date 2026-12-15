/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Fuzz tests for the Hide or reveal parsers (experimental), deterministic so failures reproduce:
 * - stego-png.js decode(): hundreds of corrupted PNGs (bit flips, truncation, altered and huge chunk
 *   lengths, shuffled chunks, corrupted image data, repaired CRCs so the parser goes deeper). Each must
 *   decode to an image matching its header or fail with one of the parser's own messages, quickly,
 *   without unbounded memory.
 * - stego-text.js reveal(): random text with the hidden-message characters mixed in.
 * A starting point for the parser review required before the feature leaves experimental. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const P = require('./stego-png.js'), T = require('./stego-text.js');
const KNOWN = /Not a PNG|damaged|Only 8-bit|too large|larger than it says/;
function rng(seed) { let s = seed >>> 0; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function fixCrcs(b) {   // repair chunk CRCs so mutations reach the deeper parsing
  for (let at = 8; at + 12 <= b.length;) {
    const len = ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;
    if (len > b.length - at - 12) break;
    let c = 0xFFFFFFFF; for (let i = at + 4; i < at + 8 + len; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
    c = (c ^ 0xFFFFFFFF) >>> 0; b[at + 8 + len] = c >>> 24; b[at + 9 + len] = (c >>> 16) & 255; b[at + 10 + len] = (c >>> 8) & 255; b[at + 11 + len] = c & 255;
    at += 12 + len;
  }
  return b;
}
async function base() {
  const w = 48, h = 32, d = new Uint8Array(w * h * 4);
  for (let i = 0; i < d.length; i++) d[i] = (i * 37) & 255;
  for (let p = 0; p < w * h; p++) d[p * 4 + 3] = p % 7 ? 255 : 40;
  return P.encode({width: w, height: h, channels: 4, data: d});
}
function mutate(src, r) {
  let b = new Uint8Array(src); const kind = Math.floor(r() * 7);
  if (kind === 0) { const n = 1 + Math.floor(r() * 8); for (let i = 0; i < n; i++) b[Math.floor(r() * b.length)] ^= 1 << Math.floor(r() * 8); }
  else if (kind === 1) b = b.slice(0, Math.floor(r() * b.length));
  else if (kind === 2) { const at = 8 + Math.floor(r() * 3) * 25 % Math.max(1, b.length - 12); const v = [0, 1, 13, 0x7FFFFFFF, 0xFFFFFFFF, Math.floor(r() * 4e9)][Math.floor(r() * 6)]; b[at] = v >>> 24; b[at + 1] = (v >>> 16) & 255; b[at + 2] = (v >>> 8) & 255; b[at + 3] = v & 255; }
  else if (kind === 3) { for (let i = 0; i < 6; i++) b[33 + 8 + Math.floor(r() * Math.max(1, b.length - 60))] = Math.floor(r() * 256); fixCrcs(b); }   // corrupt image data, CRCs repaired
  else if (kind === 4) { const at = 16 + Math.floor(r() * 13); b[at] = Math.floor(r() * 256); fixCrcs(b); }   // header fields, CRC repaired
  else if (kind === 5) { const extra = new Uint8Array(Math.floor(r() * 64)); for (let i = 0; i < extra.length; i++) extra[i] = r() * 256; const c = new Uint8Array(b.length + extra.length); const at = 8 + Math.floor(r() * (b.length - 8)); c.set(b.subarray(0, at)); c.set(extra, at); c.set(b.subarray(at), at + extra.length); b = c; }
  else { b = new Uint8Array(Math.floor(r() * 400)); for (let i = 0; i < b.length; i++) b[i] = r() * 256; if (r() < .5) b.set([137, 80, 78, 71, 13, 10, 26, 10]); }
  return b;
}
test('fuzz: the PNG reader decodes correctly or refuses with its own message, never hangs or runs away', async () => {
  const good = await base(), r = rng(20261126); let decoded = 0, refused = 0, slowest = 0;
  for (let i = 0; i < 600; i++) {
    const b = mutate(good, r), t0 = Date.now();
    try {
      const img = await P.decode(b);
      assert.equal(img.data.length, img.width * img.height * img.channels, 'case ' + i + ': image size matches its header');
      decoded++;
    } catch (e) { assert.match(String(e && e.message), KNOWN, 'case ' + i + ': unexpected error ' + (e && e.message)); refused++; }
    slowest = Math.max(slowest, Date.now() - t0);
  }
  assert.ok(slowest < 2000, 'slowest case took ' + slowest + ' ms');
  assert.ok(refused > 300 && decoded >= 2, 'exercised both paths: ' + decoded + ' decoded, ' + refused + ' refused');
});
test('fuzz: the text reader returns bytes, nothing, or its own message for any text', () => {
  const r = rng(7), alphabet = ['a', ' ', '\u2061', '\u2062', '\u2063', '\u2064', '\u200d', 'é', '👩‍👩‍👧', 'م', '\u202e'];
  for (let i = 0; i < 2000; i++) {
    let s = ''; const n = Math.floor(r() * 300); for (let k = 0; k < n; k++) s += alphabet[Math.floor(r() * alphabet.length)];
    try { const out = T.reveal(s); assert.ok(out === null || (out instanceof Uint8Array && out.length <= T.MAX_BYTES)); }
    catch (e) { assert.match(String(e.message), /damaged or incomplete/); }
    assert.equal(T.visible(s).indexOf('\u2062'), -1);
  }
});
