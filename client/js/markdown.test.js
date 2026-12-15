/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const M = require('./markdown.js');
test('only https, http and mailto links are allowed', () => {
  assert.ok(M.safeHref('https://privacysafe.app'));
  assert.ok(M.safeHref('mailto:support@example.org'));
  for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', 'vbscript:x', '/relative', '#frag', 'file:///etc/passwd', ' javascript:alert(1)'])
    assert.strictEqual(M.safeHref(bad), null, bad);
});
