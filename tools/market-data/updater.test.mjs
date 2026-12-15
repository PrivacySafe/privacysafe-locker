// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Market-data service tests. No network: the mock transport and a fake fetch only.
// The key used here is synthetic and is checked never to leak.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync, readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createClient, parseExact, MAX_RESPONSE, REQUESTS, BASE} from './coingecko.mjs';
import {createUpdater, settings, plan, acquireLock, loadState} from './updater.mjs';
import {decimalText, COIN_IDS, SOL_MINTS} from './normalize.mjs';
import {formatUpdate, TEMPLATE} from './format-update.mjs';
import {readPrices} from '../../client/payments/src/prices.mjs';

const CIA = '2tkoGDwxfhGhHQrFFMJeVKwif75yGwgoyE9WM7UDpump';
const SECRET = 'SYNTHETIC-not-a-real-key-7f3a9c';
const T0 = 1765000000;

// Fixtures shaped like the examples in CoinGecko's OpenAPI specification; values made up.
function fixtures(path, q) {
  if (path === '/simple/price') return JSON.stringify(Object.fromEntries(q.ids.split(',').map((id, i) => [id, {usd: id === 'bitcoin' ? 98765.4321 : 1.2e-5 * (i + 1), eur: 90000.5, gbp: 80000, aud: 150000, cad: 135000, usd_market_cap: 1.9e12, usd_24h_change: -1.234567, last_updated_at: T0 - 20}])));
  if (path.startsWith('/onchain/simple/networks/solana/token_price/')) return JSON.stringify({data: {id: 'x', type: 'simple_token_price', attributes: {
    token_prices: {[CIA]: '0.00001171'}, market_cap_usd: {[CIA]: '11705.4'}, h24_price_change_percentage: {[CIA]: '4.0'}, total_reserve_in_usd: {[CIA]: '12787.12'}, last_trade_timestamp: {[CIA]: String(T0 - 300)}}}});
  if (path === '/coins/markets') return JSON.stringify(q.ids.split(',').map(id => ({id, current_price: 1, price_change_percentage_1h_in_currency: 0.5})));
  if (path.startsWith('/onchain/networks/solana/tokens/multi/')) return JSON.stringify({data: [{id: 'solana_' + CIA, type: 'token', attributes: {address: CIA, decimals: 6, image_url: 'https://evil.example/x.png'}, relationships: {top_pools: {data: [{id: 'solana_POOL', type: 'pool'}]}}}],
    included: [{id: 'solana_POOL', type: 'pool', attributes: {price_change_percentage: {h1: '6.1', h6: '3.95', h24: '4.0'}, reserve_in_usd: '12000'}, relationships: {base_token: {data: {id: 'solana_' + CIA}}}}]});
  if (path.endsWith('/info')) return JSON.stringify({data: {attributes: {address: CIA, decimals: 6, mint_authority: 'no', freeze_authority: 'no', holders: {distribution_percentage: {top_10: '31.54'}}, developer_address: 'DEV', image_url: 'https://evil.example/i.png', websites: ['https://evil.example']}}});
  if (path === '/key') return JSON.stringify({plan: 'Analyst', monthly_call_credit: 500000, current_total_monthly_calls: 1000, current_remaining_monthly_calls: 499000});
  return null;
}
function setup(over = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'md-'));
  const s = {...settings({MD_TRANSPORT: 'mock', MD_OUT: join(dir, 'pub', 'market-prices.json'), MD_STATE: join(dir, 'state.json')}), ...over};
  const calls = [];
  const mock = (path, q) => { calls.push(path + ' ' + JSON.stringify(q)); return fixtures(path, q); };
  let t = T0;
  const u = createUpdater(s, {mock, now: () => t});
  return {dir, s, u, calls, setNow: v => { t = v; }, file: () => readFileSync(s.out, 'utf8')};
}

