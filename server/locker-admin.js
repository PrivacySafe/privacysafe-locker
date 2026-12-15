#!/usr/bin/env node
/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
// SSH-only administration. No admin HTTP endpoint, no plaintext files or secret fragments.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const access=require('./access'),meta=require('./locker-meta'),lifecycle=require('./lifecycle'),traffic=require('./traffic-guard');
const [,,conf,cmd,...argv]=process.argv;
// Abuse protection commands talk to the guard, not this server: they need no server configuration.
if(cmd&&require('./abuse/cli').COMMANDS.has(cmd)){require('./abuse/cli').main([cmd,...argv]).catch((e)=>{console.error('ERROR: '+e.message);process.exit(1);});}
else{
const wantsHelp=!conf||!cmd||['-h','--help','help'].includes(cmd);
const help=`\nPrivacySafe Locker · server administration\n\n  node server/locker-admin.js CONFIG COMMAND [options]\n\n  access (through the running server; access codes are asked for, never given on the command line)
    invite [--tier T] [--invite-ttl DAYS]   One-time invitation (7 days to redeem by default); access has no time limit
    invite-cancel            Cancel an unused invitation
    access-status            Whether one access exists and its tier
    tier-set --tier T        Change the tier (Starter, Plus, Max or Pro); the current allowance is kept
    allowance-reset          Give the full upload allowance back now
    revoke                   Remove access at once and everything for it (verify the purchase first)
      limits-policy | limits-show | limits-clear
    limits-set --uploads N|unlimited --bytes N --max-file N
    provision-token          New token for the WordPress plugin; prints its hash for server.conf
    maintenance              Tidy expired invitations and interrupted operations (no history is kept)
    revoke asks you to type REVOKE; --confirm revoke for automation. To replace access: revoke, then invite.
    Codes can be piped on standard input. --json prints results as JSON. Nothing is logged.
    --offline runs a command only while the server is stopped (it takes the same storage lock).

  abuse (reported on the operator's abuse page, e.g. https://ivycyber.com/abuse, with the Locker's code)\n    disable IDENT            Preview taking one Locker down; --execute deletes it and its short links\n\n  maintenance and checks
    configure                As root: change the service plans (editor; --show, --file F --yes, --defaults --yes)
    uploads-restricted       Free deployments: how many addresses have new uploads restricted now (a number only)
    uploads-unrestrict --address IP | --all   Free deployments: remove a temporary upload restriction and its counts
    status                   Counts, sizes and settings at a glance (no identifiers)
    doctor                   Read-only checks: permissions, indexes, storage use, no history files (no customer data)
    privacy-audit            Read-only check of the privacy settings (it can't vouch for the host, proxy or backups)
    defense-audit            Show the rate limits and free space for uploads
    temp-cleanup             Remove unfinished uploads older than 24 hours
    purge-older DAYS         Preview deleting every Locker older than DAYS; --execute --confirm-all deletes them

  All deletion commands require --execute. Global age purges require --confirm-all.
  Age-based cleanup uses existing filesystem birth time, never account tracking.\n  Codes are printed once to terminal; deliver through a trusted channel.\n  Run as the service user: privacysafe-locker-admin switches to it when started by root\n  (for example with sudo), so files it writes stay readable by the service. Keep the configuration private: owner root, group locker, mode 0640 (readable, not writable, by the service).\n`;
if(wantsHelp){process.stdout.write(help+require('./abuse/cli').HELP);process.exit(0);}
function die(message){console.error('ERROR: '+message);process.exit(1);}
function done(message){console.log('✓ '+message);}
function read(p){return fs.readFileSync(p,'utf8');}
let config;
try{config=JSON.parse(read(path.resolve(conf)));}catch(e){die('Cannot read server config: '+e.message);}
try{require('./tiers').configure(config);}catch(e){die('Invalid service plans: '+e.message);}
config.path=config.path||{};
if(Object.prototype.hasOwnProperty.call(config.path||{},'i'))throw new Error('path.i was renamed path.store; update server.conf');
for(const [k,defaultName] of Object.entries({store:'../locker-store',client:'../client',reservations:'../locker-reservations',temp:'../locker-temporary',short_links:'../locker-short-links',})){
  config.path[k]=path.resolve(config.path[k]||path.join(path.dirname(path.resolve(conf)),defaultName));
}
const basedir=path.dirname(path.resolve(conf));
// All paths are explicit for supported installations. Never delete across a symlinked storage directory.
function checkedDir(p){const s=fs.lstatSync(p);if(!s.isDirectory()||s.isSymbolicLink())die('Unsafe directory: '+p);}
try{access.validate(config);lifecycle.validate(config);traffic.settings(config);}catch(e){die('Invalid configuration: '+e.message);}
const a=config.access||{};
const execute=argv.includes('--execute');
function removeFile(f){try{fs.unlinkSync(f);}catch(e){if(e.code!=='ENOENT')throw e;}}
const ID_RE=require('./identifier-namespace').IDENT;
function inventory(){
  checkedDir(config.path.store);
  const files=[];
  for(const id of fs.readdirSync(config.path.store)){
    if(!ID_RE.test(id))continue;
    let st;
    try{st=fs.lstatSync(path.join(config.path.store,id));}catch(e){if(e.code==='ENOENT')continue;throw e;}
    if(st.isFile()&&!st.isSymbolicLink())files.push({id,st});
  }
  return files;
}
function globalAgePurge(){
  const age=argv.find(x=>!x.startsWith('--'));
  if(!/^[1-9]\d{0,4}$/.test(age||'')||Number(age)>36500)die('Usage: purge-older DAYS [--execute --confirm-all]');
  if(execute&&!argv.includes('--confirm-all'))die('Global deletion requires --confirm-all');
  const threshold=Date.now()-Number(age)*86400000;
  let skipped=0;const candidates=[];
  for(const item of inventory()){
    // birthtime is inherent filesystem data, not application metadata. A missing,
    // epoch, or obviously future birthtime is not a trustworthy age signal.
    const b=item.st.birthtimeMs;
    if(!Number.isFinite(b)||b<946684800000||b>Date.now()+60000){skipped++;continue;}
    if(b<=threshold)candidates.push(item);
  }
  if(execute){
    // Revalidate object identity and birth time before deleting; never follow symlinks.
    for(const item of candidates){
      const st=fs.lstatSync(path.join(config.path.store,item.id));
      if(!st.isFile()||st.isSymbolicLink()||st.dev!==item.st.dev||st.ino!==item.st.ino||st.size!==item.st.size||st.birthtimeMs!==item.st.birthtimeMs)
        throw Error('Storage changed during purge; no deletion started');
    }
    for(const item of candidates){removeFile(path.join(config.path.store,item.id));meta.erase(config,item.id);}
  }
  console.log(`${execute?'Deleted':'Would delete'} ${candidates.length} ciphertext objects older than ${age} days using filesystem creation time. Skipped ${skipped} objects with unusable filesystem creation times. No uploader information is stored or consulted.`);
}
function purge(items,action){for(const f of items){if(!execute)continue;removeFile(path.join(config.path.store,f.id));meta.erase(config,f.id);}console.log(`${execute?'Removed':'Would remove'} ${items.length} ${action} file(s).`);}
// Per-grant tiers and custom limits, by access code (PSF-XXXX-XXXX-XXXX). Every change is a dry
// run unless --execute. Nothing is logged or kept as history: commands change current state only.
const GL=require('./grant-limits'),TIERS=require('./tiers');
function flagValue(name){const i=argv.indexOf('--'+name);return i>=0?argv[i+1]:undefined;}
// ---------- access administration through the running server (D33) ----------
// Commands go over the owner-only Unix socket to the server, which owns all state. Access codes and
// invitations are read from a prompt or standard input, never from the command line (shell history,
// process lists). --offline works only while the server is stopped (it takes the same storage lock).
const ADMIN=new Set(['invite','invite-cancel','access-status','tier-set','allowance-reset','revoke','limits-policy','limits-show','limits-set','limits-clear','maintenance','doctor','uploads-unrestrict','uploads-restricted']);
if(ADMIN.has(cmd)){
  const flag=(n)=>{const k=argv.indexOf('--'+n);return k>=0?argv[k+1]:undefined;};
  if(argv.some(x=>/^PSF-|^[A-Z2-7]{4}(-[A-Z2-7]{4}){4}$|^PSR-/i.test(x)))die('Don\'t put access codes or invitations on the command line (shell history, process lists). You\'ll be asked for it, or pipe it on standard input.');
  const ask=(q)=>new Promise((res)=>{
    if(process.stdin.isTTY){const rl=require('node:readline').createInterface({input:process.stdin,output:process.stderr});rl.question(q,(a)=>{rl.close();res(a.trim());});}
    else{let b='';process.stdin.setEncoding('utf8');process.stdin.on('data',d=>b+=d);process.stdin.on('end',()=>res(b.split('\n')[0].trim()));}
  });
  // Secrets (access codes, invitations) are typed without echo on a terminal, so they never reach scrollback
  // or session recordings (AUD-051); piped standard input still works for automation.
  const askSecret=(q)=>new Promise((res)=>{
    if(!process.stdin.isTTY||typeof process.stdin.setRawMode!=='function')return ask(q).then(res);
    process.stderr.write(q);let v='';const inp=process.stdin;inp.setEncoding('utf8');inp.setRawMode(true);inp.resume();
    const done=(x)=>{inp.setRawMode(false);inp.pause();inp.removeListener('data',on);process.stderr.write('\n');res(x.trim());};
    const on=(chunk)=>{for(const ch of chunk){
      if(ch==='\r'||ch==='\n'){done(v);return;}
      if(ch==='\u0003'){inp.setRawMode(false);process.stderr.write('\n');process.exit(130);}
      if(ch==='\u007f'||ch==='\b'){v=v.slice(0,-1);continue;}
      if(ch>=' ')v+=ch;}};
    inp.on('data',on);
  });
  (async()=>{
    const args={address:flag('address'),all:argv.includes('--all'),tier:flag('tier'),ttl:flag('invite-ttl')!==undefined?Number(flag('invite-ttl')):undefined,uploads:flag('uploads'),bytes:flag('bytes'),maxFile:flag('max-file')};
    if(['access-status','tier-set','allowance-reset','revoke','limits-show','limits-set','limits-clear'].includes(cmd))args.ref=await askSecret('Access code (PSF-..., not shown): ');
    if(cmd==='invite-cancel')args.code=await askSecret('Invitation (not shown): ');
    if(cmd==='revoke'){
      const word=cmd.toUpperCase(),given=flag('confirm');
      const ok=given?given.toUpperCase()===word:(process.stdin.isTTY?(await ask('This permanently removes that access (shared files are unaffected). Type '+word+' to continue: ')).toUpperCase()===word:false);
      if(!ok)die('Not confirmed. Type '+word+' when asked, or add --confirm '+cmd+' for automation.');
    }
    // With access off, the server's socket answers only the free-service commands (and doctor).
    const accessOn=!!(config.access&&config.access.enabled), freeCmd=['uploads-unrestrict','uploads-restricted'].includes(cmd);
    const sock=accessOn||freeCmd?require('./admin-socket').socketPath(config):null;
    const viaServer=()=>new Promise((res,rej)=>{const c=require('node:net').connect(sock);let b='';c.on('connect',()=>c.write(JSON.stringify({cmd,args})+'\n'));c.on('data',d=>b+=d);c.on('end',()=>{try{res(JSON.parse(b));}catch(e){rej(e);}});c.on('error',rej);});
    let out;
    // TEST deployments (access off) have no admin socket. The health check is read-only, so it
    // runs here directly while the server keeps running (asked on its own address whether it is up).
    const answers=()=>new Promise((res)=>{const m=/^(.*):(\d+)$/.exec(String(((config.http||{}).listen)||''));if(!m)return res(false);
      const q=require('node:http').get({host:m[1]||'127.0.0.1',port:Number(m[2]),path:'/settings.json',timeout:3000},(r)=>{r.resume();res(r.statusCode===200);});q.on('error',()=>res(false));q.on('timeout',()=>{q.destroy();res(false);});});
    if(!sock&&cmd==='doctor'&&!argv.includes('--offline'))out={ok:true,result:require('./admin-doctor').check(config,await answers())};
    else try{if(!sock)throw Error('no admin socket');out=await viaServer();}
    catch(e){
      if(!argv.includes('--offline'))die(sock?'The Locker server isn\'t running (or this account can\'t reach its admin socket). Start it, or add --offline while it is stopped.':'This server has access turned off, so it has no admin socket: stop it and add --offline.');
      await new Promise((res)=>require('./storage-lock').acquire(config,(err)=>{if(err)die('Can\'t run offline: '+err.message);res();}));
      try{out={ok:true,result:require('./admin-socket').run(config,cmd,args)};}catch(x){out={ok:false,error:x.message};}
      if(cmd==='doctor'&&out.ok)out.result=require('./admin-doctor').check(config,false);
    }
    if(!out.ok)die(out.error);
    const r=out.result;
    if(argv.includes('--json')){console.log(JSON.stringify(r));process.exit(0);}
    if(r.code)console.log('\nINVITATION (shown once; give it to the person privately; access it sets up has no time limit):\n\n  '+r.code+'\n');
    if(cmd==='access-status')console.log('Access: '+(r.access==='active'?'Active':'Not set up yet')+'\nTier: '+r.tier);
    if(cmd==='doctor'){const st=fs.statSync(path.resolve(conf)),bad=(st.mode&0o007)||(st.mode&0o020)||(st.uid!==0&&(st.mode&0o070));r.checks.push({name:'Server config file private',ok:!bad,detail:bad?'others can read it, or the service can change it: chmod 640 (owner root, group of the service) or 600':'only its owner and the service can read it; only its owner can change it'});r.checks.forEach(c=>console.log((c.ok?'ok   ':'WARN ')+c.name+': '+c.detail));}
    if(/^limits-/.test(cmd))console.log(JSON.stringify(r,null,2));
    if(cmd==='maintenance')done('Tidied '+r.removed+' item(s).');
    if(cmd==='uploads-unrestrict')done(r.removed?'Upload restriction removed; that address starts afresh.':'No current restriction matched.');
    if(cmd==='uploads-restricted')console.log('Addresses with new uploads restricted now: '+r.restricted);
    if(cmd==='revoke')done(r.removed?'Access removed. Previously shared files are unaffected.':'Access is disabled, but cleanup did not finish; maintenance will complete it automatically. Previously shared files are unaffected.');
    if(cmd==='tier-set')done('Tier set to '+r.tier+'. Current allowance unchanged.');
    if(cmd==='allowance-reset')done('Allowance restored in full.');
    if(cmd==='invite-cancel')done(r.canceled?'Invitation canceled.':'No unused invitation matched.');
    process.exit(0);
  })().catch(e=>die(e.message));
  return;
}
try {
 switch(cmd){
  // ---------- anonymous access grants (access.mode "grants") ----------
  // ---------- access (no accounts, no emails): invitations and grants ----------
  case 'provision-token':{const tok=crypto.randomBytes(32).toString('base64url'),h=crypto.createHash('sha256').update(tok).digest('hex');
    console.log('\nWORDPRESS PLUGIN TOKEN (shown once; put it in the website\'s wp-config.php as PSL_LOCKER_API_TOKEN):\n\n  '+tok+'\n\nIn server.conf, set:\n\n  "provisioning": {"enabled": true, "token_sha256": "'+h+'"}\n\nand in wp-config.php also: PSL_LOCKER_API_BASE = https://YOUR-LOCKER/api/provision and PSL_LOCKER_SITE_URL = https://YOUR-LOCKER\nThis token can only create invitations, and check, change the tier of or end access it created. It can never upload, open, list or delete Lockers.\n');break;}
  case 'policy': console.log(JSON.stringify({access:access.enabled(config)?access.policy(config):{enabled:false},lifecycle:lifecycle.settings(config)},null,2));break;
  case 'defense-audit': {
    const limits=traffic.settings(config);
    const stat=fs.statfsSync(config.path.temp);
    const free=BigInt(stat.bavail)*BigInt(stat.bsize);
    const expected=BigInt(limits.min_free_bytes)+BigInt(limits.max_active_uploads)*BigInt(config.maximum_file_size);
    console.log('PrivacySafe Locker - resource and DoS protection audit\n');
    console.log(JSON.stringify({ddos:limits, upload_rate_limit:config.upload_rate_limit,
      disk_free_bytes:free.toString(), disk_capacity_for_maximum_concurrency:free>=expected,
      required_free_bytes_for_all_upload_slots:expected.toString()},null,2));
    if(free<expected){console.log('WARNING: Disk capacity cannot support all configured upload slots');process.exitCode=1;}
    console.log('PROXY CHECK: nginx -t OR apache2ctl configtest. Keep error/access logs disabled.');
    console.log('TOR CHECK: sudo tor --verify-config -f /etc/tor/torrc. Verify PoW and introduction limits.');
    console.log('EDGE CHECK: only the host/network provider can mitigate complete uplink saturation.');
    break;
  }
  case 'privacy-audit':{
   // Read-only configuration audit. A passing result does not attest the host,
   // CDN, network operator, backup provider or reverse proxy is log-free.
   const warnings=[], notes=[];
   if(!a.enabled&&config.deployment==='test') notes.push('TEST deployment: free and open, so anyone can create a Locker; uploads carry no identity either way.');
   else if(!a.enabled) warnings.push('Access control disabled: upload attribution still absent, but anyone can upload');
   const checks=[['configuration',path.resolve(conf)]];
   for(const [label,f] of checks)if(f&&fs.existsSync(f)){
     const st=fs.statSync(f);
     // Same rule as doctor: readable by its owner and the service's group (owner root), never by others.
     if((st.mode&0o007)||(st.mode&0o020)||(st.uid!==0&&(st.mode&0o070))) warnings.push(label+' file is readable by other users or writable by the service: chmod 640 (owner root, group of the service) or 600');
   }
   // Host settings this command can read (read only; nothing is written or recorded). The
   // root can be pointed elsewhere for tests (LOCKER_AUDIT_ROOT).
   const H=process.env.LOCKER_AUDIT_ROOT||'', rd=f=>{try{return fs.readFileSync(H+f,'utf8');}catch(_){return null;}};
   const swaps=(rd('/proc/swaps')||'').split('\n').slice(1).map(l=>l.trim().split(/\s+/)[0]).filter(Boolean);
   for(const dev of swaps){
     const dm=/^\/dev\/dm-(\d+)$/.exec(dev), crypt=dm&&/^CRYPT-/.test(rd('/sys/block/dm-'+dm[1]+'/dm/uuid')||'');
     if(!/^\/dev\/zram\d+$/.test(dev)&&!crypt) warnings.push('Swap '+dev+' is not encrypted: memory, including keys and records, can be written to disk. Turn swap off (swapoff -a and remove it from /etc/fstab) or encrypt it');
   }
   if(!swaps.length&&rd('/proc/swaps')!==null) notes.push('No swap in use.');
   // Short links keep no secret: noted, not a warning (docs/SHORT_LINKS.md).
   if(config.short_links&&config.short_links.enabled) notes.push('Short links are on: a random code and a lookup value derived from the link secret (not reversible), each mapped only to a Locker ID, deleted with the Locker.');
   const core=(rd('/proc/sys/kernel/core_pattern')||'').trim();
   if(core) notes.push('Core dumps: '+(core.startsWith('|')?'handed to '+core.slice(1).split(/\s+/)[0].split('/').pop():'written as files')+'; the Locker services set LimitCORE=0, so none is made for them.');
   for(const u of ['privacysafe-locker','privacysafe-locker-issuer','privacysafe-locker-upload','privacysafe-locker-market-data']){
     const t=rd('/etc/systemd/system/'+u+'.service'); if(t===null) continue;
     for(const want of ['StandardOutput=null','StandardError=null','LimitCORE=0']) if(!t.split('\n').some(l=>l.trim()===want)) warnings.push(u+'.service is missing '+want);
   }
   for(const d of ['/etc/nginx/conf.d','/etc/nginx/sites-enabled']){
     let names=[]; try{names=fs.readdirSync(H+d);}catch(_){}
     for(const n of names){ const t=rd(d+'/'+n); if(!t||!t.includes('locker_public_ai')) continue;
       if(t.split('\n').some(l=>/^\s*access_log\s+(?!off\s*;)/.test(l))) warnings.push('nginx: '+d+'/'+n+' logs requests (access_log). Request paths include Locker IDs and short-link codes: set access_log off');
       if(t.split('\n').some(l=>/^\s*error_log\s+(?!\/dev\/null\s)/.test(l))) warnings.push('nginx: '+d+'/'+n+' writes an error log. Use error_log /dev/null crit');
       if(!t.includes('proxy_request_buffering off')) warnings.push('nginx: '+d+'/'+n+' may buffer uploads to temporary files: set proxy_request_buffering off');
     }
   }
   console.log('PrivacySafe Locker - metadata minimization audit\n');
   console.log('Verified in application design: encrypted payloads; no uploader-to-file mapping; no conventional user accounts, usernames, passwords, emails or profiles (access is an opaque record of allowance and verification material only)'+(a.enabled?'; anonymous upload authorization: uploads carry anonymous tokens, never the access credentials; authorization and storage are separate services':'')+'.');
   console.log('Necessarily retained: ciphertext size, expiry/views when enabled, and filesystem metadata.');
   for(const message of notes)console.log('NOTE: '+message);
   for(const message of warnings)console.log('WARNING: '+message);
   console.log('HOST REVIEW REQUIRED: live request IP visibility, firewall/load-balancer/CDN/hosting logs,');
   console.log('provider backups and snapshots (keep them off for Locker data), shell history and support records.');
   console.log('Data-request statements must be checked against the actual deployment and records.');
   if(warnings.length) process.exitCode=1;
   break;
  }
  case 'purge-older':globalAgePurge();break;
  case 'disable':{const id=argv.find(x=>!x.startsWith('--'))||'';if(!ID_RE.test(id))die('Usage: disable IDENT [--execute]  (IDENT is the Locker code from the abuse report)');
    checkedDir(config.path.store);const target=path.join(config.path.store,id);let present=false;try{const st=fs.lstatSync(target);present=st.isFile()&&!st.isSymbolicLink();}catch(_){}
    if(!execute){console.log('DRY RUN: would '+(present?'delete Locker '+id+', its expiry record and short links':'do nothing (Locker '+id+' is already gone)')+'. Add --execute.');break;}
    if(present){removeFile(target);meta.erase(config,id);try{require('./short-links').cleanup(config);}catch(_){}}
    console.log(present?'Locker '+id+' deleted.':'Locker '+id+' was already gone.');break;}
  case 'cleanup':{checkedDir(config.path.store);const candidates=[];for(const id of fs.readdirSync(config.path.store)){
   if(!require('./identifier-namespace').IDENT.test(id))continue;
   // Conclusively over only; a record that can't be read right now is left for a later run.
   const f=path.join(config.path.store,id);const st=fs.lstatSync(f);if(st.isFile()&&(meta.removable(config,id,Date.now())||require('./size-policy').storedTooLarge(st.size)))candidates.push({id});
  }if(!meta.storageReady(config)){console.log('Storage is not fully reachable: nothing removed. Try again later.');break;}
  purge(candidates,'expired/oversize');break;}
  case 'temp-cleanup':{checkedDir(config.path.temp);const threshold=Date.now()-24*3600000;let found=0;for(const name of fs.readdirSync(config.path.temp)){
    if(!/^[a-f0-9]{40}\.tmp$/.test(name))continue;const f=path.join(config.path.temp,name),st=fs.lstatSync(f);
    if(!st.isFile()||st.isSymbolicLink()||st.mtimeMs>=threshold)continue;found++;if(execute)fs.unlinkSync(f);
  }console.log(`${execute?'Removed':'Would remove'} ${found} abandoned upload(s) older than 24 hours.`);break;}
  case 'status':{
    // An overview made only of counts, sizes and settings: no Locker IDs, codes or names.
    const count=(d,f)=>{let n=0,b=0;try{for(const e of fs.readdirSync(d,{withFileTypes:true})){if(!e.isFile()||(f&&!f(e.name)))continue;n++;try{b+=fs.statSync(path.join(d,e.name)).size;}catch(_){}}}catch(_){return null;}return {n,b};};
    const mb=b=>(b/1048576).toFixed(1)+' MB', P=config.path||{}, acc=(config.access||{}).accounts_dir;
    const store=count(P.store,n=>!n.startsWith('.')), temp=count(P.temp), links=count(P.short_links);
    const line=(k,v)=>console.log('  '+k.padEnd(28)+v);
    console.log('\nPrivacySafe Locker status (counts only; no identifiers)\n');
    line('Lockers stored', store?store.n+' ('+mb(store.b)+')':'folder unreadable');
    line('Uploads in progress', temp?String(temp.n):'folder unreadable');
    line('Short links stored', links?String(links.n):'none or unreadable');
    try{const st=fs.statfsSync(P.store);line('Free space (Locker storage)',mb(st.bavail*st.bsize));}catch(_){}
    if(acc){
      const g=path.join(acc,'grants'),by={};let total=0;
      try{for(const f of fs.readdirSync(g)){if(!f.endsWith('.json'))continue;try{const r=JSON.parse(read(path.join(g,f)));total++;const k=(r.status||'active')+' / '+(r.tier||'?');by[k]=(by[k]||0)+1;}catch(_){}}}catch(_){}
      line('Access grants',String(total)); Object.keys(by).sort().forEach(k=>line('  '+k,String(by[k])));
      const inv=count(path.join(g,'invites'));
      line('Invitations waiting',inv?String(inv.n):'0');   // WordPress requests are never stored, so there is nothing else to count
    } else line('Access','not required (open server)');
    const L=config.lifecycle||{};
    line('Default and longest expiry',Math.round((L.retention_seconds||86400)/3600)+' h, '+Math.round((L.max_retention_seconds||1209600)/86400)+' days');
    line('Largest file',mb(config.maximum_file_size||0));
    line('Short links',(config.short_links||{}).enabled?'on':'off'); line('Nearby (beta)',(config.nearby||{}).enabled?'on':'off');
    line('Footer privacy page',((config.links||{}).privacy)||'not set (hidden)');
    console.log('');
    break;
  }
  default:process.stdout.write(help);process.exitCode=2;
 }
}catch(e){die(e.message);}
}
