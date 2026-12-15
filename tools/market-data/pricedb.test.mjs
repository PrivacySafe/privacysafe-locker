// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Alternative price source (MD_SOURCE=pricedb). No network: a mock, and for the Tor
// path a local fake SOCKS5 proxy in front of a local HTTP server.
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import http from 'node:http';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createPriceDbClient, parseBase, routes, COINS, FX, REQUESTS, latest, UpstreamError} from './pricedb.mjs';
import {createUpdater, settings, plan, fxTicks} from './updater.mjs';
import {mulDecimal, COIN_IDS} from './normalize.mjs';
import {readPrices, priceOf} from '../../client/payments/src/prices.mjs';

const T0 = 1797209217, ONION = 'http://' + 'abcdefghijklmnopqrstuvwxyz234567abcdefghijklmnopqrstuvwx'.slice(0, 56) + '.onion';
const USD = {BTC: '98765.4321', XMR: '361.78', ZEC: '41.5', ETH: '3123.45', SOL: '142.1', USDC: '0.9999', USDT: '1.0002', ADA: '0.123932', AUDD: '0.65'};
const RATE = {EUR: '0.927227', GBP: '0.789', AUD: '1.5384', CAD: '1.4376035201850001'};
function fixture(q, now) {
  if (q.quote === 'fiat.USD' && q.base.startsWith('crypto.')) { const v = USD[q.base.slice(7)]; return v ? '{"results":{"' + (now - 10) + '":' + v + '}}' : '{"results":{}}'; }
  if (q.base === 'fiat.USD') return '{"results":{"' + (Math.floor(now / 3600) * 3600) + '":' + RATE[q.quote.slice(5)] + '}}';
  return null;
}
function setup(env = {}, {mockRoutes, down = new Set()} = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'pdb-'));
  const s = settings({MD_SOURCE: 'pricedb', MD_TRANSPORT: 'mock', MD_OUT: join(dir, 'market-prices.json'), MD_STATE: join(dir, 'state.json'), ...env});
  const calls = [], via = []; let t = T0;
  const mock = (path, q, route) => { via.push(route); if (down.has(route)) throw new UpstreamError('network'); calls.push(path + '?' + new URLSearchParams(q)); return fixture(q, t); };
  const u = createUpdater(s, {mock, mockRoutes, now: () => t});
  return {dir, s, u, calls, via, down, setNow: v => { t = v; }, file: () => readPrices(readFileSync(s.out, 'utf8'))};
}

test('settings: CoinGecko stays the default; the alternative source has its own rules', () => {
  assert.equal(settings({}).source, 'coingecko');
  assert.throws(() => settings({MD_SOURCE: 'other'}), /MD_SOURCE/);
  assert.throws(() => settings({MD_TRANSPORT: 'live'}), /subscription/);
  assert.throws(() => settings({MD_SOURCE: 'pricedb', MD_TRANSPORT: 'subscription'}), /disabled, live or mock/);
  assert.throws(() => settings({MD_SOURCE: 'pricedb', MD_TRANSPORT: 'x402'}), /disabled, live or mock/);
  assert.throws(() => settings({MD_SOURCE: 'pricedb', MD_TRANSPORT: 'live', MD_PRICEDB_URL: ONION}), /MD_PUBLISH_CONFIRMED/);
  const live = env => settings({MD_SOURCE: 'pricedb', MD_TRANSPORT: 'live', MD_PUBLISH_CONFIRMED: 'yes', ...env});
  assert.deepEqual(live({MD_PRICEDB_URL: ONION}).pricedb, {base: ONION, fallback: null, socks: '127.0.0.1:9050', direct: false}, 'an onion address goes through Tor by default');
  assert.deepEqual(live({MD_PRICEDB_URL: 'https://prices.example'}).pricedb, {base: 'https://prices.example', fallback: null, socks: null, direct: false});
  assert.equal(live({MD_PRICEDB_URL: 'https://prices.example', MD_TOR_SOCKS: '127.0.0.1:9150'}).pricedb.socks, '127.0.0.1:9150');
  assert.throws(() => live({MD_PRICEDB_URL: 'http://prices.example'}), /only for \.onion/);
  assert.throws(() => live({MD_PRICEDB_URL: 'https://prices.example/v3?x=1'}), /only a scheme and host/);
  assert.throws(() => live({MD_PRICEDB_URL: 'https://u:p@prices.example'}), /only a scheme and host/);
  assert.throws(() => live({MD_PRICEDB_URL: ONION, MD_TOR_SOCKS: '10.0.0.5:9050'}), /local address/);
  assert.throws(() => live({}), /MD_PRICEDB_URL/);
  assert.equal(plan(live({MD_PRICEDB_URL: ONION})).month, 31 * (1440 * Object.keys(COINS).length + 1440 / 5 * FX.length));
});

