// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
'use strict';
// All responses are generic, non-cacheable, and contain no credentials or grant identifiers.
function install(app,express,config,runtime){
  const mode=config.upload_authorization||'direct';
  if(!['direct','private-token'].includes(mode)|| (mode==='private-token'&&!runtime))throw Error('Upload authorization unavailable');
  const route='/api/access/upload-token';
  const noStore=(res)=>res.setHeader('Cache-Control','no-store');
  // Upload role: only the public epoch digest; issuance lives in the issuer role.
  if(runtime&&runtime.role==='upload'){
    app.get('/api/upload/epoch',(req,res)=>{noStore(res);if(!runtime.acceptsHost(req.get('Host')))return res.sendStatus(403);const d=runtime.epochDigest();return d?res.json({digest:d}):res.sendStatus(503);});
    return;
  }
  app.get(route,async(req,res)=>{
    noStore(res);
    if(runtime&&!runtime.acceptsHost(req.get('Host')))return res.sendStatus(403);
    try {res.json(runtime?await runtime.directory():{mode:'direct'});}catch{res.sendStatus(503);}
  });
  app.get('/.well-known/private-token-issuer-directory',async(req,res)=>{
    noStore(res);
    if(!runtime)return res.sendStatus(404);
    if(!runtime.acceptsHost(req.get('Host')))return res.sendStatus(403);
    try {res.type('application/private-token-issuer-directory').send(await runtime.issuerDirectory());}catch{res.sendStatus(503);}
  });
  app.post(route,express.raw({type:'application/private-token-request',limit:515}),async(req,res)=>{
    noStore(res);
    if(!runtime)return res.sendStatus(404);
    if(!runtime.acceptsHost(req.get('Host')))return res.sendStatus(403);
    const session=req.get('X-Locker-Access'),cap=req.get('X-Locker-Capacity'),challenge=req.get('X-Locker-Challenge');
    if(req.get('Cookie')!==undefined||req.get('Authorization')!==undefined||typeof session!=='string'||session.length>4096||!/^\d{1,10}$/.test(cap||'')||!Buffer.isBuffer(req.body)||req.body.length!==515)return res.sendStatus(422);
    try{
      const response=await runtime.issue({session,cap:Number(cap),challenge,request:req.body});
      if(!response)return res.sendStatus(403);
      if(!Buffer.isBuffer(response)||response.length!==512)return res.sendStatus(503);
      res.type('application/private-token-response').send(response);
    }catch{res.sendStatus(503);}
  });
}
function admit(runtime,req,res,next){
  // Node may normalize or discard duplicate Authorization headers. Refuse ambiguous
  // raw credential headers before verifying anything.
  const raw=Array.isArray(req.rawHeaders)?req.rawHeaders:[], names=new Set();
  for(let i=0;i<raw.length;i+=2){const n=String(raw[i]).toLowerCase();if(['authorization','x-locker-ciphertext-bytes','x-locker-access','cookie'].includes(n)&&names.has(n))return res.status(403).json({error:'Upload authorization unavailable.',code:13});names.add(n);}
  const gate=runtime.acceptsHost(req.get('Host'))?runtime.admit(req.headers):null;
  if(!gate){
    // The authenticated binary issuance endpoint is Locker-specific. A standard
    // challenge advertises the shared epoch, never a request-specific identifier.
    const h=req.headers||{}, size=h['x-locker-ciphertext-bytes'];
    if(runtime.acceptsHost(req.get('Host'))&&!h.authorization&&!h['x-locker-access']&&!h.cookie){
      const n=typeof size==='string'&&/^\d{1,10}$/.test(size)?Number(size):1;
      const challenge=runtime.challengeHeader(n);
      if(challenge&&typeof res.setHeader==='function'){res.setHeader('WWW-Authenticate',challenge);return res.status(401).json({error:'Upload authorization unavailable.',code:13});}
    }
    return res.status(403).json({error:'Upload authorization unavailable.',code:13});
  }
  req.lockerAnonymous=gate;
  res.once('close',()=>gate.abort());
  // Credentials must not reach storage, even as anonymous bearer tokens.
  delete req.headers.authorization;
  delete req.headers['x-locker-ciphertext-bytes'];
  // Do not leave the spent capability in the ordinary raw-header representation.
  // This does not guarantee erasure from Node internals or live process memory.
  for(let i=raw.length-2;i>=0;i-=2)if(['authorization','x-locker-ciphertext-bytes'].includes(String(raw[i]).toLowerCase()))raw.splice(i,2);
  next();
}
module.exports={install,admit};
