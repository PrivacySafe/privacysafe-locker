// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// A small CoinGecko REST client for the market-data service only.
// - One fixed origin and an allowlist of paths. No redirects. TLS verification on.
// - The key goes only in the x-cg-pro-api-key header, never a query string, and
//   never into an error, log line or exception message.
// - Every response is size-limited and parsed with exact number text kept, so a
//   price like 0.00001171 is never rounded through floating point.
// - Requests carry no cookies, referrer, user agent detail or anything about
//   Locker users; they are the same every time for a given endpoint.

import {ASSETS} from '../../client/payments/src/registry.mjs';
import {FIATS} from '../../client/payments/src/prices.mjs';

export const ORIGIN = 'https://pro-api.coingecko.com';
export const BASE = ORIGIN + '/api/v3';
export const MAX_RESPONSE = 1 << 20;      // 1 MiB; our fixed dataset is a few KB
export const TIMEOUT_MS = 15000;

// The fixed public catalog, from the reviewed registry only. Nothing a user does,
// enters or opens can add to it: there is no way to ask for another coin, mint,
// address, wallet or parameter. No wallet or address endpoints exist here.
export const COIN_IDS = Object.freeze([...new Set(ASSETS.filter(a => a.cg).map(a => a.cg))]);
export const SOL_MINTS = Object.freeze(ASSETS.filter(a => a.chain === 'sol' && a.mint && !a.cg).map(a => a.mint));
const INFO_MINTS = new Set(ASSETS.filter(a => a.chain === 'sol' && a.mint).map(a => a.mint));
const DETAIL_IDS = new Set(COIN_IDS);

// Typed request builders: each returns one fixed {path, params}. The updater uses the
// first five; verify-live.mjs (owner, by hand) also uses coinDetail.
export const REQUESTS = Object.freeze({
  simplePrice: () => ({path: '/simple/price', params: {ids: COIN_IDS.join(','), vs_currencies: FIATS.join(','),
    include_market_cap: 'true', include_24hr_change: 'true', include_last_updated_at: 'true', precision: 'full'}}),
  tokenPrice: () => ({path: '/onchain/simple/networks/solana/token_price/' + SOL_MINTS.join(','),
    params: {include_market_cap: 'true', mcap_fdv_fallback: 'false', include_24hr_price_change: 'true', include_total_reserve_in_usd: 'true'}}),
  markets: () => ({path: '/coins/markets', params: {vs_currency: 'usd', ids: COIN_IDS.join(','), price_change_percentage: '1h', per_page: '50', page: '1', precision: 'full'}}),
  topPools: () => ({path: '/onchain/networks/solana/tokens/multi/' + SOL_MINTS.join(','), params: {include: 'top_pools', include_composition: 'false', include_inactive_source: 'false'}}),
  tokenInfo: mint => { if (!INFO_MINTS.has(mint)) throw new UpstreamError('not-in-catalog'); return {path: '/onchain/networks/solana/tokens/' + mint + '/info', params: {}}; },
  key: () => ({path: '/key', params: {}}),
  coinDetail: id => { if (!DETAIL_IDS.has(id)) throw new UpstreamError('not-in-catalog');
    return {path: '/coins/' + id, params: {localization: 'false', tickers: 'false', market_data: 'false', community_data: 'false', developer_data: 'false'}}; }
});

// Errors carry only a class and an HTTP status, never upstream text or headers.
export class UpstreamError extends Error {
  constructor(kind, status = 0) { super('CoinGecko ' + kind + (status ? ' (' + status + ')' : '')); this.kind = kind; this.status = status; }
}
function classify(status) {
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 429) return 'rate-limited';
  if (status >= 500) return 'unavailable';
  return 'rejected';
}

// JSON.parse that keeps each number's source text: {"p": 0.00001171} -> {"p": {n: "0.00001171"}}.
export function parseExact(text) {
  return JSON.parse(text, function (k, v, ctx) { return typeof v === 'number' && ctx && typeof ctx.source === 'string' ? {n: ctx.source} : v; });
}

// transport: 'subscription' (real requests with a key), 'mock' (fixture function),
// 'disabled' or 'x402' (both refuse; x402 has a zero budget and never pays).
export function createClient({transport = 'disabled', key = null, fetchImpl = globalThis.fetch, mock = null} = {}) {
  if (transport === 'subscription' && (typeof key !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/.test(key))) throw new UpstreamError('credential-missing');
  // request('simplePrice'), request('tokenInfo', mint), ...: only the typed catalog.
  async function request(name, arg) {
    const build = Object.hasOwn(REQUESTS, name) ? REQUESTS[name] : null;
    if (!build) throw new UpstreamError('not-in-catalog');
    const {path, params} = build(arg);
    const qs = new URLSearchParams(Object.entries(params));
    const url = BASE + path + (qs.size ? '?' + qs.toString() : '');
    if (transport === 'mock') {
      const text = await mock(path, Object.fromEntries(qs), url);
      if (typeof text !== 'string' || text.length > MAX_RESPONSE) throw new UpstreamError('too-large');
      return parseExact(text);
    }
    if (transport === 'x402') throw new UpstreamError('x402-disabled');
    if (transport !== 'subscription') throw new UpstreamError('disabled');
    let res;
    try {
      res = await fetchImpl(url, {method: 'GET', redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
        headers: {'accept': 'application/json', 'x-cg-pro-api-key': key, 'user-agent': 'PrivacySafe-Locker-market-data'}, signal: AbortSignal.timeout(TIMEOUT_MS)});
    } catch { throw new UpstreamError('network'); }
    if (res.status !== 200) { try { await res.body?.cancel(); } catch {} throw new UpstreamError(classify(res.status), res.status); }
    const type = res.headers.get('content-type') || '';
    if (!/^application\/json\b/i.test(type)) throw new UpstreamError('not-json');
    const reader = res.body.getReader(); const chunks = []; let size = 0;
    for (;;) {
      const {done, value} = await reader.read(); if (done) break;
      size += value.length;
      if (size > MAX_RESPONSE) { try { await reader.cancel(); } catch {} throw new UpstreamError('too-large'); }
      chunks.push(value);
    }
    try { return parseExact(Buffer.concat(chunks).toString('utf8')); } catch { throw new UpstreamError('bad-json'); }
  }
  return Object.freeze({request, transport});
}
