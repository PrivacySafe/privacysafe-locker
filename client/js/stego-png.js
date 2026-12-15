/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * PNG carrier for "Hide or reveal" (experimental). Locker's own small PNG reader and writer, so
 * photos work without reading pixels back from a canvas (blocked by Tor Browser, which Locker never
 * circumvents), and every byte is parsed with explicit limits:
 *   - at most 20 MiB of file and 12 megapixels; only 8-bit, non-interlaced RGB or RGBA;
 *   - chunk lengths and CRCs checked; image data inflated with a hard cap at the exact expected size
 *     (no decompression bombs); filters reversed with bounds checks;
 *   - the written PNG holds only IHDR, IDAT and IEND, so no metadata is carried over.
 * Bits are embedded by LSB matching (a random +-1 change, not overwriting the lowest bit) in the red,
 * green and blue values of fully opaque pixels, spread evenly over the image. This conceals the
 * message from casual inspection; it is not undetectable by statistical steganalysis.
 */
(function (global) {
  'use strict';
  var LIMITS = {bytes: 20 * 1024 * 1024, pixels: 12000000, side: 20000};
  var SIG = [137, 80, 78, 71, 13, 10, 26, 10];
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(bytes, start, end) { var c = 0xFFFFFFFF; for (var i = start; i < end; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function u32(b, o) { return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0; }
  function fail(msg) { throw Error(msg || 'This PNG cannot be used'); }

  async function stream(kind, bytes, cap) {
    var s = new Blob([bytes]).stream().pipeThrough(kind === 'inflate' ? new DecompressionStream('deflate') : new CompressionStream('deflate'));
    var reader = s.getReader(), parts = [], total = 0;
    // Inflating, the exact size is known: write straight into one buffer of that size, so the image
    // is never held twice (chunks plus a joined copy).
    var direct = cap ? new Uint8Array(cap) : null;
    for (;;) {
      var r;
      // Corrupt compressed data rejects with the platform's own error (an empty TypeError in some
      // engines): report it as damage, never as a blank or engine-specific message.
      try { r = await reader.read(); } catch (e) { fail('This PNG is damaged'); }
      if (r.done) break;
      if (cap && total + r.value.length > cap) { try { reader.cancel(); } catch (_) {} fail('This PNG is larger than it says'); }
      if (direct) direct.set(r.value, total); else parts.push(r.value);
      total += r.value.length;
    }
    if (direct) return total === cap ? direct : direct.subarray(0, total);
    var out = new Uint8Array(total), at = 0; parts.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  }

  // Decode an 8-bit RGB/RGBA non-interlaced PNG to {width, height, channels, data} (raw rows).
  async function decode(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.length > LIMITS.bytes) fail('The image is too large (20 MB at most)');
    for (var i = 0; i < 8; i++) if (bytes[i] !== SIG[i]) fail('Not a PNG image');
    var at = 8, w = 0, h = 0, ch = 0, idat = [], idatLen = 0, seenHdr = false, seenEnd = false, inIdat = false, idatDone = false;
    while (at + 12 <= bytes.length) {
      var len = u32(bytes, at), type = String.fromCharCode(bytes[at + 4], bytes[at + 5], bytes[at + 6], bytes[at + 7]);
      if (len > bytes.length - at - 12) fail('This PNG is damaged');
      if (crc32(bytes, at + 4, at + 8 + len) !== u32(bytes, at + 8 + len)) fail('This PNG is damaged');
      var d = bytes.subarray(at + 8, at + 8 + len);
      if (!seenHdr && type !== 'IHDR') fail('This PNG is damaged');
      if (type === 'IHDR') {
        if (seenHdr || len !== 13) fail('This PNG is damaged');
        w = u32(d, 0); h = u32(d, 4); seenHdr = true;
        var depth = d[8], color = d[9];
        if (depth !== 8 || (color !== 2 && color !== 6) || d[10] !== 0 || d[11] !== 0 || d[12] !== 0) fail('Only 8-bit, non-interlaced RGB or RGBA PNG images are supported');
        ch = color === 6 ? 4 : 3;
        if (!w || !h || w > LIMITS.side || h > LIMITS.side || w * h > LIMITS.pixels) fail('The image is too large (12 megapixels at most)');
      } else if (type === 'IDAT') { if (idatDone) fail('This PNG is damaged'); idat.push(d); idatLen += len; inIdat = true; }
      else if (type === 'IEND') { seenEnd = true; break; }
      else {
        if (inIdat) { inIdat = false; idatDone = true; }   // image data must be one run of chunks
        if (type === 'tRNS') fail('PNG images with a transparent color are not supported');   // no silent change to how it looks
        if (!/^[A-Za-z]{4}$/.test(type) || (type.charCodeAt(0) & 32) === 0 && type !== 'PLTE') fail('This PNG is damaged');   // unknown critical chunk
      }
      at += 12 + len;
    }
    if (!seenHdr || !seenEnd || !idatLen) fail('This PNG is damaged');
    var z = new Uint8Array(idatLen), o = 0; idat.forEach(function (p) { z.set(p, o); o += p.length; });
    var stride = w * ch, expected = h * (stride + 1);
    var raw = await stream('inflate', z, expected);
    if (raw.length !== expected) fail('This PNG is damaged');
    var data = new Uint8Array(h * stride), prev = new Uint8Array(stride);
    for (var y = 0; y < h; y++) {
      var f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), outRow = data.subarray(y * stride, (y + 1) * stride);
      for (var x = 0; x < stride; x++) {
        var a = x >= ch ? outRow[x - ch] : 0, b = prev[x], c = x >= ch ? prev[x - ch] : 0, v;
        if (f === 0) v = row[x]; else if (f === 1) v = row[x] + a; else if (f === 2) v = row[x] + b; else if (f === 3) v = row[x] + ((a + b) >> 1);
        else if (f === 4) { var p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v = row[x] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
        else fail('This PNG is damaged');
        outRow[x] = v & 255;
      }
      prev = outRow;
    }
    return {width: w, height: h, channels: ch, data: data};
  }

  function chunk(type, d) {
    var out = new Uint8Array(12 + d.length); out[0] = d.length >>> 24; out[1] = (d.length >>> 16) & 255; out[2] = (d.length >>> 8) & 255; out[3] = d.length & 255;
    for (var i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i); out.set(d, 8);
    var c = crc32(out, 4, 8 + d.length); out[8 + d.length] = c >>> 24; out[9 + d.length] = (c >>> 16) & 255; out[10 + d.length] = (c >>> 8) & 255; out[11 + d.length] = c & 255;
    return out;
  }
  // Encode {width, height, channels, data} as a PNG with only IHDR, IDAT and IEND (no metadata).
  async function encode(img) {
    var w = img.width, h = img.height, ch = img.channels, stride = w * ch, raw = new Uint8Array(h * (stride + 1));
    for (var y = 0; y < h; y++) {   // filter 1 (Sub) for every row: lossless, smaller than none
      var base = y * (stride + 1), src = img.data.subarray(y * stride, (y + 1) * stride); raw[base] = 1;
      for (var x = 0; x < stride; x++) raw[base + 1 + x] = (src[x] - (x >= ch ? src[x - ch] : 0)) & 255;
    }
    var hdr = new Uint8Array(13); hdr[0] = w >>> 24; hdr[1] = (w >>> 16) & 255; hdr[2] = (w >>> 8) & 255; hdr[3] = w & 255;
    hdr[4] = h >>> 24; hdr[5] = (h >>> 16) & 255; hdr[6] = (h >>> 8) & 255; hdr[7] = h & 255; hdr[8] = 8; hdr[9] = ch === 4 ? 6 : 2;
    var parts = [new Uint8Array(SIG), chunk('IHDR', hdr), chunk('IDAT', await stream('deflate', raw)), chunk('IEND', new Uint8Array(0))];
    var total = parts.reduce(function (n, p) { return n + p.length; }, 0), out = new Uint8Array(total), o = 0;
    parts.forEach(function (p) { out.set(p, o); o += p.length; });
    return out;
  }

  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
  // The color values that may carry bits: R, G and B of fully opaque pixels, in a fixed order spread
  // evenly over the image (a step coprime with the count, so every slot is visited once).
  function slots(img) {
    // RGB: no list needed. RGBA: a compact index of opaque pixels (4 bytes each, 48 MB at 12 MP at
    // most), never an array of every value.
    var ch = img.channels, n = img.width * img.height, opaque = null, m = n;
    if (ch === 4) {
      m = 0; for (var p = 0; p < n; p++) if (img.data[p * 4 + 3] === 255) m++;
      opaque = new Uint32Array(m); var j = 0; for (var q = 0; q < n; q++) if (img.data[q * 4 + 3] === 255) opaque[j++] = q;
    }
    var count = m * 3, step = Math.max(1, Math.floor(count * 0.6180339887));
    while (count > 1 && gcd(step, count) !== 1) step++;
    return {count: count, at: function (k) { var slot = (k * step) % count, px = Math.floor(slot / 3); return (opaque ? opaque[px] : px) * ch + slot % 3; }};
  }
  function capacity(img) { return Math.floor(slots(img).count / 8); }
  // LSB matching: where the lowest bit differs, move the value by one, up or down at random.
  function embed(img, payload) {
    var s = slots(img); if (payload.length * 8 > s.count) fail('The message is too large for this image');
    // One random bit per change direction (a byte covers eight), requested in pieces: the browser's
    // generator refuses more than 65,536 bytes at once (a 16 KiB message needs 131,072 decisions).
    var rnd = new Uint8Array(payload.length);
    for (var o = 0; o < rnd.length; o += 65536) crypto.getRandomValues(rnd.subarray(o, Math.min(rnd.length, o + 65536)));
    for (var k = 0; k < payload.length * 8; k++) {
      var bit = (payload[k >> 3] >> (7 - (k & 7))) & 1, idx = s.at(k), v = img.data[idx];
      if ((v & 1) !== bit) img.data[idx] = v === 0 ? 1 : v === 255 ? 254 : ((rnd[k >> 3] >> (k & 7)) & 1 ? v + 1 : v - 1);
    }
    return img;
  }
  function extract(img, maxBytes) {
    var s = slots(img), n = Math.min(maxBytes, Math.floor(s.count / 8)), out = new Uint8Array(n);
    for (var k = 0; k < n * 8; k++) out[k >> 3] |= (img.data[s.at(k)] & 1) << (7 - (k & 7));
    return out;
  }
  var api = {decode: decode, encode: encode, capacity: capacity, embed: embed, extract: extract, LIMITS: LIMITS};
  global.lockerStegoPng = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof self !== 'undefined' ? self : typeof window !== 'undefined' ? window : globalThis);
