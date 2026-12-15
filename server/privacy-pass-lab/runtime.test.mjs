// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime,configure} from './runtime.mjs';
import {createRedemption} from './policy.mjs';
import {authorization} from './upload-boundary.mjs';
import {prepareUpload,anonymousUpload} from '../../client/js/private-upload.mjs';
import routes from '../private-upload-routes.js';
const v=Object.fromEntries(Object.entries(JSON.parse(readFileSync(new URL('locker-rsa4096-vector.json',import.meta.url)))).map(([k,x])=>[k,Buffer.from(x,'hex')]));
const cap=1048576, issuer='issuer.example',origin='origin.example';
const context=v.token_challenge.subarray(19,51),base='https://origin.example/';
function fixture(){let now=0,creates=0,issues=0;
  const rt=createRuntime({ceiling:cap,issuer,origin,factory:()=>{creates++;return {redemption:createRedemption({entries:[{cap,spki:v.pkI}],issuer,origin,context:creates===1?context:Buffer.alloc(32,creates),clock:()=>now,ttl:10}),issue:async(s,c,b)=>{issues++;return s==='synthetic'&&c===cap&&b.equals(v.token_request)?v.token_response:null;}};}});
  return {rt,setNow:n=>now=n,counts:()=>({creates,issues})};}
const headers={authorization:authorization(v.token),'x-locker-ciphertext-bytes':'1000'};
test('one shared epoch, no per-user challenge; expired issuance cannot debit new epoch',async()=>{
  const f=fixture();const [a,b]=await Promise.all([f.rt.directory(),f.rt.directory()]);assert.deepEqual(a,b);assert.equal(f.counts().creates,1);
  assert.deepEqual(await f.rt.issue({session:'synthetic',cap,challenge:a.challenge,request:v.token_request}),v.token_response);
  f.setNow(10);assert.equal(await f.rt.issue({session:'synthetic',cap,challenge:a.challenge,request:v.token_request}),null);assert.equal(f.rt.admit(headers),null);
  const c=await f.rt.directory();assert.notEqual(c.challenge,a.challenge);assert.equal(f.counts().issues,1);assert.equal(await f.rt.issue({session:'synthetic',cap,challenge:a.challenge,request:v.token_request}),null);assert.equal(f.rt.admit(headers),null);
});
test('route admission removes credentials, rejects replay and never invokes access lookup',async()=>{
  const f=fixture();await f.rt.ready();let next=0;const response={once(){},status(n){this.code=n;return this;},json(){}};
  const req={headers:{...headers},get:()=>origin};routes.admit(f.rt,req,response,()=>next++);assert.equal(next,1);assert.deepEqual(req.headers,{});assert(req.lockerAnonymous.consume(1000));assert(req.lockerAnonymous.finish());
  routes.admit(f.rt,{headers:{...headers},get:()=>origin},response,()=>next++);assert.equal(response.code,403);assert.equal(next,1);
  assert.throws(()=>routes.install({},null,{upload_authorization:'private-token'},null));
});
test('browser transport separates access credentials from redemption and omits cookies',async()=>{
  const f=fixture();const calls=[];const d=await f.rt.directory();
  const request=async(url,o)=>{calls.push([String(url),o]);if(!o.method)return new Response(JSON.stringify(d));if(String(url).endsWith('upload-token'))return new Response(v.token_response,{headers:{'Content-Type':'application/private-token-response'}});return new Response('{"ok":true}');};
  // Synthetic vector adapter: tests transport only, not actual blinding.
  const load=async()=>({obtainToken:async({sendBlindedRequest})=>{assert.deepEqual(Buffer.from(await sendBlindedRequest(v.token_request)),v.token_response);return v.token;}});
  const a=await prepareUpload({base,session:'synthetic',bytes:1000,request,load});const out=await anonymousUpload({base,form:new FormData(),authorization:a,request});assert(out.ok);
  assert.equal(calls[0][1].headers,undefined);assert.equal(calls[1][1].headers['X-Locker-Access'],'synthetic');assert.equal(calls[2][1].headers['X-Locker-Access'],undefined);assert.equal(calls[2][1].headers.Authorization,authorization(v.token));
  for(const [,o] of calls){assert.equal(o.credentials,'omit');assert.equal(o.redirect,'error');assert.equal(o.referrerPolicy,'no-referrer');}
});
test('invalid directory, wrong origin, missing library, and failed redemption never downgrade',async()=>{
  const f=fixture(),d=await f.rt.directory();
  const get=x=>async()=>new Response(JSON.stringify(x));
  await assert.rejects(prepareUpload({base,session:'synthetic',bytes:1000,request:get({...d,mode:'unknown'})}));
  await assert.rejects(prepareUpload({base:'https://wrong.example/',session:'synthetic',bytes:1000,request:get(d)}));
  await assert.rejects(prepareUpload({base,session:'synthetic',bytes:1000,request:get(d),load:async()=>{throw Error('missing');}}));
  assert.deepEqual(await prepareUpload({base,session:'synthetic',bytes:1000,request:get({mode:'direct'})}),{mode:'direct'});
  await assert.rejects(anonymousUpload({base,form:new FormData(),authorization:{mode:'private-token',headers:{Authorization:authorization(v.token),'X-Locker-Ciphertext-Bytes':'1000','X-Locker-Access':'secret'}},request:async()=>{throw Error('must not send');}}));
  await assert.rejects(configure({upload_authorization:'other'}));assert.equal(await configure({}),null);
});

