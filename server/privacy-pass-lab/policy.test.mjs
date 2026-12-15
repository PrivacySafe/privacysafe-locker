// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRedemption,verifyToken,checkRequest,classes,challenge} from './policy.mjs';
const v=Object.fromEntries(Object.entries(JSON.parse(readFileSync(new URL('locker-rsa4096-vector.json',import.meta.url)))).map(([k,x])=>[k,Buffer.from(x,'hex')]));
const issuer='issuer.example', origin='origin.example', context=v.token_challenge.subarray(19,51);
function epoch(opts={}) { return createRedemption({entries:[{cap:1048576,spki:v.pkI}],issuer,origin,context, ...opts}); }
test('a genuine 4096-bit issuance verifies using system RSA-PSS',()=>{assert(verifyToken(v.token,v.pkI,v.token_challenge));assert(checkRequest(v.token_request,v.pkI));assert.deepEqual(challenge(issuer,origin,context),v.token_challenge);});
test('2048-bit keys and tokens are refused (D59), including the RFC 9578 Appendix A.2 vector',()=>{const r=Object.fromEntries(Object.entries(JSON.parse(readFileSync(new URL('rfc9578-vector.json',import.meta.url)))).map(([k,x])=>[k,Buffer.from(x,'hex')]));assert(!verifyToken(r.token,r.pkI,r.token_challenge));assert(!checkRequest(r.token_request,r.pkI));assert.throws(()=>createRedemption({entries:[{cap:1048576,spki:r.pkI}],issuer,origin}));});
test('single use, cap and grant-free output',()=>{const e=epoch();assert.equal(e.redeem(v.token,1048577),null);assert.deepEqual(e.redeem(v.token,1048576),{maxCiphertextBytes:1048576});assert.equal(e.redeem(v.token,1),null);});
test('reject every modified token byte',()=>{for(let i=0;i<v.token.length;i++){const t=Buffer.from(v.token);t[i]^=1;assert(!verifyToken(t,v.pkI,v.token_challenge));}});
test('expiry, clock rollback and restart context fail closed',()=>{let t=1;const e=epoch({clock:()=>t,ttl:10});t=11;assert.equal(e.redeem(v.token,1),null);t=1;assert.equal(e.redeem(v.token,1),null);const r=epoch({clock:()=>t});t=0;assert.equal(r.redeem(v.token,1),null);assert.equal(epoch({context:Buffer.alloc(32,42)}).redeem(v.token,1),null);});
test('bounded spending and strict key selection',()=>{const e=epoch({maxSpent:1});assert(e.redeem(v.token,1));assert.equal(e.redeem(v.token,1),null);assert.throws(()=>epoch({entries:[{cap:1,spki:v.pkI},{cap:2,spki:v.pkI}]}));assert.deepEqual(classes(100*1048576,1).slice(0,3),[266296,528440,1052728]);});
test('strict encoding and input lengths',()=>{assert(!checkRequest(v.token_request.subarray(1),v.pkI));assert(!checkRequest(Buffer.concat([v.token_request,Buffer.alloc(1)]),v.pkI));assert.equal(epoch().redeem(v.token,0),null);assert.equal(epoch().redeem(Buffer.concat([v.token,Buffer.alloc(1)]),1),null);});

test('different valid PSS signatures for one authenticator input cannot double spend; wrong class key cannot authorize a higher cap',async()=>{
  const {generateKeyPairSync,createHash,sign,constants}=await import('node:crypto');
  function pair(){return generateKeyPairSync('rsa-pss',{modulusLength:4096,publicExponent:65537,hashAlgorithm:'sha384',mgf1HashAlgorithm:'sha384',saltLength:48});}
  const a=pair(); let b=pair();
  const sha=x=>createHash('sha256').update(x).digest(), der=k=>k.publicKey.export({format:'der',type:'spki'});
  while(sha(der(a))[31]===sha(der(b))[31]) b=pair();
  const e=createRedemption({entries:[{cap:1048576,spki:der(a)},{cap:4194304,spki:der(b)}],issuer,origin});
  const input=Buffer.concat([Buffer.from([0,2]),Buffer.alloc(32,7),sha(e.challenge()),sha(der(a))]);
  const sig=(data,key)=>sign('sha384',data,{key:key.privateKey,padding:constants.RSA_PKCS1_PSS_PADDING,saltLength:48});
  const t=Buffer.concat([input,sig(input,a)]), t2=Buffer.concat([input,sig(input,a)]);
  assert(!t.equals(t2)); assert.equal(e.redeem(t,4194304),null);
  const forged=Buffer.concat([input.subarray(0,66),sha(der(b))]);
  assert.equal(e.redeem(Buffer.concat([forged,sig(forged,a)]),4194304),null);
  assert(e.redeem(t,1048576)); assert.equal(e.redeem(t2,1048576),null);
});

test('upload boundary refuses identity headers and checks actual stream length before publication',async()=>{
  const {authorization,parseAuthorization,admitAnonymousUpload}=await import('./upload-boundary.mjs');
  const a=authorization(v.token),h={authorization:a,'x-locker-ciphertext-bytes':'1000'};
  assert.deepEqual(parseAuthorization(a),v.token);assert.equal(parseAuthorization(a+' extra'),null);
  const e=epoch();for(const k of ['Cookie','X-Locker-Access','Traceparent','X-Request-ID'])assert.equal(admitAnonymousUpload(e,{...h,[k]:'synthetic'}),null);
  const u=admitAnonymousUpload(e,h);assert(u);assert(u.consume(600));assert(u.consume(400));assert(u.finish());assert(!u.finish());assert.equal(admitAnonymousUpload(e,h),null);
  const u2=admitAnonymousUpload(epoch(),h);assert(!u2.consume(1001));assert(!u2.finish());
  const u3=admitAnonymousUpload(epoch(),h);assert(u3.consume(999));assert(!u3.finish());
});
