// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Synthetic in-process transport; actual local disk writes, not browser FS Access.
import fs from 'node:fs';import fsp from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import vm from 'node:vm';import {webcrypto} from 'node:crypto';import {performance} from 'node:perf_hooks';
const [mode='stream',mb='64',source=new URL('../client/js/local-transfer.js',import.meta.url).pathname]=process.argv.slice(2);
const size=Number(mb)*1000000;if(!['stream','memory'].includes(mode)||!Number.isSafeInteger(size)||size<1||size>500000000)throw Error('Usage: [stream|memory] [decimal MB] [source.js]');
const ctx=vm.createContext({upload:{modules:{addmodule(){}}},crypto:webcrypto,ArrayBuffer,Uint8Array,Blob,File,setTimeout,clearTimeout});vm.runInContext(fs.readFileSync(source,'utf8'),ctx);
const make=()=>({readyState:'open',bufferedAmount:0,close(){this.readyState='closed'}}),a=make(),b=make();let inFlight=0,peakFlight=0,done=0,received=-1,bytesWritten=0,committed=false;
for(const [x,y,side] of [[a,b,'sender'],[b,a,'receiver']])x.send=v=>{const bytes=v instanceof ArrayBuffer?v.byteLength:0;if(side==='sender'&&bytes){inFlight+=bytes;peakFlight=Math.max(peakFlight,inFlight)}if(side==='receiver'&&typeof v==='string'&&JSON.parse(v).t==='chunk-ack')inFlight=0;x.bufferedAmount+=bytes;setImmediate(()=>{x.bufferedAmount-=bytes;y.onmessage?.({data:v})})};
// Generate identical deterministic synthetic slices lazily, so the full input is not retained by either benchmark.
const file={name:'synthetic.bin',size,slice(a,b){return {async arrayBuffer(){return new Uint8Array(b-a).fill(42).buffer}}}};
let dir,handle,sink;
if(mode==='stream'){
 if(typeof ctx.lockerNearbyDiskSink!=='function')throw Error('Source has no stream sink');
 dir=await fsp.mkdtemp(path.join(os.tmpdir(),'locker-synthetic-'));handle=await fsp.open(path.join(dir,'staged'),'wx',0o600);
 sink=ctx.lockerNearbyDiskSink({async write(b){const u=new Uint8Array(b);let offset=0;while(offset<u.length){const r=await handle.write(u,offset,u.length-offset,bytesWritten);if(!r.bytesWritten)throw Error('Short write');offset+=r.bytesWritten;bytesWritten+=r.bytesWritten}},async close(){await handle.close();await fsp.rename(path.join(dir,'staged'),path.join(dir,'verified'));committed=true},async abort(){await handle.close().catch(()=>{});await fsp.rm(path.join(dir,'staged'),{force:true})}});
}
const baseline=process.memoryUsage();let peakRss=baseline.rss,peakArrays=baseline.arrayBuffers;
const sample=()=>{const m=process.memoryUsage();peakRss=Math.max(peakRss,m.rss);peakArrays=Math.max(peakArrays,m.arrayBuffers)};const sampler=setInterval(sample,10);
let finish,abort;const completion=new Promise((r,j)=>{finish=r;abort=j});
const ui={clean:n=>n,fail:()=>abort(Error('Protocol failure')),offer:(m,r)=>r(true,sink),progress(){sample()},received(blob){received=blob===null?bytesWritten:blob.size;sample()},complete(){if(++done===2)finish()}};
const pc={sctp:{maxMessageSize:65536}},sender=ctx.lockerNearbyQueue(pc,a,[file],ui),receiver=ctx.lockerNearbyQueue(pc,b,null,ui);
const start=performance.now(),deadline=setTimeout(()=>abort(Error('Benchmark timeout')),120000);
try{sender.confirm();receiver.confirm();await completion;sample();const seconds=(performance.now()-start)/1000;
 if(received!==size||mode==='stream'&&(!committed||(await fsp.stat(path.join(dir,'verified'))).size!==size))throw Error('Wrong size');
 console.log(JSON.stringify({mode,bytes:size,seconds:+seconds.toFixed(3),MB_per_s:+(size/1e6/seconds).toFixed(2),peak_unacknowledged_bytes:peakFlight,baseline_rss_MB:+(baseline.rss/1e6).toFixed(1),peak_rss_MB:+(peakRss/1e6).toFixed(1),peak_arraybuffers_MB:+(peakArrays/1e6).toFixed(1),node:process.version,arch:process.arch,platform:process.platform}));
}finally{clearInterval(sampler);clearTimeout(deadline);sender.dispose();receiver.dispose();if(handle)await handle.close().catch(()=>{});if(dir)await fsp.rm(dir,{recursive:true,force:true})}
