/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),S=require('./storage-safety');
function fixture(fn){const d=fs.mkdtempSync(path.join(os.tmpdir(),'locker-storage-'));try{const p={};for(const k of ['store','client','temp','reservations','reports','short_links']){p[k]=path.join(d,k);fs.mkdirSync(p[k]);}fn({path:p},d);}finally{fs.rmSync(d,{recursive:true,force:true});}}
test('only abandoned upload temp names removed, published hard links preserved',()=>fixture(c=>{const temp=path.join(c.path.temp,'a'.repeat(40)+'.tmp'),dest=path.join(c.path.store,'published');fs.writeFileSync(temp,'ciphertext');fs.linkSync(temp,dest);fs.writeFileSync(path.join(c.path.temp,'unrelated'),'keep');fs.symlinkSync(dest,path.join(c.path.temp,'b'.repeat(40)+'.tmp'));assert.equal(S.removeInterruptedUploads(c.path.temp),1);assert.equal(fs.readFileSync(dest,'utf8'),'ciphertext');assert.equal(fs.readdirSync(c.path.temp).length,2);}));
test('storage directories cannot alias through a symlink or be nested',()=>fixture((c,d)=>{S.validateDirectories(c);fs.rmdirSync(c.path.temp);fs.symlinkSync(c.path.client,c.path.temp);assert.throws(()=>S.validateDirectories(c),/Unsafe/);fs.unlinkSync(c.path.temp);c.path.temp=path.join(c.path.client,'private');fs.mkdirSync(c.path.temp);assert.throws(()=>S.validateDirectories(c),/distinct/);}));
test('no ranges or cache preconditions on ciphertext downloads',()=>{assert.equal(S.fullDownload({'cache-control':'no-cache'}),true);for(const name of ['range','if-range','if-none-match','if-modified-since','if-match','if-unmodified-since'])assert.equal(S.fullDownload({[name]:'x'}),false);});
test('the old path.i key is refused with a clear message, by the server and both tools',()=>{
 const {init_defaults}=require('./server');
 assert.throws(()=>init_defaults({path:{i:'/tmp/x'}}),/path\.i was renamed path\.store/);
 for(const tool of ['locker-cleanup.js','locker-admin.js']) assert.match(fs.readFileSync(path.join(__dirname,tool),'utf8'),/path\.i was renamed path\.store/,tool);
});
test('server.conf.example is accepted as written: no removed keys, every path named',()=>{
 const ex=JSON.parse(fs.readFileSync(path.join(__dirname,'server.conf.example'),'utf8'));
 assert.equal(ex.api_key,undefined);assert.equal((ex.path||{}).i,undefined);
 for(const k of ['store','client','temp','reservations','short_links'])assert.equal(typeof ex.path[k],'string',k);
 const {init_defaults}=require('./server');assert.doesNotThrow(()=>init_defaults(JSON.parse(JSON.stringify(ex))));
});
