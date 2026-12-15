/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {validateCommerceCommand: check} = require('./service-access-boundary');
const S = {epoch:'e'.repeat(22),nonce:'n'.repeat(43)};
const invitation = ()=>({...S,invitation_verifier:'b'.repeat(64),invitation_expires_at:'2027-05-08T11:15:00Z',tier:'Plus'});
const renewal = ()=>({management_ref:'x'.repeat(32),tier:'Max',paid_through:'2027-05-08T11:15:00Z',idempotency_ref:'a'.repeat(64)});
test('shop may issue entitlement-only invitations',()=>{
 const allowed=check('/invitations',invitation());assert.deepEqual(Object.keys(allowed).sort(),Object.keys(invitation()).sort());assert.ok(Object.isFrozen(allowed));
});
test('the shop has no renewal command (renewals are support requests)',()=>{
 assert.throws(()=>check('/entitlements/renew',renewal()),/Unsupported/);
});
test('shop cannot request download, object listing, decryption, deletion or admin operations',()=>{
 for(const path of ['/store/ABC','/files','/decrypt','/del','/admin','/up','/entitlements/reveal']) assert.throws(()=>check(path,renewal()),/Unsupported/);
});
test('deny every file-content or file-locator field, including nested objects',()=>{
 for(const extra of ['key','seed','passphrase','ident','file','file_id','filename','email','user_id','share_url','delete_key','revocation_code','access_code','payload']) {
  assert.throws(()=>check('/invitations',{...invitation(),[extra]:'PRIVATE'}),/Invalid service command fields/,extra);
  assert.throws(()=>check('/invitations',{...invitation(),[extra]:{nested:'PRIVATE'}}),/Invalid service command fields/,extra);
 }
});
test('deny malformed expiry, unknown tiers and invalid or excessive input',()=>{
 for(const broken of [
  {...invitation(),tier:'Enterprise'}, {...invitation()},
  {...invitation(),invitation_expires_at:'2027-99-99T10:10:10Z'},
  {...renewal(),management_ref:'foo'},
  {...renewal(),paid_through:'yesterday'},
  {...invitation(),idempotency_ref:'x'.repeat(10000)}]) {
  const path = 'term_days' in broken ? '/invitations' : '/entitlements/renew';
  assert.throws(()=>check(path,broken));
 }
});
test('every provisioning command carries this process\'s epoch and a one-time nonce; /session takes nothing',()=>{
 for(const k of ['epoch','nonce']) for(const bad of [undefined,'short','x'.repeat(100)]) { const b={...invitation()}; if(bad===undefined) delete b[k]; else b[k]=bad; assert.throws(()=>check('/invitations',b),/Invalid/); }
 assert.ok(check('/access/status',{...S,management_ref:'x'.repeat(43)}));
 assert.throws(()=>check('/access/status',{management_ref:'x'.repeat(43)}),/Invalid service command fields/);
 assert.deepEqual(check('/session',{}),{}); assert.throws(()=>check('/session',{extra:'x'}),/Invalid service command fields/);
 for(const old of ['issued_at','idempotency_ref']) assert.throws(()=>check('/invitations',{...invitation(),[old]:'x'}),/Invalid service command fields/,old);
});

test('abandon takes only a verifier: no reference, file, person or key',()=>{
 const ok={...S,invitation_verifier:'b'.repeat(64)};
 assert.deepEqual(Object.keys(check('/invitations/abandon',ok)).sort(),Object.keys(ok).sort());
 assert.throws(()=>check('/invitations/abandon',{...ok,invitation_verifier:'short'}),/Invalid invitation command/);
 for(const extra of ['management_ref','email','user_id','file','key']) assert.throws(()=>check('/invitations/abandon',{...ok,[extra]:'x'}),/Invalid service command fields/,extra);
});
