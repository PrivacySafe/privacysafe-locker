/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const DAY = 86400000;
const PREFIX = /^n1-([0-9a-f]{8})-([A-Za-z0-9_-]{22})\.$/;
const IDENT = /^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22}$/;
function day(now) { const d = Math.floor(now / DAY); if (!Number.isSafeInteger(d) || d < 1 || d > 0xffffffff) throw Error('Invalid namespace clock'); return d; }
function stamp(d) { return d.toString(16).padStart(8, '0'); }
function prefix(config,d) {
  // This is a public, shared epoch authenticator, not an authorization token.
  const tag = crypto.createHmac('sha256', Buffer.from(config.delete_key,'hex')).update('PrivacySafe Locker namespace n1\0'+stamp(d)).digest().subarray(0,16).toString('base64url');
  return 'n1-'+stamp(d)+'-'+tag+'.';
}
function parse(id) { if (typeof id !== 'string' || !IDENT.test(id)) return null; const p=id.slice(0,-22), m=PREFIX.exec(p); return {prefix:p,day:parseInt(m[1],16)}; }
function floorFile(c){return path.join(c.path.reservations,'.namespace-floor-v1');}
// Single writer: only the serving Node process calls this function. Persist the
// high-water day before issuing tokens or deleting closed-epoch reservations.
// fsync the new file and parent directory before using the advanced floor.
function advance(c, now=Date.now()) {
  const d=day(now), dest=floorFile(c); let old=0;
  try {const s=fs.readFileSync(dest,'utf8'); if(!/^[0-9a-f]{8}\n$/.test(s))throw Error('Invalid namespace floor');old=parseInt(s,16);if(!old)throw Error('Invalid namespace floor');}
  catch(e){if(e.code!=='ENOENT')throw e;}
  if(d<old)throw Error('Namespace clock moved backwards');
  if(d===old)return d;
  const tmp=dest+'.'+crypto.randomBytes(12).toString('hex')+'.tmp';
  let fd;try{fd=fs.openSync(tmp,'wx',0o600);fs.writeFileSync(fd,stamp(d)+'\n');fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;fs.renameSync(tmp,dest);const dir=fs.openSync(c.path.reservations,'r');try{fs.fsyncSync(dir);}finally{fs.closeSync(dir);}}
  finally{if(fd!==undefined)fs.closeSync(fd);try{fs.unlinkSync(tmp);}catch(_) {}}
  return d;
}
function issue(c,now=Date.now()){const d=advance(c,now);return {namespace:prefix(c,d),closes:(d+1)*DAY};}
function admit(c,id,now=Date.now()){
  const n=parse(id);if(!n)return false;
  const d=advance(c,now);if(n.day!==d)return false;
  const expected=prefix(c,d);return crypto.timingSafeEqual(Buffer.from(n.prefix),Buffer.from(expected));
}
// No file may be published concurrently by this process: publication is synchronous.
// Independent cron/administration does NOT prune reservations or advance the floor.
function prune(c,now=Date.now()){
  const d=advance(c,now);let removed=0;
  if(!require('./locker-meta').storageReady(c)) return {removed};
  for(const id of fs.readdirSync(c.path.reservations)){
    // Crash leftovers of atomic metadata writes carry the same identifier.
    const tmp=/^(.+)\.[0-9a-f]{24}\.tmp$/.exec(id);
    const base=tmp?tmp[1]:id;
    if(!IDENT.test(base))continue;
    const n=parse(base);if(n.day>=d)continue;
    // Live files keep their expiry/view metadata until ciphertext is removed.
    // Only a ciphertext that is conclusively absent; any other error: retried next time.
    try{fs.lstatSync(path.join(c.path.store,base));continue;}catch(e){if(e.code!=='ENOENT')continue;}
    try{const f=path.join(c.path.reservations,id);const st=fs.lstatSync(f);if(!st.isFile())continue;
    fs.unlinkSync(f);removed++;}catch(_){}
  }
  return {removed};
}
module.exports={IDENT,PREFIX,DAY,issue,admit,parse,prune,advance};
