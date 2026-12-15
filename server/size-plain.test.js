// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// The largest plaintext advertised to clients always fits the encrypted limit after padding.
'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {paddedSize, plainFor, limits} = require('./size-policy');
const cipher = (n) => { const p = paddedSize(n); return p + 24 + 4096 + 16 + 16 * Math.ceil(p / 1048576); };
test('under the 2 GiB guard the largest file is 1920 MiB: anything larger pads to 2 GiB and no longer fits', () => {
  assert.equal(plainFor(2147483648), 1920 * 1048576);
  assert.ok(cipher(1920 * 1048576) <= 2147483648);
  assert.ok(cipher(1920 * 1048576 + 1) > 2147483648);
});
test('for every configured size, the advertised plaintext fits and one byte more does not', () => {
  for (const [v, u] of [[1, 'MB'], [64, 'MB'], [100, 'MB'], [500, 'MB'], [1, 'GB'], [1500, 'MB'], [1800, 'MB']]) {
    const l = limits(v, u), n = plainFor(l.maxCipher);
    assert.ok(n >= l.maxPlain, v + u + ': the installer\'s limit is never cut');
    assert.ok(cipher(n) <= l.maxCipher && cipher(n + 1) > l.maxCipher, v + u);
  }
});
test('the settings a client reads never offer more than fits', async () => {
  const s = require('fs').readFileSync(require('path').join(__dirname, 'server.js'), 'utf8');
  assert.match(s, /maximum_plaintext_file_size:plainLimit\(\)/);
  assert.doesNotMatch(s, /maximum_file_size-1048576/, 'no flat one-megabyte guess');
});
