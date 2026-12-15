/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * weblabels.html (the JavaScript license page, for LibreJS) must list every script the
 * client ships, every listed file must exist, and every first-party script must carry
 * an SPDX licence header.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'weblabels.html'), 'utf8');
// Any link in the table counts: a minified file lists its unminified source beside it.
const listed = new Set([...html.matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]));
// Third-party files get their licence from REUSE.toml instead of a header.
// Built in two parts so licence scanners don't read this line as a licence tag.
const TAG = new RegExp('SPDX-' + 'License-Identifier:');
const reuse = fs.readFileSync(path.join(root, '..', 'REUSE.toml'), 'utf8');
const shipped = fs.readdirSync(path.join(root, 'js')).filter((f) => (/\.m?js$/.test(f)) && !/\.test\.m?js$/.test(f)).map((f) => 'js/' + f)
  .concat(fs.existsSync(path.join(root, 'deps')) ? fs.readdirSync(path.join(root, 'deps')).filter((f) => f.endsWith('.js')).map((f) => 'deps/' + f) : []);

test('every shipped script is on the JavaScript license page', () => {
  const missing = shipped.filter((f) => !listed.has(f) && !listed.has('./' + f));
  assert.deepStrictEqual(missing, []);
});
test('every script on the license page exists', () => {
  // The Privacy Pass bundle is generated (server/privacy-pass-lab/build-client.mjs); source-only trees
  // do not contain it, built trees and packages do, and it stays listed for both.
  const generated = new Set(['js/privacy-pass-bundle.mjs']);
  const gone = [...listed].filter((f) => /\.m?js$/.test(f) && !generated.has(f) && !fs.existsSync(path.join(root, f.replace(/^\.\//, ''))));
  assert.deepStrictEqual(gone, []);
});
test('first-party scripts carry SPDX licence headers', () => {
  const bare = shipped.filter((f) => f.startsWith('js/') && !reuse.includes('client/' + f)).filter((f) => !TAG.test(fs.readFileSync(path.join(root, f), 'utf8').slice(0, 600)));
  assert.deepStrictEqual(bare, []);
});
