// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Experimental upstream-library integration; no raw RSA or home-grown blinding.
import {createHash,randomBytes} from 'node:crypto';
import {modulus,classes,previousClass,createRedemption,checkRequest,MAX_SPENT,TTL,DEFAULT_CLASSES_PER_DOUBLING} from './policy.mjs';
const sha = b=>createHash('sha256').update(b).digest();
// 4096-bit keys take about half a second each (D59), so the next epoch's keys are made in the
// background during the current epoch and the epoch changes over without a pause. They live
// only in this process's memory; the next epoch's clock starts only when it begins.
export const MODULUS_BITS=4096;
const pool=[]; let filling=null;
const newPair=p=>p.Issuer.generateKey(p.BlindRSAMode.PSS,{modulusLength:MODULUS_BITS,publicExponent:new Uint8Array([1,0,1])});
export function prefill(count){
  if(filling||pool.length>=count) return filling||Promise.resolve();
  filling=(async()=>{const {publicVerif:p}=await import('./vendor/privacypass-ts-0.9.0/lib/src/index.js');while(pool.length<count)pool.push(await newPair(p));})()
    .catch(()=>{}).finally(()=>{filling=null;});
  return filling;
}
export async function createIssuer({ceiling,perDoubling=DEFAULT_CLASSES_PER_DOUBLING,issuer,origin,authorizeDebit,clock,ttl,maxSpent,prepareNext=false}) {
  if (typeof authorizeDebit !== 'function') throw Error('Missing authorization boundary');
  const {publicVerif:p}=await import('./vendor/privacypass-ts-0.9.0/lib/src/index.js');
  const keys=new Map(), low=new Set(), entries=[];
  const list=classes(ceiling,perDoubling);
  for (const cap of list) {
    let pair, spki, id;
    for(let i=0;i<32;i++) {
      pair=pool.shift()||await newPair(p);
      spki=Buffer.from(await p.getPublicKeyBytes(pair.publicKey)); id=sha(spki);
      if(!low.has(id[31])) break;
      pair=null;
    }
    if(!pair) throw Error('Could not allocate unique key ID');
    const n=modulus(spki);
    low.add(id[31]); entries.push({cap,spki}); keys.set(cap,{spki, n, signer:new p.Issuer(p.BlindRSAMode.PSS,issuer,pair.privateKey,pair.publicKey)});
  }
  const redemption=createRedemption({entries,issuer,origin,context:randomBytes(32),clock,ttl,maxSpent});
  // Key IDs must differ in their last byte, so some keys are discarded: make a few spare.
  if(prepareNext) void prefill(list.length+48);
  // The callback MUST authenticate and durably debit the full class and one upload
  // atomically before returning true. No refunds from anonymous redemption.
  // Bound concurrent signing; reject overload without creating more work.
  let inflight=0, issued=0; const issuanceLimit=maxSpent===undefined?MAX_SPENT:maxSpent;
  async function issue(session,cap,request) {
    const e=keys.get(cap);
    if(!redemption.live()||!e||!checkRequest(request,e.spki)||inflight>=8||issued+inflight>=issuanceLimit) return null;
    const bytes=Buffer.from(request);
    // Full-length but invalid blinded values are refused before any debit:
    // RFC 9474 requires 0 <= m < n; 0, 1 and n-1 are refused as degenerate.
    const m=BigInt('0x'+bytes.subarray(3).toString('hex'));
    if(m<=1n||m>=e.n-1n) return null;
    inflight++;
    try {
      const parsed=p.TokenRequest.deserialize(p.BLIND_RSA,new Uint8Array(bytes));
      if(authorizeDebit(session,cap,previousClass(list,cap))!==true) return null;
      issued++; // failures consume the issuance slot, never reclaim it
      const response=Buffer.from((await e.signer.issue(parsed)).serialize());
      if(response.length!==512||!redemption.live()) return null;
      return response;
    } finally { inflight--; }
  }
  // In a real split deployment export only the public epoch to the upload service.
  if(typeof authorizeDebit.close==='function')setTimeout(()=>authorizeDebit.close(),ttl??TTL).unref();
  return Object.freeze({issue,redemption,classes:()=>list.slice()});
}
