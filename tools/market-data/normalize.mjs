// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Upstream responses -> the public market file (schema in
// client/payments/src/prices.mjs). Only allowlisted fields are copied. Prices stay
// exact decimal strings. Missing values stay missing, never zero. FDV is never used
// as market cap.
import {ASSETS} from '../../client/payments/src/registry.mjs';
import {FIATS} from '../../client/payments/src/prices.mjs';

export {FIATS};
// The fixed public catalog: the same every run, whatever anyone does in Locker.
import {COIN_IDS, SOL_MINTS} from './coingecko.mjs';
export {COIN_IDS, SOL_MINTS};
const BY_CG = id => ASSETS.filter(a => a.cg === id).map(a => a.id);
const BY_MINT = m => ASSETS.filter(a => a.mint === m).map(a => a.id);

// Exact decimal text from a number's source ("1.171e-5" -> "0.00001171").
export function decimalText(src) {
  const s = typeof src === 'object' && src ? src.n : src;
  if (typeof s !== 'string') return null;
  // AUD-080: bound the text and the exponent before building any string.
  if (s.length > 64) return null;
  const m = /^(\d{1,40})(?:\.(\d{1,40}))?(?:[eE]([+-]?\d{1,3}))?$/.exec(s.trim());
  if (!m) return null;
  const exp = Number(m[3] || 0);
  if (exp > 16 || exp < -40) return null;
  let digits = m[1] + (m[2] || ''), point = m[1].length + exp;
  if (point <= 0) { digits = '0'.repeat(1 - point) + digits; point = 1; }
  if (point > digits.length) digits = digits + '0'.repeat(point - digits.length);
  let int = digits.slice(0, point).replace(/^0+(?=\d)/, ''), frac = digits.slice(point).replace(/0+$/, '');
  if (int.length > 16 || frac.length > 30) frac = frac.slice(0, 30);
  if (int.length > 16) return null;
  const out = int + (frac ? '.' + frac : '');
  return /^0(\.0*)?$/.test(out) ? null : out;
}
export function number(src, min = -1e16, max = 1e16) {
  const t = typeof src === 'object' && src ? src.n : src;
  if (t === null || t === undefined || t === '') return null;
  const v = Number(t);
  return Number.isFinite(v) && v >= min && v <= max ? v : null;
}
const round = (v, d = 2) => v === null ? null : Math.round(v * 10 ** d) / 10 ** d;

// /simple/price -> {assetId: {p, t, c24, mc}}
export function fromSimplePrice(body) {
  const out = {};
  if (!body || typeof body !== 'object') return out;
  for (const id of COIN_IDS) {
    const r = body[id]; if (!r || typeof r !== 'object') continue;
    const p = {};
    for (const f of FIATS) { const d = decimalText(r[f]); if (d) p[f] = d; }
    const t = number(r.last_updated_at, 1.6e9, 4e9);
    if (!Object.keys(p).length || !t) continue;
    const e = {p, t};
    const c24 = round(number(r.usd_24h_change, -100, 1e7)); if (c24 !== null) e.c24 = c24;
    const mc = number(r.usd_market_cap, 1, 1e16); if (mc !== null) e.mc = Math.round(mc);
    for (const a of BY_CG(id)) out[a] = {...e, p: {...p}};
  }
  return out;
}

// /coins/markets (price_change_percentage=1h) -> {assetId: {c1}}
export function fromMarkets(body) {
  const out = {};
  if (!Array.isArray(body)) return out;
  for (const r of body.slice(0, 50)) {
    if (!r || typeof r.id !== 'string' || !COIN_IDS.includes(r.id)) continue;
    const c1 = round(number(r.price_change_percentage_1h_in_currency, -100, 1e7));
    if (c1 !== null) for (const a of BY_CG(r.id)) out[a] = {c1};
  }
  return out;
}

// /onchain/simple/networks/solana/token_price/{mints} -> {assetId: {p: {usd}, t, c24, mc, liq, lt}}
export function fromTokenPrice(body, retrievedAt) {
  const out = {}, at = body && body.data && body.data.attributes;
  if (!at || typeof at !== 'object') return out;
  for (const mint of SOL_MINTS) {
    const usd = decimalText(at.token_prices && at.token_prices[mint]); if (!usd) continue;
    const lt = number(at.last_trade_timestamp && at.last_trade_timestamp[mint], 1.6e9, 4e9);
    // No source update time on this endpoint: the retrieval time is used, and the file says so.
    const e = {p: {usd}, t: retrievedAt, tk: 'r'};
    const c24 = round(number(at.h24_price_change_percentage && at.h24_price_change_percentage[mint], -100, 1e7)); if (c24 !== null) e.c24 = c24;
    const mc = number(at.market_cap_usd && at.market_cap_usd[mint], 1, 1e16); if (mc !== null) e.mc = Math.round(mc);
    const liq = number(at.total_reserve_in_usd && at.total_reserve_in_usd[mint], 0, 1e16); if (liq !== null) e.liq = Math.round(liq);
    if (lt) e.lt = lt;
    for (const a of BY_MINT(mint)) out[a] = e;
  }
  return out;
}

