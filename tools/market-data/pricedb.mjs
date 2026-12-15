// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Client for an alternative public price API (MD_SOURCE=pricedb), for the
// market-data service only. The operator supplies the base URL (MD_PRICEDB_URL);
// nothing is built in. The API answers GET /v3/rates?base=crypto.BTC&quote=fiat.USD
// with {"results": {"<unix seconds>": <price>}} and needs no key.
// - A fixed catalog: one request per coin in US dollars, plus the dollar's exchange
//   rate to each other currency. Nothing a Locker user does can add to it.
// - An .onion base URL is reached only through Tor's SOCKS port (MD_TOR_SOCKS,
//   127.0.0.1:9050 by default); with MD_TOR_SOCKS set, every request goes through Tor.
//   Plain http is accepted only for .onion addresses. No redirects; TLS verification on.
// - If the base URL isn't working, an https fallback (MD_PRICEDB_FALLBACK_URL) is used,
//   still through Tor; leaving Tor (MD_PRICEDB_DIRECT=yes) is a separate, explicit choice.
// - Each cycle's requests share one kept-alive connection, so a full cycle is quick.
// - Requests carry no cookies, referrer or anything about Locker users, and the same
//   headers every time. Responses are size-limited and keep each number's exact text.

import net from 'node:net';
import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import {FIATS} from '../../client/payments/src/prices.mjs';
import {parseExact, MAX_RESPONSE, TIMEOUT_MS} from './coingecko.mjs';

// Errors carry only a class and an HTTP status, never upstream text, headers or the URL.
export class UpstreamError extends Error {
  constructor(kind, status = 0) { super('Price source ' + kind + (status ? ' (' + status + ')' : '')); this.kind = kind; this.status = status; }
}

// The reviewed catalog: registry coin id -> the API's currency code. A registry coin
// without an entry here simply has no price from this source.
export const COINS = Object.freeze({
  'bitcoin': 'BTC', 'bitcoin-cash': 'BCH', 'monero': 'XMR', 'zcash': 'ZEC', 'litecoin': 'LTC', 'dogecoin': 'DOGE',
  'ethereum': 'ETH', 'solana': 'SOL', 'cardano': 'ADA', 'ripple': 'XRP', 'usd-coin': 'USDC', 'tether': 'USDT',
  'novatti-australian-digital-dollar': 'AUDD'
});
export const FX = Object.freeze(FIATS.filter(f => f !== 'usd'));
export const PATH = '/v3/rates';
const HEADERS = Object.freeze({'accept': 'application/json', 'user-agent': 'PrivacySafe-Locker-market-data'});

export const REQUESTS = Object.freeze({
  price: id => { if (!Object.hasOwn(COINS, id)) throw new UpstreamError('not-in-catalog'); return {base: 'crypto.' + COINS[id], quote: 'fiat.USD'}; },
  fx: f => { if (!FX.includes(f)) throw new UpstreamError('not-in-catalog'); return {base: 'fiat.USD', quote: 'fiat.' + f.toUpperCase()}; }
});

const ONION = /^[a-z2-7]{56}\.onion$/;
// Accepts https://host[:port] or http://<v3>.onion[:port], no path, query or credentials.
export function parseBase(text) {
  let u; try { u = new URL(String(text || '')); } catch { throw Error('MD_PRICEDB_URL must be a URL like https://prices.example or http://<address>.onion'); }
  if (u.username || u.password || u.search || u.hash || (u.pathname && u.pathname !== '/')) throw Error('MD_PRICEDB_URL must be only a scheme and host');
  const onion = ONION.test(u.hostname);
  if (u.protocol === 'http:' && !onion) throw Error('MD_PRICEDB_URL: plain http is allowed only for .onion addresses');
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw Error('MD_PRICEDB_URL must use https (or http for .onion)');
  return {protocol: u.protocol, host: u.hostname, port: Number(u.port) || (u.protocol === 'https:' ? 443 : 80), onion, origin: u.origin};
}
export function parseSocks(text) {
  const m = /^(127\.0\.0\.1|localhost|\[::1\]):(\d{1,5})$/.exec(String(text || ''));
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 65535) throw Error('MD_TOR_SOCKS must be a local address and port, like 127.0.0.1:9050');
  return {host: m[1] === '[::1]' ? '::1' : m[1], port: Number(m[2])};
}