test('one cycle publishes a valid, compact file with exact prices and labeled scopes', async () => {
  const {dir, u, file} = setup();
  await u.cycle();
  const text = file(), d = readPrices(text);
  assert.ok(text.length < 8192, 'small file: ' + text.length);
  assert.ok(!/evil\.example|DEV|image|http/.test(text), 'no remote URLs or developer data');
  assert.equal(d.assets.btc.p.usd, '98765.4321');
  assert.equal(d.assets['cia-sol'].p.usd, '0.00001171');
  assert.equal(d.assets['usdc-eth'].p.usd, d.assets['usdc-sol'].p.usd, 'one coin id feeds both chains');
  assert.equal(d.assets.btc.p.usd.includes('e'), false);
  assert.deepEqual({c1: d.assets['cia-sol'].c1, c1s: d.assets['cia-sol'].c1s, c6: d.assets['cia-sol'].c6, c6s: d.assets['cia-sol'].c6s, c24: d.assets['cia-sol'].c24, mc: d.assets['cia-sol'].mc, liq: d.assets['cia-sol'].liq},
    {c1: 6.1, c1s: 'pool', c6: 3.95, c6s: 'pool', c24: 4, mc: 11705, liq: 12787});
  assert.deepEqual(d.assets['cia-sol'].info, {mintAuth: false, freezeAuth: false, top10: 31.5});
  assert.equal(d.assets.btc.c1, 0.5); assert.equal(d.assets.btc.c24, -1.23);
  assert.equal(d.assets.btc.c6, undefined, 'no 6-hour value without six hours of history');
  rmSync(dir, {recursive: true, force: true});
});

test('the request schedule is fixed: identical calls every run, nothing from Locker activity', async () => {
  const a = setup(), b = setup();
  for (let i = 0; i < 6; i++) { a.setNow(T0 + 60 * i); b.setNow(T0 + 60 * i); await a.u.cycle(); await b.u.cycle(); }
  assert.deepEqual(a.calls, b.calls);
  assert.equal(a.u.cycle.length, 0, 'a cycle takes no input at all');
  const perTick = a.calls.filter(c => c.startsWith('/simple/price')).length;
  assert.equal(perTick, 6);
  assert.equal(a.calls.filter(c => c.startsWith('/coins/markets')).length, 2, 'every 5 minutes');
  for (const c of a.calls) assert.ok(c.includes(COIN_IDS[0]) || c.includes(SOL_MINTS[0]) || c.startsWith('/key'), c);
  assert.ok(a.calls[0].includes('"vs_currencies":"usd,eur,gbp,aud,cad"'));
  assert.ok(a.calls[1].includes('"mcap_fdv_fallback":"false"'));
  for (const x of [a, b]) rmSync(x.dir, {recursive: true, force: true});
});

test('a 6-hour change is calculated from recorded prices and labeled', async () => {
  const x = setup({topPools: false});
  for (let i = 0; i <= 72; i++) { x.setNow(T0 + 300 * i); await x.u.cycle(); }
  const d = readPrices(x.file());
  assert.equal(d.assets.btc.c6s, 'local'); assert.equal(d.assets.btc.c6, 0);
  rmSync(x.dir, {recursive: true, force: true});
});

test('failures keep earlier values with their own times; never zero', async () => {
  const x = setup();
  await x.u.cycle();
  const before = readPrices(x.file()).assets.btc;
  const broken = createUpdater(x.s, {mock: () => '{"broken":', now: () => T0 + 120});
  await broken.cycle();
  const after = readPrices(x.file());
  assert.deepEqual(after.assets.btc, before);
  assert.equal(after.generated, T0 + 120);
  assert.ok(broken.state.errors['bad-json'] || broken.state.errors.error, 'error classified');
  rmSync(x.dir, {recursive: true, force: true});
});

test('cycles never overlap', async () => {
  const x = setup();
  const [r1, r2] = await Promise.all([x.u.cycle(), x.u.cycle()]);
  assert.deepEqual([r1, r2].sort(), [false, true]);
  rmSync(x.dir, {recursive: true, force: true});
});

test('budget: hard stop, and optional requests stop first', async () => {
  const x = setup({budget: 10});
  for (let i = 0; i < 10; i++) { x.setNow(T0 + 60 * i); await x.u.cycle(); }
  assert.equal(x.u.state.used, 10);
  assert.ok(x.calls.length <= 10);
  assert.equal(x.calls.filter(c => c.startsWith('/coins/markets')).length, 1, 'markets skipped once past 90%');
  assert.equal(plan(settings({MD_TRANSPORT: 'subscription', MD_PUBLISH_CONFIRMED: 'yes'})).month < 250000, true);
  // Licensing gate: the live transport refuses to start until publishing is confirmed.
  assert.throws(() => settings({MD_TRANSPORT: 'subscription'}), /MD_PUBLISH_CONFIRMED=yes/);
  assert.throws(() => settings({MD_TRANSPORT: 'subscription', MD_PUBLISH_CONFIRMED: 'true'}), /MD_PUBLISH_CONFIRMED=yes/);
  assert.equal(settings({}).transport, 'disabled');
  assert.throws(() => settings({MD_BUDGET: '300000'}));
  rmSync(x.dir, {recursive: true, force: true});
});

