// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
'use strict';
const {test} = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs');
const source = fs.readFileSync(__dirname+'/local-transfer.js','utf8');
const context = {lockerApp:{modules:{addmodule(){}}},crypto:require('node:crypto').webcrypto, ArrayBuffer,Uint8Array,Blob,File,setTimeout,clearTimeout};
vm.createContext(context); vm.runInContext(source,context); const queue=context.lockerNearbyQueue;
const wait = async (condition) => {for(let i=0;i<500;i++){if(condition())return;await new Promise(r=>setTimeout(r,5));}throw Error('Timed out')};
function channel(){return {readyState:'open',bufferedAmount:0,close(){this.readyState='closed'},send(){}}}
function pair(files,decide,mutate){
 const a=channel(), b=channel(), sent=[], received=[], errors=[], done=[]; let sa,sb;
 for(const [x,y,side] of [[a,b,'sender'],[b,a,'receiver']])x.send=(v)=>{sent.push([side,v]);const out=mutate?mutate(side,v):v; if(out!==undefined)setImmediate(()=>y.onmessage?.({data:out}));};
 const ui=(side)=>({clean:n=>String(n).replaceAll('/','_'),fail:()=>errors.push(side),offer:(m,reply)=>decide(m,reply),progress(){},received:(blob,m)=>received.push({blob,m}),complete:(a,n)=>done.push([side,a,n])});
 const pc={sctp:{maxMessageSize:32768}}; sa=queue(pc,a,files,ui('sender')); sb=queue(pc,b,null,ui('receiver'));
 return {a,b,sa,sb,sent,received,errors,done,close(){sa.dispose();sb.dispose()}};
}
test('queue confirms both peers, accepts individually, skips declined, exact bytes and receiver ack',async()=>{
 const f=[new File([new Uint8Array(100000).fill(7)],'one'),new File(['no'],'two'),new File([],'empty')]; const offered=[];const p=pair(f,(m,r)=>{offered.push(m.name);r(m.i!==1)});
 try{p.sa.confirm(); await new Promise(r=>setTimeout(r,20));assert.equal(offered.length,0);p.sb.confirm();await wait(()=>p.done.length===2);assert.deepEqual(offered,['one','two','empty']);assert.equal(p.received.length,2);assert.deepEqual(new Uint8Array(await p.received[0].blob.arrayBuffer()),new Uint8Array(100000).fill(7));assert.equal(p.received[1].blob.size,0);assert.deepEqual(p.errors,[]);assert.ok(p.sent.filter(([s,v])=>s==='sender'&&v instanceof ArrayBuffer).every(([,v])=>v.byteLength<=32768));assert.equal(p.done[0][1],2);assert.equal(p.done[1][1],2)}finally{p.close()}
});
test('corrupted chunk fails before download or final completion',async()=>{const p=pair([new File(['secret'],'a')],(m,r)=>r(true),(side,v)=>{if(side==='sender'&&v instanceof ArrayBuffer){const b=v.slice(0);new Uint8Array(b)[0]^=1;return b}return v});try{p.sa.confirm();p.sb.confirm();await wait(()=>p.errors.length);assert.equal(p.received.length,0);assert.equal(p.done.length,0)}finally{p.close()}});
test('forged chunk acknowledgement is rejected',async()=>{const p=pair([new File(['secret'],'a')],(m,r)=>r(true),(side,v)=>{if(side==='receiver'&&typeof v==='string'&&JSON.parse(v).t==='chunk-ack')return JSON.stringify({t:'chunk-ack',i:0,at:999});return v});try{p.sa.confirm();p.sb.confirm();await wait(()=>p.errors.includes('sender'));assert.equal(p.done.length,0)}finally{p.close()}});
test('unverified metadata or binary data fails closed',async()=>{for(const data of [new Uint8Array([1]).buffer,JSON.stringify({t:'offer',i:0,n:1,size:1,name:'a',chunk:16384})]){const p=pair([new File(['x'],'a')],()=>assert.fail('offer'));try{p.b.onmessage({data});await wait(()=>p.errors.includes('receiver'));assert.equal(p.received.length,0)}finally{p.close()}}});
test('rejects count and byte limits before pairing',()=>{const ui={};const pc={};assert.throws(()=>queue(pc,channel(),Array.from({length:17},()=>new File([],'x')),ui));assert.throws(()=>queue(pc,channel(),[{size:524288001}],ui));});
test('receiver rejects excessive advertised queue count',async()=>{const p=pair([new File(['x'],'a')],()=>assert.fail('offer'),(side,v)=>{if(side==='sender'&&typeof v==='string'&&JSON.parse(v).t==='offer'){const o=JSON.parse(v);o.n=17;return JSON.stringify(o)}return v});try{p.sa.confirm();p.sb.confirm();await wait(()=>p.errors.includes('receiver'));assert.equal(p.received.length,0)}finally{p.close()}});
test('disposed queue ignores delayed messages and releases handlers',async()=>{const p=pair([new File(['x'],'a')],()=>assert.fail('offer'));try{p.sa.confirm();p.sb.dispose();await new Promise(r=>setTimeout(r,30));assert.equal(p.b.onmessage,null);assert.equal(p.received.length,0)}finally{p.close()}});
test('queue edits are immutable, bounded and preserve file identity',()=>{
 const a={},b={},c={},f=[a,b,c],edit=context.lockerNearbyEditQueue;
 assert.deepEqual(Array.from(edit(f,1,-1)),[b,a,c]);assert.deepEqual(Array.from(edit(f,1,1)),[a,c,b]);assert.deepEqual(Array.from(edit(f,1,0)),[a,c]);assert.deepEqual(f,[a,b,c]);assert.throws(()=>edit(f,-1,0));assert.throws(()=>edit(f,0,2));
});
test('rate measures acknowledged bytes, waits for sample and handles zero-length',()=>{
 const rate=context.lockerNearbyRate(0,0);assert.equal(rate(200,1000,10000),null);let m=rate(1000,4000,10000);assert.equal(m.bps,4000);assert.equal(m.seconds,2);assert.equal(rate(900,5000,10000),null);assert.equal(context.lockerNearbyRate(0,0)(1000,0,0),null);
});
test('four-chunk batches limit flight and acknowledge exact batch boundaries',async()=>{
 const size=32768*9+7,p=pair([new File([new Uint8Array(size).fill(3)],'batch')],(m,r)=>r(true));
 try{p.sa.confirm();p.sb.confirm();await wait(()=>p.done.length===2);let pending=0,max=0,acks=[];for(const [side,v] of p.sent){if(side==='sender'&&v instanceof ArrayBuffer){pending++;max=Math.max(max,pending)}else if(side==='receiver'&&typeof v==='string'&&JSON.parse(v).t==='chunk-ack'){acks.push(JSON.parse(v).at);pending=0}}assert.equal(max,4);assert.deepEqual(acks,[32768*4,32768*8,size]);assert.equal(p.received[0].blob.size,size);assert.deepEqual(p.errors,[])}finally{p.close()}
});
test('receiver aborts a burst exceeding the pending receive work budget',async()=>{
 const p=pair([new File([new Uint8Array(32768*20)],'burst')],(m,r)=>{r(true);for(let i=0;i<12;i++)p.b.onmessage?.({data:new ArrayBuffer(32768)})});
 try{p.sa.confirm();p.sb.confirm();await wait(()=>p.errors.includes('receiver'));assert.equal(p.received.length,0)}finally{p.close()}
});
test('v1 peer verification fails closed',async()=>{const p=pair([new File(['x'],'a')],()=>assert.fail('offer'),(side,v)=>{if(side==='sender'&&typeof v==='string'&&JSON.parse(v).t==='verified')return JSON.stringify({t:'verified',v:1});return v});try{p.sa.confirm();p.sb.confirm();await wait(()=>p.errors.includes('receiver'));assert.equal(p.received.length,0)}finally{p.close()}});
test('direct destination writes before acknowledging and commits only after full digest verification',async()=>{
 const pieces=[], events=[];let allow;const block=new Promise(r=>{allow=r});let first=true;
 const stream={async write(b){events.push('write');if(first){first=false;await block}pieces.push(new Uint8Array(b).slice())},async close(){events.push('close')},async abort(){events.push('abort')}};
 const p=pair([new File([new Uint8Array(100000).fill(9)],'direct')],(m,r)=>r(true,context.lockerNearbyDiskSink(stream)));
 try{p.sa.confirm();p.sb.confirm();await wait(()=>events.length);assert.equal(p.sent.some(([s,v])=>s==='receiver'&&typeof v==='string'&&JSON.parse(v).t==='chunk-ack'),false);allow();await wait(()=>p.done.length===2);assert.equal(p.received[0].blob,null);assert.equal(pieces.reduce((n,b)=>n+b.length,0),100000);assert.ok(pieces.every(b=>b.every(x=>x===9)));assert.equal(events.at(-1),'close');assert.ok(!events.includes('abort'));assert.deepEqual(p.errors,[])}finally{allow();p.close()}
});
test('corruption aborts direct destination and never commits',async()=>{
 const events=[],stream={async write(){events.push('write')},async close(){events.push('close')},async abort(){events.push('abort')}};
 const p=pair([new File(['test'],'direct')],(m,r)=>r(true,context.lockerNearbyDiskSink(stream)),(side,v)=>{if(side==='sender'&&v instanceof ArrayBuffer){const b=v.slice(0);new Uint8Array(b)[0]^=1;return b}return v});
 try{p.sa.confirm();p.sb.confirm();await wait(()=>events.includes('abort'));assert.deepEqual(events,['write','abort']);assert.equal(p.received.length,0);assert.equal(p.done.length,0)}finally{p.close()}
});
test('memory limit rejects a single oversized offer before acceptance or payload',async()=>{
 const f={name:'large',size:32*1024*1024+1,slice(){assert.fail('sender must not read')}};const p=pair([f],(m,r)=>{assert.equal(m.memoryRemaining,32*1024*1024);r(true)});
 try{p.sa.confirm();p.sb.confirm();await wait(()=>p.errors.includes('receiver'));assert.ok(!p.sent.some(([,v])=>v instanceof ArrayBuffer));assert.equal(p.received.length,0)}finally{p.close()}
});
test('memory allowance is cumulative across files, even after a verified download is presented',async()=>{
 const size=17*1024*1024;const f={name:'large',size,slice(a,b){return {async arrayBuffer(){return new ArrayBuffer(b-a)}}}};
 const seen=[];const p=pair([f,f],(m,r)=>{seen.push(m.memoryRemaining);r(m.i===0)});
 try{p.sa.confirm();p.sb.confirm();await wait(()=>p.done.length===2);assert.deepEqual(seen,[32*1024*1024,15*1024*1024]);assert.equal(p.received.length,1);assert.equal(p.received[0].blob.size,size)}finally{p.close()}
});
test('late destination selection after disposal is aborted without accepting',async()=>{
 let reply,aborted=0;const p=pair([new File(['x'],'direct')],(m,r)=>{reply=r});
 try{p.sa.confirm();p.sb.confirm();await wait(()=>reply);p.sb.dispose();reply(true,context.lockerNearbyDiskSink({write(){assert.fail()},close(){assert.fail()},async abort(){aborted++}}));await wait(()=>aborted);assert.equal(p.received.length,0);assert.ok(!p.sent.some(([,v])=>v instanceof ArrayBuffer))}finally{p.close()}
});
test('destination write failure aborts and never acknowledges the failed bytes',async()=>{
 let aborted=0;const p=pair([new File(['x'],'direct')],(m,r)=>r(true,context.lockerNearbyDiskSink({async write(){throw Error('disk full')},close(){assert.fail()},async abort(){aborted++}})));
 try{p.sa.confirm();p.sb.confirm();await wait(()=>aborted);assert.equal(p.received.length,0);assert.ok(!p.sent.some(([s,v])=>s==='receiver'&&typeof v==='string'&&JSON.parse(v).t==='chunk-ack'))}finally{p.close()}
});
test('direct destination close failure aborts and does not emit final acknowledgment',async()=>{
 let aborted=0;const p=pair([new File(['x'],'direct')],(m,r)=>r(true,context.lockerNearbyDiskSink({async write(){},async close(){throw Error('close failure')},async abort(){aborted++}})));
 try{p.sa.confirm();p.sb.confirm();await wait(()=>p.errors.includes('receiver'));assert.equal(aborted,1);assert.equal(p.received.length,0);assert.ok(!p.sent.some(([s,v])=>s==='receiver'&&typeof v==='string'&&JSON.parse(v).t==='file-ack'))}finally{p.close()}
});