test('the catalog covers every registry coin with a price id, and nothing else can be asked', () => {
  for (const id of COIN_IDS) assert.ok(Object.hasOwn(COINS, id), 'no code for ' + id);
  assert.deepEqual(REQUESTS.price('monero'), {base: 'crypto.XMR', quote: 'fiat.USD'});
  assert.deepEqual(REQUESTS.fx('cad'), {base: 'fiat.USD', quote: 'fiat.CAD'});
  assert.throws(() => REQUESTS.price('shitcoin'), /not-in-catalog/);
  assert.throws(() => REQUESTS.fx('usd'), /not-in-catalog/);
});

test('one cycle publishes a PriceDB file: dollar prices as sent, other currencies converted exactly', async () => {
  const {dir, u, file} = setup();
  await u.cycle();
  const d = file();
  assert.equal(d.source, 'PriceDB');
  assert.equal(d.assets.xmr.p.usd, '361.78');
  assert.equal(d.assets.xmr.p.eur, mulDecimal('361.78', '0.927227'));
  assert.equal(d.assets.xmr.p.eur, '335.45218406', 'same as the source gives for XMR in EUR');
  assert.equal(d.assets.btc.p.cad, mulDecimal('98765.4321', '1.4376035201850001'));
  assert.equal(d.assets.lightning.p.usd, d.assets.btc.p.usd, 'Lightning is priced as BTC');
  assert.equal(d.assets['zec-t'].p.usd, '41.5');
  assert.equal(d.assets.xmr.t, T0 - 10, 'source time of the dollar price');
  assert.equal(d.assets['cia-sol'], undefined, 'no price for coins the source lacks');
  assert.equal(d.assets.xmr.c24, undefined, 'no market facts this source does not give');
  assert.equal(priceOf(d, 'xmr', 'eur', T0).price, '335.45218406');
  rmSync(dir, {recursive: true, force: true});
});

test('the request schedule is fixed: same catalog in the same order every minute, rates every fifth', async () => {
  const a = setup(), b = setup();
  for (let i = 0; i < 12; i++) { a.setNow(T0 + 60 * i); b.setNow(T0 + 60 * i); await a.u.cycle(); await b.u.cycle(); }
  assert.deepEqual(a.calls, b.calls);
  const perMinute = Object.keys(COINS).length;
  assert.equal(a.calls.length, 12 * perMinute + 3 * FX.length);
  assert.ok(a.calls.every(c => /^\/v3\/rates\?base=(crypto\.[A-Z]+&quote=fiat\.USD|fiat\.USD&quote=fiat\.(EUR|GBP|AUD|CAD))$/.test(c)), 'only catalog requests');
  rmSync(a.dir, {recursive: true, force: true}); rmSync(b.dir, {recursive: true, force: true});
});