test('x402 transport: zero budget, never fetches, never pays', async () => {
  let fetched = 0;
  const s = settings({MD_TRANSPORT: 'x402'});
  assert.equal(s.budget, 0);
  const dir = mkdtempSync(join(tmpdir(), 'md-'));
  const u = createUpdater({...s, out: join(dir, 'o.json'), state: join(dir, 's.json')}, {fetchImpl: () => { fetched++; }});
  await u.cycle();
  assert.equal(fetched, 0);
  await assert.rejects(createClient({transport: 'x402'}).request('simplePrice'), /x402-disabled/);
  rmSync(dir, {recursive: true, force: true});
});

test('client: key only in the header, never in URLs or errors; no redirects; size and type limits', async () => {
  const seen = [];
  const fake = status => async (url, opts) => { seen.push({url, opts}); return new Response(status === 200 ? '{"bitcoin":{"usd":1}}' : 'upstream said: key ' + SECRET, {status, headers: {'content-type': status === 200 ? 'application/json' : 'text/plain'}}); };
  const c = createClient({transport: 'subscription', key: SECRET, fetchImpl: fake(200)});
  const body = await c.request('simplePrice');
  assert.deepEqual(body, {bitcoin: {usd: {n: '1'}}});
  assert.equal(seen[0].opts.headers['x-cg-pro-api-key'], SECRET);
  assert.equal(seen[0].opts.redirect, 'error');
  assert.ok(!seen[0].url.includes(SECRET) && seen[0].url.startsWith('https://pro-api.coingecko.com/api/v3/simple/price?'));
  for (const status of [401, 403, 429, 500]) {
    const e = await createClient({transport: 'subscription', key: SECRET, fetchImpl: fake(status)}).request('simplePrice').catch(x => x);
    assert.ok(!String(e.message).includes(SECRET) && !JSON.stringify(e).includes(SECRET), 'no key in error ' + status);
  }
  // Only the typed catalog exists: no general get(path, params), no other coin, mint or endpoint.
  assert.equal(c.get, undefined);
  for (const [name, arg] of [['coinsList'], ['toString'], ['__proto__'], ['tokenInfo', '11111111111111111111111111111111'], ['tokenInfo', '../../key'], ['coinDetail', 'dogwifcoin'], ['coinDetail', 'bitcoin/tickers']])
    await assert.rejects(c.request(name, arg), /not-in-catalog/, name + ' ' + arg);
  for (const name of Object.keys(REQUESTS)) {
    const r = REQUESTS[name](name === 'tokenInfo' ? CIA : name === 'coinDetail' ? 'bitcoin' : undefined);
    assert.ok(!/address|wallet|account|holder|transaction|portfolio/i.test(r.path), 'no wallet or address endpoints: ' + r.path);
    assert.ok(!Object.keys(r.params).some(k => /key/i.test(k)), 'no credential parameters');
  }
  const big = createClient({transport: 'subscription', key: SECRET, fetchImpl: async () => new Response('['.padEnd(MAX_RESPONSE + 10, ' '), {status: 200, headers: {'content-type': 'application/json'}})});
  await assert.rejects(big.request('simplePrice'), /too-large/);
  const html = createClient({transport: 'subscription', key: SECRET, fetchImpl: async () => new Response('<html>', {status: 200, headers: {'content-type': 'text/html'}})});
  await assert.rejects(html.request('simplePrice'), /not-json/);
  assert.throws(() => createClient({transport: 'subscription', key: ''}), /credential-missing/);
});

