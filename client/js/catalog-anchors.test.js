// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Keys and values are paired by position in the catalog's blocks; a block with one value too
// many or too few shifts every later string (once, "Edit memo" showed as "Dark"). Known
// strings from the start, middle and end of the catalog must still be where they belong.
'use strict';
const test = require('node:test'), assert = require('node:assert');
test('catalog values line up with their keys', () => {
  const en = require('./i18n-strings.js').strings.en;
  const anchors = {lockIt: 'Lock it', download: 'Download', copy: 'Copy', thDark: 'Dark', editMemo: 'Edit memo',
    pagePrev: 'Previous', pageNext: 'Next', exTransferReady: 'Ready', loViewOnce: 'View once', loMetaAnyway: 'Send original'};
  for (const [k, v] of Object.entries(anchors)) assert.strictEqual(en[k], v, k);
});
