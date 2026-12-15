// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Opt-in integration candidate. One process owns each epoch and all redemptions.
import {createIssuer} from './library.mjs';
import {authorizeDebit} from './locker-adapter.mjs';
import {admitAnonymousUpload} from './upload-boundary.mjs';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {classes,TTL} from './policy.mjs';
import {accessSync,constants} from 'node:fs';
import {createVerifier} from './upload-verifier.mjs';
import {fromIssuer,publish} from './epoch-manifest.mjs';
export function createRuntime({factory, ceiling, issuer, origin, perDoubling}) {
  let current, creating;
  async function epoch() {
    if(current?.redemption.live()) return current;
    if(!creating) creating=Promise.resolve().then(factory).then(e=>{
      if(!e?.redemption.live()) throw Error('Authorization unavailable');
      current=e; setTimeout(()=>{if(current===e)current=null;},TTL).unref(); return e;
    }).finally(()=>{creating=null;});
    return creating;
  }
  const publicData=e=>({mode:'private-token',issuer,origin,challenge:e.redemption.challenge().toString('base64url'),...(e.window?{manifest_window:e.window}:{}),
    classes:e.redemption.directory().map(({cap,spki})=>({cap,key:spki.toString('base64url')}))});
  return Object.freeze({
    acceptsHost(host){return typeof host==='string'&&origin.split(',').includes(host.toLowerCase());},
    async ready(){await epoch();},
    async directory(){return publicData(await epoch());},
    async issuerDirectory(){const e=await epoch();return {'issuer-request-uri':'/api/access/upload-token','token-keys':e.redemption.directory().map(({spki})=>({'token-type':2,'token-key':spki.toString('base64url')+'='.repeat((4-spki.toString('base64url').length%4)%4)}))};},
    challengeHeader(bytes){if(!current?.redemption.live())return null;const entry=current.redemption.directory().find(({cap})=>cap>=bytes);if(!entry)return null;const b64=b=>{const s=b.toString('base64url');return s+'='.repeat((4-s.length%4)%4);};return 'PrivateToken challenge="'+b64(current.redemption.challenge())+'", token-key="'+b64(entry.spki)+'"';},
    async issue({session,cap,challenge,request}) {
      // Never rotate on issuance: a stale challenge must not debit a new epoch.
      const e=current;
      if(!e?.redemption.live() || typeof challenge!=='string'||challenge!==e.redemption.challenge().toString('base64url')||!classes(ceiling,perDoubling).includes(cap)) return null;
      return e.issue(session,cap,request);
    },
    admit(headers){return current?.redemption.live()&&!current.issuerOnly?admitAnonymousUpload(current.redemption,headers):null;}
  });
}
// Paths this process must not be able to read (the other role's data). Fail closed.
function forbid(config){
  for(const p of config.privacy_pass?.forbidden_paths||[]){let readable=false;try{accessSync(p,constants.R_OK);readable=true;}catch{}if(readable)throw Error('Role separation violated');}
}
// AUD-070 upload role: public manifest only; no access, allowance or signing key.
function configureUpload(config,{issuer,origin}){
  if(config.access?.enabled||config.access?.secret||config.access?.accounts_dir)throw Error('Upload role must not hold access configuration');
  if(typeof process.getuid==='function'&&process.getuid()===0)throw Error('Upload role must not run as root');
  forbid(config);
  // AUD-073: the newest epoch seen survives a restart (one number), so spent tokens never revive.
  const stateFile=config.privacy_pass.state_file||null;
  if(!stateFile&&process.env.LOCKER_DEVELOPMENT!=='1')throw Error('privacy_pass.state_file is required for the upload role');
  const verifier=createVerifier({manifestDir:config.privacy_pass.manifest_dir,stateFile,issuer,origin});
  const names=origin.split(',');
  return Object.freeze({role:'upload',
    acceptsHost(host){return typeof host==='string'&&names.includes(host.toLowerCase());},
    async ready(){}, epochDigest(){return verifier.current()?.digest??null;},
    challengeHeader(bytes){const c=verifier.current();if(!c)return null;const e=c.manifest.classes.find(x=>x.cap>=bytes);if(!e)return null;
      const b64=s=>s+'='.repeat((4-s.length%4)%4);return 'PrivateToken challenge="'+b64(Buffer.from(c.redemption.challenge()).toString('base64url'))+'", token-key="'+b64(e.key)+'"';},
    admit(headers){const c=verifier.current();return c?admitAnonymousUpload(c.redemption,headers):null;}});
}
// D53: with access on, hosted uploads are authorized only by Privacy Pass in separate issuer
// and upload roles. Direct authorization and the single-process role remain only for the
// regression suites, behind LOCKER_DEVELOPMENT=1; the installer never configures them.
export function requireHostedPrivacyPass(config, env=process.env){
  const dev=env.LOCKER_DEVELOPMENT==='1';
  if(!config.access?.enabled||dev)return;
  if(config.upload_authorization!=='private-token')throw Error('Access requires Privacy Pass (upload_authorization "private-token"); direct authorization is development-only');
  if((config.privacy_pass?.role??'combined')==='combined')throw Error('Access requires separate issuer and upload roles; the single-process role is development-only');
}
export async function configure(config) {
  requireHostedPrivacyPass(config);
  if(config.upload_authorization===undefined||config.upload_authorization==='direct')return null;
  if(config.upload_authorization!=='private-token')throw Error('Unknown upload_authorization');
  const role=config.privacy_pass?.role??'combined';
  if(!['combined','issuer','upload'].includes(role))throw Error('Unknown privacy_pass.role');
  if(role!=='combined'&&typeof config.privacy_pass?.manifest_dir!=='string')throw Error('privacy_pass.manifest_dir required');
  if(role==='upload'){
    if(!existsSync(join(config.path.client,'js','privacy-pass-bundle.mjs')))throw Error('PrivateToken browser bundle missing');
    const u=new URL(config.public_origin);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('PrivateToken requires a canonical HTTPS public_origin');
    const onion=config.onion_service?.hostname, host=u.host.toLowerCase();
    return configureUpload(config,{issuer:host,origin:onion?host+','+onion.toLowerCase():host});
  }
  // The configuration is explicit. No direct-token fallback on missing crypto, bundle or quota.
  const {default:quota}=await import('../quota.js');
  if(!quota.active(config))throw Error('PrivateToken requires active access allowances');
  if(!existsSync(join(config.path.client,'js','privacy-pass-bundle.mjs')))throw Error('PrivateToken browser bundle missing');
  const url=new URL(config.public_origin);
  if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('PrivateToken requires a canonical HTTPS public_origin');
  const issuer=url.host.toLowerCase(), onion=config.onion_service?.hostname;
  const origin=onion?issuer+','+onion.toLowerCase():issuer;
  const perDoubling=config.privacy_pass?.classes_per_doubling??8;
  if(role==='issuer')forbid(config);
  // Issuer role: publish each epoch's public manifest for the upload role; never admit uploads.
  const factory=async()=>{const lab=await createIssuer({ceiling:config.maximum_file_size,perDoubling,issuer,origin,authorizeDebit:authorizeDebit(config),prepareNext:true});
    if(role!=='issuer')return lab;
    const m=fromIssuer(lab,{issuer,origin});publish(config.privacy_pass.manifest_dir,m);
    return Object.freeze({...lab,issuerOnly:true,window:{not_before:m.not_before,not_after:m.not_after}});};
  const runtime=createRuntime({ceiling:config.maximum_file_size,issuer,origin,perDoubling,factory});
  await runtime.ready();return runtime;
}