test('exchange rates older than two hours are not used; dollar prices still publish', async () => {
  const {dir, u, setNow, file} = setup();
  await u.cycle();
  u.state.fx = Object.fromEntries(Object.entries(u.state.fx).map(([k, v]) => [k, {...v, t: v.t - 3 * 3600}]));
  setNow(T0 + 60); await u.cycle();
  const d = file();
  assert.equal(d.assets.xmr.p.usd, '361.78'); assert.equal(d.assets.xmr.p.eur, undefined);
  rmSync(dir, {recursive: true, force: true});
});

test('switching sources never mixes values from the other source', async () => {
  const {dir, s} = setup();
  writeFileSync(s.state, JSON.stringify({v: 1, month: '2026-12', used: 5, tick: 3, source: 'coingecko', assets: {btc: {p: {usd: '1'}, t: T0 - 5, c24: 9, mc: 5}}, info: {}, hist: {btc: [[T0 - 100, '1']]}, errors: {}, key: null, maxT: T0}));
  const u = createUpdater(s, {mock: (p, q) => fixture(q, T0), now: () => T0});
  await u.cycle();
  const d = readPrices(readFileSync(s.out, 'utf8'));
  assert.equal(d.assets.btc.p.usd, '98765.4321'); assert.equal(d.assets.btc.c24, undefined); assert.equal(d.assets.btc.mc, undefined);
  rmSync(dir, {recursive: true, force: true});
});

test('responses: newest entry wins; damaged or oversized answers give no price', async () => {
  assert.deepEqual(latest({results: {'1797206400': {n: '1'}, '1797209217': {n: '2'}}}), {t: 1797209217, n: '2'});
  assert.equal(latest({results: {'x': {n: '1'}}}), null);
  assert.equal(latest({error: 'no'}), null);
  const c = body => createPriceDbClient({transport: 'mock', mock: () => body});
  await assert.rejects(c('<html>').request('price', 'monero'), /bad-json/);
  await assert.rejects(c('x'.repeat((1 << 20) + 1)).request('price', 'monero'), /too-large/);
  await assert.rejects(c('{"results":{}}').request('price', 'monero'), /bad-json/);
  await assert.rejects(createPriceDbClient().request('price', 'monero'), /disabled/);
});

test('an .onion source is reached only through the SOCKS port, by name, never resolved locally', async () => {
  const seen = [];
  const api = http.createServer((req, res) => { seen.push({url: req.url, host: req.headers.host, cookie: req.headers.cookie, referer: req.headers.referer}); res.writeHead(200, {'content-type': 'application/json'}); res.end('{"results":{"' + T0 + '":361.78}}'); });
  await new Promise(r => api.listen(0, '127.0.0.1', r));
  const names = [];
  const socks = net.createServer(c => {
    let buf = Buffer.alloc(0), step = 0;
    c.on('data', d => {
      buf = Buffer.concat([buf, d]);
      if (step === 0 && buf.length >= 3) { assert.deepEqual([...buf.subarray(0, 3)], [5, 1, 0]); buf = buf.subarray(3); step = 1; c.write(Buffer.from([5, 0])); }
      if (step === 1 && buf.length >= 5) {
        assert.equal(buf[3], 3, 'connect by host name (Tor resolves it)');
        const n = buf[4]; if (buf.length < 5 + n + 2) return;
        names.push(buf.subarray(5, 5 + n).toString() + ':' + buf.readUInt16BE(5 + n));
        const rest = buf.subarray(7 + n); step = 2;
        const up = net.connect(api.address().port, '127.0.0.1', () => { c.write(Buffer.from([5, 0, 0, 1, 127, 0, 0, 1, 0, 80])); if (rest.length) up.write(rest); c.pipe(up); up.pipe(c); });
        c.removeAllListeners('data');
      }
    });
  });
  await new Promise(r => socks.listen(0, '127.0.0.1', r));
  try {
    const client = createPriceDbClient({transport: 'live', base: ONION, socks: '127.0.0.1:' + socks.address().port});
    assert.deepEqual(await client.request('price', 'monero'), {t: T0, n: '361.78'});
    assert.deepEqual(names, [parseBase(ONION).host + ':80']);
    assert.equal(seen[0].url, '/v3/rates?base=crypto.XMR&quote=fiat.USD');
    assert.equal(seen[0].cookie, undefined); assert.equal(seen[0].referer, undefined);
    assert.throws(() => createPriceDbClient({transport: 'live', base: ONION}), /MD_TOR_SOCKS/);
  } finally { api.close(); socks.close(); }
});

