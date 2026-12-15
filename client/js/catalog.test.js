// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Every translation key is defined once: a key used twice silently overwrites the first
// (contact export's "Your files" heading once showed the extension's "Ready").
'use strict';
const test = require('node:test'), assert = require('node:assert');
test('no translation key is defined twice', () => {
  const S = require('./i18n-strings.js');
  const seen = new Set(), dup = S.keys.filter(k => seen.has(k) || !seen.add(k));
  assert.deepStrictEqual(dup, []);
});
