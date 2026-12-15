// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Every visible label in the app's markup has a translation key (data-i18n), so nothing
// stays in English for people using another language. (The documentation screenshots
// once showed "Edit memo" in English in every language.)
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
// Text that code replaces at runtime with translated text, or that is shown only when
// JavaScript is off (and so cannot be translated).
const ALLOWED_IDS = ['locker-upload-limit-hint', 'finallink', 'locker-expiry-hint'];
const SKIP_FILES = /test|i18n-strings|highlight|zepto|contact-files/;
test('no visible English text without a translation key in the app markup', () => {
  const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.js') && !SKIP_FILES.test(f)).map(f => path.join(__dirname, f));
  files.push(path.join(__dirname, '..', 'index.html'));
  const found = [];
  for (const f of files) {
    let s = fs.readFileSync(f, 'utf8');
    s = s.replace(/<noscript>[\s\S]*?<\/noscript>/g, '');
    const re = /<(button|a|label|span|h[1-6]|p|legend|option|small|strong|summary)\b([^>]*)>([^<>{}]*[A-Za-z]{3,}[^<>{}]*)<\/\1>/g;
    let m;
    while ((m = re.exec(s))) {
      const attrs = m[2], text = m[3].trim();
      // translate="no" marks proper names and official titles (a company, a license) that stay as written.
      if (/data-i18n|translate="no"/.test(attrs) || /^['"$\\]|^\s*'\s*\+/.test(text) || /\+\s*'$/.test(text)) continue;
      if (ALLOWED_IDS.some(id => attrs.includes('id=\\"' + id + '\\"') || attrs.includes('id="' + id + '"'))) continue;
      if (/^(PrivacySafe|Locker|PrivacySafe Locker)$/.test(text)) continue;
      found.push(path.basename(f) + ': ' + text.slice(0, 60));
    }
  }
  assert.deepStrictEqual(found, []);
});
