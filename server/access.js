/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Access to create Lockers (optional; opening a Locker never needs it). There are no
 * accounts, emails or passwords: access comes from a one-time invitation a sysadmin
 * creates with the admin script, opened with four Words or four Emojis (see grants.js).
 * This module holds the shared pieces: configuration, keys derived from access.secret,
 * signed upload tokens, per-address throttling, and the HTTP routes.
 */
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const EMOJI_ENTRIES = [
['🐶','dog'],['🐱','cat'],['🐘','elephant'],['🐰','rabbit'],['🐧','penguin'],['🐢','turtle'],['🐙','octopus'],['🦋','butterfly'],['🦊','fox'],['🐔','chicken'],['🐸','frog'],['🐬','dolphin'],['🦀','crab'],['🐼','panda'],['🐞','ladybug'],['🐵','monkey'],['🦖','dinosaur'],['🐝','bee'],['🐍','snake'],
['🍎','apple'],['🍌','banana'],['🍓','strawberry'],['🍉','watermelon'],['🍕','pizza'],['🎂','cake'],['🍦','ice cream'],['🍿','popcorn'],['🥕','carrot'],['🌽','corn'],['🍇','grapes'],['🍍','pineapple'],['🍒','cherries'],['🍔','hamburger'],['🥚','egg'],
['🌻','sunflower'],['🌳','tree'],['🍄','mushroom'],['🌈','rainbow'],['🌞','sun'],['🌙','moon'],['☘️','three-leaf clover'],
['🚀','rocket'],['🚲','bicycle'],['🚗','car'],['🚂','train'],['🚁','helicopter'],
['🔑','key'],['🔒','lock'],['🔨','hammer'],['🎸','guitar'],['🏀','basketball'],['💡','light bulb'],['🤖','robot'],['👻','ghost'],['💻','laptop'],['📱','smartphone'],['👑','crown'],['🎲','dice'],['🎩','top hat'],['💎','diamond'],['🧩','puzzle piece'],['📷','camera'],['🎧','headphones'],['🔋','battery']
];
const EMOJI = EMOJI_ENTRIES.map(x => x[0]);
const EMOJI_NAMES = Object.fromEntries(EMOJI_ENTRIES);
if (EMOJI.length !== 64 || new Set(EMOJI).size !== 64) throw Error('Emoji catalog must contain 64 unique entries');
const DEFAULT_POLICY = Object.freeze({upload_token_minutes: 30});
function options(config) { return config.access || {}; }
function enabled(config) { return options(config).enabled === true; }
function policy(config) {
  const raw = options(config).policy || {}, p = Object.assign({}, DEFAULT_POLICY, raw);
  for (const k of Object.keys(raw)) if (!(k in DEFAULT_POLICY)) throw Error('Unknown access.policy.' + k);
  if (!Number.isSafeInteger(p.upload_token_minutes) || p.upload_token_minutes < 1 || p.upload_token_minutes > 1440) throw Error('Invalid access.policy.upload_token_minutes');
  return p;
}
function master(config) { return Buffer.from(options(config).secret, 'hex'); }
function derive(config, label) { return crypto.hkdfSync('sha256', master(config), Buffer.from('privacysafe-locker-access-v1'), Buffer.from(label), 32); }
function validate(config) {
  if (!enabled(config)) return;
  const a = options(config); policy(config);
  if (!/^[a-fA-F0-9]{64}$/.test(a.secret || '')) throw Error('access.secret must be 32 random bytes of hex');
  if (!path.isAbsolute(a.accounts_dir || '')) throw Error('access.accounts_dir must be an absolute path');
  for (const k of Object.keys(a)) if (!['enabled', 'secret', 'accounts_dir', 'policy', 'quota', 'support_email', 'attempts_per_hour'].includes(k)) throw Error('Unknown access.' + k);
  if (a.attempts_per_hour !== undefined && !(Number.isSafeInteger(a.attempts_per_hour) && a.attempts_per_hour >= 10 && a.attempts_per_hour <= 100000)) throw Error('access.attempts_per_hour must be 10 to 100000');
  const dir = path.resolve(a.accounts_dir), uploads = path.resolve(config.path.store), client = path.resolve(config.path.client);
  if ([uploads, client].some(p => dir === p || dir.startsWith(p + path.sep))) throw Error('access.accounts_dir must be private');
  fs.mkdirSync(dir, {recursive: true, mode: 0o700});
}
function sessionKey(config) { return Buffer.from(derive(config, 'session-signing')); }
// The grant a signed upload token names, if it's still good (active, not expired, not
// signed out by support). Tokens carry only the grant id, a session marker and expiry.
function sessionGrant(config, req) {
  if (!enabled(config)) return null;
  try {
    const [p, mac] = String(req.get('X-Locker-Access') || '').split('.'); if (!p || !mac) return null;
    const a = Buffer.from(mac, 'base64url'), b = crypto.createHmac('sha256', sessionKey(config)).update(p).digest();
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const d = JSON.parse(Buffer.from(p, 'base64url').toString());
    if (!(d.exp > Date.now()) || d.g !== 1 || typeof d.h !== 'string' || typeof d.v !== 'string') return null;
    return require('./grants').sessionOk(config, d.h, d.v) ? d.h : null;
  } catch (_) { return null; }
}
// Per-address throttling, held only as hourly-rotated keyed fingerprints in memory.
const ephemeral = require('./ephemeral-key');
const ipWindow = new Map();
ephemeral.sweep(ipWindow, (v, now) => now - v.start > 3600000);
// Access requests per network address per hour (default 180; raise it behind shared addresses, such
// as a carrier NAT, or on a test server).
let hourlyLimit = 180;
function ipAllowed(req) {
  const now = Date.now(), ip = ephemeral.opaque(req.ip || req.socket.remoteAddress, now), s = ipWindow.get(ip) || {start: now, count: 0};
  if (now - s.start > 3600000) { s.start = now; s.count = 0; }
  s.count++; ipWindow.set(ip, s);
  if (ipWindow.size > 10000) for (const [k, v] of ipWindow) if (now - v.start > 3600000) ipWindow.delete(k);
  return s.count <= hourlyLimit;
}
function send(res, status, obj) { res.status(status).set('Cache-Control', 'no-store').json(obj); }
// Every access answer takes about the same time, so timing reveals nothing.
const STEADY_MS = 180;
function steady(res, t0) { return (status, obj) => { const wait = Math.max(0, STEADY_MS - (Date.now() - t0)) + crypto.randomInt(0, 25); setTimeout(() => send(res, status, obj), wait); }; }
function install(app, config) {
  hourlyLimit = Number.isSafeInteger(options(config).attempts_per_hour) ? options(config).attempts_per_hour : 180;
  app.get('/api/access/settings', (_, res) => send(res, 200, {enabled: enabled(config), support_email: options(config).support_email || ''}));
  app.get('/api/access/status', (req, res) => {
    const who = sessionGrant(config, req);
    // Upload allowance as a coarse word only (available, limited, paused), never amounts or times.
    let allowance = null; try { allowance = who ? require('./quota').status(config, module.exports, who) : null; } catch (_) {}
    // The plan (limits, not usage) and the non-secret grant reference.
    let plan = null, reference = null, usage = null;
    try { if (who && require('./quota').active(config)) { const GL = require('./grant-limits'), p = GL.policy(config, who); plan = Object.assign({tier: p.tier, id: p.tier.toLowerCase(), custom: !!p.override}, p.limits); reference = GL.reference(config, module.exports, who); } } catch (_) {}
    // "Your plan": the member's own remaining allowance (aggregate amounts only), for this
    // signed-in session. Never a history, times or anything about Lockers.
    try { usage = who ? require('./quota').usage(config, module.exports, who) : null; } catch (_) {}
    send(res, 200, {enabled: enabled(config), ready: !enabled(config) || !!who, allowance, plan, usage, reference});
  });
  if (!enabled(config)) return;
  app.use('/api/access', require('express').json({limit: '4kb'}));
    const G=require('./grants'),str=(v,n)=>typeof v==='string'&&v.length<=n?v:'';
    app.post('/api/access/redeem',(req,res)=>{const reply=steady(res,Date.now());if(!ipAllowed(req))return reply(429,{error:'Please try again later.'});
      let setup=null;try{setup=G.redeem(config,str(req.body&&req.body.voucher,4200));}catch(_){}
      return setup?reply(200,{setup}):reply(400,{error:'That invitation can’t be used. It may have expired or been used already.'});});
    app.post('/api/access/setup',(req,res)=>{const reply=steady(res,Date.now());if(!ipAllowed(req))return reply(429,{error:'Please try again later.'});
      const b=req.body||{};let out=null;try{out=G.setup(config,str(b.setup,2000),str(b.primary,10),str(b.secondary,10)||'none');}catch(_){}
      if(!out)return reply(400,{error:'Setup couldn’t finish. Start again from the invitation.'});
      return reply(200,{reference:out.reference,checks:out.checks,enroll:out.enroll,pending:true});});
    // The person saved their choices: the access becomes active and a session starts (repeatable).
    app.post('/api/access/confirm',(req,res)=>{const reply=steady(res,Date.now());if(!ipAllowed(req))return reply(429,{error:'Please try again later.'});
      let out=null;try{out=G.confirm(config,str(req.body&&req.body.setup,2000));}catch(_){}
      return out?reply(200,{token:out.token}):reply(400,{error:'Setup couldn’t finish. Start again from the invitation.'});});
    app.post('/api/access/challenge',(req,res)=>{const reply=steady(res,Date.now());if(!ipAllowed(req))return reply(429,{error:'Please try again later.'});
      try{return reply(200,G.challenge(config,str(req.body&&req.body.reference,40)));}catch(_){return reply(400,{error:'Please try again.'});}});
    app.post('/api/access/answer',(req,res)=>{const reply=steady(res,Date.now());if(!ipAllowed(req))return reply(429,{error:'Please try again later.'});
      const b=req.body||{};let r={ok:false};
      try{if(Array.isArray(b.picks)&&b.picks.length<=2&&b.picks.every(x=>Array.isArray(x)&&x.length<=8&&x.every(y=>typeof y==='string'&&y.length<=40)))r=G.answer(config,str(b.cid,600),b.picks);}catch(_){}
      if(r.ok)return reply(200,{token:r.token});
      return reply(403,{error:'That doesn’t match. Check your access code and your Access Words or Access Emojis.'});});
    // Recovery phrase (see grants.js): optionally enrolled during setup only; recover with the phrase,
    // then choose new Access Words or Emojis. Same steady answers as the other routes.
    app.post('/api/access/recovery',(req,res)=>{const reply=steady(res,Date.now());if(!ipAllowed(req))return reply(429,{error:'Please try again later.'});
      // Optional enrollment, only with the capability that setup issued (never a session alone).
      let set=null;try{set=G.setRecovery(config,str(req.body&&req.body.enroll,2000),str(req.body&&req.body.verifier,64));}catch(_){return reply(400,{error:'Please try again.'});}
      if(set===null)return reply(401,{error:'This setup step has expired.'});
      return set?reply(200,{set:true}):reply(409,{error:'This access code already has a recovery phrase.'});});
    // Self-service revocation: the code is enrolled at setup (setup capability only); using it ends
    // access at once through terminate(). No notification, callback or record of any kind.
    app.post('/api/access/revocation',(req,res)=>{const reply=steady(res,Date.now());if(!ipAllowed(req))return reply(429,{error:'Please try again later.'});
      let set=null;try{set=G.setRevocation(config,str(req.body&&req.body.enroll,2000),str(req.body&&req.body.verifier,64));}catch(_){return reply(400,{error:'Please try again.'});}
      if(set===null)return reply(401,{error:'This setup step has expired.'});
      return set?reply(200,{set:true}):reply(409,{error:'This access code already has a revocation code.'});});
    app.post('/api/access/revoke',(req,res)=>{const reply=steady(res,Date.now());if(!ipAllowed(req))return reply(429,{error:'Please try again later.'});
      let out=false;try{out=G.revoke(config,str(req.body&&req.body.verifier,64));}catch(_){return reply(503,{error:'Access is unchanged: revocation couldn’t finish. Try again.'});}
      // Success only once access is disabled; say so if deleting its records is still finishing.
      return out&&out.disabled?reply(200,{revoked:true,complete:!!out.complete}):reply(403,{error:'That revocation code doesn’t match current access.'});});
    app.post('/api/access/recover',(req,res)=>{const reply=steady(res,Date.now());if(!ipAllowed(req))return reply(429,{error:'Please try again later.'});
      let r=null;try{r=G.recoverStart(config,str(req.body&&req.body.verifier,64));}catch(_){return reply(503,{error:'Please try again later.'});}   // storage errors: try again, never "no match" (AUD-059)
      return r?reply(200,{reference:r.reference,recover:r.token}):reply(403,{error:'That recovery phrase doesn’t match an active access.'});});
    app.post('/api/access/rekey',(req,res)=>{const reply=steady(res,Date.now());if(!ipAllowed(req))return reply(429,{error:'Please try again later.'});
      const b=req.body||{};let out=null;try{out=G.rekey(config,str(b.recover,2000),str(b.primary,10),str(b.secondary,10)||'none');}catch(_){}
      if(!out)return reply(400,{error:'Recovery couldn’t finish. Start again with your recovery phrase.'});
      return reply(200,{reference:out.reference,checks:out.checks,token:out.token});});
}
module.exports = {EMOJI, EMOJI_NAMES, enabled, validate, policy, derive, sessionKeyFor: sessionKey, sessionGrant, ipAllowed, install};