test('a refused SOCKS connection gives no price', async () => {
  const socks = net.createServer(c => c.once('data', () => c.end(Buffer.from([5, 0xff]))));
  await new Promise(r => socks.listen(0, '127.0.0.1', r));
  try {
    await assert.rejects(createPriceDbClient({transport: 'live', base: ONION, socks: '127.0.0.1:' + socks.address().port, timeout: 3000}).request('fx', 'eur'), /tor-refused/);
  } finally { socks.close(); }
});

test('interval: 20 to 300 seconds; exchange rates stay about every 5 minutes', async () => {
  for (const v of ['19', '301', '30.5', 'x']) assert.throws(() => settings({MD_SOURCE: 'pricedb', MD_PRICEDB_INTERVAL: v}), /MD_PRICEDB_INTERVAL/);
  assert.equal(settings({MD_SOURCE: 'pricedb'}).interval, 60);
  assert.equal(settings({}).interval, 60, 'CoinGecko unchanged');
  const s30 = settings({MD_SOURCE: 'pricedb', MD_PRICEDB_INTERVAL: '30'});
  assert.equal(fxTicks(s30), 10);
  assert.equal(plan(s30).month, 31 * (2880 * Object.keys(COINS).length + 288 * FX.length));
  const {dir, u, file, calls, setNow} = setup({MD_PRICEDB_INTERVAL: '30'});
  for (let i = 0; i < 10; i++) { setNow(T0 + 30 * i); await u.cycle(); }
  assert.equal(file().interval, 30);
  assert.equal(calls.filter(c => c.includes('base=fiat.USD')).length, FX.length, 'rates once in 10 cycles of 30 s');
  rmSync(dir, {recursive: true, force: true});
});

test('routes: onion, then the https fallback through Tor; leaving Tor only when asked', () => {
  const tor = '127.0.0.1:9050', https = 'https://prices.example';
  assert.deepEqual(routes({base: ONION, socks: tor}).map(r => r.name), ['onion']);
  assert.deepEqual(routes({base: ONION, fallback: https, socks: tor}).map(r => r.name), ['onion', 'fallback-tor']);
  assert.deepEqual(routes({base: ONION, fallback: https, socks: tor, direct: true}).map(r => r.name), ['onion', 'fallback-tor', 'fallback-direct']);
  assert.ok(routes({base: ONION, fallback: https, socks: tor})[1].tor, 'fallback goes through Tor');
  assert.equal(routes({base: ONION, fallback: https, socks: tor, direct: true})[2].tor, null);
  assert.throws(() => routes({base: ONION, fallback: 'http://prices.example', socks: tor}), /only for \.onion/);
  assert.throws(() => routes({base: ONION, fallback: ONION, socks: tor}), /https/);
  assert.throws(() => routes({base: ONION, socks: tor, direct: true}), /FALLBACK/);
  const live = env => settings({MD_SOURCE: 'pricedb', MD_TRANSPORT: 'live', MD_PUBLISH_CONFIRMED: 'yes', MD_PRICEDB_URL: ONION, ...env});
  assert.equal(live({MD_PRICEDB_FALLBACK_URL: https}).pricedb.direct, false, 'direct is off unless set');
  assert.equal(live({MD_PRICEDB_FALLBACK_URL: https, MD_PRICEDB_DIRECT: 'yes'}).pricedb.direct, true);
  assert.throws(() => live({MD_PRICEDB_FALLBACK_URL: https, MD_PRICEDB_DIRECT: 'true'}), /yes or no/);
  assert.throws(() => live({MD_PRICEDB_FALLBACK_URL: 'http://prices.example'}), /only for \.onion/);
});

