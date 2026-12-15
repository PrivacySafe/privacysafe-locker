/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC */
/* SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {validHeader}=require('./ciphertext-format');
function envelope(plain=262144,chunk=1048576,meta=4112,parts=1) {
 const header=Buffer.alloc(28);header.write('PSF\0PLK3',0,'binary');
 header.writeUInt32BE(chunk,8);header.writeUInt32BE(meta,12);
 crypto.randomBytes(8).copy(header,16);header.writeUInt32BE(parts,24);
 const size=28+meta+plain+(parts*16);
 return {header,size};
}
test('valid PSF/PLK3 envelope dimensions are accepted including empty encrypted files',()=>{
 for(const bytes of [262144, 294912, 1048576]){const {header,size}=envelope(bytes);assert.equal(validHeader(header,size),true);}
 assert.equal(validHeader(envelope(0,1048576,4112,0).header,4140),false);
});
test('malformed and raw payloads are rejected without any key inspection',()=>{
 const {header,size}=envelope(262144);
 assert.equal(validHeader(Buffer.from('hello world'),11),false);
 assert.equal(validHeader(header,size-1),false,'must land on an approved size class');
 assert.equal(validHeader(header,size+1048576),false);
 for(const n of [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27]){
   const bad=Buffer.from(header);bad[n]^=255;
   // Arbitrary nonce-prefix bytes (16..23) do not affect validity.
   if(n>=16&&n<=23)assert.equal(validHeader(bad,size),true);
   else if(n<=15||n>=24)assert.equal(validHeader(bad,size),false);
 }
});
