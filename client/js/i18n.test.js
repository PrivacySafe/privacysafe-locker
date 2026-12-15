/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const S = require('./i18n-strings.js');
const ORDER = ['en', 'es', 'fr', 'de', 'pt', 'zh-CN', 'zh-HK', 'ja', 'ar', 'he', 'ru', 'hi', 'bn', 'tr', 'ko', 'vi', 'sw'];
test('all 17 languages, in the requested order, with a native name and direction', () => {
  assert.deepStrictEqual(S.langs.map((l) => l.code), ORDER);
  for (const l of S.langs) assert.ok(l.name && (l.dir === 'ltr' || l.dir === 'rtl'));
  assert.deepStrictEqual(S.langs.filter((l) => l.dir === 'rtl').map((l) => l.code), ['ar', 'he']);
});
test('every language has every string, non-empty, with the same placeholders', () => {
  for (const l of ORDER) {
    assert.strictEqual(S.lengths[l], S.keys.length, l);
    for (const k of S.keys) {
      const v = S.strings[l][k], en = S.strings.en[k];
      assert.ok(typeof v === 'string' && v.trim(), l + ' ' + k);
      assert.deepStrictEqual((v.match(/\{\w+\}/g) || []).sort(), (en.match(/\{\w+\}/g) || []).sort(), l + ' ' + k + ' placeholders');
    }
  }
});
test('strings are valid Unicode text with each script present, and no markup', () => {
  const scripts = {'zh-CN': /\p{Script=Han}/u, 'zh-HK': /\p{Script=Han}/u, ja: /\p{Script=Hiragana}|\p{Script=Katakana}/u, ar: /\p{Script=Arabic}/u,
    he: /\p{Script=Hebrew}/u, ru: /\p{Script=Cyrillic}/u, hi: /\p{Script=Devanagari}/u, bn: /\p{Script=Bengali}/u, ko: /\p{Script=Hangul}/u};
  for (const l of ORDER) for (const k of S.keys) {
    const v = S.strings[l][k];
    assert.strictEqual(v, v.normalize('NFC'), l + ' ' + k + ' not NFC');
    assert.ok(!/[<>]|\uFFFD|[\u0000-\u0008]/.test(v), l + ' ' + k);
    assert.ok(Buffer.from(v, 'utf8').toString('utf8') === v);
  }
  for (const [l, re] of Object.entries(scripts)) assert.ok(re.test(S.strings[l].homeTitle), l);
  // Simplified and Traditional really differ (Mandarin vs Cantonese).
  assert.notStrictEqual(S.strings['zh-CN'].homeTitle, S.strings['zh-HK'].homeTitle);
  assert.ok(/嘅|咗|噉|係|喺/.test(Object.values(S.strings['zh-HK']).join('')), 'Cantonese particles');
});
