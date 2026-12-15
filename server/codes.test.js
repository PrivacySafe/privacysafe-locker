/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Codes pasted from an email, a chat or a note still match what was issued.
 */
'use strict';
const test = require('node:test'), assert = require('node:assert'), C = require('./codes');
test('invitations (admin-made) are forgiving', () => {
  const want = 'ABCD-EFGH-IJKL-MNOP-QRST';
  for (const v of [want, 'abcd-efgh-ijkl-mnop-qrst', 'ABCDEFGHIJKLMNOPQRST', 'ABCD EFGH IJKL MNOP QRST', 'ABCD-EFGH-\nIJKL-MNOP-QRST',
                   '"ABCD-EFGH-IJKL-MNOP-QRST".', '<ABCD-EFGH-IJKL-MNOP-QRST>', '\u201CABCD-EFGH-IJKL-MNOP-QRST\u201D', 'ABCD--EFGH-IJKL-MNOP-QRST', 'ABCD-EFGH-1JKL-MNOP-QRST'])
    assert.strictEqual(C.invitation(v), want, JSON.stringify(v));
  assert.strictEqual(C.invitation('ABCD-EFGH-IJKL-M0P8-QRST'), 'ABCD-EFGH-IJKL-MOPB-QRST', '0 and 8 read as O and B');
});
test('invitations (shop-made) pass through exactly, dashes and case kept', () => {
  const shop = 'aB3-_xYz09aB3-_xYz09aB3-_xYz09aB3-_xYz09aB3';
  assert.strictEqual(shop.length, 43);
  for (const v of [shop, ' ' + shop + ' ', '"' + shop + '".', shop.slice(0, 20) + '\n' + shop.slice(20), '<' + shop + '>'])
    assert.strictEqual(C.invitation(v), shop, JSON.stringify(v));
});
test('access references are forgiving', () => {
  const want = 'PSF-ZIQ6-BO2I-ZYOR';
  for (const v of [want, 'psf-ziq6-bo2i-zyor', 'ZIQ6BO2IZYOR', 'PSF ZIQ6 BO2I ZYOR', 'PSF-PSF-ZIQ6-BO2I-ZYOR', 'PSFZIQ6BO2IZYOR', 'psf ziq6-b02i-zy0r.'])
    assert.strictEqual(C.reference(v), want, JSON.stringify(v));
  assert.strictEqual(C.reference('PSFABCDEFGHI'), 'PSF-PSFA-BCDE-FGHI', 'a reference beginning with PSF stays whole');
});
