/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * PrivacySafe Locker: Web Crypto AES-256-GCM only.
 */

// PrivacySafe Locker v3 ciphertext: independent AES-256-GCM 1 MiB records.
// Only the PLK3 AES-256-GCM container is accepted; any other format is refused.
// This is a *file* format, not a raw WebCrypto stream: the header is authenticated
// as additional data for every record, with unique 96-bit nonces per record.
const PLK_CHUNK = 1048576;
const PLK_MAGIC = [80,76,75,51]; // PLK3: 256-bit share secrets, HKDF-SHA-512
const PLK_PROGRESS_INTERVAL_MS = 120;
const PLK_SUPPORTED_CHUNKS = new Set([PLK_CHUNK]);
const UTF8 = new TextEncoder();
const DECODER = new TextDecoder('utf-8',{fatal:true});
// Common hosted padding profile: minimum 256 KiB, eight equal steps per doubling.
// The real length is only in authenticated encrypted metadata.
const PLK_MIN_PADDED = 262144;
function plkPaddedSize(n) {
  if (!Number.isSafeInteger(n) || n < 0 || n > 2147483648) throw Error('Invalid plaintext size');
  if (n <= PLK_MIN_PADDED) return PLK_MIN_PADDED;
  const step = 2 ** (Math.floor(Math.log2(n)) - 3);
  return Math.ceil(n / step) * step;
}
function plkCipherSize(n) { const p = plkPaddedSize(n); return 24 + 4112 + p + 16 * Math.ceil(p / PLK_CHUNK); }
function plkEqual(b,a) { return a.every((x,i)=>b[i]===x); }
function plkU32(buf,n) { return new DataView(buf.buffer,buf.byteOffset,buf.byteLength).getUint32(n,false); }
// Reuse the two 32-byte-or-smaller parameter buffers throughout a file.
// The awaits below are sequential, so the buffers are never modified during an operation.
function plkRecordParams(header,prefix) {
  const iv = new Uint8Array(12), aad = new Uint8Array(28);
  iv.set(prefix); aad.set(header);
  const ivView = new DataView(iv.buffer), aadView = new DataView(aad.buffer);
  return { iv, aad, setIndex(index) {
    ivView.setUint32(8,index,false); aadView.setUint32(24,index,false);
  } };
}
function plkProgress(id,stage,current,total,state) {
  const now = Date.now();
  if(current===total || now-state.last>=PLK_PROGRESS_INTERVAL_MS) {
    state.last=now; postMessage({id,type:'progress',loaded:current,total,eventsource:stage});
  }
}

function plk64(bits) {
  let out=''; const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  for(let i=0;i<bits.length;i+=3) {
    const a=bits[i],b=i+1<bits.length?bits[i+1]:0,c=i+2<bits.length?bits[i+2]:0;
    out+=abc[a>>2]+abc[((a&3)<<4)|(b>>4)];
    if(i+1<bits.length)out+=abc[((b&15)<<2)|(c>>6)];
    if(i+2<bits.length)out+=abc[c&63];
  } return out;
}
// Optional per-Locker passphrase. Typing differences don't matter: capitals, spaces,
// dashes and other separators, and emoji variation marks are ignored.
// Stretched with scrypt (RFC 7914), which is memory-hard: each guess needs 128 MiB, so
// graphics cards and custom hardware gain far less than against PBKDF2.
const PLK_SCRYPT = {N: 131072, r: 8, p: 1};

