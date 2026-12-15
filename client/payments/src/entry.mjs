// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// "Crypto & Payments" entries inside an encrypted contact card. Short keys keep
// cards small enough for QR codes:
//   {a: asset id, v: address/invoice/text, l: own label,
//    t: XRP destination tag, m/y: custom SPL mint/symbol (known mints become their asset),
//    n: name of an "other" method, r: x402 payment request,
//    q/u: an amount the card's owner asks for (q, a decimal string) in the asset's own
//    unit (u absent) or in a currency (u: "usd", ...), o: a private note to the payer}
// The amount and note are the sender's own words, shown as theirs; a payer still
// confirms any amount (a currency amount is converted only when they pay).
// Every entry is checked when the card is made and again when it is opened.
// Anything unknown or invalid is dropped, never shown.
import {asset, ASSETS} from './registry.mjs';
import {checkAddress, solanaKey, xrpTag} from './validate.mjs';
import {normalizePaymentRequired} from './x402.mjs';
import {toAtomic} from './amount.mjs';
import {FIATS} from './prices.mjs';

export const PAY_LIMITS = {entries: 12, label: 40, other: 200, name: 40, note: 200};
const INVISIBLE = /[\u0000-\u001F\u007F-\u009F­͏؜ᅟᅠ឴឵᠋-᠏​-‏‪-‮⁠-⁯ㅤ﻿ﾠ￰-￸]|\uDB40[\uDC00-\uDDEF]/g;
export function clean(v, max) {
  const s = String(v == null ? '' : v).normalize('NFC').replace(/[\t\n\r]+/g, ' ').replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, max).join('');
}

// Returns {entry} or {error: code}. Codes: asset, empty, invalid, offcurve, notwallet,
// network, tag, mint, symbol, name, x402, request.
export function checkEntry(raw) {
  const r = checkCore(raw); if (!r.entry) return r;
  const e = r.entry, A = asset(e.a);
  const note = clean(raw.o, PAY_LIMITS.note); if (note) e.o = note;
  const q = typeof raw.q === 'string' ? raw.q.trim() : typeof raw.q === 'number' ? String(raw.q) : '';
  if (!q) return r;
  if (A.kind === 'x402') return {error: 'request'};
  const u = typeof raw.u === 'string' && raw.u ? raw.u.toLowerCase() : '';
  if (u) {
    if (!FIATS.includes(u) || !/^\d{1,12}(\.\d{1,2})?$/.test(q) || !/[1-9]/.test(q)) return {error: 'request'};
    e.q = q; e.u = u; return r;
  }
  const d = describe(e);
  if (!d.amountOK) return {error: 'request'};
  const atomic = toAtomic(q, d.decimals); if (!atomic) return {error: 'request'};
  e.q = q; return r;
}
function checkCore(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {error: 'invalid'};
  const A = typeof raw.a === 'string' ? asset(raw.a) : null;
  if (!A) return {error: 'asset'};
  const out = {a: A.id};
  const label = clean(raw.l, PAY_LIMITS.label); if (label) out.l = label;
  if (A.kind === 'other') {
    const n = clean(raw.n, PAY_LIMITS.name), v = clean(raw.v, PAY_LIMITS.other);
    if (!n) return {error: 'name'};
    if (!v) return {error: 'empty'};
    out.n = n; out.v = v; return {entry: out};
  }
  if (A.kind === 'x402') {
    try { out.r = normalizePaymentRequired(raw.r); } catch { return {error: 'x402'}; }
    out.v = out.r.resource.url; return {entry: out};
  }
  if (typeof raw.v !== 'string' || !raw.v.trim()) return {error: 'empty'};
  const r = checkAddress(A.kind, raw.v);
  if (!r) return {error: 'invalid'};
  if (r.error) return {error: r.error};
  out.v = r.value;
  if (A.id === 'xrp') { const t = xrpTag(raw.t); if (t === null) return {error: 'tag'}; if (t) out.t = t; }
  if (A.custom) {
    const m = typeof raw.m === 'string' ? raw.m.trim() : '';
    if (!solanaKey(m) || m === out.v) return {error: 'mint'};
    // AUD-077: a known mint entered as "other token" becomes that asset, with its
    // name, decimals, icon, restrictions and disclaimer. Decided here, locally.
    const known = ASSETS.find(x => x.chain === 'sol' && x.mint === m);
    if (known) { const e = {a: known.id, v: out.v}; if (out.l) e.l = out.l; return checkCore(e); }
    // Unknown tokens: the sender's symbol is shown as theirs; no decimals are kept,
    // so no payment amount is ever built from what the sender said.
    const y = typeof raw.y === 'string' ? raw.y.trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{1,10}$/.test(y)) return {error: 'symbol'};
    out.m = m; out.y = y;
  }
  return {entry: out};
}
export function normalizeEntry(raw) { const r = checkEntry(raw); return r.entry || null; }

export function normalizeList(list) {
  const out = [], seen = new Set();
  for (const raw of Array.isArray(list) ? list.slice(0, PAY_LIMITS.entries * 2) : []) {
    const e = normalizeEntry(raw); if (!e) continue;
    const key = e.a + '\n' + e.v + '\n' + (e.t || '') + '\n' + (e.m || '');
    if (seen.has(key) || out.length >= PAY_LIMITS.entries) continue;
    seen.add(key); out.push(e);
  }
  return out;
}

// Display facts for one entry: symbol, decimals, whether a link can carry an amount.
// amountOK: a payment link may carry an amount only when the asset's decimals come
// from the reviewed registry (never from the sender) and, for tokens, are confirmed.
export function describe(entry) {
  const A = asset(entry.a);
  return {asset: A, symbol: A.custom ? entry.y : A.symbol, decimals: A.custom ? null : A.decimals,
    title: A.kind === 'other' ? entry.n : A.custom ? entry.y + ' (Solana token)' : A.name,
    amountOK: !!A.scheme && A.scheme !== 'lightning' && !A.custom && (A.id === 'sol' || !A.chain || A.chain === 'eth' || A.verified === true)};
}