test('standard issuer directory and challenge share the current epoch',async()=>{
 const f=fixture();const d=await f.rt.directory(),std=await f.rt.issuerDirectory();
 assert.equal(std['issuer-request-uri'],'/api/access/upload-token');assert.equal(std['token-keys'][0]['token-type'],2);
 assert.deepEqual(Buffer.from(std['token-keys'][0]['token-key'],'base64url'),v.pkI);
 assert.match(std['token-keys'][0]['token-key'],/^[A-Za-z0-9_-]+={0,2}$/);assert.equal(std['token-keys'][0]['token-key'].length%4,0);
 const h=f.rt.challengeHeader(1000);assert.match(h,/^PrivateToken challenge="[A-Za-z0-9_=-]+", token-key="[A-Za-z0-9_=-]+"$/);
 assert.deepEqual(Buffer.from(h.match(/challenge="([^"]+)"/)[1],'base64url'),Buffer.from(d.challenge,'base64url'));
 assert.equal(f.rt.challengeHeader(cap+1),null);
 f.setNow(10);assert.equal(f.rt.challengeHeader(1000),null);
});
test('a client that observed private-token mode refuses a direct-mode advertisement',async()=>{
 const request=async()=>new Response('{"mode":"direct"}');
 await assert.rejects(prepareUpload({base,session:'synthetic',bytes:1000,expectedMode:'private-token',request}));
});
test('direct upload and owner download use redirect-error fetch without cookies or referrer',async()=>{
 const {directUpload,fetchEncrypted}=await import('../../client/js/private-upload.mjs');
 const http=await import('node:http');let targetHits=0,sourceHits=0;
 const target=http.createServer((q,r)=>{targetHits++;r.end('unexpected');});
 await new Promise(r=>target.listen(0,'127.0.0.1',r));
 const source=http.createServer((q,r)=>{sourceHits++;r.writeHead(307,{Location:`http://127.0.0.1:${target.address().port}/target`});r.end();});
 await new Promise(r=>source.listen(0,'127.0.0.1',r));
 try{
  const b=`http://127.0.0.1:${source.address().port}/`,ident='n1-00000000-AAAAAAAAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBB';
  const request=(u,o)=>{assert.equal(o.credentials,'omit');assert.equal(o.redirect,'error');assert.equal(o.referrerPolicy,'no-referrer');return fetch(u,o);};
  await assert.rejects(directUpload({base:b,form:new FormData(),authorization:{mode:'direct'},session:'synthetic',request}));
  await assert.rejects(fetchEncrypted({base:b,ident,owner:'synthetic',request}));
  assert.equal(sourceHits,2);assert.equal(targetHits,0);
  await assert.rejects(directUpload({base:b,form:new FormData(),authorization:{mode:'private-token'},session:'synthetic',request}));
  assert.equal(sourceHits,2);
 }finally{source.closeAllConnections();target.closeAllConnections();await Promise.all([new Promise(r=>source.close(r)),new Promise(r=>target.close(r))]);}
});

test('cleartext non-onion origins and oversized authorization responses fail closed',async()=>{
 const {directUpload,fetchEncrypted}=await import('../../client/js/private-upload.mjs');
 let called=0;const request=async()=>{called++;return new Response('{}');};
 await assert.rejects(prepareUpload({base:'http://remote.example/',bytes:1000,session:'synthetic',request}));
 await assert.rejects(directUpload({base:'http://remote.example/',form:new FormData(),authorization:{mode:'direct'},session:'synthetic',request}));
 await assert.rejects(fetchEncrypted({base:'http://remote.example/',ident:'n1-00000000-AAAAAAAAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBB',owner:'synthetic',request}));
 assert.equal(called,0);
 await assert.rejects(prepareUpload({base,bytes:1000,session:'synthetic',request:async()=>new Response('x'.repeat(17000))}));
});

test('raw duplicate bearer fields are refused and accepted bearer fields are removed',async()=>{
 const f=fixture();await f.rt.ready();let next=0;const res={once(){},status(n){this.code=n;return this;},json(){}};
 const raw=['Authorization',headers.authorization,'authorization',headers.authorization,'X-Locker-Ciphertext-Bytes','1000'];
 routes.admit(f.rt,{headers:{...headers},rawHeaders:raw,get:()=>origin},res,()=>next++);assert.equal(res.code,403);assert.equal(next,0);
 const req={headers:{...headers},rawHeaders:['Authorization',headers.authorization,'X-Locker-Ciphertext-Bytes','1000','Host',origin],get:()=>origin};
 routes.admit(f.rt,req,res,()=>next++);assert.equal(next,1);assert.deepEqual(req.rawHeaders,['Host',origin]);
});
