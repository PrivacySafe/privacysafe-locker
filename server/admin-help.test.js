/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Every command the admin tool accepts is listed in its help, so sysadmins can find it.
 */
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
test('the admin help lists every command the tool accepts', () => {
  const s = fs.readFileSync(path.join(__dirname, 'locker-admin.js'), 'utf8');
  const help = s.slice(s.indexOf('const help=`'), s.indexOf('`', s.indexOf('const help=`') + 12));
  const admin = JSON.parse(s.match(/const ADMIN=new Set\((\[[^\]]*\])\)/)[1].replace(/'/g, '"'));   // commands run by the server over the admin socket
  const cases = [...new Set([...s.matchAll(/case '([a-z-]+)'/g)].map(m => m[1]).concat(admin))];
  assert.ok(cases.length > 15 && admin.includes('revoke') && admin.includes('doctor'));
  assert.deepStrictEqual(cases.filter(c => !help.includes(c)), []);
});

test('provision-token names the WordPress plugin settings it really reads (no bridge or renewal leftovers)', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, 'locker-admin.js'), 'utf8');
  assert.match(src, /PSL_LOCKER_API_TOKEN/); assert.match(src, /PSL_LOCKER_SITE_URL/);
  assert.doesNotMatch(src, /PSL_LOCKER_BRIDGE_TOKEN|renew access|Shop replay records/);
});

