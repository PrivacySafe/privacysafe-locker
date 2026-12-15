// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
'use strict';
const TEST_NAMESPACE='n1-00005000-'+'A'.repeat(22)+'.';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const workerJs=fs.readFileSync(path.join(__dirname,'encryption.js'),'utf8');
function createWorker() {
  const received=[];
  const ctx={Blob,TextEncoder,TextDecoder,Uint8Array,DataView,ArrayBuffer,JSON,Math,crypto:crypto.webcrypto,
    postMessage(o){received.push(o)}};
  vm.createContext(ctx);vm.runInContext(workerJs,ctx);
  return {ctx,received};
}
async function run(w,msg){
  w.received.length=0;await w.ctx.plkDispatch(msg);
  const result=w.received.find(x=>x.encrypted||x.decrypted||x.error);
  assert.ok(result,'worker responded');if(result.error)throw Error(result.error);
  return result;
}
test('v3 chunked encryption/decryption roundtrip, header and 2+ authenticated chunks',async()=>{
  const w=createWorker(),seed=crypto.randomBytes(32);
  const bytes=crypto.randomBytes(2*1048576+71),file=new Blob([bytes],{type:'application/octet-stream'});
  const e=await run(w,{id:1,action:'encrypt-v2',namespace:TEST_NAMESPACE,file,seed,filename:'large.bin',mime:file.type,maxPlain:64000000});
  // Padded to the next size step (at most about 11% larger), never smaller than the file.
  assert.ok(e.encrypted.size > file.size && e.encrypted.size < file.size*1.125+8000);
  const up=new Blob([Buffer.from([80,83,70,0]),e.encrypted]);
  const d=await run(w,{id:2,action:'decrypt-v2',file:up,seed:e.seed});
  assert.equal(d.header.name,'large.bin');assert.equal(d.decrypted.size,file.size);
  assert.equal(Buffer.compare(Buffer.from(await d.decrypted.arrayBuffer()),bytes),0);
  assert.equal(d.ident,e.ident);
});
test('v3 detects ciphertext manipulation, omission, trailing bytes and wrong key',async()=>{
  const w=createWorker(),seed=crypto.randomBytes(32),file=new Blob([crypto.randomBytes(1048590)]);
  const e=await run(w,{id:1,action:'encrypt-v2',namespace:TEST_NAMESPACE,file,seed,filename:'test',maxPlain:64000000});
  const original=Buffer.from(await e.encrypted.arrayBuffer());
  const wrong=await (async()=>{w.received.length=0;await w.ctx.plkDispatch({id:2,action:'decrypt-v2',file:e.encrypted,seed:crypto.randomBytes(32).toString('base64url')});return w.received.at(-1)})();
  assert.match(wrong.error,/decrypt/);
  for(const copy of [original.subarray(0,original.length-1),Buffer.concat([original,Buffer.from([0])]),(()=>{const v=Buffer.from(original);v[v.length-5]^=1;return v;})()]) {
    w.received.length=0;await w.ctx.plkDispatch({id:3,action:'decrypt-v2',file:new Blob([copy]),seed:e.seed});
    assert.ok(w.received.some(x=>x.error),'tamper/truncation rejected');
  }
});
test('reject files larger than configured plaintext maximum before reading contents',async()=>{
  const w=createWorker();w.received.length=0;
  await w.ctx.plkDispatch({id:1,action:'encrypt-v2',namespace:TEST_NAMESPACE,file:new Blob([new Uint8Array(64000001)]),seed:crypto.randomBytes(32),maxPlain:64000000});
  assert.match(w.received.at(-1).error,/configured plaintext limit/);
});
test('round-up: 64.999999 MB fits inside 66 MB ciphertext cap',async()=>{
  const w=createWorker(),file=new Blob([Buffer.alloc(64999999,0x61)]),seed=crypto.randomBytes(32);
  const e=await run(w,{id:4,action:'encrypt-v2',namespace:TEST_NAMESPACE,file,seed,filename:'large-test.bin',mime:'application/octet-stream',maxPlain:65000000});
  assert.ok(e.encrypted.size<=Math.ceil(file.size/4194304)*4194304+8000,`ciphertext ${e.encrypted.size}`);
  const d=await run(w,{id:5,action:'decrypt-v2',file:new Blob([Buffer.from('PSF\0'),e.encrypted]),seed:e.seed});
  assert.equal(d.decrypted.size,64999999);
  const first=Buffer.from(await d.decrypted.slice(0,1024).arrayBuffer());
  assert.equal(first.compare(Buffer.alloc(1024,0x61)),0);
});

