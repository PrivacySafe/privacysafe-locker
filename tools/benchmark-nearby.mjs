// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Run one simulated transport case per process. No browser or real network.
import fs from 'node:fs';import vm from 'node:vm';import {webcrypto} from 'node:crypto';import {performance} from 'node:perf_hooks';
const [mb='8',delay='0',source=new URL('../client/js/local-transfer.js',import.meta.url).pathname]=process.argv.slice(2);
const size=Number(mb)*1048576, latency=Number(delay);   // MB as shown: binary (MiB)
if(!Number.isSafeInteger(size)||size<1||size>524288000||!Number.isFinite(latency)||latency<0||latency>200)throw Error('Invalid parameters');
const ctx=vm.createContext({upload:{modules:{addmodule(){}}},crypto:webcrypto,ArrayBuffer,Uint8Array,Blob,File,setTimeout,clearTimeout});vm.runInContext(fs.readFileSync(source,'utf8'),ctx);
const make=()=>({readyState:'open',bufferedAmount:0,close(){this.readyState='closed'}}),a=make(),b=make();
let inFlight=0,peakFlight=0,acks=0,done=0,received=0,peakRss=process.memoryUsage().rss,peakArrays=process.memoryUsage().arrayBuffers;
const baseline=process.memoryUsage();const sample=()=>{const m=process.memoryUsage();peakRss=Math.max(peakRss,m.rss);peakArrays=Math.max(peakArrays,m.arrayBuffers)};
const sampler=setInterval(sample,10);
let finish,abort;const completion=new Promise((r,j)=>{finish=r;abort=j});
for(const [x,y,side] of [[a,b,'sender'],[b,a,'receiver']])x.send=v=>{const bytes=v instanceof ArrayBuffer?v.byteLength:0;if(side==='sender'&&bytes){inFlight+=bytes;peakFlight=Math.max(peakFlight,inFlight)}if(side==='receiver'&&typeof v==='string'&&JSON.parse(v).t==='chunk-ack'){acks++;inFlight=0}x.bufferedAmount+=bytes;const dispatch=()=>{x.bufferedAmount-=bytes;y.onmessage?.({data:v})};if(latency)setTimeout(dispatch,latency);else setImmediate(dispatch)};
const file=new File([new Uint8Array(size).fill(42)],'synthetic.bin');sample();
const ui={clean:n=>n,fail:()=>abort(Error('protocol failure')),offer:(m,r)=>r(true),progress(){sample()},received:blob=>{received=blob.size;sample()},complete(){if(++done===2)finish()}};
const pc={sctp:{maxMessageSize:65536}},sender=ctx.lockerNearbyQueue(pc,a,[file],ui),receiver=ctx.lockerNearbyQueue(pc,b,null,ui);
const start=performance.now();const deadline=setTimeout(()=>abort(Error('benchmark timeout')),300000);
try{sender.confirm();receiver.confirm();await completion;sample();const seconds=(performance.now()-start)/1000;if(received!==size)throw Error('Wrong size');console.log(JSON.stringify({bytes:size,one_way_delay_ms:latency,seconds:+seconds.toFixed(3),MB_per_s:+(size/1e6/seconds).toFixed(2),acks,peak_unacknowledged_bytes:peakFlight,baseline_rss_MB:+(baseline.rss/1e6).toFixed(1),peak_rss_MB:+(peakRss/1e6).toFixed(1),peak_arraybuffers_MB:+(peakArrays/1e6).toFixed(1),node:process.version,arch:process.arch,platform:process.platform}))}finally{clearInterval(sampler);clearTimeout(deadline);sender.dispose();receiver.dispose()}
