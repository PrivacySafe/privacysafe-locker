/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {acceptField}=require('./upload-fields');
test('only declared upload metadata is allowed; no share secrets or PII',()=>{
 for(const allowed of ['ident','expires','views','short']) assert.equal(acceptField(allowed,'x',{}),true);
 for(const rejected of ['api_key','seed','file_key','key','passphrase','filename','email','user','access_code','revocation_code','owner','fragment','contents','file','__proto__','constructor']) {
  assert.equal(acceptField(rejected,'x',{}),false,rejected);
 }
});
test('duplicates and truncated or oversized multipart fields fail closed',()=>{
 assert.equal(acceptField('ident','duplicate',{ident:'first'}),false);
 assert.equal(acceptField('ident','x'.repeat(513),{}),false);
 assert.equal(acceptField('ident','x',{}, {valueTruncated:true}),false);
 assert.equal(acceptField('ident',123,{}),false);
});
