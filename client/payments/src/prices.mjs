// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The public market-price file (/public-data/market-prices.json), written by the
// separate market-data service (tools/market-data) and read by every client. One
// schema, checked on both sides:
//   {"v": 1, "source": "CoinGecko" (or "PriceDB"), "generated": <unix seconds, retrieval>,
//    "interval": 60, "batch": 60 (seconds between new prices from the source, as fetched),
//    "fiats": ["usd", ...],
//    "assets": {"<registry id>": {
//       "p":  {"usd": "98765.43", ...}    exact decimal strings as the source sent them
//       "t":  <unix seconds>: the source's update time, or with "tk": "r" only the
//             time it was retrieved (no source time exists); such prices are shown
//             with that label and are never used to work out a payment amount
//       "c1", "c24": percent changes (numbers); "c1s": "pool" when from the top pool;
//       "c6": percent, always with its scope "c6s": "pool" | "local" (calculated here)
//       "mc": market cap in USD (never FDV), "liq": aggregate token liquidity in USD
//       "lt": last trade, unix seconds
//       "info": {"mintAuth": bool, "freezeAuth": bool, "top10": percent}   public token properties
//    }}}
// Pages fetch it from their own server, never from the price source. Missing values
// are absent, never zero. With "PriceDB", currencies other than USD are converted
// from the USD price with the source's exchange rates.
import {ASSETS} from './registry.mjs';

export const FIATS = ['usd', 'eur', 'gbp', 'aud', 'cad'];
export const SOURCES = ['CoinGecko', 'PriceDB'];
export const MAX_BYTES = 65536;
// Freshness of a price used for a payment amount: current up to 2 minutes, then marked
// stale (still used); after 5 minutes no amount is worked out from it. A source time after the
// file's retrieval time, or more than a minute ahead of this device's clock, is refused.
export const STALE_SECONDS = 120, REFUSE_SECONDS = 300, FUTURE_SECONDS = 60;
// The alternative source publishes in batches about every 10 minutes, so its prices are
// usually several minutes old: they are used up to 12 minutes.
export const LIMITS = Object.freeze({CoinGecko: {stale: STALE_SECONDS, refuse: REFUSE_SECONDS}, PriceDB: {stale: STALE_SECONDS, refuse: 720}});
const IDS = new Set(ASSETS.map(a => a.id));
const DECIMAL = /^(0|[1-9]\d{0,15})(\.\d{1,30})?$/;
const num = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null;
const time = v => num(v, 1.6e9, 4e9);
const bool = v => typeof v === 'boolean' ? v : null;

export function readPrices(input) {
  let d = input;
  if (typeof input === 'string') { if (input.length > MAX_BYTES) return null; try { d = JSON.parse(input); } catch { return null; } }
  if (!d || typeof d !== 'object' || d.v !== 1 || !SOURCES.includes(d.source)) return null;
  const generated = time(d.generated); if (!generated) return null;
  const fiats = Array.isArray(d.fiats) ? FIATS.filter(f => d.fiats.includes(f)) : [];
  const out = {v: 1, source: d.source, generated, interval: num(d.interval, 10, 86400) || null, fiats, assets: {}};
  const batch = num(d.batch, 10, 86400); if (batch) out.batch = batch;
  if (!d.assets || typeof d.assets !== 'object') return null;
  for (const id of Object.keys(d.assets)) {
    if (!IDS.has(id)) continue;
    const a = d.assets[id]; if (!a || typeof a !== 'object' || !a.p || typeof a.p !== 'object') continue;
    const p = {};
    for (const f of fiats) if (typeof a.p[f] === 'string' && DECIMAL.test(a.p[f]) && !/^0(\.0*)?$/.test(a.p[f])) p[f] = a.p[f];
    const t = time(a.t); if (!t || t > generated + 5 || !Object.keys(p).length) continue;
    const o = {p, t};
    if (a.tk === 'r') o.tk = 'r';
    for (const k of ['c1', 'c6', 'c24']) { const v = num(a[k], -100, 1e7); if (v !== null) o[k] = v; }
    if (o.c6 !== undefined) { if (a.c6s === 'pool' || a.c6s === 'local') o.c6s = a.c6s; else delete o.c6; }
    if (o.c1 !== undefined && a.c1s === 'pool') o.c1s = 'pool';
    for (const k of ['mc', 'liq']) { const v = num(a[k], 0, 1e16); if (v !== null) o[k] = v; }
    const lt = time(a.lt); if (lt) o.lt = lt;
    if (a.info && typeof a.info === 'object') {
      const info = {}, m = bool(a.info.mintAuth), f = bool(a.info.freezeAuth), h = num(a.info.top10, 0, 100);
      if (m !== null) info.mintAuth = m; if (f !== null) info.freezeAuth = f; if (h !== null) info.top10 = h;
      if (Object.keys(info).length) o.info = info;
    }
    out.assets[id] = o;
  }
  return out;
}

// For payment amounts: {price (decimal string), t, age, stale} or
// {error: 'none' | 'old' | 'future' | 'retrieval'}.
export function priceOf(prices, id, fiat, now = Date.now() / 1000) {
  const a = prices && prices.assets[id]; if (!a || !a.p[fiat]) return {error: 'none'};
  if (a.tk === 'r') return {error: 'retrieval', t: a.t};
  if (a.t > now + FUTURE_SECONDS) return {error: 'future', t: a.t};
  const age = Math.max(0, now - a.t), lim = LIMITS[prices.source] || LIMITS.CoinGecko;
  if (age > lim.refuse) return {error: 'old', t: a.t};
  return {price: a.p[fiat], t: a.t, age, stale: age > lim.stale};
}