// SOCKS5 CONNECT by host name (Tor resolves it; no local DNS lookup), no authentication.
export function socksConnect(socks, host, port, timeout = TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const s = net.connect(socks.port, socks.host);
    let buf = Buffer.alloc(0), step = 0, done = false;
    const fail = kind => { if (done) return; done = true; s.destroy(); reject(new UpstreamError(kind)); };
    s.setTimeout(timeout, () => fail('network'));
    s.on('error', () => fail('network'));
    s.on('connect', () => s.write(Buffer.from([5, 1, 0])));
    s.on('data', chunk => {
      buf = Buffer.concat([buf, chunk]);
      if (step === 0) {
        if (buf.length < 2) return;
        if (buf[0] !== 5 || buf[1] !== 0) return fail('tor-refused');
        buf = buf.subarray(2); step = 1;
        const name = Buffer.from(host, 'ascii');
        s.write(Buffer.concat([Buffer.from([5, 1, 0, 3, name.length]), name, Buffer.from([port >> 8, port & 255])]));
      }
      if (step === 1) {
        if (buf.length < 5) return;
        if (buf[0] !== 5 || buf[1] !== 0) return fail('tor-refused');
        const need = 4 + (buf[3] === 1 ? 4 : buf[3] === 4 ? 16 : buf[3] === 3 ? 1 + buf[4] : NaN) + 2;
        if (!Number.isFinite(need)) return fail('tor-refused');
        if (buf.length < need) return;
        done = true; s.setTimeout(0); s.removeAllListeners('data'); s.removeAllListeners('error');
        if (buf.length > need) s.unshift(buf.subarray(need));
        resolve(s);
      }
    });
  });
}

// One connection per route for a whole cycle (HTTP keep-alive): every request of the
// cycle goes down the same connection, one after another. Through Tor the agent makes
// its connection with socksConnect (by name, no local DNS lookup).
function makeAgent(route, timeout) {
  const A = route.b.protocol === 'https:' ? https.Agent : http.Agent;
  const agent = new A({keepAlive: true, maxSockets: 1, timeout});
  if (route.tor) agent.createConnection = (opts, cb) => {
    socksConnect(route.tor, route.b.host, route.b.port, timeout).then(raw => {
      if (route.b.protocol !== 'https:') return cb(null, raw);
      const t = tls.connect({socket: raw, servername: route.b.host, ALPNProtocols: ['http/1.1']});
      t.once('secureConnect', () => cb(null, t)); t.once('error', e => cb(e));
    }, e => cb(e));
  };
  return agent;
}

// One GET with a size limit. Returns the raw body text.
function get(route, agent, path, timeout) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = e => { if (!settled) { settled = true; reject(e instanceof UpstreamError ? e : new UpstreamError('network')); } };
    const req = (route.b.protocol === 'https:' ? https : http).request({host: route.b.host, port: route.b.port, path, method: 'GET', headers: HEADERS, agent, timeout}, res => {
      if (res.statusCode !== 200) { res.resume(); return fail(new UpstreamError(res.statusCode === 429 ? 'rate-limited' : res.statusCode >= 500 ? 'unavailable' : 'rejected', res.statusCode)); }
      const chunks = []; let size = 0;
      res.on('data', c => { size += c.length; if (size > MAX_RESPONSE) { req.destroy(); fail(new UpstreamError('too-large')); } else chunks.push(c); });
      res.on('end', () => { if (!settled) { settled = true; resolve(Buffer.concat(chunks).toString('utf8')); } });
      res.on('error', () => fail(new UpstreamError('network')));
    });
    req.on('timeout', () => { req.destroy(); fail(new UpstreamError('network')); });
    req.on('error', e => fail(e instanceof UpstreamError ? e : new UpstreamError(e && /tor-refused/.test(e.message) ? 'tor-refused' : 'network')));
    req.end();
  });
}

// {results: {"<t>": n}} -> {t, n: exact text} for the newest entry, or null.
export function latest(body) {
  const r = body && typeof body === 'object' && body.results;
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  let best = null;
  for (const [k, v] of Object.entries(r).slice(0, 1000)) {
    if (!/^\d{10}$/.test(k) || !v || typeof v !== 'object' || typeof v.n !== 'string') continue;
    const t = Number(k);
    if (!best || t > best.t) best = {t, n: v.n};
  }
  return best;
}

