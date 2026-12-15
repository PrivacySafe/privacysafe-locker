// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname,'generate.js'),'utf8');
function fixture(name,next,opts={}) {
  let revoked=[], images=[], states=[];
  const context = vm.createContext({
    Blob, Promise, Error, Number, imageEpoch:0, current:()=>!opts.inactive, URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:u=>revoked.push(u)},
    Image:class {constructor(){images.push(this);this.naturalWidth=opts.width||2;this.naturalHeight=opts.height||2}},
    document:{createElement:()=>({getContext:()=>{if(opts.drawError)throw Error('draw');return {drawImage(){},getImageData(){return {}}}},toBlob(cb){cb(opts.empty?null:new Blob(['test']))}})},
    window:{lockerPixelCode:{read:()=>{if(opts.readError)throw Error('read');return 'result'}}},
    st:{readResult:'previous'}, TT:k=>k, status:{text:v=>states.push(v)},refresh(){}
  });
  const start=source.indexOf('    function '+name+'('),end=source.indexOf('    '+next,start);
  assert(start>=0 && end>start); vm.runInContext(source.slice(start,end),context);
  return {fn:context[name],revoked,images,states,context};
}
test('secret SVG decode failure revokes its URL', async()=>{
  const f=fixture('svgPng','function picActions');const p=f.fn('svg',32);f.images[0].onerror();await assert.rejects(p);assert.deepEqual(f.revoked,['blob:test']);
});
test('secret SVG draw and null-encode failures revoke URL',async()=>{
  for(const opts of [{drawError:true},{empty:true}]){const f=fixture('svgPng','function picActions',opts);const p=f.fn('svg',32);f.images[0].onload();await assert.rejects(p);assert.deepEqual(f.revoked,['blob:test']);}
});
test('secret SVG success revokes URL',async()=>{
  const f=fixture('svgPng','function picActions');const p=f.fn('svg',32);f.images[0].onload();assert(await p);assert.deepEqual(f.revoked,['blob:test']);
});
test('code image read failure revokes URL and clears prior result',()=>{
  for(const [event,opts] of [['onerror',{}],['onload',{drawError:true}],['onload',{readError:true}]]){const f=fixture('decodeImage',"if (st.mode === 'password')",opts);f.fn(new Blob(['x']));f.images[0][event]();assert.deepEqual(f.revoked,['blob:test']);assert.equal(f.context.st.readResult,null);}
});

test('oversize image rejected before creating an object URL',()=>{const f=fixture('decodeImage',"if (st.mode === 'password')");f.fn({size:21*1024*1024});assert.equal(f.images.length,0);assert.equal(f.context.st.readResult,null);});
test('oversize decoded dimensions do not reach the canvas decoder',()=>{const f=fixture('decodeImage',"if (st.mode === 'password')",{width:20000,height:20000});f.fn(new Blob(['x']));f.images[0].onload();assert.equal(f.context.st.readResult,null);assert.deepEqual(f.revoked,['blob:test']);});
test('out-of-order image results cannot replace newer results',()=>{const f=fixture('decodeImage',"if (st.mode === 'password')");f.fn(new Blob(['a']));f.fn(new Blob(['b']));f.images[1].onload();assert.equal(f.context.st.readResult,'result');f.images[0].onerror();assert.equal(f.context.st.readResult,'result');assert.equal(f.revoked.length,2);});
test('image completion after leaving tool releases URL and cannot restore secret',()=>{const opts={};const f=fixture('decodeImage',"if (st.mode === 'password')",opts);f.fn(new Blob(['x']));opts.inactive=true;f.images[0].onload();assert.equal(f.context.st.readResult,null);assert.deepEqual(f.revoked,['blob:test']);});