test('fallback: when the onion fails, the same requests go to the fallback; the onion is retried after 10 minutes', async () => {
  const {dir, u, file, calls, via, down, setNow} = setup({}, {mockRoutes: ['onion', 'fallback-tor'], down: new Set(['onion'])});
  await u.cycle();
  assert.equal(u.state.route, 'fallback-tor');
  assert.equal(file().assets.xmr.p.usd, '361.78', 'prices still published');
  assert.deepEqual(via.slice(0, 3), ['onion', 'onion', 'fallback-tor'], 'one retry on the onion, then the fallback');
  const first = calls.slice();
  const sawOnion = () => via.filter(r => r === 'onion').length;
  const before = sawOnion();
  for (let i = 1; i < 10; i++) { setNow(T0 + 60 * i); await u.cycle(); }
  assert.equal(sawOnion(), before, 'no onion attempts during the 10 minutes');
  down.clear();
  setNow(T0 + 600); await u.cycle();
  assert.equal(u.state.route, 'onion', 'back on the onion once it works');
  const a = setup(); await a.u.cycle();
  assert.deepEqual(first, a.calls, 'the fallback gets exactly the same requests');
  rmSync(dir, {recursive: true, force: true}); rmSync(a.dir, {recursive: true, force: true});
});

test('a rejected request is not a reason to change route; all routes down gives no new prices', async () => {
  const c = createPriceDbClient({transport: 'mock', mockRoutes: ['onion', 'fallback-tor'], mock: (p, q, r) => { if (r === 'onion') throw new UpstreamError('rejected', 400); return '{"results":{"1797209217":1}}'; }});
  const sess = c.session();
  await assert.rejects(sess.request('price', 'monero'), /rejected/);
  assert.equal(sess.route(), 'onion');
  const {dir, u, setNow, s} = setup({}, {mockRoutes: ['onion', 'fallback-tor'], down: new Set(['onion', 'fallback-tor'])});
  await u.cycle();
  assert.ok(u.state.errors.network > 0);
  assert.throws(() => readFileSync(s.out, 'utf8'), /ENOENT/, 'nothing published without prices');
  rmSync(dir, {recursive: true, force: true});
});

test('one connection per cycle: a whole cycle goes down one Tor stream', async () => {
  let n = 0;
  const api = http.createServer((req, res) => { n++; res.writeHead(200, {'content-type': 'application/json'}); res.end('{"results":{"' + T0 + '":1.5}}'); });
  await new Promise(r => api.listen(0, '127.0.0.1', r));
  let connects = 0;
  const socks = net.createServer(c => {
    connects++; let buf = Buffer.alloc(0), step = 0;
    c.on('data', d => {
      buf = Buffer.concat([buf, d]);
      if (step === 0 && buf.length >= 3) { buf = buf.subarray(3); step = 1; c.write(Buffer.from([5, 0])); }
      if (step === 1 && buf.length >= 5) { const k = buf[4]; if (buf.length < 7 + k) return; step = 2; c.removeAllListeners('data');
        const up = net.connect(api.address().port, '127.0.0.1', () => { c.write(Buffer.from([5, 0, 0, 1, 127, 0, 0, 1, 0, 80])); c.pipe(up); up.pipe(c); }); }
    });
  });
  await new Promise(r => socks.listen(0, '127.0.0.1', r));
  try {
    const sess = createPriceDbClient({transport: 'live', base: ONION, socks: '127.0.0.1:' + socks.address().port}).session();
    for (const id of ['bitcoin', 'monero', 'zcash']) await sess.request('price', id);
    for (const f of FX) await sess.request('fx', f);
    sess.close();
    assert.equal(n, 3 + FX.length); assert.equal(connects, 1);
  } finally { api.close(); socks.close(); api.closeAllConnections(); }
});