// /onchain/networks/solana/tokens/multi/{mints}?include=top_pools -> {assetId: {c1, c6, c1s, c6s}}
// Deterministic pool policy: the token's first listed top pool, only when the token
// is that pool's base token (otherwise its changes describe the other side).
export function fromTopPools(body) {
  const out = {};
  const tokens = body && Array.isArray(body.data) ? body.data : [], pools = body && Array.isArray(body.included) ? body.included : [];
  for (const t of tokens.slice(0, 20)) {
    const mint = t && t.attributes && t.attributes.address; if (!SOL_MINTS.includes(mint)) continue;
    const first = t.relationships && t.relationships.top_pools && t.relationships.top_pools.data && t.relationships.top_pools.data[0];
    const pool = first && pools.find(p => p && p.type === 'pool' && p.id === first.id);
    const base = pool && pool.relationships && pool.relationships.base_token && pool.relationships.base_token.data && pool.relationships.base_token.data.id;
    if (!pool || base !== 'solana_' + mint) continue;
    const ch = pool.attributes && pool.attributes.price_change_percentage || {};
    const e = {}, c1 = round(number(ch.h1, -100, 1e7)), c6 = round(number(ch.h6, -100, 1e7));
    if (c1 !== null) { e.c1 = c1; e.c1s = 'pool'; }
    if (c6 !== null) { e.c6 = c6; e.c6s = 'pool'; }
    for (const a of BY_MINT(mint)) out[a] = e;
  }
  return out;
}

// /onchain/networks/solana/tokens/{mint}/info -> {mintAuth, freezeAuth, top10, decimals}
// Strict allowlist: no images, links, descriptions, developer addresses or scores.
export function fromTokenInfo(body) {
  const at = body && body.data && body.data.attributes; if (!at) return null;
  const yn = v => v === 'no' ? false : v === 'yes' ? true : null;
  const info = {}, m = yn(at.mint_authority), f = yn(at.freeze_authority);
  const top10 = round(number(at.holders && at.holders.distribution_percentage && at.holders.distribution_percentage.top_10, 0, 100), 1);
  if (m !== null) info.mintAuth = m; if (f !== null) info.freezeAuth = f; if (top10 !== null) info.top10 = top10;
  const decimals = Number.isInteger(number(at.decimals, 0, 30)) ? number(at.decimals, 0, 30) : null;
  return {info, decimals, address: typeof at.address === 'string' ? at.address : null};
}

// A 6-hour change from our own bounded history of USD prices, only when there's an
// observation close enough to six hours ago. Labeled "local".
export function localChange6h(history, nowPrice, now) {
  if (!Array.isArray(history) || !nowPrice) return null;
  const target = now - 6 * 3600;
  let best = null;
  for (const [t, p] of history) if (Math.abs(t - target) <= 600 && (!best || Math.abs(t - target) < Math.abs(best[0] - target))) best = [t, p];
  if (!best) return null;
  const a = Number(best[1]), b = Number(nowPrice);
  return a > 0 && b > 0 ? round((b / a - 1) * 100) : null;
}

// Exact decimal product of two decimal strings, rounded half up to `sig` significant
// digits (no floating point): mulDecimal("361.78", "0.927227") -> "335.45218406".
export function mulDecimal(a, b, sig = 12) {
  const parse = s => { const m = /^(\d+)(?:\.(\d+))?$/.exec(s || ''); return m ? [BigInt(m[1] + (m[2] || '')), (m[2] || '').length] : null; };
  const x = parse(a), y = parse(b); if (!x || !y) return null;
  let n = x[0] * y[0], scale = x[1] + y[1];
  if (n === 0n) return null;
  const drop = n.toString().length - sig;
  if (drop > 0 && drop <= scale) { const d = 10n ** BigInt(drop); n = (n + d / 2n) / d; scale -= drop; }
  let s = n.toString().padStart(scale + 1, '0');
  s = scale ? s.slice(0, -scale) + '.' + s.slice(-scale) : s;
  return decimalText(s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s);
}

// The alternative price API (pricedb.mjs) -> {assetId: {p, t}}. US dollar prices as the
// source sent them; other currencies converted from them with the source's own exchange
// rates (exact decimal arithmetic). `t` is the dollar price's source time. Exchange rates
// older than `fxMaxAge` seconds are not used, so those currencies are simply missing.
export function fromPriceDb(usd, fx, now, {coins, fxMaxAge = 7200} = {}) {
  const out = {};
  for (const [cg, r] of Object.entries(usd || {})) {
    if (coins && !Object.hasOwn(coins, cg)) continue;
    const p = {}, u = r && decimalText(r.n);
    if (!u || !Number.isInteger(r.t) || r.t < 1.6e9 || r.t > now + 60) continue;
    p.usd = u;
    for (const f of FIATS) {
      if (f === 'usd') continue;
      const x = fx && fx[f];
      if (!x || !Number.isInteger(x.t) || x.t > now + 60 || now - x.t > fxMaxAge) continue;
      const v = mulDecimal(u, decimalText(x.n)); if (v) p[f] = v;
    }
    for (const a of BY_CG(cg)) out[a] = {p: {...p}, t: Math.min(r.t, now)};
  }
  return out;
}