test('exact numbers: decimal text survives parsing', () => {
  assert.equal(decimalText(parseExact('{"p":0.00001171}').p), '0.00001171');
  assert.equal(decimalText(parseExact('{"p":1.171e-5}').p), '0.00001171');
  assert.equal(decimalText(parseExact('{"p":98765.43210000}').p), '98765.4321');
  assert.equal(decimalText(parseExact('{"p":1E+3}').p), '1000');
  assert.equal(decimalText('0'), null); assert.equal(decimalText('-1'), null); assert.equal(decimalText('NaN'), null);
  // AUD-080: huge exponents and long text are refused before any string is built.
  const t0 = Date.now();
  for (const x of ['1e-999999999', '1e999999999', '9'.repeat(100000), '1.' + '0'.repeat(500) + '1', '1e17', '1e-41']) assert.equal(decimalText(x), null, x.slice(0, 20));
  assert.ok(Date.now() - t0 < 50, 'bounded time');
  assert.equal(decimalText('1e15'), '1000000000000000');
});

test('community update: exact template, unavailable when missing, scopes named', async () => {
  const x = setup();
  await x.u.cycle();
  const text = formatUpdate(x.file());
  assert.ok(text.startsWith('🕵️ #Crypto Coin Fan Community Update\n\n$CIA Price: 0.00001171 USD\n\n1 Hour Change: +6.10% (top pool)\n6 Hour Change: +3.95% (top pool)\n24 Hour Change: +4.00%\n\n$CIA Market Cap: 11,705 USD\nLiquidity: 12,787 USD\n\n2tkoGDwxfhGhHQrFFMJeVKwif75yGwgoyE9WM7UDpump\n\nMarket data updated: 2025-12-06 05:46 UTC'), text);
  assert.ok(text.endsWith('⚠️ Disclaimer: This coin was named after @JohnKiriakou by fans and is not administered or controlled by him, Ivy Cyber LLC, or PrivacySafe Foundation, Inc. All investments carry risk. This is not financial or investment advice.'));
  assert.equal(TEMPLATE.split('{{').length - 1, 7);
  const empty = formatUpdate(JSON.stringify({v: 1, source: 'CoinGecko', generated: T0, fiats: ['usd'], assets: {}}));
  assert.match(empty, /\$CIA Price: unavailable USD/);
  assert.match(empty, /6 Hour Change: unavailable/);
  rmSync(x.dir, {recursive: true, force: true});
});

test('budget is written to disk before each request, never reset by a damaged file or an earlier clock', async () => {
  const x = setup({budget: 1000});
  let seenOnDisk = [];
  const spy = createUpdater(x.s, {now: () => T0, mock: (path, q) => { seenOnDisk.push(JSON.parse(readFileSync(x.s.state, 'utf8')).used); return fixtures(path, q); }});
  await spy.cycle();
  assert.deepEqual(seenOnDisk, seenOnDisk.map((_, i) => i + 1), 'the count on disk already includes each request when it is made');
  const used = spy.state.used;
  // The clock goes back a month: the count stays.
  const back = createUpdater(x.s, {now: () => T0 - 40 * 86400, mock: fixtures});
  await back.cycle();
  assert.ok(back.state.used > used, 'not reset: ' + back.state.used);
  // A damaged state file: kept aside, and the month counts as spent (no requests at all).
  writeFileSync(x.s.state, '{"v":1,"used":');
  let fetched = 0;
  const after = createUpdater(x.s, {now: () => T0, mock: (p, q) => { fetched++; return fixtures(p, q); }});
  await after.cycle();
  assert.equal(fetched, 0);
  assert.ok(readdirSync(x.dir).some(f => f.startsWith('state.json.damaged-')));
  // A wrong-shaped state counts as damaged too.
  writeFileSync(x.s.state, JSON.stringify({v: 1, month: '2025-12', used: -5}));
  assert.equal(loadState(x.s.state, T0).damaged, true);
  rmSync(x.dir, {recursive: true, force: true});
});

test('single instance: the lock is atomic and a stale lock is recovered', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md-')), file = join(dir, 'state.json.lock');
  const release = acquireLock(file, 101, () => true);
  assert.equal(readFileSync(file, 'utf8'), '101');
  assert.throws(() => acquireLock(file, 202, () => true), /Another market-data updater is running/);
  const release2 = acquireLock(file, 303, pid => pid !== 101);   // 101 is gone: stale
  assert.equal(readFileSync(file, 'utf8'), '303');
  release();   // the old owner's release must not remove the new owner's lock
  assert.ok(existsSync(file));
  release2(); assert.ok(!existsSync(file));
  assert.deepEqual(readdirSync(dir), [], 'no leftovers');
  rmSync(dir, {recursive: true, force: true});
});