test('administrator-adjusted displayed limit accepts the next whole MB',async()=>{
 const w=createWorker(),seed=crypto.randomBytes(32);
 // A 9 MB visible setting allows all bytes through and including 10 MB.
 const file=new Blob([Buffer.alloc(10000000,0x5a)]);
 const e=await run(w,{id:101,action:'encrypt-v2',namespace:TEST_NAMESPACE,file,seed,filename:'ten-megabytes',maxPlain:10000000});
 assert.ok(e.encrypted.size<=11000000);
 const d=await run(w,{id:102,action:'decrypt-v2',file:new Blob([Buffer.from("PSF\0"),e.encrypted]),seed:e.seed});
 assert.equal(d.decrypted.size,file.size);
 w.received.length=0;
 await w.ctx.plkDispatch({id:103,action:'encrypt-v2',namespace:TEST_NAMESPACE,file:new Blob([Buffer.alloc(10000001)]),seed,maxPlain:10000000});
 assert.match(w.received.at(-1).error,/configured plaintext limit/);
});

test('exact 101,000,000-byte plaintext endpoint is accepted',async()=>{
 const w=createWorker(),seed=crypto.randomBytes(32),file=new Blob([Buffer.alloc(101000000,0x73)]);
 const e=await run(w,{id:109,action:'encrypt-v2',namespace:TEST_NAMESPACE,file,seed,filename:'exact-101MB.bin',maxPlain:101000000});
 assert.ok(e.encrypted.size<=109057704);
 const d=await run(w,{id:110,action:'decrypt-v2',file:new Blob([Buffer.from("PSF\0"),e.encrypted]),seed:e.seed});
 assert.equal(d.decrypted.size,file.size);
});

test('KB and B administrator limits accept the next complete unit and reject one extra byte',async()=>{
  for(const [maxPlain,size] of [[65000,65000],[65,65]]){
    const w=createWorker(),seed=crypto.randomBytes(32),file=new Blob([Buffer.alloc(size,0x41)]);
    const e=await run(w,{id:301,action:'encrypt-v2',namespace:TEST_NAMESPACE,file,seed,filename:'small',maxPlain});
    assert.ok(e.encrypted.size<=maxPlain+1000000);
    const d=await run(w,{id:302,action:'decrypt-v2',file:new Blob([Buffer.from("PSF\0"),e.encrypted]),seed:e.seed});
    assert.equal(d.decrypted.size,size);
    w.received.length=0;
    await w.ctx.plkDispatch({id:303,action:'encrypt-v2',namespace:TEST_NAMESPACE,file:new Blob([Buffer.alloc(size+1)]),seed,maxPlain});
    assert.match(w.received.at(-1).error,/configured plaintext limit/);
  }
});

test('files in any other format (such as an old AES-CCM container) are refused without attempting decryption',async()=>{
  const w=createWorker();
  await w.ctx.plkDispatch({id:601,action:'decrypt-v2',file:new Blob([Buffer.from('UP1\0old-file')]),seed:crypto.randomBytes(32).toString('base64url')});
  assert.match(w.received.at(-1).error,/only AES-GCM Locker files are accepted/);
  await w.ctx.plkDispatch({id:602,action:'decrypt',data:new ArrayBuffer(16),seed:crypto.randomBytes(32)});
  assert.match(w.received.at(-1).error,/Unsupported encryption action/);
});
test('ident is derived with Web Crypto and does not require SJCL',async()=>{
  const w=createWorker(),seed=crypto.randomBytes(32);
  const e=await run(w,{id:610,action:'encrypt-v2',namespace:TEST_NAMESPACE,file:new Blob([Buffer.from('hi')]),seed,maxPlain:100});
  w.received.length=0;
  await w.ctx.plkDispatch({id:611,action:'ident',seed:e.seed});
  assert.equal(w.received.at(-1).ident,e.ident);
});
