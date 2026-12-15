/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Account recovery phrase: 24 words from the PrivacySafe wordlist (2,048 words, 11 bits each),
 * encoding 256 random bits plus an 8-bit SHA-256 checksum (BIP-39 sizing, Locker's own dictionary:
 * not a wallet phrase). Made on this device; only a one-way verifier is ever sent:
 *
 *   verifier = HKDF-SHA-512(ikm = the 256-bit entropy, salt = "PrivacySafe Locker recovery v1",
 *                           info = "verifier", 32 bytes), sent as base64url
 *
 * The server stores only a keyed hash of the verifier. 256 bits keep about 128 bits of strength
 * against quantum search, and no public-key cryptography is involved.
 */
(function (root) {
  'use strict';
  var S = function () { return root.lockerSecrets || (typeof require === 'function' ? require('./secrets.js') : null); };
  var subtle = function () { return (root.crypto || require('crypto').webcrypto).subtle; };
  var rand = function (n) { var b = new Uint8Array(n); (root.crypto || require('crypto').webcrypto).getRandomValues(b); return b; };
  var LABEL = new TextEncoder().encode('PrivacySafe Locker recovery v1'), INFO = new TextEncoder().encode('verifier');
  var WORDS = 24;
  function sha256(b) { return subtle().digest('SHA-256', b); }
  function wordlist() { var w = root.psafeWordlist || (typeof require === 'function' ? require('./wordlist-psafe-en-v1.js') : null); return w ? (w.words || w) : []; }
  // A new phrase: {words: [24 words], entropy: Uint8Array(32)}.
  function newPhrase() {
    var e = rand(32);
    return S().mnemonicFromEntropy(e, sha256).then(function (m) { return {words: m.words, entropy: e}; });
  }
  // Normalize what a person typed or pasted: lower case, any spacing, numbering like "1." removed.
  function normalize(text) {
    return String(text || '').toLowerCase().replace(/\d+[.)]/g, ' ').split(/[\s,;]+/).filter(Boolean);
  }
  // Entropy from a phrase, or null when it is not 24 known words with a valid checksum.
  function entropyOf(text) {
    var ws = normalize(text), list = wordlist();
    if (ws.length !== WORDS) return Promise.resolve(null);
    var idx = ws.map(function (w) { return list.indexOf(w); });
    if (idx.some(function (i) { return i < 0; })) return Promise.resolve(null);
    var bits = idx.map(function (i) { return i.toString(2).padStart(11, '0'); }).join(''), e = new Uint8Array(32);
    for (var i = 0; i < 32; i++) e[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
    return S().mnemonicFromEntropy(e, sha256).then(function (m) { return m.words.join(' ') === ws.join(' ') ? e : null; });
  }
  function b64url(bytes) { var s = ''; new Uint8Array(bytes).forEach(function (c) { s += String.fromCharCode(c); }); return (root.btoa ? root.btoa(s) : Buffer.from(s, 'binary').toString('base64')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function verifierFromEntropy(e) {
    return subtle().importKey('raw', e, 'HKDF', false, ['deriveBits']).then(function (k) {
      return subtle().deriveBits({name: 'HKDF', hash: 'SHA-512', salt: LABEL, info: INFO}, k, 256);
    }).then(b64url);
  }
  // The verifier for a typed phrase, or null if the phrase is not valid (checked here, never sent).
  function verifier(text) { return entropyOf(text).then(function (e) { return e ? verifierFromEntropy(e) : null; }); }
  // Revocation code: 256 random bits as PSR- and 52 base32 letters (groups of four). It can only end
  // access. Only HKDF-SHA-512(code bytes, "PrivacySafe Locker revocation v1", "verifier") is sent.
  var B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', RLABEL = new TextEncoder().encode('PrivacySafe Locker revocation v1');
  function newRevocationCode() {
    var b = rand(32), bits = '', out = '';
    b.forEach(function (x) { bits += x.toString(2).padStart(8, '0'); });
    bits += '0000';   // 256 bits -> 52 letters of 5 bits
    for (var i = 0; i < 52; i++) out += B32[parseInt(bits.slice(i * 5, i * 5 + 5), 2)];
    return 'PSR-' + out.match(/.{4}/g).join('-');
  }
  function revocationBytes(text) {
    var t = String(text || '').toUpperCase().replace(/^\s*PSR/, '').replace(/[^A-Z2-7]/g, '');
    if (t.length !== 52) return null;
    var bits = ''; for (var i = 0; i < 52; i++) bits += B32.indexOf(t[i]).toString(2).padStart(5, '0');
    if (!/^0{4}$/.test(bits.slice(256))) return null;
    var b = new Uint8Array(32); for (var j = 0; j < 32; j++) b[j] = parseInt(bits.slice(j * 8, j * 8 + 8), 2);
    return b;
  }
  function revocationVerifier(text) {
    var b = revocationBytes(text); if (!b) return Promise.resolve(null);
    return subtle().importKey('raw', b, 'HKDF', false, ['deriveBits']).then(function (k) {
      return subtle().deriveBits({name: 'HKDF', hash: 'SHA-512', salt: RLABEL, info: INFO}, k, 256);
    }).then(b64url);
  }
  var api = {newRevocationCode: newRevocationCode, revocationBytes: revocationBytes, revocationVerifier: revocationVerifier, WORDS: WORDS, newPhrase: newPhrase, normalize: normalize, entropyOf: entropyOf, verifier: verifier, verifierFromEntropy: verifierFromEntropy};
  root.lockerRecovery = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
