'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process');
const access=require('./access'),meta=require('./locker-meta');
function setup(){const d=fs.mkdtempSync(path.join(os.tmpdir(),'locker-cli-'));let config={path:{store: path.join(d, 'store'),client:path.join(d,'client'),reservations:path.join(d,'reservations'),temp:path.join(d,'temp')},maximum_file_size:102000000,access:{enabled:true,secret:crypto.randomBytes(32).toString('hex'),accounts_dir:path.join(d,'accounts'),policy:{upload_token_minutes:30}}};for(const v of Object.values(config.path))fs.mkdirSync(v,{recursive:true});const conf=path.join(d,'server.conf');fs.writeFileSync(conf,JSON.stringify(config),{mode:0o600});access.validate(config);return {d,config,conf};}
// Host checks read an empty test root unless a test gives its own: results never depend on this machine.
const EMPTY_ROOT=fs.mkdtempSync(path.join(os.tmpdir(),'locker-audit-root-'));
function cli(conf,...cmd){return cp.execFileSync(process.execPath,[path.join(__dirname,'locker-admin.js'),conf,...cmd],{encoding:'utf8',env:{...process.env,LOCKER_AUDIT_ROOT:EMPTY_ROOT}});}
test('Upload limits never include tracking metadata',()=>{const {d,config}=setup();try{const m=meta.fromRequest(config,{},Date.now());assert.equal(Object.hasOwn(m,'owner'),false);assert.equal(Object.hasOwn(m,'created_at'),false);}finally{fs.rmSync(d,{recursive:true,force:true});}});

test('Global age purge has no user argument and is dry-run by default',()=>{
 const {d,config,conf}=setup();try{
  const id='AAAAAAAAAAAAAAAAAAAAAA';const f=path.join(config.path.store,id);
  fs.writeFileSync(f,'PSF\0encrypted');
  meta.write(config,id,{expires:Date.now()+86400000,views:null,opened:0});
  assert.match(cli(conf,'purge-older','7'),/Would delete/);
  assert.ok(fs.existsSync(f));
  assert.throws(()=>cli(conf,'purge-older','7','--execute'),/./);
  assert.throws(()=>cli(conf,'files','person@example.org'),/./);
  assert.throws(()=>cli(conf,'purge-files','person@example.org'),/./);
  assert.ok(fs.existsSync(f));
 }finally{fs.rmSync(d,{recursive:true,force:true});}
});

test('privacy-audit reports local configuration risks without creating tracking records',()=>{
 const {d,config,conf}=setup();try{
  const js=path.join(config.path.client,'js');fs.mkdirSync(js,{recursive:true});
  fs.writeFileSync(path.join(js,'metrics-config.js'),'window.lockerMetrics = {"provider": "none"};\n');
  const good=cli(conf,'privacy-audit');
  assert.match(good,/No uploader|no uploader-to-file mapping/i);
  assert.match(good,/no conventional user accounts, usernames, passwords/);
  assert.doesNotMatch(good,/WARNING:/);
  fs.chmodSync(conf,0o644);
  const loose=cp.spawnSync(process.execPath,[path.join(__dirname,'locker-admin.js'),conf,'privacy-audit'],{encoding:'utf8',env:{...process.env,LOCKER_AUDIT_ROOT:EMPTY_ROOT}});
  assert.equal(loose.status,1); assert.match(loose.stdout,/WARNING: configuration file is readable by other users/);
  fs.chmodSync(conf,0o600);
  config.short_links={enabled:true,domain:'short.example.org'};
  fs.writeFileSync(conf,JSON.stringify(config));
  // Zero-knowledge short links keep no secret: a note of what is kept, not a warning.
  const withShort=cli(conf,'privacy-audit');
  assert.match(withShort,/NOTE: Short links are on: a random code and a lookup value derived from the link secret \(not reversible\)/);
  assert.doesNotMatch(withShort,/WARNING:/);
 }finally{fs.rmSync(d,{recursive:true,force:true});}
});

test('privacy-audit reads host settings: unencrypted swap, service output and core dumps, nginx logging and buffering',()=>{
 const {d,config,conf}=setup();const root=fs.mkdtempSync(path.join(os.tmpdir(),'locker-audit-'));try{
  const js=path.join(config.path.client,'js');fs.mkdirSync(js,{recursive:true});
  const w=(f,t)=>{fs.mkdirSync(path.dirname(path.join(root,f)),{recursive:true});fs.writeFileSync(path.join(root,f),t);};
  const run=()=>cp.spawnSync(process.execPath,[path.join(__dirname,'locker-admin.js'),conf,'privacy-audit'],{encoding:'utf8',env:{...process.env,LOCKER_AUDIT_ROOT:root}});
  const unit='[Service]\nStandardOutput=null\nStandardError=null\nLimitCORE=0\n', vhost='map $x $locker_public_ai_name {}\nserver {\n    access_log off;\n    error_log /dev/null crit;\n    proxy_request_buffering off;\n}\n';
  // A clean host: encrypted swap and zram, complete units, a quiet vhost.
  w('/proc/swaps','Filename Type Size Used Priority\n/dev/dm-1 partition 1 0 -2\n/dev/zram0 partition 1 0 100\n'); w('/sys/block/dm-1/dm/uuid','CRYPT-PLAIN-swap');
  w('/proc/sys/kernel/core_pattern','|/usr/lib/systemd/systemd-coredump %P\n');
  for(const u of ['privacysafe-locker-issuer','privacysafe-locker-upload','privacysafe-locker-market-data'])w('/etc/systemd/system/'+u+'.service',unit);
  w('/etc/nginx/conf.d/locker.example.org.conf',vhost);
  let r=run(); assert.equal(r.status,0,r.stdout); assert.doesNotMatch(r.stdout,/WARNING/); assert.match(r.stdout,/NOTE: Core dumps: handed to systemd-coredump/);
  // Each problem is reported.
  w('/proc/swaps','Filename Type Size Used Priority\n/swapfile file 1 0 -2\n');
  w('/etc/systemd/system/privacysafe-locker-upload.service','[Service]\nStandardOutput=journal\nLimitCORE=0\n');
  w('/etc/nginx/conf.d/locker.example.org.conf',vhost.replace('access_log off;','access_log /var/log/nginx/locker.log;').replace('proxy_request_buffering off;',''));
  r=run(); assert.equal(r.status,1);
  assert.match(r.stdout,/WARNING: Swap \/swapfile is not encrypted/);
  assert.match(r.stdout,/privacysafe-locker-upload.service is missing StandardOutput=null/);
  assert.match(r.stdout,/privacysafe-locker-upload.service is missing StandardError=null/);
  assert.match(r.stdout,/logs requests \(access_log\)/);
  assert.match(r.stdout,/may buffer uploads/);
  const list=x=>fs.readdirSync(x,{recursive:true}).sort().join('|'), before=[list(d),list(root)]; run();
  assert.deepEqual([list(d),list(root)],before,'read only: nothing written to the data folder or the host');
 }finally{fs.rmSync(d,{recursive:true,force:true});fs.rmSync(root,{recursive:true,force:true});}
});
