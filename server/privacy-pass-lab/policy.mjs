// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// RFC 9577/9578 token redemption policy, with 4096-bit Blind RSA keys (D59; RFC 9578 uses 2048).
import {createHash, createPublicKey, verify, constants, randomBytes} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import size from '../size-policy.js';
const sha = b => createHash('sha256').update(b).digest();
// Token type 0x0002 construction with a 4096-bit key: 512-byte signatures (D59).
const TYPE = 2, INPUT = 98, NK = 512, TOKEN = INPUT + NK, REQUEST = 3 + NK;
export const MODULUS_BITS = 4096;
export const TTL = 5 * 60 * 1000;
export const MAX_SPENT = 16384;
const safeBytes = n => Number.isSafeInteger(n) && n > 0 && n <= 2147483648;
const validHost = s => typeof s === 'string' && s.length <= 253 && /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::[0-9]{1,5})?$/i.test(s) && !s.includes('..');
// AUD-069: authorization classes are actual PLK3 container sizes, chosen from the
// padding classes (eight per doubling) at one deployment-wide granularity. Never
// per customer. 8 = every padding class (no overcharge beyond padding), 4, 2 or 1
// trade allowance precision for fewer keys and larger issuance anonymity sets.
export const CLASSES_PER_DOUBLING = [1, 2, 4, 8];
export const DEFAULT_CLASSES_PER_DOUBLING = 8; // D50, approved 30 Nov 2026: aligned with every padding class
export const MAX_CLASSES = 128;
export function container(padded) {
  if (!Number.isSafeInteger(padded) || padded < 1) throw Error('Invalid padded size');
  return padded + 24 + 4096 + 16 + 16 * Math.ceil(padded / 1048576);
}
export function classes(ceiling, perDoubling = DEFAULT_CLASSES_PER_DOUBLING) {
  if (!safeBytes(ceiling)) throw Error('Invalid ciphertext ceiling');
  if (!CLASSES_PER_DOUBLING.includes(perDoubling)) throw Error('Invalid class granularity');
  const step = 8 / perDoubling, all = [];
  for (let n = 0; ; ) {
    const p = size.paddedSize(n), c = container(p);
    if (c > ceiling || all.length > 4096) break;
    const k = Math.floor(Math.log2(p)), j = Math.round((p / 2 ** k - 1) * 8);
    all.push({c, keep: j % step === 0});
    n = p + 1;
  }
  if (!all.length) throw Error('Ceiling below the smallest container');
  // The server ceiling (maximum_file_size) is always the top class, so the largest
  // allowed file is coverable and the issuer's top matches the upload limit.
  const top = all[all.length - 1].c, out = all.filter(x => x.keep && x.c < top).map(x => x.c);
  out.push(ceiling);
  if (out.length > MAX_CLASSES) throw Error('Too many authorization classes');
  return out;
}
// The class below cap, or 0. The issuer may authorize the first class at or above a
// grant's maximum (the straddling class), so every upload valid under direct
// authorization stays possible. Over-grant is bounded by one class step.
export function previousClass(list, cap) {
  const i = list.indexOf(cap);
  if (i < 0) throw Error('Unknown class');
  return i === 0 ? 0 : list[i - 1];
}
export function challenge(issuer, origin, context) {
  if (!validHost(issuer) || typeof origin !== 'string' || origin.length > 510 || !origin.split(',').every(validHost) || new Set(origin.split(',')).size !== origin.split(',').length || !Buffer.isBuffer(context) || context.length !== 32) throw Error('Invalid challenge');
  const a=Buffer.from(issuer,'ascii'), b=Buffer.from(origin,'ascii'), h=Buffer.alloc(4), l=Buffer.alloc(2);
  h.writeUInt16BE(TYPE); h.writeUInt16BE(a.length,2); l.writeUInt16BE(b.length);
  return Buffer.concat([h,a,Buffer.from([32]),context,l,b]);
}
// The key is RSA-PSS (no JWK export in Node): read the 4096-bit modulus from
// the SubjectPublicKeyInfo after publicKey() has validated it.
export function modulus(spki) {
  publicKey(spki);
  const tag = Buffer.from([0x02, 0x82, (NK + 1) >> 8, (NK + 1) & 0xff, 0x00]), i = spki.indexOf(tag);
  if (i < 0 || spki.indexOf(tag, i + 1) >= 0) throw Error('Invalid modulus');
  return BigInt('0x' + spki.subarray(i + 5, i + 5 + NK).toString('hex'));
}
export function publicKey(spki) {
  if (!Buffer.isBuffer(spki) || spki.length < 4 || spki.length > 1024 || spki[0] !== 0x30 || spki[1] !== 0x82 || spki.readUInt16BE(2) !== spki.length - 4) throw Error('Invalid key');
  const key=createPublicKey({key:spki,format:'der',type:'spki'}), d=key.asymmetricKeyDetails;
  if (key.asymmetricKeyType !== 'rsa-pss' || d.modulusLength !== MODULUS_BITS || d.publicExponent !== 65537n || d.hashAlgorithm !== 'sha384' || d.mgf1HashAlgorithm !== 'sha384' || d.saltLength !== 48) throw Error('Invalid Blind RSA public key (4096-bit RSA-PSS SHA-384 required)');
  return key;
}
export function verifyToken(token, spki, expectedChallenge) {
  if (!Buffer.isBuffer(token) || token.length !== TOKEN || token.readUInt16BE() !== TYPE || !token.subarray(34,66).equals(sha(expectedChallenge)) || !token.subarray(66,98).equals(sha(spki))) return false;
  try { return verify('sha384',token.subarray(0,INPUT),{key:publicKey(spki),padding:constants.RSA_PKCS1_PSS_PADDING,saltLength:48},token.subarray(INPUT)); } catch { return false; }
}
export function checkRequest(request, spki) {
  return Buffer.isBuffer(request) && request.length === REQUEST && request.readUInt16BE() === TYPE && request[2] === sha(spki)[31];
}
// One immutable public epoch. Never restore this state or reuse its challenge after
// restart. Fail closed on capacity exhaustion, never evict accepted token hashes.
export function createRedemption({entries, issuer, origin, context=randomBytes(32), clock=()=>performance.now(), ttl=TTL, maxSpent=MAX_SPENT}) {
  if (!Number.isSafeInteger(ttl) || ttl<1 || ttl>TTL || !Number.isSafeInteger(maxSpent) || maxSpent<1 || maxSpent>MAX_SPENT || !Array.isArray(entries) || entries.length<1 || entries.length>MAX_CLASSES) throw Error('Invalid epoch');
  const c=challenge(issuer,origin,context), byKey=new Map(), low=new Set(), denominations=new Set();
  for (const e of entries) {
    if (!safeBytes(e.cap) || denominations.has(e.cap)) throw Error('Invalid class');
    const spki=Buffer.from(e.spki); publicKey(spki); const id=sha(spki);
    if (byKey.has(id.toString('hex')) || low.has(id[31])) throw Error('Ambiguous key');
    denominations.add(e.cap); low.add(id[31]); byKey.set(id.toString('hex'),{cap:e.cap,spki});
  }
  const start=clock(), spent=new Set(); let last=start, closed=false;
  if (!Number.isFinite(start)) throw Error('Invalid clock');
  function live() { const t=clock(); if (!Number.isFinite(t)||t<last||t-start>=ttl) closed=true; last=t; return !closed; }
  function redeem(token, ciphertextBytes) {
    if (!live() || spent.size>=maxSpent || !safeBytes(ciphertextBytes) || !Buffer.isBuffer(token) || token.length!==TOKEN) return null;
    const e=byKey.get(token.subarray(66,98).toString('hex'));
    if (!e || ciphertextBytes>e.cap || !verifyToken(token,e.spki,c)) return null;
    // Deduplicate the authenticated input, not the randomized PSS signature.
    const digest=sha(token.subarray(0,INPUT)).toString('hex');
    if (spent.has(digest)) return null;
    spent.add(digest);
    // No token, nonce, grant, customer, or object identifier leaves this boundary.
    return Object.freeze({maxCiphertextBytes:e.cap});
  }
  return Object.freeze({redeem,live, challenge:()=>Buffer.from(c), directory:()=>[...byKey.values()].map(e=>({cap:e.cap,spki:Buffer.from(e.spki)}))});
}
