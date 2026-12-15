// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm'),fs=require('node:fs');
const crypto=require('node:crypto').webcrypto;let mod;
const ctx={lockerApp:{modules:{addmodule(m){mod=m}}},crypto,TextEncoder,TextDecoder,Uint8Array,ArrayBuffer,DataView,Blob,File,btoa,atob,setTimeout,clearTimeout};vm.createContext(ctx);vm.runInContext(fs.readFileSync(__dirname+'/local-transfer.js','utf8'),ctx);
const secret=()=>Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
const wait=async(fn)=>{for(let i=0;i<1000;i++){if(fn())return;await new Promise(r=>setTimeout(r,2))}throw Error('timeout')};
async function peers(mutate){
 const o=secret(),a=secret(),id='session',offer='offer',answer='answer';
 const k1=await ctx.lockerNearbyKeys(id,offer,answer,o,a,true),k2=await ctx.lockerNearbyKeys(id,offer,answer,o,a,false);
 const wire=[],failed=[];const raw=()=>({readyState:'open',bufferedAmount:0,close(){this.readyState='closed'}});const x=raw(),y=raw();
 for(const [p,q,d] of [[x,y,0],[y,x,1]])p.send=(ct)=>{wire.push([d,ct]);const out=mutate?mutate(d,ct):ct;if(out)setImmediate(()=>q.onmessage?.({data:out}))};
 const s=ctx.lockerNearbySecureChannel(x,k1,()=>failed.push('sender')),r=ctx.lockerNearbySecureChannel(y,k2,()=>failed.push('receiver'));
 return {s,r,x,y,wire,failed,close(){s.close();r.close()}};
}
test('enhanced optical key QR is exact 256-bit, session-bound, and authenticated',async()=>{
 const sid='12345678',value=secret(),code='PSLK2:'+sid+':'+value,raw=ctx.lockerOpticalSecret(code,sid);assert.equal(raw.length,32);assert.equal(Buffer.from(raw).toString('base64url'),value);assert.equal(ctx.lockerOpticalSecret(code,'87654321'),null);assert.equal(ctx.lockerOpticalSecret(code+'A',sid),null);assert.equal(ctx.lockerOpticalSecret(code.slice(0,-1)+'B',sid),null);
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),k=await mod.opticalKey(raw,salt),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode('private'));
 assert.equal(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv},await mod.opticalKey(raw,salt),ct)),'private');
 await assert.rejects(crypto.subtle.decrypt({name:'AES-GCM',iv},await mod.opticalKey(crypto.getRandomValues(new Uint8Array(32)),salt),ct));
 await assert.rejects(crypto.subtle.decrypt({name:'AES-GCM',iv},await mod.opticalKey(raw,crypto.getRandomValues(new Uint8Array(16))),ct));
});
test('pairing contributions and role ordered transcript change the authentication comparison',async()=>{
 const o=secret(),a=secret();assert.notEqual(await mod.sas('id','o','a',o,a),await mod.sas('id','o','a',o,secret()));
 const one=await ctx.lockerNearbyKeys('id','o','a',o,a,true),two=await ctx.lockerNearbyKeys('id','o','a',o,a,false),changed=await ctx.lockerNearbyKeys('id','o','b',o,a,false),iv=new Uint8Array(12),msg=new Uint8Array([1,2,3]);
 const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},one.tx,msg);assert.deepEqual(new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv},two.rx,ct)),msg);await assert.rejects(crypto.subtle.decrypt({name:'AES-GCM',iv},changed.rx,ct));await assert.rejects(crypto.subtle.decrypt({name:'AES-GCM',iv},one.rx,ct));assert.equal(one.tx.extractable,false);
});
test('entire queue encrypts file contents, control messages, names, and confirmation',async()=>{
 const p=await peers(),received=[],errors=[],done=[],offers=[];const f=new File([new Uint8Array(65536*5+21).fill(7)],'private-name.txt');
 const ui=(d)=>({clean:n=>n,fail:()=>errors.push(d),waiting(){},offer(m,r){offers.push(m.name);r(true)},progress(){},received(b){received.push(b)},complete(){done.push(d)}});const pc={sctp:{maxMessageSize:65519}};
 const a=ctx.lockerNearbyQueue(pc,p.s,[f],ui('sender')),b=ctx.lockerNearbyQueue(pc,p.r,null,ui('receiver'));
 try{a.confirm();await new Promise(r=>setTimeout(r,20));assert.deepEqual(offers,[]);b.confirm();await wait(()=>done.length===2||p.failed.length||errors.length);assert.deepEqual(errors,[]);assert.deepEqual(p.failed,[]);assert.deepEqual(offers,['private-name.txt']);assert.equal(received[0].size,f.size);assert.deepEqual(new Uint8Array(await received[0].arrayBuffer()),new Uint8Array(f.size).fill(7));assert.ok(p.wire.every(([,ct])=>ct instanceof ArrayBuffer&&!Buffer.from(ct).includes('private-name.txt')&&!Buffer.from(ct).includes('verified')))}finally{a.dispose();b.dispose();p.close()}
});
test('tampering and replay fail closed before plaintext is dispatched',async()=>{
 for(const mode of ['tamper','replay']){const p=await peers((d,ct)=>{if(d===0&&mode==='tamper'){const b=ct.slice(0);new Uint8Array(b)[0]^=1;return b}return ct});let got=[];p.r.onmessage=e=>got.push(e.data);p.s.send('secret');if(mode==='replay'){await wait(()=>got.length===1);p.y.onmessage({data:p.wire[0][1]})}await wait(()=>p.failed.length);assert.deepEqual(p.failed,['receiver']);assert.equal(got.length,mode==='tamper'?0:1);p.close()}
});
test('plaintext input, oversized encrypted records and receive bursts fail closed',async()=>{for(const mode of ['plain','oversized','burst']){const p=await peers();p.r.onmessage=()=>assert.fail('unexpected plaintext');if(mode==='plain')p.y.onmessage({data:'{}'});else if(mode==='oversized')p.y.onmessage({data:new ArrayBuffer(65554)});else for(let i=0;i<7;i++)p.y.onmessage?.({data:new ArrayBuffer(65536)});await wait(()=>p.failed.length);assert.deepEqual(p.failed,['receiver']);p.close()}});
