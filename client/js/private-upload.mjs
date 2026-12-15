// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// No network dependencies, credentials, or token persistence. Bundle built locally.
const options={credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error'};
const unavailable=()=>Error('Upload authorization unavailable.');
function trustedBase(base){
  const url=new URL(base);
  if(url.username||url.password||url.search||url.hash||url.pathname!=='/')throw unavailable();
  // HTTP is reserved for v3 onion origins and local development. Never send
  // access credentials or owner capabilities over ordinary cleartext HTTP.
  if(url.protocol!=='https:'&&!(url.protocol==='http:'&&(/^[a-z2-7]{56}\.onion$/.test(url.hostname)||['localhost','127.0.0.1','[::1]'].includes(url.hostname))))throw unavailable();
  return url;
}
async function bounded(response,max){
  if(!response.body)throw unavailable();
  const reader=response.body.getReader(), parts=[];let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max)throw unavailable();parts.push(value);}}
  catch(e){try{await reader.cancel();}catch{}throw e;}finally{reader.releaseLock();}
  const out=new Uint8Array(size);let at=0;for(const part of parts){out.set(part,at);at+=part.length;}return out;
}
async function smallJSON(response,max=16384){return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await bounded(response,max)));}
// A directory carries up to 128 public keys (8 classes per doubling up to 2 GiB).
const DIRECTORY_MAX=131072;
function decode(s,max){
  if(typeof s!=='string'||s.length>max||!(/^[A-Za-z0-9_-]+$/).test(s))throw unavailable();
  const b=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  if(encode(b)!==s)throw unavailable();return b;
}
function encode(bytes){return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function checkChallenge(bytes,issuer,origin,host){
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),text=new TextDecoder('utf-8',{fatal:true});
  let i=0;function u16(){const n=d.getUint16(i);i+=2;return n;}
  function take(n){if(i+n>bytes.length)throw unavailable();const x=bytes.subarray(i,i+n);i+=n;return x;}
  if(u16()!==2||text.decode(take(u16()))!==issuer||take(1)[0]!==32)throw unavailable();
  take(32);const names=text.decode(take(u16()));
  if(i!==bytes.length||names!==origin||!names.split(',').includes(host.toLowerCase()))throw unavailable();
}
// AUD-070: with a separate issuer origin, the client rebuilds the canonical public epoch
// manifest from the challenge and keys it is about to use and requires the upload
// origin to publish the same SHA-256 digest. Individualized keys or challenges fail.
async function manifestDigest(directory,challenge){
  const w=directory.manifest_window;
  if(!w||!Number.isSafeInteger(w.not_before)||!Number.isSafeInteger(w.not_after))throw unavailable();
  const at=4+new TextEncoder().encode(directory.issuer).length;if(challenge[at]!==32)throw unavailable();
  const m={v:1,issuer:directory.issuer,origin:directory.origin,context:encode(challenge.subarray(at+1,at+33)),not_before:w.not_before,not_after:w.not_after,classes:directory.classes.map(c=>({cap:c.cap,key:c.key}))};
  return encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(m)))));
}
export async function prepareUpload({base,issuerBase,session,bytes,signal,expectedMode,request=globalThis.fetch,load=()=>import('./privacy-pass-bundle.mjs')}){
  if(expectedMode!==undefined&&!['direct','private-token'].includes(expectedMode))throw unavailable();
  const url=trustedBase(base);
  const issuance=issuerBase===undefined?url:trustedBase(issuerBase), endpoint=new URL('/api/access/upload-token',issuance);
  const r=await request(endpoint,{...options,signal});if(!r.ok)throw unavailable();
  const directory=await smallJSON(r,DIRECTORY_MAX);
  if(directory.mode==='direct') { if(expectedMode==='private-token')throw unavailable(); return {mode:'direct'}; }
  if(expectedMode==='direct')throw unavailable();
  if(directory.mode!=='private-token'||typeof session!=='string'||!session||session.length>4096||!Number.isSafeInteger(bytes)||bytes<1)throw unavailable();
  // Never import remote code or send an access secret to an advertised URL. The secret
  // goes only to the issuance origin, which must be HTTPS or a v3 onion address.
  if(issuance.protocol!=='https:'&&!/^[a-z2-7]{56}\.onion$/.test(issuance.hostname))throw unavailable();
  if(typeof directory.issuer!=='string'||typeof directory.origin!=='string'||!Array.isArray(directory.classes)||directory.classes.length<1||directory.classes.length>128)throw unavailable();
  const challenge=decode(directory.challenge,1024);checkChallenge(challenge,directory.issuer,directory.origin,url.host);
  // Split deployments (issuer advertises a manifest window) are always checked, same origin or not.
  if(issuerBase!==undefined||directory.manifest_window!==undefined){
    const e=await request(new URL('/api/upload/epoch',url),{...options,signal});if(!e.ok)throw unavailable();
    const published=(await smallJSON(e)).digest;
    if(typeof published!=='string'||published!==await manifestDigest(directory,challenge))throw unavailable();
  }
  let previous=0,chosen;
  for(const c of directory.classes){if(!Number.isSafeInteger(c.cap)||c.cap<=previous||c.cap>2147483648)throw unavailable();previous=c.cap;const key=decode(c.key,1400);if(key.length<520||key.length>1024)throw unavailable();/* a 4096-bit RSA-PSS public key (D59) */if(!chosen&&c.cap>=bytes)chosen={cap:c.cap,key};}
  if(!chosen)throw unavailable();
  const {obtainToken}=await load();
  const token=await obtainToken({issuerPublicKey:chosen.key,challenge,sendBlindedRequest:async(blind)=>{
    if(!(blind instanceof Uint8Array)||blind.length!==515)throw unavailable();
    const response=await request(endpoint,{...options,signal,method:'POST',headers:{'Content-Type':'application/private-token-request','Accept':'application/private-token-response','X-Locker-Access':session,'X-Locker-Capacity':String(chosen.cap),'X-Locker-Challenge':directory.challenge},body:blind});
    if(!response.ok||response.headers.get('Content-Type')?.split(';')[0]!=='application/private-token-response')throw unavailable();
    const body=await bounded(response,512);if(body.length!==512)throw unavailable();return body;
  }});
  if(!(token instanceof Uint8Array)||token.length!==610)throw unavailable();
  const digest=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
  const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
  if(token[0]!==0||token[1]!==2||!eq(token.subarray(34,66),await digest(challenge))||!eq(token.subarray(66,98),await digest(chosen.key)))throw unavailable();
  // The epoch's remaining life, measured against the issuer's own clock (its Date header), so
  // a held token's deadline doesn't depend on this device's clock being right.
  let remaining=null;
  const w=directory.manifest_window, said=Date.parse(r.headers.get('Date')||'');
  if(w&&Number.isFinite(said))remaining=Math.min(w.not_after-said,w.not_after-w.not_before);
  return {mode:'private-token',cap:chosen.cap,remaining,headers:{Authorization:'PrivateToken token="'+encode(token)+'"','X-Locker-Ciphertext-Bytes':String(bytes)}};
}

