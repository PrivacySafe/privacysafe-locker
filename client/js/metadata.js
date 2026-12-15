/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Removes hidden details from photos before they're encrypted: GPS location, camera
 * and phone model, dates and editing software. Works on the file's bytes (no
 * re-encoding, so the picture is unchanged), entirely in the browser.
 *   JPEG: drops APP1 (EXIF, XMP), APP12, APP13 (IPTC/Photoshop) and comment segments.
 *         Keeps APP0 (JFIF), APP2 (color profile) and APP14 (Adobe color data).
 *   PNG:  drops tEXt, zTXt, iTXt, eXIf and tIME chunks.
 *   WebP: drops EXIF and XMP chunks and clears their flags; keeps the color profile.
 *   MP4, MOV, M4A, 3GP (phone videos and recordings): blanks the recording location
 *         in place (ISO 6709 coordinates such as "+40.7128-074.0060/", and 3GPP
 *         'loci' boxes), so the file keeps its exact size and structure and plays
 *         as before. Only the 'moov' metadata box is touched, never the audio or video.
 * The EXIF orientation flag goes with the rest, so a sideways phone photo may need
 * rotating after it's opened.
 */
(function (root) {
  'use strict';
  function jpeg(b) {
    if (b[0] !== 0xFF || b[1] !== 0xD8) return null;
    var out = [b.subarray(0, 2)], i = 2, removed = 0;
    while (i + 4 <= b.length) {
      if (b[i] !== 0xFF) return null;
      var m = b[i + 1];
      if (m === 0xDA) { out.push(b.subarray(i)); break; }            // start of scan: image data follows
      if (m === 0xD8 || (m >= 0xD0 && m <= 0xD7) || m === 0x01) { out.push(b.subarray(i, i + 2)); i += 2; continue; }
      var len = (b[i + 2] << 8) | b[i + 3], end = i + 2 + len;
      if (end > b.length) return null;
      var drop = m === 0xE1 || m === 0xEC || m === 0xED || m === 0xFE || (m >= 0xE3 && m <= 0xEF && m !== 0xEE);
      if (drop) removed++; else out.push(b.subarray(i, end));
      i = end;
    }
    return {parts: out, removed: removed};
  }
  var PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10], PNG_DROP = ['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME'];
  function png(b) {
    for (var k = 0; k < 8; k++) if (b[k] !== PNG_SIG[k]) return null;
    var out = [b.subarray(0, 8)], i = 8, removed = 0;
    while (i + 12 <= b.length) {
      var len = ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
      var type = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]), end = i + 12 + len;
      if (end > b.length) return null;
      if (PNG_DROP.indexOf(type) >= 0) removed++; else out.push(b.subarray(i, end));
      i = end;
      if (type === 'IEND') break;
    }
    return {parts: out, removed: removed};
  }
  function webp(b) {
    var tag = function (o) { return String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]); };
    if (b.length < 20 || tag(0) !== 'RIFF' || tag(8) !== 'WEBP') return null;
    var out = [], i = 12, removed = 0;
    while (i + 8 <= b.length) {
      var type = tag(i), len = (b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16) | (b[i + 7] << 24)) >>> 0;
      var end = i + 8 + len + (len & 1);
      if (end > b.length) return null;
      if (type === 'EXIF' || type === 'XMP ') removed++;
      else if (type === 'VP8X') { var c = b.slice(i, end); c[8] &= ~0x0C; out.push(c); }
      else out.push(b.subarray(i, end));
      i = end;
    }
    var size = out.reduce(function (a, p) { return a + p.length; }, 4), head = new Uint8Array(12);
    head.set(b.subarray(0, 12));
    head[4] = size & 255; head[5] = (size >> 8) & 255; head[6] = (size >> 16) & 255; head[7] = (size >>> 24) & 255;
    out.unshift(head);
    return {parts: out, removed: removed};
  }
  // ISO base media files: find 'moov' (start or end of the file) and blank locations in it.
  var ISO6709 = /[+-]\d{2}(?:\.\d+)?[+-]\d{3}(?:\.\d+)?(?:[+-]\d+(?:\.\d+)?)?(?:CRS[A-Z0-9:_]*)?\//g;
  function mp4(b) {
    var u32 = function (o) { return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0; };
    var tag = function (o) { return String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]); };
    if (b.length < 16 || !/^(ftyp|wide|free|skip|mdat|moov)$/.test(tag(4))) return null;
    var out = b.slice(), removed = 0, i = 0, found = false;
    while (i + 8 <= b.length) {
      var size = u32(i), head = 8;
      if (size === 1) { if (i + 16 > b.length) break; size = u32(i + 8) * 4294967296 + u32(i + 12); head = 16; }
      else if (size === 0) size = b.length - i;
      if (size < head || i + size > b.length) break;
      if (tag(i + 4) === 'moov') {
        found = true;
        var start = i + head, end = i + size, text = '';
        for (var k = start; k < end; k += 65536) text += String.fromCharCode.apply(null, b.subarray(k, Math.min(end, k + 65536)));
        var m;
        ISO6709.lastIndex = 0;
        while ((m = ISO6709.exec(text))) {
          for (var c = 0; c < m[0].length; c++) if (/\d/.test(m[0][c])) out[start + m.index + c] = 0x30;
          removed++;
        }
        // 3GPP 'loci': version/flags, language, name (NUL-terminated), role, then
        // longitude, latitude, altitude as 32-bit fixed point. Zero those 12 bytes.
        for (var at = text.indexOf('loci'); at >= 4; at = text.indexOf('loci', at + 4)) {
          var p = start + at + 4 + 4 + 2;
          while (p < end && b[p] !== 0) p++;
          p += 2;
          if (p + 12 <= end) { out.fill(0, p, p + 12); removed++; }
        }
      }
      i += size;
    }
    // Parsed: return the file even when there was nothing to remove. null means only
    // "couldn't parse", so callers can fail closed.
    return {parts: [out], removed: removed};
  }
  var MP4_TYPES = /^(video\/(mp4|quicktime|3gpp|3gpp2|x-m4v)|audio\/(mp4|x-m4a|3gpp))$/;
  // bytes: Uint8Array. Returns {bytes, removed} (removed may be 0), or null if the format
  // isn't handled or the file couldn't be parsed: then the caller must not send it silently.
  function strip(bytes, type) {
    var r = type === 'image/jpeg' ? jpeg(bytes) : type === 'image/png' ? png(bytes) : type === 'image/webp' ? webp(bytes) : MP4_TYPES.test(type) ? mp4(bytes) : null;
    if (!r) return null;
    var n = r.parts.reduce(function (a, p) { return a + p.length; }, 0), out = new Uint8Array(n), o = 0;
    r.parts.forEach(function (p) { out.set(p, o); o += p.length; });
    return {bytes: out, removed: r.removed};
  }
  function supported(type) { return type === 'image/jpeg' || type === 'image/png' || type === 'image/webp' || MP4_TYPES.test(type); }
  var api = {strip: strip, supported: supported};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.lockerMetadata = api;
}(typeof self !== 'undefined' ? self : this));
