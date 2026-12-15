/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
// Divergence between this repository and the extension: every shared file in the extension tree
// must equal what tools/export-extension-shared.mjs would write, and its manifest must match.
// Also: the website never depends on the extension.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const XC = require(path.join(__dirname, '../..', 'tools', 'extension-dir.js'));
test('the extension\'s shared files and manifest equal this repository\'s export', {skip: XC.SKIP}, async () => {
  const {sharedFiles, manifest} = await import(path.join(__dirname, '../..', 'tools', 'export-extension-shared.mjs'));
  const files = sharedFiles();
  for (const [f, body] of Object.entries(files)) assert.equal(fs.readFileSync(XC.ext(f), 'utf8'), body, f + ' diverged: run node tools/export-extension-shared.mjs');
  assert.equal(fs.readFileSync(XC.ext('shared/SHARED_MANIFEST.json'), 'utf8'), manifest(files));
});
test('the website never depends on the extension', () => {
  const root = path.join(__dirname, '../..');
  for (const f of ['client/index.html', 'client/js/encryption.js', 'client/js/loadencryption.js', 'client/js/updown.js'])
    assert.doesNotMatch(fs.readFileSync(path.join(root, f), 'utf8'), /chrome-extension:\/\/|moz-extension:\/\/|browser\.runtime|chrome\.runtime|extension\/js\//, f);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'install.py'), 'utf8'), /chrome-extension:\/\/|moz-extension:\/\//);
});
