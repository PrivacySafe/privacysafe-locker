/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * PSS1: the compact authenticated message hidden by "Hide or reveal" (experimental), independent of
 * the carrier (photo or text). Loaded in a worker after encryption.js, whose reviewed passphrase
 * normalization (plkNormalizePassphrase) and scrypt (plkScrypt, N=2^17 r=8 p=1) it reuses unchanged.
 * PLK3, the hosted-file format, is not affected.
 *
 *   payload = salt(16) || nonce(12) || ciphertext || tag(16), total length one of BUCKETS
 *   base    = passphrase mode: scrypt(normalized passphrase, label || salt)   (32 bytes)
 *             key mode:        the 32-byte random key (never stored in the carrier)
 *   key     = HKDF-SHA-512(base, salt, "PrivacySafe Locker PSS1 key|" + mode + "|" + carrier)
 *   AAD     = "PSS1|" + mode + "|" + carrier + "|" + total length
 *   plain   = type(1) || length(2, big-endian) || UTF-8 content || zero padding
 *
 * No magic, version or length field is stored: every embedded byte is salt, nonce or AES-GCM output,
 * so the format itself gives a detector nothing to recognize (the carrier's statistics still can).
 * The reader tries each bucket length against the tag; scrypt runs once (the salt comes first).
 * Version, mode, carrier and length are bound in the AAD and the key, so a mix-up or downgrade fails.
 */
'use strict';
const PSS = {
  BUCKETS: [128, 256, 512, 1024, 2048, 4096, 8192, 16384],
  OVERHEAD: 16 + 12 + 16, HEADER: 3,
  TYPES: {text: 1, link: 2, secret: 3},
  MODES: ['passphrase', 'key'], CARRIERS: ['png', 'text'],
  MIN_WORDS: 4,
};
const PSS_UTF8 = new TextEncoder();
function pssCheck(opts) {
  if (!PSS.MODES.includes(opts.mode)) throw Error('Unsupported protection');
  if (!PSS.CARRIERS.includes(opts.carrier)) throw Error('Unsupported carrier');
  if (opts.mode === 'key' && !(opts.secret instanceof Uint8Array && opts.secret.length === 32)) throw Error('The key must be 256 bits');
  if (opts.mode === 'passphrase') {
    // At least 12 characters, or at least four words (the generated word passphrases). Length is not
    // entropy: the interface recommends the generated passphrase or the random key (Enhanced).
    const norm = plkNormalizePassphrase(opts.secret), words = String(opts.secret).trim().split(/\s+/).filter(w => /^\p{L}{3,}$/u.test(w)).length;   // counted as typed: normalizing removes spaces
    if (norm.length < 12 && words < 4) throw Error('Passphrase too short');
  }
}
async function pssKey(opts, salt, total) {
  let base;
  if (opts.mode === 'passphrase') {
    const label = PSS_UTF8.encode('PrivacySafe Locker PSS1 passphrase salt\0');
    const s = new Uint8Array(label.length + salt.length); s.set(label, 0); s.set(salt, label.length);
    base = await plkScrypt(PSS_UTF8.encode(plkNormalizePassphrase(opts.secret)), s, PLK_SCRYPT.N, PLK_SCRYPT.r, PLK_SCRYPT.p, 32);
  } else base = opts.secret;
  const ikm = await crypto.subtle.importKey('raw', base, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name: 'HKDF', hash: 'SHA-512', salt, info: PSS_UTF8.encode('PrivacySafe Locker PSS1 key|' + opts.mode + '|' + opts.carrier)},
    ikm, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
}
function pssAad(opts, total) { return PSS_UTF8.encode('PSS1|' + opts.mode + '|' + opts.carrier + '|' + total); }
function pssBucket(contentLength, max) {
  const need = PSS.OVERHEAD + PSS.HEADER + contentLength;
  const b = PSS.BUCKETS.find(x => x >= need && x <= max);
  if (!b) throw Error('Too large for this carrier');
  return b;
}
// Seal content. opts: {mode, secret, carrier, type, content (string), max (carrier capacity, bytes)}.
// _salt/_nonce are for published test vectors only.
async function pssSeal(opts) {
  pssCheck(opts);
  const type = PSS.TYPES[opts.type]; if (!type) throw Error('Unsupported content type');
  const body = PSS_UTF8.encode(String(opts.content || ''));
  if (body.length > 0xFFFF) throw Error('Too large for this carrier');
  const total = pssBucket(body.length, Math.min(opts.max || PSS.BUCKETS[PSS.BUCKETS.length - 1], PSS.BUCKETS[PSS.BUCKETS.length - 1]));
  const plain = new Uint8Array(total - PSS.OVERHEAD);
  plain[0] = type; plain[1] = body.length >> 8; plain[2] = body.length & 255; plain.set(body, 3);
  const salt = opts._salt || crypto.getRandomValues(new Uint8Array(16)), nonce = opts._nonce || crypto.getRandomValues(new Uint8Array(12));
  const key = await pssKey(opts, salt, total);
  const ct = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv: nonce, additionalData: pssAad(opts, total), tagLength: 128}, key, plain));
  const out = new Uint8Array(total); out.set(salt, 0); out.set(nonce, 16); out.set(ct, 28);
  return out;
}
// Open the payload at the start of `bytes` (the carrier may hold more). Throws one generic error
// for any failure (wrong secret, no message, tampering), so the result reveals nothing more.
async function pssOpen(opts) {
  pssCheck(opts);
  const bytes = opts.bytes;
  if (!(bytes instanceof Uint8Array) || bytes.length < PSS.BUCKETS[0]) throw Error('No hidden message found');
  const salt = bytes.slice(0, 16), nonce = bytes.slice(16, 28);
  let key = null;
  for (const total of PSS.BUCKETS) {
    if (total > bytes.length) break;
    if (!key) key = await pssKey(opts, salt, total);
    let plain;
    try { plain = new Uint8Array(await crypto.subtle.decrypt({name: 'AES-GCM', iv: nonce, additionalData: pssAad(opts, total), tagLength: 128}, key, bytes.slice(28, total))); }
    catch (_) { continue; }
    const type = Object.keys(PSS.TYPES).find(k => PSS.TYPES[k] === plain[0]), len = (plain[1] << 8) | plain[2];
    if (!type || 3 + len > plain.length) throw Error('No hidden message found');
    for (let i = 3 + len; i < plain.length; i++) if (plain[i] !== 0) throw Error('No hidden message found');
    return {type, content: new TextDecoder('utf-8', {fatal: true}).decode(plain.subarray(3, 3 + len)), length: total};
  }
  throw Error('No hidden message found');
}
if (typeof module !== 'undefined') module.exports = {PSS, pssSeal, pssOpen};