test('backup mode: CoinGecko stays the source; the alternative source is used only while CoinGecko fails', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bk-'));
  assert.throws(() => settings({MD_BACKUP_SOURCE: 'other'}), /pricedb/);
  assert.throws(() => settings({MD_SOURCE: 'pricedb', MD_BACKUP_SOURCE: 'pricedb'}), /MD_SOURCE=coingecko/);
  assert.throws(() => settings({MD_TRANSPORT: 'subscription', MD_PUBLISH_CONFIRMED: 'yes', MD_BACKUP_SOURCE: 'pricedb'}), /MD_PRICEDB_URL/);
  const live = settings({MD_TRANSPORT: 'subscription', MD_PUBLISH_CONFIRMED: 'yes', MD_BACKUP_SOURCE: 'pricedb', MD_PRICEDB_URL: ONION, MD_PRICEDB_FALLBACK_URL: 'https://prices.example'});
  assert.deepEqual(live.backup.pricedb, {base: ONION, fallback: 'https://prices.example', socks: '127.0.0.1:9050', direct: false});
  const s = settings({MD_TRANSPORT: 'mock', MD_BACKUP_SOURCE: 'pricedb', MD_OUT: join(dir, 'market-prices.json'), MD_STATE: join(dir, 'state.json')});
  let t = T0, cgDown = false;
  const cgCalls = [], bkCalls = [];
  const cg = (path, q) => { cgCalls.push(path); if (cgDown && path === '/simple/price') return null;
    if (path === '/simple/price') return JSON.stringify(Object.fromEntries(q.ids.split(',').map(id => [id, {usd: 100, eur: 90, gbp: 80, aud: 150, cad: 135, last_updated_at: t - 20}])));
    return null; };
  const u = createUpdater(s, {mock: cg, backupMock: (p, q) => { bkCalls.push(q.base + '/' + q.quote); return fixture(q, t); }, now: () => t});
  const src = () => readPrices(readFileSync(s.out, 'utf8')).source;
  await u.cycle(); assert.equal(src(), 'CoinGecko'); assert.equal(bkCalls.length, 0, 'no backup requests while CoinGecko works');
  cgDown = true;
  t += 60; await u.cycle(); assert.equal(src(), 'CoinGecko', 'one failure: previous CoinGecko prices stay');
  assert.equal(bkCalls.length, 0);
  t += 60; await u.cycle(); assert.equal(src(), 'PriceDB', 'two in a row: the backup publishes');
  assert.equal(readPrices(readFileSync(s.out, 'utf8')).assets.xmr.p.usd, '361.78');
  assert.ok(bkCalls.length >= Object.keys(COINS).length);
  cgDown = false;
  t += 60; await u.cycle(); assert.equal(src(), 'CoinGecko', 'back to CoinGecko as soon as it answers');
  assert.equal(readPrices(readFileSync(s.out, 'utf8')).assets.xmr.p.usd, '100');
  assert.ok(!readFileSync(s.state, 'utf8').includes('361.78'), 'backup values never stored in the CoinGecko state');
  rmSync(dir, {recursive: true, force: true});
});

test('batch: measured from the source\'s own update times, never below the interval', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bt-'));
  const s = settings({MD_SOURCE: 'pricedb', MD_TRANSPORT: 'mock', MD_OUT: join(dir, 'm.json'), MD_STATE: join(dir, 's.json')});
  let t = T0;
  // The source publishes a new batch every 10 minutes, stamped on the 10-minute mark.
  const src = () => Math.floor((t - 90) / 600) * 600;
  const u = createUpdater(s, {mock: (p, q) => q.base === 'fiat.USD' ? fixture(q, t) : '{"results":{"' + src() + '":' + (USD[q.base.slice(7)] || 1) + '}}', now: () => t});
  const batch = () => readPrices(readFileSync(s.out, 'utf8')).batch;
  await u.cycle(); assert.equal(batch(), 60, 'unknown until two batches are seen: our own interval');
  for (let i = 1; i <= 25; i++) { t = T0 + 60 * i; await u.cycle(); }
  assert.equal(batch(), 600);
  rmSync(dir, {recursive: true, force: true});
});

