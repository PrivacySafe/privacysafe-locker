/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * The account recovery phrase: 24 words for 256 bits with a checksum; typos refused on the device;
 * the verifier matches an independent HKDF-SHA-512 (published vector). */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const R = require('./recovery.js'), WL = require('./wordlist-psafe-en-v1.js'), list = WL.words || WL;
const ref = (e) => Buffer.from(crypto.hkdfSync('sha512', Buffer.from(e), Buffer.from('PrivacySafe Locker recovery v1'), Buffer.from('verifier'), 32)).toString('base64url');
test('a new phrase is 24 known words that decode back to its 256 bits', async () => {
  for (let i = 0; i < 20; i++) {
    const p = await R.newPhrase();
    assert.equal(p.words.length, 24); assert.equal(p.entropy.length, 32); assert.ok(p.words.every(w => list.includes(w)));
    assert.deepEqual(Buffer.from(await R.entropyOf(p.words.join(' '))), Buffer.from(p.entropy));
  }
});
test('typing is forgiving; mistakes are refused on the device (checksum, length, unknown word)', async () => {
  const p = await R.newPhrase(), phrase = p.words.join(' ');
  const numbered = p.words.map((w, i) => (i + 1) + '. ' + w.toUpperCase()).join('\n   ');
  assert.equal(await R.verifier(numbered), await R.verifier(phrase));
  const swapped = p.words.slice(); swapped[5] = list[(list.indexOf(swapped[5]) + 1) % 2048];
  // The 8-bit checksum catches almost every wrong word; the rare one it misses is a different phrase,
  // so a wrong word never gives the original verifier.
  const wrong = await R.verifier(swapped.join(' ')); assert.ok(wrong === null || wrong !== await R.verifier(phrase));
  assert.equal(await R.verifier(p.words.slice(0, 23).join(' ')), null);
  assert.equal(await R.verifier(p.words.slice(0, 23).concat(['notaword']).join(' ')), null);
});
test('the verifier matches an independent HKDF-SHA-512 (vector: entropy 00..1f)', async () => {
  const e = new Uint8Array(32).map((_, i) => i);
  const v = await R.verifierFromEntropy(e);
  assert.equal(v, ref(e)); assert.match(v, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(v, 'yyPgF6QiJOj9kOrHMRMbzrpd1ea2bv7CAmRYTJqIlss');
});

test('revocation code: PSR- and 52 letters (256 bits); typing is forgiving; verifier matches an independent HKDF', async () => {
  const code = R.newRevocationCode();
  assert.match(code, /^PSR(-[A-Z2-7]{4}){13}$/);
  const bytes = R.revocationBytes(code); assert.equal(bytes.length, 32);
  const want = Buffer.from(crypto.hkdfSync('sha512', Buffer.from(bytes), Buffer.from('PrivacySafe Locker revocation v1'), Buffer.from('verifier'), 32)).toString('base64url');
  assert.equal(await R.revocationVerifier(code.toLowerCase().replace(/-/g, ' ')), want);
  assert.equal(await R.revocationVerifier(code.slice(0, -1)), null, 'incomplete');
  assert.equal(await R.revocationVerifier('PSF-AAAA-BBBB-CCCC'), null, 'an access code is not a revocation code');
});
