#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// PrivacySafe Locker market-data service. Runs as its own user (locker-market),
// separate from the issuer and upload roles, with no access to Locker storage,
// accounts, keys or logs. Every minute it retrieves the same fixed public catalog
// from one price source (CoinGecko by default, or the alternative API in pricedb.mjs)
// and publishes one small normalized file that every visitor reads from the Locker
// website. Its requests never depend on what anyone does in Locker.
//
//   node updater.mjs           run the schedule (systemd: privacysafe-locker-market-data.service)
//   node updater.mjs --once    one full cycle, then exit
//   node updater.mjs --plan    print the request plan and monthly credit estimate
//
// Settings come from the environment (see .env.example). The key comes only from a
// file: systemd's LoadCredential ($CREDENTIALS_DIRECTORY/coingecko) or MD_KEY_FILE.
import {fileURLToPath} from 'node:url';
import {realpathSync, readFileSync, writeFileSync, openSync, fsyncSync, closeSync, renameSync, statSync, unlinkSync, existsSync, mkdirSync, linkSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {createClient} from './coingecko.mjs';
import {createPriceDbClient, parseBase, parseSocks, routes as pricedbRoutes, COINS as PRICEDB_COINS, FX as PRICEDB_FX} from './pricedb.mjs';
import {COIN_IDS, SOL_MINTS, FIATS, fromSimplePrice, fromMarkets, fromTokenPrice, fromTopPools, fromTokenInfo, localChange6h, fromPriceDb} from './normalize.mjs';
import {readPrices} from '../../client/payments/src/prices.mjs';
import {ASSETS} from '../../client/payments/src/registry.mjs';

export const INTERVAL = 60;                 // seconds between price requests
export const SLOW_EVERY = 5;                // markets and pools every 5 minutes
export const HOURLY = 60, DAILY = 1440;     // in ticks

export const SOURCES = {coingecko: 'CoinGecko', pricedb: 'PriceDB'};
export const PRICEDB_FX_SECONDS = 300;      // the alternative source's exchange rates change hourly
export const PRICEDB_RETRY_SECONDS = 600;   // after a fallback, try the first route again this much later
export const BACKUP_AFTER = 2;              // CoinGecko price failures in a row before the backup source is used

export function settings(env = process.env) {
  const transport = env.MD_TRANSPORT || 'disabled';
  const source = env.MD_SOURCE || 'coingecko';
  if (!Object.hasOwn(SOURCES, source)) throw Error('MD_SOURCE must be coingecko or pricedb');
  if (!['disabled', 'subscription', 'live', 'mock', 'x402'].includes(transport)) throw Error('MD_TRANSPORT must be disabled, subscription, live, mock or x402');
  if (source === 'coingecko' && transport === 'live') throw Error('For CoinGecko, MD_TRANSPORT=subscription (with the key file)');
  if (source === 'pricedb' && (transport === 'subscription' || transport === 'x402')) throw Error('For MD_SOURCE=pricedb, MD_TRANSPORT must be disabled, live or mock');
  let pricedb = null, interval = INTERVAL;
  if (source === 'pricedb') {
    interval = Number(env.MD_PRICEDB_INTERVAL || INTERVAL);
    if (!Number.isInteger(interval) || interval < 20 || interval > 300) throw Error('MD_PRICEDB_INTERVAL must be a whole number of seconds from 20 to 300');
  }
  const pricedbSettings = () => {
    const base = parseBase(env.MD_PRICEDB_URL);
    const socks = env.MD_TOR_SOCKS ? parseSocks(env.MD_TOR_SOCKS) && env.MD_TOR_SOCKS : base.onion ? '127.0.0.1:9050' : null;
    if (env.MD_PRICEDB_DIRECT && !['yes', 'no'].includes(env.MD_PRICEDB_DIRECT)) throw Error('MD_PRICEDB_DIRECT must be yes or no');
    const p = {base: env.MD_PRICEDB_URL, fallback: env.MD_PRICEDB_FALLBACK_URL || null, socks, direct: env.MD_PRICEDB_DIRECT === 'yes'};
    pricedbRoutes(p);    // check the whole route list now, not at the first request
    return p;
  };
  if (source === 'pricedb' && transport === 'live') pricedb = pricedbSettings();
  // Backup: CoinGecko stays the source; the alternative source is used only while
  // CoinGecko's price request keeps failing (BACKUP_AFTER cycles in a row).
  let backup = null;
  if (env.MD_BACKUP_SOURCE) {
    if (env.MD_BACKUP_SOURCE !== 'pricedb') throw Error('MD_BACKUP_SOURCE must be pricedb (or left empty)');
    if (source !== 'coingecko') throw Error('MD_BACKUP_SOURCE is for MD_SOURCE=coingecko');
    if (transport === 'subscription') backup = {transport: 'live', pricedb: pricedbSettings()};
    else if (transport === 'mock') backup = {transport: 'mock', pricedb: null};
  }
  const budget = transport === 'x402' ? 0 : Number(env.MD_BUDGET || 240000);
  if (!Number.isInteger(budget) || budget < 0 || budget > 250000) throw Error('MD_BUDGET must be a whole number from 0 to 250000');
  const reserve = Number(env.MD_RESERVE || 50000);
  // Licensing gate: no live public feed without the provider's written confirmation.
  // "private-demo" is only for tools/demo-local.sh, which serves on 127.0.0.1 to the
  // person running it (nothing is published).
  const publish = env.MD_PUBLISH_CONFIRMED === 'yes' || env.MD_PUBLISH_CONFIRMED === 'private-demo';
  if (transport === 'subscription' && !publish) throw Error('Public live data is off: set MD_PUBLISH_CONFIRMED=yes only after CoinGecko has confirmed in writing that publishing this feed is allowed (docs/CRYPTO_PAYMENTS.md, "Licensing").');
  if (transport === 'live' && !publish) throw Error('Public live data is off: set MD_PUBLISH_CONFIRMED=yes only after the price source has confirmed that publishing this feed is allowed.');
  return {source, transport, budget, reserve, publish, pricedb, interval, backup, out: env.MD_OUT || '/opt/privacysafe-locker/public-data/market-prices.json',
    state: env.MD_STATE || '/var/lib/privacysafe-locker-market/state.json',
    topPools: env.MD_TOP_POOLS !== '0', tokenInfo: env.MD_TOKEN_INFO !== '0', keyCheck: env.MD_KEY_CHECK !== '0', mockDir: env.MD_MOCK_DIR || null};
}

// The key file must belong to this user and be unreadable by anyone else.
export function readKey(env = process.env) {
  const file = env.CREDENTIALS_DIRECTORY ? join(env.CREDENTIALS_DIRECTORY, 'coingecko') : env.MD_KEY_FILE;
  if (!file) return null;
  let st; try { st = statSync(file); } catch { return null; }
  if (!st.isFile() || (st.mode & 0o077) || (typeof process.getuid === 'function' && st.uid !== process.getuid() && !env.CREDENTIALS_DIRECTORY)) throw Error('CoinGecko key file must be owned by the service user and mode 0400 or 0600');
  const key = readFileSync(file, 'utf8').trim();
  return key || null;
}

// Requests per 31-day month for this configuration (one credit each, as documented
// for the Analyst plan; verify against /key after a day of running).
export function plan(s, mints = SOL_MINTS) {
  const day = 1440;
  if (s.source === 'pricedb') {
    const cycles = 86400 / s.interval, fxEvery = fxTicks(s);
    const rows = [['/v3/rates (' + Object.keys(PRICEDB_COINS).length + ' coins in USD, one request each, every ' + s.interval + ' s)', Math.round(cycles * Object.keys(PRICEDB_COINS).length)],
      ['/v3/rates (USD exchange rates: ' + PRICEDB_FX.join(', ') + ', every ' + s.interval * fxEvery + ' s)', Math.round(cycles / fxEvery * PRICEDB_FX.length)]];
    return {rows, month: rows.reduce((n, r) => n + r[1] * 31, 0)};
  }
  const rows = [
    ['/simple/price', day], [mints.length ? '/onchain/simple/networks/solana/token_price/{mints}' : null, day],
    ['/coins/markets', day / SLOW_EVERY], [s.topPools && mints.length ? '/onchain/networks/solana/tokens/multi/{mints}?include=top_pools' : null, day / SLOW_EVERY],
    [s.tokenInfo ? '/onchain/networks/solana/tokens/{mint}/info' : null, mints.length], [s.keyCheck ? '/key' : null, 24]].filter(r => r[0]);
  const month = rows.reduce((n, r) => n + r[1] * 31, 0);
  return {rows, month};
}

function writeAtomic(file, text, mode) {
  mkdirSync(dirname(file), {recursive: true});
  const tmp = file + '.tmp-' + process.pid;
  const fd = openSync(tmp, 'w', mode);
  try { writeFileSync(fd, text); fsyncSync(fd); } finally { closeSync(fd); }
  renameSync(tmp, file);
}
function freshState() { return {v: 1, month: '', used: 0, tick: 0, assets: {}, info: {}, hist: {}, errors: {}, key: null, maxT: 0}; }
// A missing state file starts the count at zero. A state file that exists but can't be
// read or is damaged never does: it is kept aside for the operator and the rest of this
// month counts as spent (fail closed), so a damaged file can't reset the budget.
export function loadState(file, t) {
  let text;
  try { text = readFileSync(file, 'utf8'); } catch (e) { if (e && e.code === 'ENOENT') return freshState(); text = null; }
  try { const s = text !== null && JSON.parse(text); if (s && s.v === 1 && Number.isInteger(s.used) && s.used >= 0 && /^\d{4}-\d{2}$/.test(s.month)) return s; } catch {}
  try { renameSync(file, file + '.damaged-' + t); } catch {}
  const s = freshState(); s.month = new Date(t * 1000).toISOString().slice(0, 7); s.used = Number.MAX_SAFE_INTEGER; s.damaged = true; s.maxT = t;
  return s;
}

// One updater at a time: the lock file is created atomically (a hard link of a file
// holding our process ID, which fails if the lock exists). A lock left by a process
// that is no longer running is moved aside atomically, then the link is tried again.
export function acquireLock(file, pid = process.pid, alive = isRunning) {
  mkdirSync(dirname(file), {recursive: true});
  const mine = file + '.' + pid;
  writeAtomic(mine, String(pid), 0o600);
  try {
    for (let i = 0; i < 3; i++) {
      try { linkSync(mine, file); return () => { try { if (readFileSync(file, 'utf8') === String(pid)) unlinkSync(file); } catch {} }; }
      catch (e) { if (e.code !== 'EEXIST') throw e; }
      let other = NaN; try { other = Number(readFileSync(file, 'utf8')); } catch {}
      if (Number.isInteger(other) && other > 0 && alive(other)) throw Error('Another market-data updater is running');
      try { renameSync(file, file + '.stale-' + pid); unlinkSync(file + '.stale-' + pid); } catch {}
    }
    throw Error('Could not take the market-data lock');
  } finally { try { unlinkSync(mine); } catch {} }
}
function isRunning(pid) {
  try { process.kill(pid, 0); } catch (e) { return e.code === 'EPERM'; }
  try { return /updater\.mjs/.test(readFileSync('/proc/' + pid + '/cmdline', 'utf8')); } catch { return true; }
}

// An answer counts as working only with usable data: dollar prices for at least half of the
// catalog, the newest no older than maxAge. An HTTP success with an empty, damaged or stale
// body is a failure (it neither ends a failure run nor counts as a route recovering).
export function usablePrices(part, t, n, maxAge) {
  const ts = Object.values(part || {}).filter(e => e && e.p && e.p.usd && Number.isFinite(e.t)).map(e => e.t);
  return ts.length >= Math.ceil(n / 2) && Math.max(...ts) >= t - maxAge;
}
export function createUpdater(s, {key = null, mock = null, mockRoutes, backupMock = null, fetchImpl, now = () => Math.floor(Date.now() / 1000)} = {}) {
  if (s.source === 'pricedb') return createPriceDbUpdater(s, {mock, mockRoutes, now});
  const client = createClient({transport: s.transport, key, mock, fetchImpl});
  // The backup keeps its own state file, so the two sources never share stored values.
  const backup = s.backup ? createPriceDbUpdater({...s, source: 'pricedb', transport: s.backup.transport, pricedb: s.backup.pricedb, state: s.state + '.backup'}, {mock: backupMock, mockRoutes, now}) : null;
  const state = loadState(s.state, now());
  // Never mix sources: values from the other source are dropped when switching.
  if (state.source && state.source !== 'coingecko') { state.assets = {}; state.hist = {}; state.slow = {}; state.fx = {}; }
  state.source = 'coingecko';
  let running = false;

  function month(t) { return new Date(t * 1000).toISOString().slice(0, 7); }
  // Spend one credit if the budget allows, and record it on disk before the request
  // is made, so a crash or restart can never forget a request. The month only moves
  // forward: if the clock goes back, the count isn't reset. Optional requests stop
  // first: at 90% of the budget, or when /key shows the allowance is down to the reserve.
  function spend(optional) {
    const t = Math.max(now(), state.maxT || 0);
    if (month(t) > state.month) { state.month = month(t); state.used = 0; }
    state.maxT = t;
    const low = state.key && Number.isFinite(state.key.remaining) && state.key.remaining < s.reserve;
    if (state.used + 1 > s.budget) return false;
    if (optional && (state.used + 1 > s.budget * 0.9 || low)) return false;
    state.used++;
    writeAtomic(s.state, JSON.stringify(state), 0o600);
    return true;
  }
  async function call(optional, name, arg) {
    if (!spend(optional)) { state.errors.budget = (state.errors.budget || 0) + 1; return null; }
    try { return await client.request(name, arg); }
    catch (e) { const k = e && e.kind || 'error'; state.errors[k] = (state.errors[k] || 0) + 1; return null; }
  }

  async function cycle() {
    if (running) return false;          // never overlap; a missed minute is skipped, not caught up
    running = true;
    try {
      const tick = state.tick++, t = now(), fresh = {};
      const merge = part => { for (const [id, v] of Object.entries(part)) fresh[id] = Object.assign(fresh[id] || {}, v); };
      const sp = fromSimplePrice(await call(false, 'simplePrice'));
      state.down = usablePrices(sp, t, COIN_IDS.length, 300) ? 0 : (state.down || 0) + 1;
      merge(sp);
      if (SOL_MINTS.length) merge(fromTokenPrice(await call(false, 'tokenPrice'), t));
      if (tick % SLOW_EVERY === 0) {
        state.slow = Object.assign(state.slow || {}, fromMarkets(await call(true, 'markets')));
        if (s.topPools && SOL_MINTS.length) Object.assign(state.slow, fromTopPools(await call(true, 'topPools')));
      }
      if (s.tokenInfo && tick % DAILY === 0) for (const mint of SOL_MINTS) {
        const r = fromTokenInfo(await call(true, 'tokenInfo', mint));
        if (r && r.address === mint) state.info[mint] = {info: r.info, decimals: r.decimals, t};
      }
      if (s.keyCheck && tick % HOURLY === 0) {
        const k = await call(true, 'key');
        const n = v => v && typeof v === 'object' ? Number(v.n) : NaN;
        if (k && typeof k === 'object') state.key = {remaining: n(k.current_remaining_monthly_calls), credit: n(k.monthly_call_credit), used: n(k.current_total_monthly_calls), t};
      }
      // Combine: fresh prices, the slower metrics, our 6-hour history, public token properties.
      for (const [id, e] of Object.entries(fresh)) {
        const slow = state.slow && state.slow[id] || {};
        const entry = Object.assign({}, e, slow);
        const h = (state.hist[id] = (state.hist[id] || []).filter(x => x[0] > t - 7 * 3600));
        if (e.p.usd && (!h.length || t - h[h.length - 1][0] >= 300)) h.push([t, e.p.usd]);
        if (entry.c6 === undefined) { const c6 = localChange6h(h, e.p.usd, t); if (c6 !== null) { entry.c6 = c6; entry.c6s = 'local'; } }
        state.assets[id] = entry;
      }
      for (const [mint, rec] of Object.entries(state.info)) for (const [id, e] of Object.entries(state.assets)) if (e && mintOf(id) === mint && rec.info && Object.keys(rec.info).length) e.info = rec.info;
      const file = {v: 1, source: SOURCES.coingecko, generated: t, interval: INTERVAL, batch: INTERVAL, fiats: FIATS, assets: state.assets};
      const checked = readPrices(JSON.stringify(file));
      state.backupActive = !!(backup && state.down >= BACKUP_AFTER);
      if (state.backupActive) await backup.cycle();       // writes the public file from the backup source
      else if (checked && Object.keys(checked.assets).length) writeAtomic(s.out, JSON.stringify(checked), 0o644);
      writeAtomic(s.state, JSON.stringify(state), 0o600);
      return true;
    } finally { running = false; }
  }
  return {cycle, state, client};
}

// The alternative source: no credits or keys. Every interval (MD_PRICEDB_INTERVAL,
// 60 s by default), one request per coin in US dollars; every 5 minutes, the dollar's
// exchange rate to the other currencies. Same fixed catalog every time, in the same
// order, one request at a time over one kept-alive connection. If the first route
// fails, the cycle moves to the fallback; the next cycles stay there for 10 minutes,
// then try the first route again.
export function fxTicks(s) { return Math.max(1, Math.round(PRICEDB_FX_SECONDS / s.interval)); }
function createPriceDbUpdater(s, {mock = null, mockRoutes, now}) {
  const client = createPriceDbClient({transport: s.transport, ...(s.pricedb || {}), mock, mockRoutes});
  const state = loadState(s.state, now());
  // Never mix sources: values from the other source are dropped when switching.
  if (state.source !== 'pricedb') { state.assets = {}; state.hist = {}; state.slow = {}; state.source = 'pricedb'; }
  state.fx = state.fx || {};
  let running = false;
  state.routes = state.routes || {};
  async function cycle() {
    if (running) return false;
    running = true;
    const tick = state.tick++, start = state.routeStart && tick < (state.retryAt || 0) ? state.routeStart : 0;
    let sess = client.session(start);
    async function call(name, arg) {
      state.used++;
      try { return await sess.request(name, arg); }
      catch (e) { const k = e && e.kind || 'error'; state.errors[k] = (state.errors[k] || 0) + 1; return null; }
    }
    try {
      const t = now();
      const month = new Date(Math.max(t, state.maxT || 0) * 1000).toISOString().slice(0, 7);
      if (month > state.month) { state.month = month; state.used = 0; }
      state.maxT = Math.max(t, state.maxT || 0);
      const prices = async () => { const out = {}; for (const id of Object.keys(PRICEDB_COINS)) { const r = await call('price', id); if (r) out[id] = r; } return out; };
      const enough = u => Object.keys(u).length >= Math.ceil(Object.keys(PRICEDB_COINS).length / 2);
      let usd = await prices();
      // A route that answers without usable prices is not working: the cycle moves to the next
      // route (never to one the settings don't allow, so Tor-only stays Tor-only).
      while (!enough(usd) && sess.index() + 1 < client.routes.length) {
        const next = sess.index() + 1; sess.close(); sess = client.session(next);
        state.errors.unusable = (state.errors.unusable || 0) + 1;
        usd = await prices();
      }
      if (tick % fxTicks(s) === 0) for (const f of PRICEDB_FX) { const r = await call('fx', f); if (r) state.fx[f] = r; }
      const used = sess.index();
      state.route = sess.route(); state.routes[state.route] = (state.routes[state.route] || 0) + 1;
      if (used > 0 && start === 0) { state.routeStart = used; state.retryAt = tick + Math.max(1, Math.round(PRICEDB_RETRY_SECONDS / s.interval)); }
      else if (used === 0) { state.routeStart = 0; state.retryAt = 0; }
      const fresh = fromPriceDb(usd, state.fx, t, {coins: PRICEDB_COINS});
      // How often the source actually brings new prices: the gap between its two latest
      // batch times (it publishes all coins at once), never less than our own interval.
      const newest = Math.max(0, ...Object.values(usd).map(r => r.t));
      if (newest && state.srcT && newest > state.srcT) state.gap = newest - state.srcT;
      if (newest > (state.srcT || 0)) state.srcT = newest;
      const batch = Math.min(86400, Math.max(s.interval, Math.round((state.gap || 0) / 60) * 60));
      // A coin missing this minute keeps its previous entry (pages show its age).
      for (const [id, e] of Object.entries(fresh)) {
        const h = (state.hist[id] = (state.hist[id] || []).filter(x => x[0] > t - 7 * 3600));
        if (e.p.usd && (!h.length || t - h[h.length - 1][0] >= 300)) h.push([t, e.p.usd]);
        const c6 = localChange6h(h, e.p.usd, t); if (c6 !== null) { e.c6 = c6; e.c6s = 'local'; }
        state.assets[id] = e;
      }
      const file = {v: 1, source: SOURCES.pricedb, generated: t, interval: s.interval, batch, fiats: FIATS, assets: state.assets};
      const checked = readPrices(JSON.stringify(file));
      if (checked && Object.keys(checked.assets).length) writeAtomic(s.out, JSON.stringify(checked), 0o644);
      writeAtomic(s.state, JSON.stringify(state), 0o600);
      return true;
    } finally { sess.close(); running = false; }
  }
  return {cycle, state, client};
}
function mintOf(id) { const a = ASSETS.find(x => x.id === id); return a && a.mint || null; }

// Runs at the start of each minute; a slow cycle simply skips the next minute.
async function main() {
  const args = process.argv.slice(2), s = settings();
  if (args.includes('--plan')) {
    const p = plan(s);
    for (const [path, perDay] of p.rows) console.log(String(perDay).padStart(5) + ' per day  ' + path);
    if (s.backup) console.log('Backup source: used only while CoinGecko price requests fail ' + BACKUP_AFTER + ' times in a row (then ' + Object.keys(PRICEDB_COINS).length + ' requests a minute plus rates every 5 minutes).');
    console.log('About ' + p.month + ' requests in a 31-day month (' + (s.source === 'pricedb' ? 'no credits; ' : 'budget ' + s.budget + ', ') + 'source ' + s.source + ', transport ' + s.transport + ').');
    return;
  }
  let mock = null, backupMock = null;
  if (s.transport === 'mock') {
    if (!s.mockDir) throw Error('MD_MOCK_DIR is required for the mock transport');
    const pdb = (path, q) => { const f = join(s.mockDir, 'rates-' + q.base + '-' + q.quote + '.json'); return existsSync(f) ? readFileSync(f, 'utf8') : null; };
    backupMock = pdb;
    mock = s.source === 'pricedb' ? pdb : path => { const f = join(s.mockDir, path.split('/').filter(Boolean)[0] === 'onchain' ? path.replace(/^\/onchain\/(simple\/)?networks\/solana\//, 'onchain-$1').replace(/\/[1-9A-HJ-NP-Za-km-z,]{32,}/, '').replace(/\//g, '-') + '.json' : path.slice(1).replace(/\//g, '-') + '.json'); return existsSync(f) ? readFileSync(f, 'utf8') : null; };
  }
  const key = s.transport === 'subscription' ? readKey() : null;
  if (s.transport === 'subscription' && !key) throw Error('No CoinGecko key file. See tools/market-data/README.md.');
  const release = acquireLock(s.state + '.lock');
  process.on('exit', release); process.on('SIGTERM', () => process.exit(0)); process.on('SIGINT', () => process.exit(0));
  const u = createUpdater(s, {key, mock, backupMock});
  if (args.includes('--once')) { await u.cycle(); return; }
  if (s.transport === 'disabled') { console.error('Market data is disabled (MD_TRANSPORT=disabled). Nothing to do.'); return; }
  const every = s.interval || INTERVAL;
  const tick = () => { u.cycle().catch(() => {}); setTimeout(tick, (every - (Date.now() / 1000) % every) * 1000); };
  tick();
}
if (isMain()) main().catch(e => { console.error(String(e && e.message || e)); process.exit(1); });

// True when this file was run directly (works with spaces and symbolic links in the path).
function isMain() { try { return !!process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]); } catch { return false; } }
