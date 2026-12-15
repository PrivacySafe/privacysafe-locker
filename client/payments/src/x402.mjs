// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// x402 V2 payment requests (the PAYMENT-REQUIRED header: base64 JSON, or the same
// JSON as a 402 response body). Locker only stores and shows them inside an
// encrypted contact card. It never pays, signs, sends a PAYMENT-SIGNATURE, or
// contacts the resource. Anything that looks like a signed payment payload is
// refused, so a card can't be used to carry someone's payment authorization.
import {X402_ASSETS} from './registry.mjs';
import {fromAtomic} from './amount.mjs';

export const X402_LIMITS = {input: 16384, json: 12288, accepts: 8, extra: 8, text: 280};
const CAIP2 = /^[-a-z0-9]{3,8}:[-_a-zA-Z0-9]{1,32}$/;
const TOKEN = /^[A-Za-z0-9:._-]{1,128}$/;
const FORBIDDEN = /signature|authorization|payload|private|secret|mnemonic|seed/i;

function text(v, max) {
  if (v == null) return '';
  if (typeof v !== 'string') throw Error('text');
  return v.replace(/[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁠-⁩﻿]/g, '').trim().slice(0, max);
}
function httpsURL(v) {
  if (typeof v !== 'string' || v.length > 500) throw Error('url');
  const u = new URL(v);
  if (u.protocol !== 'https:' || u.username || u.password) throw Error('url');
  return u.href;
}
function scanForbidden(o, depth = 0) {
  if (depth > 6) throw Error('deep');
  if (Array.isArray(o)) return o.forEach(x => scanForbidden(x, depth + 1));
  if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (FORBIDDEN.test(k)) throw Error('signed'); scanForbidden(o[k], depth + 1); }
}

function decodeInput(input) {
  if (typeof input !== 'string') throw Error('input');
  const s = input.trim().replace(/^payment-required:\s*/i, '');
  if (!s || s.length > X402_LIMITS.input) throw Error('size');
  if (s[0] === '{') return s;
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(s)) throw Error('format');
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - b64.length % 4) % 4));
  return new TextDecoder('utf-8', {fatal: true}).decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
}

// Returns {ok: true, value} with only the fields Locker understands, or
// {ok: false, reason} where reason is one of: size, format, version, signed, invalid.
export function parsePaymentRequired(input) {
  let json, data;
  try { json = decodeInput(input); } catch (e) { return {ok: false, reason: e.message === 'size' ? 'size' : 'format'}; }
  if (new TextEncoder().encode(json).length > X402_LIMITS.json) return {ok: false, reason: 'size'};
  try { data = JSON.parse(json); } catch { return {ok: false, reason: 'format'}; }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {ok: false, reason: 'format'};
  try { scanForbidden(data); } catch (e) { return {ok: false, reason: e.message === 'signed' ? 'signed' : 'invalid'}; }
  if ('accepted' in data) return {ok: false, reason: 'signed'};
  if (data.x402Version !== 2) return {ok: false, reason: 'version'};
  try { return {ok: true, value: normalizePaymentRequired(data)}; } catch { return {ok: false, reason: 'invalid'}; }
}

export function normalizePaymentRequired(data) {
  const r = data.resource;
  if (!r || typeof r !== 'object') throw Error('resource');
  const out = {x402Version: 2, resource: {url: httpsURL(r.url)}, accepts: []};
  const desc = text(r.description, X402_LIMITS.text), mime = text(r.mimeType, 100);
  if (desc) out.resource.description = desc;
  if (mime) { if (!/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(mime)) throw Error('mime'); out.resource.mimeType = mime; }
  if (data.error != null) { const e = text(data.error, 200); if (e) out.error = e; }
  if (!Array.isArray(data.accepts) || !data.accepts.length || data.accepts.length > X402_LIMITS.accepts) throw Error('accepts');
  for (const a of data.accepts) {
    if (!a || typeof a !== 'object') throw Error('accept');
    if (typeof a.scheme !== 'string' || !/^[a-z0-9-]{1,32}$/.test(a.scheme)) throw Error('scheme');
    if (typeof a.network !== 'string' || !CAIP2.test(a.network)) throw Error('network');
    if (typeof a.amount !== 'string' || !/^(0|[1-9]\d{0,77})$/.test(a.amount)) throw Error('amount');
    if (typeof a.asset !== 'string' || !TOKEN.test(a.asset)) throw Error('asset');
    if (typeof a.payTo !== 'string' || !TOKEN.test(a.payTo)) throw Error('payTo');
    if (!Number.isInteger(a.maxTimeoutSeconds) || a.maxTimeoutSeconds < 1 || a.maxTimeoutSeconds > 86400) throw Error('timeout');
    const o = {scheme: a.scheme, network: a.network, amount: a.amount, asset: a.asset, payTo: a.payTo, maxTimeoutSeconds: a.maxTimeoutSeconds};
    if (a.extra && typeof a.extra === 'object' && !Array.isArray(a.extra)) {
      const extra = {};
      for (const k of Object.keys(a.extra).slice(0, X402_LIMITS.extra)) {
        const v = a.extra[k];
        if (!/^[A-Za-z0-9_]{1,32}$/.test(k)) continue;
        if (typeof v === 'string') extra[k] = text(v, 100); else if (typeof v === 'number' && Number.isFinite(v)) extra[k] = v;
      }
      if (Object.keys(extra).length) o.extra = extra;
    }
    out.accepts.push(o);
  }
  return out;
}

// Human-readable summary of each option ("0.01 USDC on Base"), for known assets only.
export function describeAccept(a) {
  const k = X402_ASSETS[a.network + '|' + a.asset];
  return k ? {amount: fromAtomic(BigInt(a.amount), k.decimals), symbol: k.symbol, network: k.network, known: true}
    : {amount: a.amount, symbol: 'atomic units', network: a.network, known: false};
}

export function exportJSON(pr) { return JSON.stringify(normalizePaymentRequired(pr), null, 2); }
export function exportBase64(pr) {
  const bytes = new TextEncoder().encode(JSON.stringify(normalizePaymentRequired(pr)));
  let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}
