/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
// The footer's Privacy & Terms and Report Abuse belong to the server's operator: only https: (and,
// for abuse, mailto:) addresses from server.conf "links" are published; anything else is dropped.
const test = require('node:test'), assert = require('node:assert/strict');
const {operatorLinks} = require('./server');
test('operator links: https and mailto kept, everything else dropped', () => {
  assert.deepEqual(operatorLinks({}), {});
  assert.deepEqual(operatorLinks({links: {privacy: 'https://example.org/privacy', abuse: 'mailto:abuse@example.org'}}),
    {privacy: 'https://example.org/privacy', abuse: 'mailto:abuse@example.org'});
  for (const bad of ['http://example.org', 'javascript:alert(1)', 'https://x.org/"><script>', 'data:text/html,x', 'mailto:no-at-sign', ' https://x.org', 'https://x.org/a b'])
    assert.deepEqual(operatorLinks({links: {privacy: bad, abuse: bad}}), {}, bad);
  assert.deepEqual(operatorLinks({links: {other: 'https://x.org'}}), {});
  assert.deepEqual(operatorLinks({links: {privacy: 'mailto:p@example.org'}}), {}, 'a privacy policy is a page');
});
