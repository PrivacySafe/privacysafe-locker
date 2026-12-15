/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Text carrier for "Hide or reveal" (experimental): an encrypted PSS1 payload written as invisible
 * characters inside ordinary text, chosen explicitly by the person and never added to anything
 * automatically. Inspired by StegCloak's hide/reveal idea, not its encryption (Locker's own
 * authenticated encryption is applied first, in stego-core.js).
 *
 * Four invisible mathematical format characters carry two bits each: U+2061 FUNCTION APPLICATION,
 * U+2062 INVISIBLE TIMES, U+2063 INVISIBLE SEPARATOR, U+2064 INVISIBLE PLUS. They almost never occur
 * in prose, so legitimate zero-width joiners (emoji, Arabic, Indic scripts) are never used, moved or
 * confused with hidden data. The run is placed after the first complete grapheme cluster, so no
 * emoji, accent or joined sequence is split and the visible text stays exactly as written.
 */
(function (global) {
  'use strict';
  var SYMBOLS = ['\u2061', '\u2062', '\u2063', '\u2064'], MAX_BYTES = 512, MAX_COVER = 20000;
  var IS_SYMBOL = /[\u2061-\u2064]/;
  function firstGraphemeEnd(s) {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) { var it = new Intl.Segmenter(undefined, {granularity: 'grapheme'}).segment(s)[Symbol.iterator]().next(); return it.done ? 0 : it.value.segment.length; }
    var cp = s.codePointAt(0); return cp === undefined ? 0 : cp > 0xFFFF ? 2 : 1;
  }
  // Hide payload bytes in cover text. Throws if the cover already holds these characters.
  function hide(cover, bytes) {
    cover = String(cover || '');
    if (!cover.trim()) throw Error('Write some visible text to hide the message in');
    if (cover.length > MAX_COVER) throw Error('The visible text is too long');
    if (IS_SYMBOL.test(cover)) throw Error('This text already contains hidden characters');
    if (!(bytes instanceof Uint8Array) || bytes.length > MAX_BYTES) throw Error('Too large for text');
    var run = '';
    for (var i = 0; i < bytes.length; i++) for (var s = 6; s >= 0; s -= 2) run += SYMBOLS[(bytes[i] >> s) & 3];
    var at = firstGraphemeEnd(cover);
    return cover.slice(0, at) + run + cover.slice(at);
  }
  // Read hidden payload bytes (in order, wherever they are). Returns null when there are none.
  var MAX_SCAN = 200000;   // characters examined at most, checked before any scanning
  function reveal(text) {
    if (String(text || '').length > MAX_SCAN) throw Error('The text is too long to check');
    var bits = [];
    for (var ch of String(text || '')) { var k = SYMBOLS.indexOf(ch); if (k >= 0) bits.push(k); }
    if (!bits.length) return null;
    if (bits.length % 4 || bits.length / 4 > MAX_BYTES) throw Error('The hidden characters are damaged or incomplete');
    var out = new Uint8Array(bits.length / 4);
    for (var j = 0; j < out.length; j++) out[j] = (bits[4 * j] << 6) | (bits[4 * j + 1] << 4) | (bits[4 * j + 2] << 2) | bits[4 * j + 3];
    return out;
  }
  // The visible text with the hidden run removed (only our four characters; nothing else touched).
  function visible(text) { return String(text || '').replace(/[\u2061-\u2064]/g, ''); }
  // Report invisible and direction-changing characters, with counts. Removes nothing: joiners and
  // variation selectors are often legitimate (emoji, Arabic, Indic), so they are described, not judged.
  var KINDS = [
    ['locker', /[\u2061-\u2064]/g, 'Invisible mathematical characters (also used by Locker for hidden messages)'],
    ['zero-width', /[\u200B\u2060\uFEFF]/g, 'Zero-width spaces and word joiners'],
    ['joiner', /[\u200C\u200D]/g, 'Zero-width joiners and non-joiners (often legitimate in emoji and some scripts)'],
    ['direction', /[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/g, 'Direction controls (can make text display differently from its order)'],
    ['tag', /[\u{E0000}-\u{E007F}]/gu, 'Tag characters (invisible; legitimate only in some flag emoji)'],
    ['variation', /[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]/gu, 'Variation selectors (often legitimate in emoji)'],
    ['filler', /[\u00AD\u115F\u1160\u3164\uFFA0\u180E\u034F]/g, 'Soft hyphens, fillers and other invisible marks'],
  ];
  function inspect(text) {
    var s = String(text || ''), found = [];
    if (s.length > MAX_SCAN) return {findings: [], skipped: true};   // reported as not checked, never as clean
    KINDS.forEach(function (k) { var m = s.match(k[1]); if (m) found.push({kind: k[0], count: m.length, description: k[2]}); });
    return {length: s.length, findings: found};
  }
  var api = {hide: hide, reveal: reveal, visible: visible, inspect: inspect, MAX_BYTES: MAX_BYTES};
  global.lockerStegoText = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
