// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Payment links, built from a fixed template per network plus checked values.
// Nothing here opens a link or contacts a network: the link goes into a QR code
// or the recipient's own wallet app.
//   bip21     bitcoin:, litecoin:, dogecoin:, bitcoincash: (BIP 21; amount in whole coins)
//   monero    monero:<address>?tx_amount=
//   zcash     zcash:<address>?amount= (ZIP 321)
//   eip681    ethereum:<address>@1?value=<wei>, or a token transfer (EIP-681)
//   solana    Solana Pay transfer request (amount in whole units, spl-token for tokens)
//   cardano   web+cardano:<address>?amount= (CIP-13)
//   lightning lightning:<invoice or address>
import {asset} from './registry.mjs';
import {toAtomic, fromAtomic} from './amount.mjs';

const BIP21 = {btc: 'bitcoin', ltc: 'litecoin', doge: 'dogecoin', bch: null};
const q = v => encodeURIComponent(v).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
function query(pairs) { const p = pairs.filter(x => x[1] !== undefined && x[1] !== null && x[1] !== ''); return p.length ? '?' + p.map(x => x[0] + '=' + q(x[1])).join('&') : ''; }

// entry: a normalized card entry ({a, v, ...}). amount: a decimal string in whole
// units, already checked by the caller against the asset's decimals, or ''.
// label/message: short texts the wallet shows (Solana Pay, BIP 21).
// Returns {uri} or {uri: null, reason}.
export function paymentURI(entry, {amount = '', label = '', message = ''} = {}) {
  const A = asset(entry.a); if (!A || !A.scheme) return {uri: null, reason: 'copy-only'};
  if (amount && A.custom) return {uri: null, reason: 'unverified'};   // never from sender-stated decimals
  if (amount && toAtomic(amount, A.id === 'lightning' ? 8 : A.decimals) === null) return {uri: null, reason: 'amount'};
  const lab = label ? String(label).slice(0, 60) : '', msg = message ? String(message).slice(0, 120) : '';
  switch (A.scheme) {
    case 'bip21': {
      const v = entry.v;
      const head = A.id === 'bch' ? v : BIP21[A.id] + ':' + v;
      return {uri: head + query([['amount', amount], ['label', lab], ['message', msg]])};
    }
    case 'monero':
      return {uri: 'monero:' + entry.v + query([['tx_amount', amount], ['recipient_name', lab], ['tx_description', msg]])};
    case 'zcash':
      return {uri: 'zcash:' + entry.v + query([['amount', amount], ['label', lab], ['message', A.id === 'zec' ? msg : '']])};
    case 'cardano':
      return {uri: 'web+cardano:' + entry.v + query([['amount', amount]])};
    case 'lightning':
      // An invoice already fixes its own amount; an address can't carry one here.
      return {uri: 'lightning:' + entry.v};
    case 'eip681': {
      if (!A.mint) return {uri: 'ethereum:' + entry.v + '@' + A.chainId + (amount ? '?value=' + toAtomic(amount, A.decimals).toString() : '')};
      return {uri: 'ethereum:' + A.mint + '@' + A.chainId + '/transfer?address=' + entry.v + (amount ? '&uint256=' + toAtomic(amount, A.decimals).toString() : '')};
    }
    case 'solana': {
      const mint = A.custom ? entry.m : A.mint;
      if (A.id !== 'sol') {
        if (!mint) return {uri: null, reason: 'mint'};
        if (!A.verified && amount) return {uri: null, reason: 'unverified'};
      }
      return {uri: 'solana:' + entry.v + query([['amount', amount], ['spl-token', A.id === 'sol' ? '' : mint], ['label', lab], ['message', msg]])};
    }
  }
  return {uri: null, reason: 'copy-only'};
}

// Parses a Solana Pay transfer URL back into its parts (used by the tests and by
// the "check this link" step before a QR code is shown).
export function parseSolanaPay(uri) {
  const m = /^solana:([1-9A-HJ-NP-Za-km-z]{32,44})(?:\?(.*))?$/.exec(uri); if (!m) return null;
  const out = {recipient: m[1], amount: null, splToken: null, label: null, message: null, memo: null, reference: []};
  for (const part of (m[2] || '').split('&').filter(Boolean)) {
    const [k, v = ''] = part.split('='), val = decodeURIComponent(v);
    if (k === 'reference') { out.reference.push(val); continue; }
    const key = k === 'spl-token' ? 'splToken' : k;
    if (!(key in out) || out[key] !== null) return null;
    out[key] = val;
  }
  if (out.amount !== null && !/^(0|[1-9]\d*)(\.\d+)?$/.test(out.amount)) return null;
  return out;
}

export {fromAtomic};