// Privacy boundary 1: the upstream transcript (every URL, header and parameter sent
// to CoinGecko) is identical whatever clients do. Run two services side by side for
// the same simulated half hour: one with no client activity, one while the public
// route is hit hard with varied requests (queries, cookies, headers). Compare.
test('upstream transcript is identical with and without client activity', async () => {
  const {default: express} = await import('../../server/node_modules/express/index.js');
  const route = (await import('module')).createRequire(import.meta.url)('../../server/market-data-route.js');
  async function run(withClients) {
    const dir = mkdtempSync(join(tmpdir(), 'md-')), out = join(dir, 'pub', 'market-prices.json');
    const s = {...settings({MD_TRANSPORT: 'subscription', MD_PUBLISH_CONFIRMED: 'yes', MD_OUT: out, MD_STATE: join(dir, 'state.json')})};
    const sent = [];
    const fetchImpl = async (url, opts) => {
      const u = new URL(url);
      sent.push(JSON.stringify({origin: u.origin, path: u.pathname, query: [...u.searchParams].sort(), headers: Object.entries(opts.headers).sort(), method: opts.method, credentials: opts.credentials, referrer: opts.referrerPolicy, redirect: opts.redirect}));
      const q = Object.fromEntries(u.searchParams), path = u.pathname.replace('/api/v3', '');
      return new Response(fixtures(path, q) || '{}', {status: 200, headers: {'content-type': 'application/json'}});
    };
    let t = T0;
    const u = createUpdater(s, {key: SECRET, fetchImpl, now: () => t});
    const app = express(); route.install(app, {market_data: {file: out}});
    const srv = await new Promise(ok => { const x = app.listen(0, '127.0.0.1', () => ok(x)); });
    const base = 'http://127.0.0.1:' + srv.address().port;
    for (let i = 0; i < 30; i++) {
      t = T0 + 60 * i; await u.cycle();
      if (withClients) await Promise.all(Array.from({length: 20}, (_, k) => fetch(base + '/public-data/market-prices.json' + (k % 3 ? '?asset=xmr&addr=44AFF' + k : ''),
        {headers: {cookie: 'w=bc1qcanary' + k, 'x-forwarded-for': '203.0.113.' + k, 'user-agent': 'client ' + k, 'if-none-match': k % 2 ? '"x"' : ''}}).then(r => r.text())));
    }
    srv.close(); rmSync(dir, {recursive: true, force: true});
    return sent;
  }
  const quiet = await run(false), busy = await run(true);
  assert.ok(quiet.length > 60);
  assert.deepEqual(busy, quiet);
  // Boundary 3 (egress): the service talks to one origin only, with the key only in its header.
  for (const r of quiet) { const o = JSON.parse(r); assert.equal(o.origin, new URL(BASE).origin); assert.ok(!r.includes('canary')); }
});

// The market-data service and the price route can't see Locker users: their code
// imports nothing from Locker's storage, accounts or request handling.
test('isolation: the service imports only Node, its own files and the shared registry/price reader', () => {
  const here = new URL('.', import.meta.url).pathname;
  for (const f of ['coingecko.mjs', 'normalize.mjs', 'updater.mjs', 'format-update.mjs', 'verify-live.mjs']) {
    const src = readFileSync(join(here, f), 'utf8');
    for (const m of src.matchAll(/^import .* from '([^']+)';$/gm))
      assert.ok(/^node:/.test(m[1]) || /^\.\/[a-z-]+\.mjs$/.test(m[1]) || /^\.\.\/\.\.\/client\/payments\/src\/(registry|prices)\.mjs$/.test(m[1]), f + ' imports ' + m[1]);
  }
  const routeSrc = readFileSync(join(here, '../../server/market-data-route.js'), 'utf8');
  assert.ok(!/require\('(https?|net|tls|dgram|child_process)'\)|fetch\(/.test(routeSrc), 'the route makes no outbound requests');
  assert.ok(!/req\.(ip|ips|query|cookies|body|socket)|headers\['x-forwarded|remoteAddress/.test(routeSrc), 'the route reads nothing about the visitor but If-None-Match');
});