// scrypt, written out here so no outside code is needed. PBKDF2-HMAC-SHA-256 comes from
// Web Crypto; ROMix and Salsa20/8 follow RFC 7914 section 3 to 5.
// Salsa20/8 on 16 words of B starting at bi, in place, using local variables (fast).
function plkSalsa8(B, bi) {
  const j0 = B[bi], j1 = B[bi + 1], j2 = B[bi + 2], j3 = B[bi + 3], j4 = B[bi + 4], j5 = B[bi + 5], j6 = B[bi + 6], j7 = B[bi + 7],
    j8 = B[bi + 8], j9 = B[bi + 9], j10 = B[bi + 10], j11 = B[bi + 11], j12 = B[bi + 12], j13 = B[bi + 13], j14 = B[bi + 14], j15 = B[bi + 15];
  let x0 = j0, x1 = j1, x2 = j2, x3 = j3, x4 = j4, x5 = j5, x6 = j6, x7 = j7, x8 = j8, x9 = j9, x10 = j10, x11 = j11, x12 = j12, x13 = j13, x14 = j14, x15 = j15, u;
  for (let i = 0; i < 8; i += 2) {
    u = x0 + x12 | 0; x4 ^= u << 7 | u >>> 25; u = x4 + x0 | 0; x8 ^= u << 9 | u >>> 23; u = x8 + x4 | 0; x12 ^= u << 13 | u >>> 19; u = x12 + x8 | 0; x0 ^= u << 18 | u >>> 14;
    u = x5 + x1 | 0; x9 ^= u << 7 | u >>> 25; u = x9 + x5 | 0; x13 ^= u << 9 | u >>> 23; u = x13 + x9 | 0; x1 ^= u << 13 | u >>> 19; u = x1 + x13 | 0; x5 ^= u << 18 | u >>> 14;
    u = x10 + x6 | 0; x14 ^= u << 7 | u >>> 25; u = x14 + x10 | 0; x2 ^= u << 9 | u >>> 23; u = x2 + x14 | 0; x6 ^= u << 13 | u >>> 19; u = x6 + x2 | 0; x10 ^= u << 18 | u >>> 14;
    u = x15 + x11 | 0; x3 ^= u << 7 | u >>> 25; u = x3 + x15 | 0; x7 ^= u << 9 | u >>> 23; u = x7 + x3 | 0; x11 ^= u << 13 | u >>> 19; u = x11 + x7 | 0; x15 ^= u << 18 | u >>> 14;
    u = x0 + x3 | 0; x1 ^= u << 7 | u >>> 25; u = x1 + x0 | 0; x2 ^= u << 9 | u >>> 23; u = x2 + x1 | 0; x3 ^= u << 13 | u >>> 19; u = x3 + x2 | 0; x0 ^= u << 18 | u >>> 14;
    u = x5 + x4 | 0; x6 ^= u << 7 | u >>> 25; u = x6 + x5 | 0; x7 ^= u << 9 | u >>> 23; u = x7 + x6 | 0; x4 ^= u << 13 | u >>> 19; u = x4 + x7 | 0; x5 ^= u << 18 | u >>> 14;
    u = x10 + x9 | 0; x11 ^= u << 7 | u >>> 25; u = x11 + x10 | 0; x8 ^= u << 9 | u >>> 23; u = x8 + x11 | 0; x9 ^= u << 13 | u >>> 19; u = x9 + x8 | 0; x10 ^= u << 18 | u >>> 14;
    u = x15 + x14 | 0; x12 ^= u << 7 | u >>> 25; u = x12 + x15 | 0; x13 ^= u << 9 | u >>> 23; u = x13 + x12 | 0; x14 ^= u << 13 | u >>> 19; u = x14 + x13 | 0; x15 ^= u << 18 | u >>> 14;
  }
  B[bi] = x0 + j0; B[bi + 1] = x1 + j1; B[bi + 2] = x2 + j2; B[bi + 3] = x3 + j3; B[bi + 4] = x4 + j4; B[bi + 5] = x5 + j5; B[bi + 6] = x6 + j6; B[bi + 7] = x7 + j7;
  B[bi + 8] = x8 + j8; B[bi + 9] = x9 + j9; B[bi + 10] = x10 + j10; B[bi + 11] = x11 + j11; B[bi + 12] = x12 + j12; B[bi + 13] = x13 + j13; B[bi + 14] = x14 + j14; B[bi + 15] = x15 + j15;
}
// BlockMix: XY holds the input in its first 32*r words; Y (the second half) is scratch.
function plkBlockMix(XY, r) {
  const W = 32 * r, Y = W, X = 2 * W;   // X: a 16-word work area just past Y
  for (let k = 0; k < 16; k++) XY[X + k] = XY[(2 * r - 1) * 16 + k];
  for (let i = 0; i < 2 * r; i++) {
    for (let k = 0; k < 16; k++) XY[X + k] ^= XY[i * 16 + k];
    plkSalsa8(XY, X);
    const dst = Y + (i & 1 ? r + (i >> 1) : i >> 1) * 16;   // evens first, then odds
    for (let k = 0; k < 16; k++) XY[dst + k] = XY[X + k];
  }
  for (let k = 0; k < W; k++) XY[k] = XY[Y + k];
}
async function plkScrypt(password, salt, N, r, p, dkLen) {
  if (N < 2 || (N & (N - 1)) || r < 1 || p < 1) throw Error('Invalid scrypt parameters');
  const pass = await crypto.subtle.importKey('raw', password, 'PBKDF2', false, ['deriveBits']);
  const B = new Uint8Array(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 1}, pass, p * 128 * r * 8));
  const words = 32 * r, XY = new Uint32Array(2 * words + 16), V = new Uint32Array(words * N);
  for (let block = 0; block < p; block++) {
    const off = block * 128 * r;
    for (let i = 0; i < words; i++) { const o = off + i * 4; XY[i] = B[o] | (B[o + 1] << 8) | (B[o + 2] << 16) | (B[o + 3] << 24); }
    for (let i = 0; i < N; i++) { const o = i * words; for (let k = 0; k < words; k++) V[o + k] = XY[k]; plkBlockMix(XY, r); }
    for (let i = 0; i < N; i++) {
      const o = (XY[(2 * r - 1) * 16] & (N - 1)) * words;
      for (let k = 0; k < words; k++) XY[k] ^= V[o + k];
      plkBlockMix(XY, r);
    }
    for (let i = 0; i < words; i++) { const o = off + i * 4, w = XY[i]; B[o] = w; B[o + 1] = w >>> 8; B[o + 2] = w >>> 16; B[o + 3] = w >>> 24; }
  }
  V.fill(0); XY.fill(0);
  const pass2 = await crypto.subtle.importKey('raw', password, 'PBKDF2', false, ['deriveBits']);
  const out = new Uint8Array(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: B, iterations: 1}, pass2, dkLen * 8));
  B.fill(0);
  return out;
}
function plkUnb64(text, bytes) {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let acc = 0, bits = 0; const out = [];
  for (const c of text) { const v = abc.indexOf(c); if (v < 0) throw Error('Invalid Locker secret'); acc = (acc << 6) | v; bits += 6; if (bits >= 8) { bits -= 8; out.push((acc >>> bits) & 255); } }
  const u = new Uint8Array(out);
  if (u.length !== bytes || plk64(u) !== text) throw Error('Invalid Locker secret');
  return u;
}
function plkNormalizePassphrase(p) {
  return String(p || '').normalize('NFKC').toLowerCase().replace(/[\s\u200D\uFE0E\uFE0F\-_.,;:'"\u2018\u2019\u201C\u201D]+/g, '');
}

// Distinct HKDF labels prevent use of the encryption key as the public object ID.
// 256 uniformly random seed bits are encoded as 43 base64url characters.
// With a passphrase, the public ID still comes from the link secret alone (the server
// can't tell a passphrase was used); the encryption key comes from the link secret and
// the passphrase stretched with scrypt, so a Locker needs both.
async function plkKey(seed, passphrase) {
  const m=typeof seed==='string' && /^(n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.)(.+)$/.exec(seed);
  if(!m) throw Error('Invalid Locker namespace');
  const namespace=m[1]; seed=m[2];
  const phrase=plkNormalizePassphrase(passphrase);
  // Passphrase only ("~" + 22-character locator + 22-character salt): the link holds no
  // key at all, so it is useless without the passphrase. The public ID is the random
  // locator; the key comes from the passphrase alone, stretched with this Locker's salt.
  if (typeof seed==='string' && seed.charAt(0)==='~') {
    if(!/^~[A-Za-z0-9_-]{44}$/.test(seed)) throw Error('Invalid Locker secret');
    const locator=plkUnb64(seed.slice(1,23),16), passSalt=plkUnb64(seed.slice(23),16);
    if(!phrase) return {key:null, ident:namespace+plk64(locator), seed:namespace+seed};
    const label=UTF8.encode('PrivacySafe Locker passphrase-only salt'+('\0'+namespace));
    const salt2=new Uint8Array(label.length+32); salt2.set(label,0); salt2.set(passSalt,label.length); salt2.set(locator,label.length+16);
    const stretched=await plkScrypt(UTF8.encode(phrase),salt2,PLK_SCRYPT.N,PLK_SCRYPT.r,PLK_SCRYPT.p,32);
    const ikm=await crypto.subtle.importKey('raw',stretched,'HKDF',false,['deriveBits']);
    const keyBytes=new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-512',salt:UTF8.encode('PrivacySafe Locker PLK3 key derivation'+('\0'+namespace)),info:UTF8.encode('file-encryption AES-256-GCM, passphrase only')},ikm,256));
    stretched.fill(0);
    const key=await crypto.subtle.importKey('raw',keyBytes,{name:'AES-GCM'},false,['encrypt','decrypt']);
    keyBytes.fill(0);
    return {key, ident:namespace+plk64(locator), seed:namespace+seed};
  }
  // "+" marks a link that also needs a passphrase, so the recipient is asked before
  // anything is downloaded. Only the fragment carries it; keys and the ID ignore it.
  let marked=false;
  if(typeof seed==='string' && seed.charAt(0)==='+') { marked=true; seed=seed.slice(1); }
  if(typeof seed==='string') {
    if(!/^[A-Za-z0-9_-]{43}$/.test(seed)) throw Error('Invalid 256-bit Locker secret');
    seed=plkUnb64(seed,32);
  }
  if(!(seed instanceof Uint8Array) || seed.length!==32) throw Error('A 256-bit Locker secret is required');
  const hkdf=await crypto.subtle.importKey('raw',seed,'HKDF',false,['deriveBits']);
  const salt=UTF8.encode('PrivacySafe Locker PLK3 key derivation'+('\0'+namespace));
  async function expand(label,length){
    return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-512',salt,info:UTF8.encode(label)},hkdf,length));
  }
  const identifier=await expand('public storage identifier',128);
  let keyBytes;
  if (!phrase) keyBytes=await expand('file-encryption AES-256-GCM',256);
  else {
    // Link and passphrase: the salt comes from the link secret (unique per Locker,
    // nothing extra stored or sent); the key needs both the link and the passphrase.
    const passSalt=await expand('passphrase salt',128);
    const stretched=await plkScrypt(UTF8.encode(phrase),passSalt,PLK_SCRYPT.N,PLK_SCRYPT.r,PLK_SCRYPT.p,32);
    const ikm=new Uint8Array(64); ikm.set(seed,0); ikm.set(stretched,32);
    const both=await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']);
    keyBytes=new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-512',salt,info:UTF8.encode('file-encryption AES-256-GCM with passphrase')},both,256));
    stretched.fill(0); ikm.fill(0);
  }
  const key=await crypto.subtle.importKey('raw',keyBytes,{name:'AES-GCM'},false,['encrypt','decrypt']);
  keyBytes.fill(0);
  return {key, ident:namespace+plk64(identifier), seed:namespace+(marked?'+':'')+plk64(seed)};
}

// Compact short links (the link secret without the namespace): a lookup value the server
// can map to the Locker's ID. It comes from the link secret alone, through its own HKDF salt
// and label, independent of the public ID and of every key; it can't be turned back into the
// secret. For passphrase-only Lockers it comes from the locator and salt (the link holds no key).
// Never a decryption secret itself: it only finds the Locker's ID, which isn't secret either.
async function plkLookup(part) {
  let bytes, label;
  if (typeof part==='string' && /^~[A-Za-z0-9_-]{44}$/.test(part)) {
    bytes=new Uint8Array(32); bytes.set(plkUnb64(part.slice(1,23),16),0); bytes.set(plkUnb64(part.slice(23),16),16);
    label='short-link lookup, passphrase only';
  } else if (typeof part==='string' && /^\+?[A-Za-z0-9_-]{43}$/.test(part)) {
    bytes=plkUnb64(part.replace(/^\+/,''),32); label='short-link lookup';
  } else throw Error('Invalid Locker secret');
  const k=await crypto.subtle.importKey('raw',bytes,'HKDF',false,['deriveBits']);
  bytes.fill(0);
  const out=new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-512',salt:UTF8.encode('PrivacySafe Locker PLK3 short-link lookup'),info:UTF8.encode(label)},k,128));
  return plk64(out);
}

// Streaming (D55): records go to the page one at a time as transferable buffers, at most
// PLK_STREAM_WINDOW unacknowledged, so neither side ever holds the whole Locker.
const PLK_STREAM_WINDOW = 4, plkStreams = new Map();
function plkStreamSink(id) {
  const st = {unacked: 0, waiter: null, canceled: false};
  plkStreams.set(id, st);
  return {
    async send(buf) {
      if (st.canceled) throw Error('Canceled');
      postMessage({id, type: 'part', bytes: buf}, [buf]); st.unacked++;
      while (st.unacked >= PLK_STREAM_WINDOW && !st.canceled) await new Promise((ok) => { st.waiter = ok; });
      if (st.canceled) throw Error('Canceled');
    },
    close() { plkStreams.delete(id); }
  };
}
function plkStreamControl(e) {
  const st = plkStreams.get(e.id); if (!st) return;
  if (e.action === 'ack') st.unacked = Math.max(0, st.unacked - 1); else st.canceled = true;
  if (st.waiter) { const w = st.waiter; st.waiter = null; w(); }
}
async function plkEncrypt(e) {
  const {file,id,seed,filename,mime,maxPlain} = e;
  // Encrypted ceiling: as sent by the page, or the installer's default (plaintext limit + 1 MiB).
  const maxCipher = Number.isSafeInteger(e.maxCipher) && e.maxCipher > 0 ? e.maxCipher : (Number.isSafeInteger(maxPlain) ? plkCipherSize(maxPlain) : null);
  const chunkSize = e.chunkSize === undefined ? PLK_CHUNK : e.chunkSize;
  if (!PLK_SUPPORTED_CHUNKS.has(chunkSize)) throw Error('Unsupported encryption chunk size');
  if(!(file instanceof Blob)||!Number.isSafeInteger(maxPlain)||maxPlain<1||maxPlain>2147483648||file.size>maxPlain)throw Error('File exceeds the configured plaintext limit');
  if(typeof crypto==='undefined'||!crypto.subtle)throw Error('A secure context with Web Crypto is required');
  let lockSeed=seed;
  if (e.passphrase && !e.passphraseOnly && plkNormalizePassphrase(e.passphrase)) lockSeed='+'+plk64(seed);
  if (e.passphraseOnly) {
    if (plkNormalizePassphrase(e.passphrase).length < 1) throw Error('A passphrase is required');
    lockSeed='~'+plk64(crypto.getRandomValues(new Uint8Array(16)))+plk64(crypto.getRandomValues(new Uint8Array(16)));
  }
  if(typeof e.namespace!=='string'||!/^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.$/.test(e.namespace))throw Error('Invalid Locker namespace');
  lockSeed=e.namespace+(typeof lockSeed==='string'?lockSeed:plk64(lockSeed));
  const padded = plkPaddedSize(file.size);
  if (maxCipher && plkCipherSize(file.size) > maxCipher) throw Error('Padded file exceeds the configured ciphertext limit');
  const fields={name:String(filename||'File'),mime:String(mime||'application/octet-stream'),size:file.size,padded:padded};
  const bare=UTF8.encode(JSON.stringify(Object.assign({p:''},fields))).length;
  const bucket=4096;
  if(bare>bucket)throw Error('File metadata too large');
  const k=await plkKey(lockSeed, e.passphrase), prefix=crypto.getRandomValues(new Uint8Array(8));
  const metadata=UTF8.encode(JSON.stringify(Object.assign({p:' '.repeat(bucket-bare)},fields)));
  if(metadata.length!==bucket)throw Error('File metadata padding failed');
  const chunks=Math.ceil(padded/chunkSize);
  const h=new Uint8Array(24),v=new DataView(h.buffer);
  h.set(PLK_MAGIC);v.setUint32(4,chunkSize,false);
  v.setUint32(8,metadata.length+16,false);h.set(prefix,12);v.setUint32(20,chunks,false);
  const stream = e.stream === true ? plkStreamSink(id) : null, parts = [];
  const put = stream ? (b) => stream.send(b) : async (b) => { parts.push(new Blob([b])); };
  if (stream) postMessage({id, type: 'begin', seed: k.seed, ident: k.ident, total: plkCipherSize(file.size)});
  const params=plkRecordParams(h,prefix), progress={last:0};
  await put(h.slice().buffer);
  params.setIndex(0);
  const meta=await crypto.subtle.encrypt({name:'AES-GCM',iv:params.iv,additionalData:params.aad,tagLength:128},k.key,metadata);
  await put(meta);
  for(let i=0;i<chunks;i++) {
    // Real bytes first, then zeros up to the padded length (encrypted like the rest).
    const start=i*chunkSize, end=Math.min(padded,(i+1)*chunkSize);
    let plain;
    if (end <= file.size) plain=await file.slice(start,end).arrayBuffer();
    else { const b=new Uint8Array(end-start); if (start < file.size) b.set(new Uint8Array(await file.slice(start,file.size).arrayBuffer())); plain=b; }
    params.setIndex(i+1);
    const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv:params.iv,additionalData:params.aad,tagLength:128},k.key,plain);
    // Blob construction snapshots the bytes. Don't retain all JS ArrayBuffers.
    await put(ciphertext);
    plkProgress(id,'encrypt',i+1,chunks,progress);
  }
  if (stream) { stream.close(); postMessage({id, seed: k.seed, ident: k.ident, streamed: true}); return; }
  postMessage({id,seed:k.seed,ident:k.ident,encrypted:new Blob(parts,{type:'application/octet-stream'})});
}
// A source of ciphertext: a Blob (read by slices) or a download arriving in order (read once,
// front to back). Either way, nothing decrypted leaves the worker until every record has been
// authenticated and the length is exactly right.
function plkBlobSource(file) {
  return {size: file.size, read: async (a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer()), finish: async () => {}};
}
const plkInbound = new Map();
function plkStreamSource(id, size) {
  const st = {chunks: [], have: 0, pos: 0, ended: false, failed: false, waiter: null};
  const wake = () => { if (st.waiter) { const w = st.waiter; st.waiter = null; w(); } };
  st.push = (b) => { st.chunks.push(b); st.have += b.length; wake(); };
  st.end = () => { st.ended = true; wake(); };
  st.abort = () => { st.failed = true; wake(); if (st.sinkWake) st.sinkWake(); };
  // Saving straight to a file (the page chose a destination): decrypted records go to the page
  // one at a time instead of into a Blob, at most four ahead of the page's writes. The page's
  // file is put in place only after the final answer, so nothing is published early.
  st.sink = false; st.sinkOut = 0; st.sinkWake = null;
  st.sinkOn = () => { st.sink = true; };
  st.sinkAck = () => { st.sinkOut--; if (st.sinkWake) { const w = st.sinkWake; st.sinkWake = null; w(); } };
  plkInbound.set(id, st);
  return {
    size, streamed: true,
    sinking() { return st.sink; },
    async send(blob) {
      postMessage({id, type: 'record', bytes: blob}); st.sinkOut++;
      while (st.sinkOut >= 4 && !st.failed) await new Promise((ok) => { st.sinkWake = ok; });
      if (st.failed) throw Error('Canceled');
    },
    async drain() {
      while (st.sinkOut > 0 && !st.failed) await new Promise((ok) => { st.sinkWake = ok; });
      if (st.failed) throw Error('Canceled');
    },
    async read(a, b) {
      if (a !== st.pos) throw Error('Out of order read');
      const n = b - a;
      while (st.have < n) {
        if (st.failed) throw Error('Canceled');
        if (st.ended) throw Error('Truncated or extended encrypted Locker');
        await new Promise((ok) => { st.waiter = ok; });
      }
      const out = new Uint8Array(n); let off = 0;
      while (off < n) {
        const c = st.chunks[0], take = Math.min(c.length, n - off);
        out.set(c.subarray(0, take), off); off += take;
        if (take === c.length) st.chunks.shift(); else st.chunks[0] = c.subarray(take);
      }
      st.have -= n; st.pos = b;
      postMessage({id, type: 'consumed', bytes: n});
      return out;
    },
    async finish() {   // the download must end exactly where the last record ends
      while (!st.ended && !st.failed && st.have === 0) await new Promise((ok) => { st.waiter = ok; });
      if (st.failed) throw Error('Canceled');
      if (st.have !== 0 || st.pos !== size) throw Error('Truncated or extended encrypted Locker');
    }
  };
}
async function plkDecrypt(file,seed,id,offset,passphrase) {
  const h=await file.read(offset,offset+24);
  if(h.length!==24||!plkEqual(h,PLK_MAGIC))throw Error('Invalid Locker v3 header');
  const size=plkU32(h,4),metaLen=plkU32(h,8),prefix=h.slice(12,20),chunks=plkU32(h,20);
  if(!PLK_SUPPORTED_CHUNKS.has(size)||metaLen!==4112||chunks<1||chunks>2048)throw Error('Invalid Locker v3 dimensions');
  let pos=offset+24;
  const k=await plkKey(seed,passphrase);
  if(!k.key) throw Error('NEEDS_PASSPHRASE');
  const params=plkRecordParams(h,prefix), progress={last:0};
  params.setIndex(0);
  let metadataBytes;
  // If the key doesn't open the metadata, either a passphrase is needed or the one given
  // is wrong. (A damaged file looks the same; the page explains both.)
  try { metadataBytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:params.iv,additionalData:params.aad,tagLength:128},k.key,await file.read(pos,pos+metaLen)); }
  catch (_) { throw Error(plkNormalizePassphrase(passphrase) ? 'WRONG_PASSPHRASE' : 'NEEDS_PASSPHRASE'); }
  if (file.streamed) postMessage({id, type: 'opened'});   // the key opened it: the page need not keep a copy for a passphrase
  const metadata=JSON.parse(DECODER.decode(metadataBytes));pos+=metaLen;
  const padded = metadata.padded;
  if(!Number.isSafeInteger(padded)||padded<metadata.size||padded>2147483648)throw Error('Invalid Locker v3 metadata');
  if(!Number.isSafeInteger(metadata.size)||metadata.size<0||metadata.size>2147483648||plkPaddedSize(metadata.size)!==padded||Math.ceil(padded/size)!==chunks||typeof metadata.name!=='string'||typeof metadata.mime!=='string')throw Error('Invalid Locker v3 metadata');
  if(file.size!==pos+padded+chunks*16)throw Error('Truncated or extended encrypted Locker');
  // Streamed downloads: tell the page the file's name and size, so it can offer to save straight
  // to a file. (Only for streamed sources; the extension's whole-file path never sees this.)
  if (file.streamed) postMessage({id, type: 'header', header: {name: metadata.name, mime: metadata.mime, size: metadata.size}});
  const parts=[];
  for(let i=0;i<chunks;i++) {
    const plainLen=Math.min(size,padded-i*size),ctLen=plainLen+16;
    params.setIndex(i+1);
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:params.iv,additionalData:params.aad,tagLength:128},k.key,await file.read(pos,pos+ctLen));
    // Every record (padding included) is authenticated; keep only the real bytes.
    const keep=Math.max(0,Math.min(plainLen,metadata.size-i*size));
    if(keep>0)parts.push(new Blob([keep===plainLen?bytes:new Uint8Array(bytes,0,keep)]));
    if (file.streamed && file.sinking()) while (parts.length) await file.send(parts.shift());
    pos+=ctLen;
    plkProgress(id,'decrypt',i+1,chunks,progress);
  }
  await file.finish();
  if (file.streamed && file.sinking()) {   // every record and the exact length authenticated
    while (parts.length) await file.send(parts.shift());
    await file.drain();
    return postMessage({id,ident:k.ident,header:metadata,sunk:true});
  }
  postMessage({id,ident:k.ident,header:metadata,decrypted:new Blob(parts,{type:metadata.mime})});
}
async function plkDispatch(e) {
  try {
    if (e.action === 'encrypt-v2') return await plkEncrypt(e);
    if (e.action === 'ident') {
      const k = await plkKey(e.seed);
      postMessage({id: e.id, ident: k.ident});
      return;
    }
    if (e.action === 'lookup') { postMessage({id: e.id, lookup: await plkLookup(e.part)}); return; }
    if (e.action === 'decrypt-stream') {
      if (!e.source || !Number.isSafeInteger(e.size) || e.size < 4) throw Error('Invalid encrypted file');
      const first = await e.source.read(0, 4);
      if (!plkEqual(first, [80, 83, 70, 0])) throw Error('Unsupported encrypted file format: only AES-GCM Locker files are accepted');
      return await plkDecrypt(e.source, e.seed, e.id, 4, e.passphrase);
    }
    if (e.action !== 'decrypt-v2') throw Error('Unsupported encryption action');
    if (!(e.file instanceof Blob)) throw Error('Invalid encrypted file');
    const first = new Uint8Array(await e.file.slice(0, 8).arrayBuffer());
    const offset = 4;
    if (!plkEqual(first, [80, 83, 70, 0]) || !plkEqual(first.slice(offset, offset + 4), PLK_MAGIC)) {
      throw Error('Unsupported encrypted file format: only AES-GCM Locker files are accepted');
    }
    return await plkDecrypt(plkBlobSource(e.file), e.seed, e.id, offset, e.passphrase);
  } catch (err) {
    postMessage({id:e.id,error:'Unable to '+(e.action==='encrypt-v2'?'encrypt':'decrypt')+' Locker: '+(err&&err.message||'unknown error')});
  }
}
onmessage = function(event) {
  const d = event.data;
  if (d && (d.action === 'ack' || d.action === 'cancel')) return plkStreamControl(d);
  if (d && d.action === 'encrypt-v2' && d.stream === true) return void plkDispatch(d).finally(() => plkStreams.delete(d.id));
  // Decrypting while downloading: the source exists before any of its bytes arrive.
  if (d && d.action === 'decrypt-stream') { d.source = plkStreamSource(d.id, d.size); return void plkDispatch(d).finally(() => plkInbound.delete(d.id)); }
  if (d && (d.action === 'stream-data' || d.action === 'stream-end' || d.action === 'stream-abort' || d.action === 'stream-sink' || d.action === 'stream-sink-ack')) {
    const st = plkInbound.get(d.id); if (!st) return;
    if (d.action === 'stream-data') st.push(new Uint8Array(d.bytes)); else if (d.action === 'stream-end') st.end();
    else if (d.action === 'stream-sink') st.sinkOn(); else if (d.action === 'stream-sink-ack') st.sinkAck(); else st.abort();
    return;
  }
  void plkDispatch(d);
};
