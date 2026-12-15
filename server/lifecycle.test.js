/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),l=require('./lifecycle'),meta=require('./locker-meta');
function setup(){const root=fs.mkdtempSync(path.join(os.tmpdir(),'locker-lifecycle-'));const store=path.join(root,'store'),reservations=path.join(root,'reservations');fs.mkdirSync(store);fs.mkdirSync(reservations);return {root,store,reservations,config:{maximum_file_size:100,lifecycle:{retention_seconds:120,cleanup_interval_seconds:10},path:{store,reservations}}};}
test('settings override and boundary expiry',()=>{const c={maximum_file_size:30,lifecycle:{retention_seconds:600,cleanup_interval_seconds:15}};assert.equal(l.validate(c).retentionSeconds,600);assert.equal(l.settings(c).maximumFileSize,30);});
test('retention cleanup keeps live Lockers above a lowered upload limit, reservations and invalid names',()=>{const x=setup(),old=('n1-00005000-'+'A'.repeat(22)+'.'+'A'.repeat(22)),fresh=('n1-00005000-'+'A'.repeat(22)+'.'+'B'.repeat(22)),large=('n1-00005000-'+'A'.repeat(22)+'.'+'C'.repeat(22));for (const [id,size] of [[old,5],[fresh,5],[large,110]]) fs.writeFileSync(path.join(x.store,id),Buffer.alloc(size));fs.writeFileSync(path.join(x.store,'server.conf'),'private');const t=Date.now();meta.write(x.config,old,{expires:t-1000,views:null,opened:0});meta.write(x.config,fresh,{expires:t+600000,views:null,opened:0});meta.write(x.config,large,{expires:t+600000,views:null,opened:0});const result=l.removeExpired(x.config,t);assert.equal(result.removed,1);assert.equal(fs.existsSync(path.join(x.store,old)),false);assert.equal(fs.existsSync(path.join(x.store,large)),true,'a valid Locker larger than the new upload limit is kept');assert.equal(fs.existsSync(path.join(x.store,fresh)),true);assert.equal(fs.existsSync(path.join(x.store,'server.conf')),true);assert.equal(fs.existsSync(path.join(x.reservations,old)),true);fs.rmSync(x.root,{recursive:true,force:true});});
test('reject invalid policy values',()=>{for(const bad of [0,-1,59,31536001,1.3])assert.throws(()=>l.validate({maximum_file_size:100,lifecycle:{retention_seconds:bad}}));assert.throws(()=>l.validate({maximum_file_size:0}));});

test('missing, erased or damaged metadata fails closed and is purged',()=>{
 const x=setup(),id=('n1-00005000-'+'A'.repeat(22)+'.'+'D'.repeat(22));fs.writeFileSync(path.join(x.store,id),Buffer.alloc(8));
 assert.equal(meta.expired(x.config,id,fs.lstatSync(path.join(x.store,id)),Date.now()),true);
 assert.equal(meta.takeView(x.config,id).ok,false);
 assert.equal(l.removeExpired(x.config).removed,1);
 fs.rmSync(x.root,{recursive:true,force:true});
});

test('metadata corruption never disables expiry or view constraints',()=>{
 const x=setup(),id=('n1-00005000-'+'A'.repeat(22)+'.'+'Z'.repeat(22)),file=path.join(x.reservations,id);
 for (const bad of [
   {expires:Date.now()+3600000,views:undefined,opened:0},
   {expires:Date.now()+3600000,views:null,opened:-1},
   {expires:Date.now()+3600000,views:1,opened:2},
   {expires:Date.now()+3600000,views:null,opened:0,owner:'email-hash'},
 ]) {
   fs.writeFileSync(file,JSON.stringify(bad));
   assert.equal(meta.read(x.config,id),null);
   assert.equal(meta.takeView(x.config,id).ok,false);
   assert.equal(meta.expired(x.config,id,null,Date.now()),true);
 }
 fs.rmSync(x.root,{recursive:true,force:true});
});

test('size policy: exact limits (TEST 25 MB) and the stored-object ceiling',()=>{
 const sp=require('./size-policy');
 const t=sp.limits(25,'MB',true);assert.equal(t.maxPlain,26214400);assert.equal(t.increment,0);
 assert.equal(sp.limits(25,'MB').maxPlain,26214400+1048576,'without exact, one unit of headroom as before');
 assert.equal(sp.limits(100,'MB').maxCipher,require('./size-policy').limits(100,'MB',false).maxCipher,'production unchanged');
 assert.ok(sp.plainFor(t.maxCipher)>=26214400,'the ciphertext ceiling admits every 25 MB plaintext');
 assert.equal(sp.paddedSize(26214400),27262976,'padding unchanged: the server sees the 26 MiB class, not the exact size');
 assert.throws(()=>sp.limits(25,'MB','yes'));
 assert.equal(sp.storedTooLarge(2147483652),false);assert.equal(sp.storedTooLarge(2147483653),true);
});
