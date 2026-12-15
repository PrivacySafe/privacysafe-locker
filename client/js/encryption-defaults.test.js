// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const cryptoSrc=fs.readFileSync(path.join(__dirname,'encryption.js'),'utf8');
const bridgeSrc=fs.readFileSync(path.join(__dirname,'loadencryption.js'),'utf8');
const serverSrc=fs.readFileSync(path.join(root,'server/server.js'),'utf8');
const installerSrc=fs.readFileSync(path.join(root,'install.py'),'utf8');
const example=JSON.parse(fs.readFileSync(path.join(root,'server/server.conf.example'),'utf8'));
test('all file encryption/decryption uses Web Crypto AES-GCM only',()=>{
  assert.match(cryptoSrc,/const PLK_CHUNK = 1048576/);
  assert.match(cryptoSrc,/crypto\.subtle\.encrypt\(\{name:'AES-GCM'/);
  assert.match(cryptoSrc,/crypto\.subtle\.decrypt\(\{name:'AES-GCM'/);
  assert.doesNotMatch(cryptoSrc,/sjcl|AES-CCM fallback|importScripts|mode\.ccm/i);
  assert.match(cryptoSrc,/only AES-GCM Locker files are accepted/);
  assert.match(bridgeSrc,/action:'encrypt-v2'/);
  assert.match(bridgeSrc,/action:'decrypt-v2'/);
});
test('server streams uploaded ciphertext to disk rather than collecting file in memory',()=>{
  assert.match(serverSrc,/fs\.createWriteStream\(tmpfname/);
  assert.match(serverSrc,/file\.pipe\(stream\)/);
});
test('default user-visible 100 MB, plaintext 101 MB and ciphertext 102 MB (binary: 1 MB = 1,048,576 bytes)',()=>{
  assert.deepEqual(example.display_file_size,{value:100,unit:'MB'});
  assert.equal(example.maximum_plaintext_file_size,101*1048576);
  assert.equal(example.maximum_file_size,require(path.join(root,'server/size-policy.js')).limits(100,'MB').maxCipher);
  assert.match(installerSrc,/default='MB'/);
  // The installer's defaults come from the recommended service plans: paid plans 100 MB, Free 25 MB.
  const plans=JSON.parse(fs.readFileSync(path.join(root,'server/service-plans-defaults.json'),'utf8')).plans;
  assert.equal(plans.starter.max_upload_bytes,100*1048576); assert.equal(plans.pro.max_upload_bytes,100*1048576); assert.equal(plans.free.max_upload_bytes,25*1048576);
  assert.match(installerSrc,/'size': up \/\/ 1048576, 'unit': 'MB'/);
});

test('installer supports GB with a tenth-of-a-GB plaintext margin (not 1 GB), in binary units',()=>{
  assert.match(installerSrc,/\x27GB\x27: 1073741824/);
  // TEST deployments are exact (no rounding); otherwise a tenth of a GB, or one unit.
  assert.match(installerSrc,/rounding = 0 if exact else 107374182 if max_unit == \x27GB\x27 else scale/);
  assert.match(installerSrc,/exact = test/);
  assert.match(fs.readFileSync(path.join(root,'client/js/locker-settings.js'),'utf8'),/B\|KB\|MB\|GB/);
});
