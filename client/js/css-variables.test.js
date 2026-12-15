/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
// CSS custom properties fail silently: a variable defined as itself, or one that is used but
// never defined (without a fallback), makes the property fall back to inherited or initial
// values with no error. Both once left secondary text and image checkerboards unstyled.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..', '..');
const sheets = ['client/css', 'docs-site/assets'].flatMap(d => fs.readdirSync(path.join(root, d)).filter(f => f.endsWith('.css')).map(f => path.join(d, f)));
// Stylesheets in one folder are loaded together (docs pages load ps-base.css, then docs.css),
// so definitions are pooled per folder.
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const pooled = {};
for (const sheet of sheets) for (const m of read(sheet).matchAll(/(--[A-Za-z0-9-]+)\s*:/g)) (pooled[path.dirname(sheet)] ||= new Set()).add(m[1]);
for (const sheet of sheets) {
  const css = read(sheet);
  test('CSS variables in ' + sheet + ' are defined and never defined as themselves', () => {
    const defined = pooled[path.dirname(sheet)];
    for (const m of css.matchAll(/(--[A-Za-z0-9-]+)\s*:\s*var\(\s*(--[A-Za-z0-9-]+)\s*\)/g))
      assert.notEqual(m[1], m[2], sheet + ': ' + m[1] + ' is defined as itself');
    const missing = [...css.matchAll(/var\(\s*(--[A-Za-z0-9-]+)\s*\)/g)].map(m => m[1]).filter(v => !defined.has(v));
    assert.deepEqual([...new Set(missing)], [], sheet + ': used but never defined (and no fallback)');
  });
}
