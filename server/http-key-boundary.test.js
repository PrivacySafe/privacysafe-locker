/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * Integration suite; requires the project's pinned express and busboy packages. */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const http=require('node:http'),crypto=require('node:crypto'),vm=require('node:vm');
const {create_app,init_defaults}=require('./server');
function multipart(parts){
 const boundary='proof'+crypto.randomBytes(6).toString('hex');
 const body=Buffer.concat([...parts.map(([n,v,file])=>Buffer.concat([
  Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${n}"${file?'; filename="encrypted.psf"':''}\r\n${file?'Content-Type: application/octet-stream\r\n':''}\r\n`),Buffer.from(v),Buffer.from('\r\n')])),Buffer.from(`--${boundary}--\r\n`)]);
 return {headers:{'Content-Type':'multipart/form-data; boundary='+boundary,'Content-Length':body.length},body};
}
function envelope(){
 const hdr=Buffer.alloc(24);hdr.write('PLK3',0,'ascii');hdr.writeUInt32BE(1048576,4);hdr.writeUInt32BE(4112,8);
 crypto.randomBytes(8).copy(hdr,12);hdr.writeUInt32BE(1,20);
 // This is intentionally only structurally valid; it cannot be decrypted by anyone.
 return Buffer.concat([hdr,crypto.randomBytes(4112),crypto.randomBytes(262144),crypto.randomBytes(16)]);
}
function httpRequest(port,req){return new Promise((resolve,reject)=>{
 const r=http.request({port,method:'POST',path:'/up',headers:req.headers},res=>{
  const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks).toString()}));
 });r.on('error',reject);r.end(req.body);
});}

function getBytes(port,ident){return new Promise((resolve,reject)=>{
 const r=http.get({port,path:'/store/'+ident},res=>{
  const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,bytes:Buffer.concat(chunks)}));
 });r.on('error',reject);
});}
async function crypt(action,fields){
 const src=fs.readFileSync(path.join(__dirname,'..','client/js/encryption.js'),'utf8');const received=[];
 const ctx={Blob,TextEncoder,TextDecoder,Uint8Array,Uint32Array,DataView,ArrayBuffer,JSON,Math,Date,
  crypto:crypto.webcrypto,postMessage(o){received.push(o)}};
 vm.createContext(ctx);vm.runInContext(src,ctx);
 await ctx.plkDispatch({id:77,action,...fields});return received.find(x=>x.encrypted||x.decrypted||x.error);
}
test('real upload route never accepts a supplied share secret, duplicate fields or customer email',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'psl-key-boundary-'));
 const config={delete_key:crypto.randomBytes(32).toString('hex'),maximum_file_size:1048576,
 path:{store: path.join(dir, 'store'),client:path.join(__dirname,'..','client')},
 access:{enabled:false},public_origin:'https://locker.example.test',short_links:{enabled:false},
 upload_rate_limit:{enabled:true,max_requests:100,window_seconds:60}};
 init_defaults(config);
 for(const d of [config.path.store,config.path.temp,config.path.reservations,config.path.short_links])fs.mkdirSync(d,{recursive:true});
 const server=create_app(config).listen(0);
 try{
  const fields=()=>[['ident',require('./identifier-namespace').issue(config).namespace+crypto.randomBytes(16).toString('base64url')],['file',envelope(),true]];
  for(const extra of [['seed','stolen'],['passphrase','SECRET'],['email','person@example.com'],['ident','duplicate'],['file_key','stolen']]){
   const r=await httpRequest(server.address().port,multipart([...fields(),extra]));
   assert.equal(r.status,400,JSON.stringify(extra)+': '+r.body);
   assert.equal(fs.readdirSync(config.path.store).length,0);
  }
  const ok=await httpRequest(server.address().port,multipart(fields()));
  assert.equal(ok.status,200,ok.body);
  assert.equal(ok.headers['cache-control'],'no-store');
  const stored=fs.readdirSync(config.path.store);
  assert.equal(stored.length,1);
  const content=fs.readFileSync(path.join(config.path.store,stored[0]));
  assert.equal(content.toString('binary',0,4),'PSF\0');
 }finally{await new Promise(resolve=>server.close(resolve));fs.rmSync(dir,{recursive:true,force:true});}
});