test('recovery needs usable prices: an HTTP success with an empty or stale answer is still a failure', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rc-'));
  const s = settings({MD_TRANSPORT: 'mock', MD_BACKUP_SOURCE: 'pricedb', MD_OUT: join(dir, 'market-prices.json'), MD_STATE: join(dir, 'state.json')});
  let t = T0, answer = 'good';
  const cg = (path, q) => {
    if (path !== '/simple/price') return null;
    if (answer === 'empty') return '{}';
    const at = answer === 'stale' ? t - 3600 : t - 20;
    return JSON.stringify(Object.fromEntries(q.ids.split(',').map(id => [id, {usd: 100, eur: 90, gbp: 80, aud: 150, cad: 135, last_updated_at: at}])));
  };
  const u = createUpdater(s, {mock: cg, backupMock: (p, q) => fixture(q, t), now: () => t});
  const src = () => readPrices(readFileSync(s.out, 'utf8')).source;
  await u.cycle(); assert.equal(src(), 'CoinGecko');
  answer = 'empty';
  t += 60; await u.cycle(); t += 60; await u.cycle();
  assert.equal(src(), 'PriceDB', 'two empty answers in a row count as two failures');
  answer = 'stale';
  t += 60; await u.cycle();
  assert.equal(src(), 'PriceDB', 'an answer with only hour-old prices is not a recovery');
  answer = 'good';
  t += 60; await u.cycle();
  assert.equal(src(), 'CoinGecko', 'usable prices end the backup');
  rmSync(dir, {recursive: true, force: true});
});

test('a route that answers without usable prices is treated as failing; Tor-only never leaves Tor', async () => {
  let onion = 'empty';
  const via = [];
  const dir = mkdtempSync(join(tmpdir(), 'ru-'));
  const s = settings({MD_SOURCE: 'pricedb', MD_TRANSPORT: 'mock', MD_OUT: join(dir, 'market-prices.json'), MD_STATE: join(dir, 'state.json')});
  let t = T0;
  const mock = (path, q, route) => { via.push(route); if (route === 'onion' && onion === 'empty') return '{"results":{}}'; return fixture(q, t); };
  const u = createUpdater(s, {mock, mockRoutes: ['onion', 'fallback-tor'], now: () => t});
  await u.cycle();
  assert.equal(u.state.route, 'fallback-tor', 'HTTP success without prices: the cycle moved to the fallback');
  assert.equal(readPrices(readFileSync(s.out, 'utf8')).assets.xmr.p.usd, '361.78', 'and published');
  assert.ok(u.state.errors.unusable >= 1);
  // After 10 minutes the onion is tried again; still empty, so it is not taken as recovered.
  for (let i = 1; i <= 10; i++) { t = T0 + 60 * i; await u.cycle(); }
  assert.equal(u.state.route, 'fallback-tor');
  assert.ok(u.state.retryAt > u.state.tick, 'another 10 minutes on the fallback');
  onion = 'good';
  for (let i = 11; i <= 21; i++) { t = T0 + 60 * i; await u.cycle(); }
  assert.equal(u.state.route, 'onion', 'back once the onion gives usable prices');
  // Tor-only settings have no direct route at all: nothing to fall back to silently.
  assert.deepEqual(routes({base: ONION, fallback: 'https://prices.example', socks: '127.0.0.1:9050'}).map(r => r.name), ['onion', 'fallback-tor']);
  assert.ok(routes({base: ONION, fallback: 'https://prices.example', socks: '127.0.0.1:9050'}).every(r => r.tor), 'every route goes through Tor');
  rmSync(dir, {recursive: true, force: true});
});