// Encrypted size of a plaintext of n bytes (PLK3: minimum 256 KiB, eight steps per doubling,
// fixed 4 KiB metadata, 16 bytes per 1 MiB record). Must match encryption.js.
export function cipherSize(n){
  if(!Number.isSafeInteger(n)||n<0||n>2147483648)throw unavailable();
  const padded=n<=262144?262144:Math.ceil(n/2**(Math.floor(Math.log2(n))-3))*2**(Math.floor(Math.log2(n))-3);
  return 24+4112+padded+16*Math.ceil(padded/1048576);
}
// Bounded token prefetch (owner opt-in: privacy_pass.prefetch). When content is chosen, one token
// for its size class is obtained, so issuance isn't immediately followed by the upload. At most
// one token is held, in this page's memory only, never stored; it is used for the next upload of
// no more than its class, while its epoch has at least PREFETCH_MARGIN left, and otherwise
// dropped. A dropped token was still charged (tokens are never refunded).
export const PREFETCH_MARGIN=30000;
// Lifecycle: every prefetch, take or drop starts a new generation and aborts any issuance still
// in flight, so a canceled, superseded or replaced operation can never put its token back. The
// held token is bound to the operation that asked for it (an object the caller keeps), to the
// access session that paid for it, to the origin, to its size class and to its epoch.
let held=null, generation=0, inflight=null;
function invalidate(){generation++;held=null;if(inflight){try{inflight.abort();}catch{}inflight=null;}}
export async function prefetchToken({base,session,plaintextBytes,op,signal,request,load,now=()=>Date.now()}){
  invalidate();
  if(!op||typeof op!=='object'||typeof session!=='string'||!session)return false;
  const gen=generation, ctl=new AbortController(); inflight=ctl;
  if(signal){if(signal.aborted)ctl.abort();else signal.addEventListener('abort',()=>ctl.abort(),{once:true});}
  let a;
  try{a=await prepareUpload({base,session,bytes:cipherSize(plaintextBytes),signal:ctl.signal,expectedMode:'private-token',request,load});}
  finally{if(inflight===ctl)inflight=null;}
  if(gen!==generation||ctl.signal.aborted)return false;   // canceled, superseded or taken meanwhile
  if(a.mode!=='private-token'||!Number.isSafeInteger(a.remaining)||a.remaining<=PREFETCH_MARGIN)return false;
  held={op,session,base:trustedBase(base).href,cap:a.cap,deadline:now()+a.remaining-PREFETCH_MARGIN,token:a.headers.Authorization};
  return true;
}
export function takePrefetched({base,bytes,op,session,now=Date.now()}){
  const h=held; invalidate();   // one use, and nothing still in flight may land afterwards
  if(!h||!op||h.op!==op||h.session!==session||h.base!==trustedBase(base).href||!Number.isSafeInteger(bytes)||bytes<1||bytes>h.cap||!(now<h.deadline))return null;
  return {mode:'private-token',prefetched:true,headers:{Authorization:h.token,'X-Locker-Ciphertext-Bytes':String(bytes)}};
}
export function dropPrefetched(){invalidate();}
export async function anonymousUpload({base,form,authorization,signal,request=globalThis.fetch}){
  if(authorization?.mode!=='private-token')throw unavailable();
  const h=authorization.headers;
  if(!h||Object.keys(h).length!==2||!/^PrivateToken token="[A-Za-z0-9_-]{814}"$/.test(h.Authorization||'')||!/^\d{1,10}$/.test(h['X-Locker-Ciphertext-Bytes']||''))throw unavailable();
  const response=await request(new URL('/up',trustedBase(base)),{...options,signal,method:'POST',headers:{Authorization:h.Authorization,'X-Locker-Ciphertext-Bytes':h['X-Locker-Ciphertext-Bytes']},body:form});
  if(!response.ok)throw Object.assign(unavailable(),{status:response.status});
  return smallJSON(response);
}