test('real server stores client-encrypted bytes, cannot decode with a stolen service credential',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'psl-e2e-boundary-'));
 const config={delete_key:crypto.randomBytes(32).toString('hex'),maximum_file_size:3000000,
  path:{store: path.join(dir, 'store'),client:path.join(__dirname,'..','client')},access:{enabled:false},
  public_origin:'https://locker.example.test',short_links:{enabled:false},
  upload_rate_limit:{enabled:true,max_requests:100,window_seconds:60}};
 init_defaults(config);
 for(const d of [config.path.store,config.path.temp,config.path.reservations,config.path.short_links])fs.mkdirSync(d,{recursive:true});
 const srv=create_app(config).listen(0);
 try{
  const data=Buffer.from('private file: '+crypto.randomBytes(8).toString('hex'));
  const seed=crypto.randomBytes(32);
  const encrypted=await crypt('encrypt-v2',{file:new Blob([data]),seed,namespace:require('./identifier-namespace').issue(config).namespace,filename:'private.txt',maxPlain:2048});
  assert.ok(encrypted.encrypted&&!encrypted.error);
  const req=multipart([['ident',encrypted.ident],['file',Buffer.from(await encrypted.encrypted.arrayBuffer()),true]]);
  const upload=await httpRequest(srv.address().port,req);assert.equal(upload.status,200,upload.body);
  const got=await getBytes(srv.address().port,encrypted.ident);
  assert.equal(got.status,200);
  assert.equal(got.headers['content-type'],'application/octet-stream');
  assert.equal(got.headers['cache-control'],'no-store');
  assert.equal(got.bytes.includes(data),false,'server response does not expose known plaintext');
  const wrong=await crypt('decrypt-v2',{file:new Blob([got.bytes]),seed:crypto.randomBytes(32).toString('base64url')});
  assert.ok(wrong.error,'no service credential can substitute for an independently generated share secret');
  const right=await crypt('decrypt-v2',{file:new Blob([got.bytes]),seed:encrypted.seed});
  assert.ok(right.decrypted&&!right.error,right.error);
  assert.deepEqual(Buffer.from(await right.decrypted.arrayBuffer()),data);
 }finally{await new Promise(resolve=>srv.close(resolve));fs.rmSync(dir,{recursive:true,force:true});}
});

// Uses ordinary RSA-PSS signatures only as synthetic redemption fixtures.
// Genuine blind issuance is separately exercised by privacy-pass-lab/interop.test.mjs.
test('PrivateToken multipart upload rejects grant headers, wrong length, wrong origin and replay',async()=>{
 const {createRuntime}=await import('./privacy-pass-lab/runtime.mjs');
 const {createRedemption}=await import('./privacy-pass-lab/policy.mjs');
 const {authorization}=await import('./privacy-pass-lab/upload-boundary.mjs');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'psl-private-upload-'));
 const host='locker.example.test',cap=1048576;
 const config={delete_key:crypto.randomBytes(32).toString('hex'),maximum_file_size:cap,
  path:{store:path.join(dir,'store'),client:path.join(__dirname,'..','client')},access:{enabled:false},public_origin:'https://'+host,
  upload_authorization:'private-token',short_links:{enabled:false},ddos:{min_free_bytes:0},upload_rate_limit:{enabled:true,max_requests:100,window_seconds:60}};
 init_defaults(config);for(const d of [config.path.store,config.path.temp,config.path.reservations,config.path.short_links])fs.mkdirSync(d,{recursive:true});
 const key=crypto.generateKeyPairSync('rsa-pss',{modulusLength:4096,publicExponent:65537,hashAlgorithm:'sha384',mgf1HashAlgorithm:'sha384',saltLength:48});
 const spki=key.publicKey.export({format:'der',type:'spki'}),sha=b=>crypto.createHash('sha256').update(b).digest();
 const epoch=createRedemption({entries:[{cap,spki}],issuer:host,origin:host});
 const runtime=createRuntime({ceiling:cap,issuer:host,origin:host,factory:()=>({redemption:epoch,issue:async()=>null})});await runtime.ready();
 function token(){const input=Buffer.concat([Buffer.from([0,2]),crypto.randomBytes(32),sha(epoch.challenge()),sha(spki)]);return authorization(Buffer.concat([input,crypto.sign('sha384',input,{key:key.privateKey,padding:crypto.constants.RSA_PKCS1_PSS_PADDING,saltLength:48})]));}
 const srv=create_app(config,runtime).listen(0);
 try{
  const body=envelope();const req=()=>multipart([['ident',require('./identifier-namespace').issue(config).namespace+crypto.randomBytes(16).toString('base64url')],['file',body,true]]);
  async function upload(h){const r=req();Object.assign(r.headers,{Host:host,...h});return httpRequest(srv.address().port,r);}
  const auth=token(),h={Authorization:auth,'X-Locker-Ciphertext-Bytes':String(body.length)};
  assert.equal((await upload({'X-Locker-Access':'synthetic'})).status,403);
  assert.equal((await upload({...h,'X-Locker-Access':'synthetic'})).status,403);
  assert.equal((await upload({...h,Host:'other.example'})).status,403);
  assert.equal((await upload({...h,Authorization:token(),'X-Locker-Ciphertext-Bytes':String(body.length+1)})).status,400);
  assert.equal(fs.readdirSync(config.path.store).length,0);
  assert.equal((await upload(h)).status,200);
  assert.equal((await upload(h)).status,403);
  assert.equal(fs.readdirSync(config.path.store).length,1);
 }finally{await new Promise(resolve=>srv.close(resolve));fs.rmSync(dir,{recursive:true,force:true});}
});
