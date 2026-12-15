/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
// Keeps docs/SECURITY_INVARIANTS.md honest: every test it names must exist in the file it names.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
test('every executable invariant names a test that exists', () => {
  const doc = fs.readFileSync(path.join(root, 'docs/SECURITY_INVARIANTS.md'), 'utf8').split('## Executable invariants')[1];
  assert.ok(doc, 'section missing');
  const rows = [...doc.matchAll(/^\| ([^|]+?) \| `([^`]+)` \| ((?:[^|\\]|\\\|)+?) \|$/gm)];
  assert.ok(rows.length >= 13, 'rows: ' + rows.length);
  for (const [, invariant, file, title] of rows) {
    const src = fs.readFileSync(path.join(root, file), 'utf8'), t = title.replace(/\\\|/g, '|');
    assert.ok(src.includes("'" + t + "'") || src.includes('"' + t + '"'), invariant + ': ' + file + ' has no test "' + t + '"');
  }
});
