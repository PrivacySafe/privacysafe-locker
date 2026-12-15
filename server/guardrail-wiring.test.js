/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * Fail CI if the checked validators stop being used. Adapt assertions to
 * refactoring, never delete the coverage for the sake of a passing build. */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const source=p=>fs.readFileSync(path.join(root,p),'utf8');
const XC=require(require('node:path').join(__dirname,'..','tools','extension-dir.js'));
test('real upload handler calls strict form-field validator and forbids response caching',()=>{
 const server=source('server/server.js');
 assert.match(server,/require\(['"]\.\/upload-fields['"]\)/);
 assert.match(server,/uploadFields\.acceptField\s*\(/);
 assert.match(server,/res\.setHeader\(['"]Cache-Control['"],\s*['"]no-store['"]\)/);
});
test('first-party website and extension upload only encrypted worker output',{skip:XC.SKIP},()=>{
 const web=source('client/js/updown.js'), ext=fs.readFileSync(XC.ext('js/engine.js'),'utf8');
 assert.match(web,/formdata\.append\(['"]file['"],\s*data\.encrypted\)/);
 assert.match(ext,/form\.append\(['"]file['"],\s*encrypted\.encrypted/);
 assert.match(source('client/js/loadencryption.js'),/crypto\.getRandomValues\(seed\)/);
 assert.match(ext,/crypto\.getRandomValues\(new Uint8Array\(32\)\)/);
});
test('object metadata remains independent from service access',()=>{
 const meta=source('server/locker-meta.js');
 for(const prohibited of [/\buploader_email\b/i,/\buploader_account\b/i,/\baccess_words\b/i,/\bshare_secret\b/i,/\bfile_decryption_key\b/i])
  assert.doesNotMatch(meta,prohibited);
});

test('ZK-07: the encryption code never touches access, invitations or the shop', () => {
  const fs = require('fs'), path = require('path');
  for (const f of [path.join(__dirname, '../client/js/encryption.js')].concat(XC.HAVE_EXT ? [XC.ext('crypto/encryption.js')] : [])) {
    const src = fs.readFileSync(f, 'utf8');
    for (const word of ['X-Locker-Access', 'locker-access-token', 'grant', 'invit', 'revocation', 'entitlement', 'provision', 'sessionStorage', 'localStorage', 'fetch('])
      assert.ok(!src.includes(word), f + ' must not reference ' + word);
  }
});
