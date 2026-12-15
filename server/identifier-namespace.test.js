/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const n=require('./identifier-namespace'),meta=require('./locker-meta'),lifecycle=require('./lifecycle');
const day=20000*n.DAY, raw=()=>crypto.randomBytes(16).toString('base64url');
function fixture(fn){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'locker-namespace-'));try{const c={delete_key:crypto.randomBytes(32).toString('hex'),maximum_file_size:1024,path:{store: path.join(dir, 'store'),reservations:path.join(dir,'r')}};for(const d of Object.values(c.path))fs.mkdirSync(d);fn(c);}finally{fs.rmSync(dir,{recursive:true,force:true});}}
function reserve(c,id,live=false){fs.writeFileSync(path.join(c.path.reservations,id),'',{flag:'wx'});if(live){fs.writeFileSync(path.join(c.path.store,id),'encrypted');meta.write(c,id,{expires:day+3*n.DAY,views:null,opened:0});}}
test('shared authenticated namespace, no per-request record, rejects tampering and legacy uploads',()=>fixture(c=>{
 const a=n.issue(c,day+100),b=n.issue(c,day+200),id=a.namespace+raw();assert.deepEqual(a,b);assert.equal(a.closes,day+n.DAY);assert.equal(n.admit(c,id,day+300),true);assert.equal(n.admit(c,raw(),day+300),false);const tampered=id.slice(0,12)+(id[12]==='A'?'B':'A')+id.slice(13);assert.equal(n.admit(c,tampered,day+300),false);assert.deepEqual(fs.readdirSync(c.path.reservations),['.namespace-floor-v1']);
}));
test('current-day deletion cannot reuse identifier; closed-day marker removed, replay refused',()=>fixture(c=>{
 const id=n.issue(c,day).namespace+raw();reserve(c,id);assert.equal(n.prune(c,day+n.DAY-1).removed,0);assert.throws(()=>reserve(c,id),{code:'EEXIST'});assert.equal(n.prune(c,day+n.DAY).removed,1);assert.equal(n.admit(c,id,day+n.DAY),false);assert.equal(fs.existsSync(path.join(c.path.reservations,id)),false);assert.throws(()=>n.admit(c,id,day),/backwards/);
}));
test('old live ciphertext and its metadata survive namespace close; removed after actual expiry',()=>fixture(c=>{
 const id=n.issue(c,day).namespace+raw();reserve(c,id,true);assert.equal(n.prune(c,day+n.DAY).removed,0);assert.equal(meta.expired(c,id,null,day+n.DAY),false);assert.equal(n.admit(c,id,day+n.DAY),false);assert.equal(lifecycle.removeExpired(c,day+3*n.DAY).removed,1);assert.equal(n.prune(c,day+3*n.DAY).removed,1);
}));
test('unnamespaced locators are refused at every public identifier boundary',()=>fixture(c=>{const id=raw();assert.equal(n.IDENT.test(id),false);assert.equal(require('./security').validIdent(id),false);assert.equal(n.parse(id),null);assert.equal(n.admit(c,id,day),false);}));
test('namespace floor persists across config reload; invalid floor fails closed',()=>fixture(c=>{
 const old=n.issue(c,day).namespace+raw();n.prune(c,day+n.DAY);const reloaded=JSON.parse(JSON.stringify(c));assert.throws(()=>n.admit(reloaded,old,day),/backwards/);assert.equal(n.admit(reloaded,old,day+n.DAY),false);fs.writeFileSync(path.join(c.path.reservations,'.namespace-floor-v1'),'invalid');assert.throws(()=>n.issue(reloaded,day+n.DAY),/floor/);
}));
test('future namespaces and namespace from another deployment cannot authorize upload',()=>fixture(c=>{
 const other={...c,delete_key:crypto.randomBytes(32).toString('hex')};const current=n.issue(c,day).namespace+raw();assert.equal(n.admit(other,current,day),false);const future=n.issue(c,day+n.DAY).namespace+raw();assert.throws(()=>n.admit(c,future,day),/backwards/);
}));