// Failures that say "this route isn't working right now": try the next route.
export const ROUTE_FAILURES = new Set(['network', 'tor-refused', 'unavailable']);

// The routes, in order:
//   1. base (MD_PRICEDB_URL), through Tor if MD_TOR_SOCKS is set (always for .onion);
//   2. fallback (MD_PRICEDB_FALLBACK_URL, https only), through Tor the same way;
//   3. only with direct=true (MD_PRICEDB_DIRECT=yes): the fallback without Tor, which
//      shows this server's address to the source.
// Every route gets the same requests with the same headers; only the address differs.
export function routes({base, fallback = null, socks = null, direct = false}) {
  const b = base ? parseBase(base) : null, f = fallback ? parseBase(fallback) : null;
  const tor = socks ? parseSocks(socks) : null;
  if (!b) throw Error('MD_PRICEDB_URL is required');
  if (b.onion && !tor) throw Error('An .onion MD_PRICEDB_URL needs MD_TOR_SOCKS');
  if (f && (f.onion || f.protocol !== 'https:')) throw Error('MD_PRICEDB_FALLBACK_URL must be an https address');
  if (direct && !f) throw Error('MD_PRICEDB_DIRECT needs MD_PRICEDB_FALLBACK_URL');
  const out = [{name: b.onion ? 'onion' : tor ? 'tor' : 'direct', b, tor}];
  if (f) out.push({name: tor ? 'fallback-tor' : 'fallback', b: f, tor});
  if (f && direct && tor) out.push({name: 'fallback-direct', b: f, tor: null});
  return out;
}

// transport: 'live' (real requests), 'mock' (fixture function), 'disabled'.
// session(start): one cycle's worth of requests, starting on route `start`. A route
// failure is retried once on a new connection, then the next route is tried; the rest
// of the cycle stays on the route that worked. route() says which one that was.
export function createPriceDbClient({transport = 'disabled', base = null, fallback = null, socks = null, direct = false, mock = null, mockRoutes = ['mock'], timeout = TIMEOUT_MS} = {}) {
  const list = transport === 'live' ? routes({base, fallback, socks, direct}) : mockRoutes.map(name => ({name}));
  function session(start = 0) {
    let at = Math.min(Math.max(0, start), list.length - 1);
    const agents = new Map();
    const agentFor = i => { if (!agents.has(i)) agents.set(i, makeAgent(list[i], timeout)); return agents.get(i); };
    const drop = i => { const a = agents.get(i); if (a) { a.destroy(); agents.delete(i); } };
    async function fetchText(path, q) {
      if (transport !== 'live' && transport !== 'mock') throw new UpstreamError('disabled');
      const call = i => transport === 'mock' ? Promise.resolve().then(() => mock(PATH, q, list[i].name)) : get(list[i], agentFor(i), path, timeout);
      for (;;) {
        let last;
        for (let attempt = 0; attempt < 2; attempt++) {
          try { return await call(at); }
          catch (e) { last = e; drop(at); if (!ROUTE_FAILURES.has(e && e.kind)) throw e; }
        }
        if (at + 1 >= list.length) throw last;
        at++;
      }
    }
    async function request(name, arg) {
      const build = Object.hasOwn(REQUESTS, name) ? REQUESTS[name] : null;
      if (!build) throw new UpstreamError('not-in-catalog');
      const q = build(arg), path = PATH + '?' + new URLSearchParams(q).toString();
      const text = await fetchText(path, q);
      if (typeof text !== 'string' || text.length > MAX_RESPONSE) throw new UpstreamError('too-large');
      let body; try { body = parseExact(text); } catch { throw new UpstreamError('bad-json'); }
      const r = latest(body); if (!r) throw new UpstreamError('bad-json');
      return r;
    }
    return {request, route: () => list[at].name, index: () => at, close: () => { for (const i of [...agents.keys()]) drop(i); }};
  }
  // One request in its own session (tools and tests).
  async function request(name, arg) { const s = session(0); try { return await s.request(name, arg); } finally { s.close(); } }
  return Object.freeze({request, session, transport, routes: list.map(r => r.name), catalog: () => [...Object.keys(COINS).map(id => ['price', id]), ...FX.map(f => ['fx', f])]});
}