// Direct authorization is allowed only after an explicit direct-mode advertisement.
// Fetch refuses redirects before forwarding any body or capability to another URL.
export async function directUpload({base,form,authorization,session,signal,request=globalThis.fetch}){
  if(authorization?.mode!=='direct'||typeof session!=='string'||session.length>4096)throw unavailable();
  const url=trustedBase(base);
  const response=await request(new URL('/up',url),{...options,signal,method:'POST',headers:session?{'X-Locker-Access':session}:{},body:form});
  if(!response.ok){let error;try{error=(await smallJSON(response)).error;}catch{}throw Object.assign(unavailable(),{status:response.status,serverError:typeof error==='string'?error:undefined});}
  return smallJSON(response);
}
// Segmented upload (D55): the same multipart body as /up, sent as a session of segments of at
// most `segment` bytes, so memory stays bounded whatever the file size. One authorization per
// Locker (the token or the access check happens once, at /up/begin). Never resumable; on any
// failure the session is aborted and the upload starts over.
export async function startSession({base,authorization,session,fields,ciphertextBytes,signal,request=globalThis.fetch}){
  const url=trustedBase(base), enc=new TextEncoder();
  let auth;
  if(authorization?.mode==='private-token'){
    const h=authorization.headers;
    if(!h||Object.keys(h).length!==2||!/^PrivateToken token="[A-Za-z0-9_-]{814}"$/.test(h.Authorization||'')||h['X-Locker-Ciphertext-Bytes']!==String(ciphertextBytes))throw unavailable();
    auth={Authorization:h.Authorization,'X-Locker-Ciphertext-Bytes':h['X-Locker-Ciphertext-Bytes']};
  }else if(authorization?.mode==='direct'&&typeof session==='string'&&session.length<=4096){auth=session?{'X-Locker-Access':session}:{};}
  else throw unavailable();
  if(!Number.isSafeInteger(ciphertextBytes)||ciphertextBytes<1)throw unavailable();
  const boundary='----LockerSegment'+encode(crypto.getRandomValues(new Uint8Array(18)));
  let head='';
  for(const [k,v] of fields){if(!/^[a-z][a-z_]{0,15}$/.test(k)||!/^[\x21-\x7e]{1,256}$/.test(String(v)))throw unavailable();head+='--'+boundary+'\r\nContent-Disposition: form-data; name="'+k+'"\r\n\r\n'+v+'\r\n';}
  head+='--'+boundary+'\r\nContent-Disposition: form-data; name="file"; filename="blob"\r\nContent-Type: application/octet-stream\r\n\r\n';
  const prefix=enc.encode(head), suffix=enc.encode('\r\n--'+boundary+'--\r\n'), total=prefix.length+ciphertextBytes+suffix.length;
  const post=(path,headers,body)=>request(new URL(path,url),{...options,signal,method:'POST',headers,body});
  const failure=async(response)=>{let error;try{error=(await smallJSON(response)).error;}catch{}return Object.assign(unavailable(),{status:response.status,serverError:typeof error==='string'?error:undefined});};
  const r=await post('/up/begin',{...auth,'X-Locker-Upload-Length':String(total),'X-Locker-Upload-Type':'multipart/form-data; boundary='+boundary});
  if(!r.ok)throw await failure(r);
  const s=await smallJSON(r);
  if(typeof s.session!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(s.session)||!Number.isSafeInteger(s.segment)||s.segment<65536||s.segment>8388608)throw unavailable();
  const cap=s.session, buf=new Uint8Array(s.segment); let fill=0, offset=0, closed=false;
  const flush=async()=>{
    if(!fill)return;
    const res=await post('/up/segment',{'X-Locker-Upload-Session':cap,'X-Locker-Upload-Offset':String(offset),'Content-Type':'application/octet-stream'},buf.slice(0,fill));
    if(res.status!==204)throw await failure(res);
    // Finish the (empty) response: an unread response keeps its request, with the segment's
    // bytes, alive in the browser, so memory would grow with the file instead of staying flat.
    try{await res.arrayBuffer();}catch{}
    offset+=fill; fill=0;
  };
  const write=async(bytes)=>{
    if(closed)throw unavailable();
    for(let pos=0;pos<bytes.length;){const take=Math.min(buf.length-fill,bytes.length-pos);buf.set(bytes.subarray(pos,pos+take),fill);fill+=take;pos+=take;if(fill===buf.length)await flush();}
  };
  await write(prefix);
  return {
    write:(bytes)=>write(bytes instanceof Uint8Array?bytes:new Uint8Array(bytes)),
    async finish(){await write(suffix);await flush();closed=true;const res=await post('/up/finish',{'X-Locker-Upload-Session':cap});if(!res.ok)throw await failure(res);return smallJSON(res);},
    async abort(){if(closed)return;closed=true;try{await request(new URL('/up/abort',url),{...options,method:'POST',headers:{'X-Locker-Upload-Session':cap}});}catch{}}
  };
}

export async function fetchEncrypted({base,ident,owner='',signal,request=globalThis.fetch}){
  if(!/^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22}$/.test(ident)||typeof owner!=='string'||owner.length>4096)throw unavailable();
  const response=await request(new URL('/store/'+ident,trustedBase(base)),{...options,signal,headers:owner?{'X-Locker-Owner':owner}:{}});
  if(!response.ok)throw unavailable();
  return response;
}
