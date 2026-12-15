// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// The access reference field: PSF- is filled in, and a pasted or typed reference is
// formatted however it was copied (the app and the extension share the same rules).
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
function load(file) {
  const src = fs.readFileSync(path.isAbsolute(file) ? file : path.join(__dirname, file), 'utf8');
  return new Function(src.match(/function formatRef[\s\S]*?\n\s*}\n/)[0] + 'return formatRef;')();
}
const XC=require(require('node:path').join(__dirname,'../..','tools','extension-dir.js'));
for (const [name, file] of [['app', 'access-grants.js']].concat(XC.HAVE_EXT ? [['extension', XC.ext('js/popup.js')]] : [])) {
  test('reference formatting (' + name + ')', () => {
    const f = load(file), want = 'PSF-ZIQ6-BO2I-ZYOR';
    for (const v of ['PSF-ZIQ6-BO2I-ZYOR', 'psf-ziq6-bo2i-zyor', 'ZIQ6BO2IZYOR', 'PSF ZIQ6 BO2I ZYOR', 'PSFZIQ6BO2IZYOR', '  psf\nziq6-b02i-zy0r ', 'PSF-psf-ziq6-b02i-zy0r', 'PSF-PSF-ZIQ6-BO2I-ZYOR', 'PSF-ZIQ6BO2IZYOR', 'PSF-psfziq6bo2izyor'])
      assert.strictEqual(f(v), want, JSON.stringify(v));
    assert.strictEqual(f('PSFABCDEFGHI'), 'PSF-PSFA-BCDE-FGHI', 'a reference that itself starts with PSF stays whole');
    assert.strictEqual(f(''), 'PSF-'); assert.strictEqual(f('PSF-AB'), 'PSF-AB'); assert.strictEqual(f('PSF-ABCDE'), 'PSF-ABCD-E');
    assert.strictEqual(f('PSF-ZIQ6-BO2I-ZYORXXXX'), want, 'never longer than a reference');
  });
}
