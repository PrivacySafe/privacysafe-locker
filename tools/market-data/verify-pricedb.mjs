#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Checks the alternative price source (MD_SOURCE=pricedb) by hand, with the service's
// own settings. Nothing is published and nothing about Locker users is involved.
//
//   node verify-pricedb.mjs [/etc/privacysafe-locker/market-data.env]
//
// 1. Each route on its own (the first address, the fallback through Tor, and the direct
//    fallback only if MD_PRICEDB_DIRECT=yes): one coin price and one exchange rate,
//    with how long each took.
// 2. One full cycle, exactly as the service runs it (with its fallback), written to a
//    temporary file that is checked against the public schema and then deleted.
// Exit status 0 when the first route works and the full cycle gives a valid file.
import {readFileSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createPriceDbClient, routes, COINS} from './pricedb.mjs';
import {createUpdater, settings} from './updater.mjs';
import {readPrices, priceOf} from '../../client/payments/src/prices.mjs';
import {ASSETS} from '../../client/payments/src/registry.mjs';

const KEYS = ['MD_PRICEDB_URL', 'MD_PRICEDB_FALLBACK_URL', 'MD_TOR_SOCKS', 'MD_PRICEDB_DIRECT', 'MD_PRICEDB_INTERVAL'];
function loadEnv(file) {
  const env = {};
  if (file) for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = /^\s*([A-Z_][A-Z0-9_]*)=(.*)$/.exec(line); if (m && KEYS.includes(m[1])) env[m[1]] = m[2].trim();
  }
  for (const k of KEYS) if (process.env[k] !== undefined) env[k] = process.env[k];
  return env;
}

async function main() {
  const env = loadEnv(process.argv[2] || null);
  if (!env.MD_PRICEDB_URL) { console.error('Set MD_PRICEDB_URL (in the settings file given, or in the environment).'); process.exit(2); }
  let s;
  try {
    s = settings({...env, MD_SOURCE: 'pricedb', MD_TRANSPORT: 'live', MD_PUBLISH_CONFIRMED: 'private-demo', MD_OUT: '/nonexistent/x', MD_STATE: '/nonexistent/x'});
  } catch (e) { console.error(String(e.message || e)); process.exit(2); }
  const list = routes(s.pricedb);
  let firstOk = false;
  console.log('Routes, each on its own:');
  for (const [i, r] of list.entries()) {
    const url = r.b.origin, socks = r.tor ? s.pricedb.socks : null;
    const one = createPriceDbClient({transport: 'live', base: url, socks}).session();
    const parts = [];
    let ok = true;
    for (const [name, arg, label] of [['price', 'monero', 'XMR in USD'], ['fx', 'eur', 'USD to EUR']]) {
      const t0 = Date.now();
      try {
        const v = await one.request(name, arg);
        parts.push(label + ' ' + v.n + ' (' + Math.round(Date.now() / 1000 - v.t) + ' s old, ' + (Date.now() - t0) + ' ms)');
      } catch (e) { ok = false; parts.push(label + ' FAILED: ' + (e && e.kind || 'error') + ' (' + (Date.now() - t0) + ' ms)'); }
    }
    one.close();
    if (i === 0) firstOk = ok;
    console.log((ok ? 'ok      ' : 'FAILED  ') + r.name.padEnd(16) + (r.tor ? 'through Tor  ' : 'without Tor  ') + parts.join('; '));
  }

  const dir = mkdtempSync(join(tmpdir(), 'pricedb-check-'));
  try {
    const run = {...s, out: join(dir, 'market-prices.json'), state: join(dir, 'state.json')};
    const u = createUpdater(run);
    const t0 = Date.now();
    await u.cycle();
    const took = Date.now() - t0;
    let d = null;
    try { d = readPrices(readFileSync(run.out, 'utf8')); } catch {}
    console.log('\nOne full cycle (' + took + ' ms, interval ' + s.interval + ' s, route used: ' + u.state.route + '):');
    if (!d) { console.log('FAILED  no valid price file. Errors: ' + JSON.stringify(u.state.errors)); return 1; }
    const now = Date.now() / 1000, missing = [];
    for (const cg of Object.keys(COINS)) if (!Object.keys(d.assets).some(a => readCg(a) === cg)) missing.push(cg);
    for (const id of ['btc', 'xmr', 'eth', 'sol', 'zec', 'usdc-sol', 'usdt-eth']) {
      const a = d.assets[id]; if (!a) { console.log('        ' + id.padEnd(9) + 'no price'); continue; }
      const q = priceOf(d, id, 'usd', now);
      console.log('        ' + id.padEnd(9) + 'USD ' + a.p.usd.padEnd(20) + 'EUR ' + String(a.p.eur || '-').padEnd(20) + Math.round(now - a.t) + ' s old, ' + (q.error ? 'not used for payments (' + q.error + ')' : 'usable for payments'));
    }
    console.log('ok      valid file, source ' + d.source + ', ' + Object.keys(d.assets).length + ' assets' + (missing.length ? '; no price from this source for: ' + missing.join(', ') : '') + (Object.keys(u.state.errors).length ? '; errors: ' + JSON.stringify(u.state.errors) : ''));
    if (took > s.interval * 1000) console.log('WARNING a cycle took longer than the interval; raise MD_PRICEDB_INTERVAL.');
    return firstOk ? 0 : 1;
  } finally { rmSync(dir, {recursive: true, force: true}); }
}
function readCg(id) { const a = ASSETS.find(x => x.id === id); return a && a.cg; }
main().then(code => process.exit(code), e => { console.error(String(e && e.message || e)); process.exit(1); });
