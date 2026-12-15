// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Route-independent experimental guard. The real upload handler must call
// consume() for every ciphertext chunk and finish() before publishing anything.
// It deliberately accepts the canonical RFC 9577 header subset used by Locker.
import {performance} from 'node:perf_hooks';
const TOKEN_BYTES=610;   // 98-byte input and a 4096-bit signature
// An admitted upload may outlive its epoch, but never this bound (matches the
// server's request_timeout_seconds default of 1800).
export const MAX_TRANSFER_MS=6*60*60*1000, BASE_TRANSFER_MS=30*60*1000, MIN_RATE=131072;
// The default bound follows the declared size: 30 minutes plus the declared bytes at MIN_RATE.
export function authorization(token) {
  if(!Buffer.isBuffer(token)||token.length!==TOKEN_BYTES) throw Error('Invalid token');
  return 'PrivateToken token="'+token.toString('base64url')+'"';
}
export function parseAuthorization(value) {
  if(typeof value!=="string"||value.length>1024) return null;
  const m=/^PrivateToken[ \t]+token=(?:"([A-Za-z0-9_-]{814})"|([A-Za-z0-9_-]{814}))$/i.exec(value);
  if(!m)return null;
  const text=m[1]||m[2], b=Buffer.from(text,'base64url');
  return b.length===TOKEN_BYTES&&b.toString('base64url')===text?b:null;
}
export function admitAnonymousUpload(redemption, headers, {clock=()=>performance.now(), maxTransferMs, minRate=MIN_RATE}={}) {
  if(maxTransferMs!==undefined&&(!Number.isSafeInteger(maxTransferMs)||maxTransferMs<1||maxTransferMs>MAX_TRANSFER_MS))return null;
  if(!Number.isSafeInteger(minRate)||minRate<16384)return null;
  if(!headers || typeof headers!=='object')return null;
  // No access cookies, bearer credentials, shared trace IDs or forwarded identity.
  const h=Object.create(null);
  for(const [name,value] of Object.entries(headers)){
    const n=name.toLowerCase();if(Object.hasOwn(h,n)||Array.isArray(value))return null;h[n]=value;
  }
  for(const n of ['x-locker-access','cookie','proxy-authorization','x-wordpress-user','x-request-id','traceparent','tracestate','baggage']) if(Object.hasOwn(h,n)) return null;
  const token=parseAuthorization(h.authorization), raw=h['x-locker-ciphertext-bytes'];
  if(!token||typeof raw!=='string'||!/^\d{1,10}$/.test(raw)||raw[0]==='0')return null;
  const bytes=Number(raw);if(!Number.isSafeInteger(bytes)||bytes<=0||bytes>2147483648)return null;
  const result=redemption.redeem(token,bytes);if(!result)return null;
  const limit=maxTransferMs??Math.min(MAX_TRANSFER_MS,BASE_TRANSFER_MS+Math.ceil(bytes/minRate)*1000);
  let received=0, ended=false, failed=false; const admitted=clock();
  const late=()=>{const t=clock();return !Number.isFinite(t)||t<admitted||t-admitted>limit;};
  return Object.freeze({
    maxCiphertextBytes:result.maxCiphertextBytes,
    consume(n){if(ended||failed||late()||!Number.isSafeInteger(n)||n<0||received+n>bytes||received+n>result.maxCiphertextBytes){failed=true;return false;}received+=n;return true;},
    finish(){if(ended||failed||late()||received!==bytes){failed=true;return false;}ended=true;return true;},
    abort(){failed=true;ended=true;}
  });
}
