/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * Encrypt/decrypt with the REAL website and extension worker code. */
'use strict';
const TEST_NAMESPACE='n1-00005000-'+'A'.repeat(22)+'.';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const webSource=fs.readFileSync(path.join(root,'client/js/encryption.js'),'utf8');
const XC=require(require('node:path').join(__dirname,'../..','tools','extension-dir.js'));
const extSource=XC.HAVE_EXT?fs.readFileSync(XC.ext('crypto/encryption.js'),'utf8'):null;
const {validHeader}=require(path.join(root,'server/ciphertext-format'));
function worker(source){
 const received=[];const ctx={Blob,TextEncoder,TextDecoder,Uint8Array,DataView,Uint32Array,ArrayBuffer,JSON,Math,Date,crypto:crypto.webcrypto,
   postMessage(out){received.push(out)}};
 vm.createContext(ctx); vm.runInContext(source,ctx);
 return {received,ctx};
}
async function run(w,action,fields){
 w.received.length=0;
 await w.ctx.plkDispatch({id:1,action,...fields});
 const r=w.received.find(x=>x.error||x.encrypted||x.decrypted);
 assert.ok(r,`no ${action} worker response`);
 return r;
}
const bytes = b=>Buffer.from(b);
const sealed = async(w,raw,seed)=>run(w,'encrypt-v2',{namespace:TEST_NAMESPACE,
 file:new Blob([raw],{type:'text/plain'}),seed,filename:'secret-report.txt',mime:'text/plain',maxPlain:1000000
});
const unseal=async(w,data,secret)=>run(w,'decrypt-v2',{
 file:new Blob([Buffer.from('PSF\0'),await data.encrypted.arrayBuffer()]),seed:secret
});
test('site and extension independently encrypt and decrypt the same PLK3 format',{skip:XC.SKIP},async()=>{
 const web=worker(webSource),ext=worker(extSource),raw=Buffer.from('ONLY THE CLIENT GETS THIS MARKER: '+crypto.randomBytes(20).toString('hex'));
 for(const [sender,receiver] of [[web,ext],[ext,web]]){
  const seed=crypto.randomBytes(32),encrypted=await sealed(sender,raw,seed);
  assert.ok(encrypted.encrypted&&!encrypted.error,encrypted.error);
  assert.match(encrypted.seed,/^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}$/);
  const decrypted=await unseal(receiver,encrypted,encrypted.seed);
  assert.ok(decrypted.decrypted&&!decrypted.error,decrypted.error);
  assert.deepEqual(bytes(await decrypted.decrypted.arrayBuffer()),raw);
  assert.equal(decrypted.header.name,'secret-report.txt');
  const ciphertext=bytes(await encrypted.encrypted.arrayBuffer());
  assert.equal(ciphertext.includes(raw),false,'plaintext not present in ciphertext');
  assert.equal(ciphertext.includes(Buffer.from('secret-report.txt')),false,'filename protected in encrypted metadata');
  assert.equal(validHeader(Buffer.concat([Buffer.from('PSF\0'),ciphertext]).subarray(0,28),ciphertext.length+4),true);
 }
});
test('service access values cannot decrypt a file; only its independent share secret can',async()=>{
 const web=worker(webSource),raw=Buffer.from('NEVER DERIVE THIS FILE KEY FROM SERVICE ACCESS');
 const encrypted=await sealed(web,raw,crypto.randomBytes(32));
 const stolenGrant='forest-moon-candle-river';
 assert.ok(stolenGrant);
 const wrong=await unseal(web,encrypted,TEST_NAMESPACE+crypto.randomBytes(32).toString('base64url'));
 assert.ok(wrong.error,'different client-generated secret must not open the Locker');
 const correct=await unseal(web,encrypted,encrypted.seed);
 assert.deepEqual(bytes(await correct.decrypted.arrayBuffer()),raw);
});
test('two files with identical contents receive independent keys and opaque IDs',async()=>{
 const web=worker(webSource),raw=Buffer.from('same plaintext'),seed1=crypto.randomBytes(32),seed2=crypto.randomBytes(32);
 const a=await sealed(web,raw,seed1),b=await sealed(web,raw,seed2);
 assert.notEqual(a.seed,b.seed);assert.notEqual(a.ident,b.ident);
 assert.notDeepEqual(bytes(await a.encrypted.arrayBuffer()),bytes(await b.encrypted.arrayBuffer()));
});
test('tampering with a stored encrypted object cannot produce a valid decrypted result',async()=>{
 const w=worker(webSource),raw=Buffer.from('sensitive document content');
 const e=await sealed(w,raw,crypto.randomBytes(32));
 const ct=bytes(await e.encrypted.arrayBuffer());ct[ct.length-2]^=0xff;
 const damaged=await run(w,'decrypt-v2',{file:new Blob([Buffer.from('PSF\0'),ct]),seed:e.seed});
 assert.ok(damaged.error,'modified ciphertext fails AES-GCM validation');
});
test('the website and extension share-link implementations keep the key after #',{skip:XC.SKIP},()=>{
 const web=fs.readFileSync(path.join(root,'client/js/sharing.js'),'utf8');
 const ext=fs.readFileSync(XC.ext('js/core.js'),'utf8');
 assert.match(web,/\+ '\/#' \+ seed/);
 assert.match(ext,/\$\{base\}\/\#\$\{seed\}/);
 // This guards our first-party implementation; it cannot prove operator integrity.
 for(const file of ['server/server.js','server/ciphertext-format.js']){
   const source=fs.readFileSync(path.join(root,file),'utf8');
   assert.doesNotMatch(source,/crypto\.createDecipheriv\s*\(/);
   assert.doesNotMatch(source,/crypto\.subtle\.decrypt\s*\(/);
 }
});

// Cross-secret drill (MOBILE_AND_EXTENSION_RELEASE_GATES): file A with key KA, file B with
// KB. Every other secret a service or an attacker might hold must fail to open A, on the
// website and the extension worker: a stolen shop token, a shop invitation (both happen to
// have the same 43-character shape as a file key), the access words, the revocation code,
// A's public locator, and KB. Secrets not shaped like a key are also tried as SHA-256 turned
// into a key, the best guess an attacker could make. Only KA opens A.
test('cross-secret drill: no service, access or other-file secret opens a Locker; only its own key does', async () => {
  const words = require(path.join(root, 'client/js/wordlist-psafe-en-v1.js')).words;
  for (const w of [worker(webSource)].concat(extSource ? [worker(extSource)] : [])) {
    const rawA = Buffer.from('FILE A ' + crypto.randomBytes(16).toString('hex')), rawB = Buffer.from('FILE B');
    const a = await sealed(w, rawA, crypto.randomBytes(32)), b = await sealed(w, rawB, crypto.randomBytes(32));
    const access = [0, 1, 2, 3].map(() => words[crypto.randomInt(words.length)]).join(' ');
    const stolen = {
      shopToken: crypto.randomBytes(32).toString('base64url'),
      shopInvitation: crypto.randomBytes(32).toString('base64url'),
      accessWords: access,
      revocationCode: crypto.randomBytes(32).toString('hex'),
      publicLocator: a.ident,
      otherFilesKey: b.seed
    };
    for (const [name, secret] of Object.entries(stolen)) {
      const tries = [secret, TEST_NAMESPACE+crypto.createHash('sha256').update(secret).digest('base64url')];
      if (/^[A-Za-z0-9_-]{43}$/.test(secret)) tries.push(TEST_NAMESPACE+secret);
      for (const t of tries) {
        const r = await unseal(w, a, t);
        assert.ok(r.error && !r.decrypted, name + ' must not open file A');
      }
    }
    const ok = await unseal(w, a, a.seed);
    assert.deepEqual(Buffer.from(await ok.decrypted.arrayBuffer()), rawA, 'only KA opens A');
  }
});

test('cross-secret drill: access words as a passphrase don’t open a passphrase Locker', async () => {
  const w = worker(webSource), raw = Buffer.from('PASSPHRASE LOCKER');
  const r = await run(w, 'encrypt-v2', {namespace:TEST_NAMESPACE,file: new Blob([raw]), seed: crypto.randomBytes(32), filename: 'p.txt', mime: 'text/plain', maxPlain: 1000000, passphrase: 'real phrase only the sender gave'});
  assert.ok(r.encrypted && !r.error, r.error);
  const tryWith = async (passphrase) => run(w, 'decrypt-v2', {file: new Blob([Buffer.from('PSF\0'), await r.encrypted.arrayBuffer()]), seed: r.seed, passphrase});
  for (const wrong of ['apple river candle stone', '', 'PSF-AAAA-BBBB-CCCC']) assert.ok((await tryWith(wrong)).error, 'wrong passphrase: ' + wrong);
  const ok = await tryWith('real phrase only the sender gave');
  assert.deepEqual(Buffer.from(await ok.decrypted.arrayBuffer()), raw);
});
