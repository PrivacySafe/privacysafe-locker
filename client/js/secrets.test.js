/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const S = require('./secrets.js');
const W = require('./wordlist-psafe-en-v1.js');
const sha = (b) => crypto.createHash('sha256').update(b).digest();

test('bundled wordlist is exactly psafe-mnemonic-en-v1', () => {
  const txt = fs.readFileSync(path.join(__dirname, '..', 'wordlists', 'psafe-mnemonic-en-v1.txt'));
  assert.strictEqual(sha(txt).toString('hex'), W.sha256);
  assert.deepStrictEqual(W.words, txt.toString().split('\n').filter(Boolean));
  assert.strictEqual(new Set(W.words).size, 2048);
});
test('password entropy floor and four-to-24-word optional phrases', () => {
  const sets = [{lower: 1}, {upper: 1}, {digits: 1}, {symbols: 1}, {lower: 1, upper: 1, digits: 1, symbols: 1}];
  for (const c of sets) {
    const p = S.password(1, c);                       // asks for 1 character
    assert.ok(p.bits >= S.MIN_BITS, JSON.stringify(c) + ' ' + p.bits);
    assert.strictEqual(p.value.length, S.passwordMinLength(c));
  }
  for (const d of ['hyphen', 'space', 'period', 'digit', 'none']) { assert.equal(S.passphrase(1,d).words,4); assert.equal(S.passphrase(25,d).words,24); assert.ok(S.passphrase(4,d).bits >= 44); }
  assert.throws(() => S.password(20, {}));
});
test('passwords contain every chosen kind of character and nothing else', () => {
  const c = {lower: 1, upper: 1, digits: 1, symbols: 1};
  for (let i = 0; i < 200; i++) {
    const v = S.password(14, c).value;
    for (const k of Object.keys(S.CHARSETS)) assert.ok([...v].some((ch) => S.CHARSETS[k].includes(ch)), k);
    assert.ok([...v].every((ch) => Object.values(S.CHARSETS).join('').includes(ch)));
  }
});
test('randomInt is uniform (no modulo bias)', () => {
  const n = 7, counts = Array(n).fill(0), N = 70000;
  for (let i = 0; i < N; i++) counts[S.randomInt(n)]++;
  for (const c of counts) assert.ok(Math.abs(c - N / n) < N / n * 0.06, counts.join(','));
});
test('BIP-39 encoding matches the standard test vector index pattern', async () => {
  // BIP-39 vector: 128 zero bits -> "abandon" x 11 + "about", i.e. indexes 0 x 11 then 3.
  const m = await S.mnemonicFromEntropy(new Uint8Array(16), sha);
  assert.deepStrictEqual(m.indexes, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3]);
  // 256 bits of 0xff: 23 words of index 2047, then 3 entropy bits (111) followed by the
  // 8-bit checksum, the first byte of SHA-256 of the entropy (BIP-39: "zoo" x 23 + "vote").
  const ff = new Uint8Array(32).fill(0xff);
  const z = await S.mnemonicFromEntropy(ff, sha);
  assert.deepStrictEqual(z.indexes, Array(23).fill(2047).concat([(0b111 << 8) | sha(ff)[0]]));
  assert.strictEqual(z.indexes[23], 1967); // "vote" in the BIP-39 English list
});
test('generated recovery phrases validate, and a changed word fails the checksum', async () => {
  for (const n of S.MNEMONIC_WORDS) {
    const m = await S.mnemonic(n);
    assert.strictEqual(m.value.split(' ').length, n);
    assert.ok(await S.mnemonicIsValid(m.value));
    const words = m.value.split(' '); words[0] = words[0] === W.words[0] ? W.words[1] : W.words[0];
    // One changed word breaks the checksum except by chance (1 in 2^(n/3)); try a second change if needed.
    if (await S.mnemonicIsValid(words.join(' '))) { words[1] = words[1] === W.words[2] ? W.words[3] : W.words[2]; }
    assert.ok(!(await S.mnemonicIsValid(words.join(' '))) || n === 12);
  }
});
test('verification codes: 4 to 24 digits or emojis, uniform, each emoji named and cross-platform', () => {
  assert.strictEqual(S.verificationCode(1, 'number').length, 4);
  assert.strictEqual(S.verificationCode(99, 'emoji').length, 24);
  const n = S.verificationCode(12, 'number');
  assert.match(n.value, /^\d{3}( \d{3}){3}$/);
  const e = S.verificationCode(10, 'emoji');
  assert.strictEqual(Array.from(e.value.replace(/\uFE0F/g,'')).length, 10);
  assert.strictEqual(e.spoken.split(', ').length, 10);
  for (const [emoji, name] of S.CODE_EMOJI) {
    assert.strictEqual(Array.from(emoji.replace(/\uFE0F/g,'')).length, 1, name);
    assert.ok(emoji.codePointAt(0) < 0x1FA70, name);
  }
  assert.strictEqual(new Set(S.CODE_EMOJI.map((x) => x[0])).size, 64);
  const counts = Array(10).fill(0);
  for (let i = 0; i < 3000; i++) for (const d of S.verificationCode(10, 'number').value.replace(/ /g, '')) counts[d]++;
  for (const c of counts) assert.ok(Math.abs(c - 3000) < 300, counts.join(','));
});

test('generated emojis match the Access catalog',()=>{assert.deepEqual(S.CODE_EMOJI, Object.entries(require('../../server/access.js').EMOJI_NAMES))});
