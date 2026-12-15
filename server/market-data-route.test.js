// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const express = require('express'), route = require('./market-data-route');
function serve(config) {
  const app = express(); route.install(app, config);
  return new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
}
function get(s, p) {
  return new Promise((ok, no) => http.get({host: '127.0.0.1', port: s.address().port, path: p}, res => { let b = ''; res.on('data', d => b += d); res.on('end', () => ok({status: res.statusCode, headers: res.headers, body: b})); }).on('error', no));
}
const NOW = Math.floor(Date.now() / 1000);
const GOOD = {v: 1, source: 'CoinGecko', generated: NOW, interval: 60, fiats: ['usd'], assets: {btc: {p: {usd: '90000.5'}, t: NOW - 10}}};
const URL = '/public-data/market-prices.json';
test('price file: only the validated snapshot is served; off, missing, broken or oversized files are not', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-')), file = path.join(dir, 'market-prices.json');
  let s = await serve({});
  assert.equal((await get(s, URL)).status, 404); s.close();
  s = await serve({market_data: {file}});
  assert.equal((await get(s, URL)).status, 404, 'no file yet: market data is off');
  // Extra fields, unknown assets and non-schema values never reach a page.
  fs.writeFileSync(file, JSON.stringify(Object.assign({}, GOOD, {secret: 'x', assets: {btc: Object.assign({}, GOOD.assets.btc, {who: 'someone'}), evil: {p: {usd: '1'}, t: NOW}}})));
  let r = await get(s, URL);
  assert.equal(r.status, 200);
  assert.deepEqual(JSON.parse(r.body), GOOD);
  assert.doesNotMatch(r.body, /secret|someone|evil/);
  assert.match(r.headers['content-type'], /application\/json/); assert.equal(r.headers['x-content-type-options'], 'nosniff');
  assert.equal(r.headers['set-cookie'], undefined);
  assert.match(r.headers.etag, /^"[0-9a-f]{32}"$/);
  const etag = r.headers.etag;
  const again = await new Promise(ok => http.get({host: '127.0.0.1', port: s.address().port, path: URL, headers: {'if-none-match': etag}}, res => { res.resume(); res.on('end', () => ok(res.statusCode)); }));
  assert.equal(again, 304);
  // The ETag depends on the served content only: the same snapshot written differently has the same ETag.
  await new Promise(ok => setTimeout(ok, 20));
  fs.writeFileSync(file, JSON.stringify(Object.assign({junk: 1}, GOOD), null, 2));
  r = await get(s, URL); assert.equal(r.headers.etag, etag);
  fs.writeFileSync(file, '{"v":'); assert.equal((await get(s, URL)).status, 503);
  fs.writeFileSync(file, JSON.stringify({v: 1})); assert.equal((await get(s, URL)).status, 503, 'schema');
  fs.writeFileSync(file, JSON.stringify(Object.assign({}, GOOD, {pad: 'a'.repeat(route.MAX)}))); assert.equal((await get(s, URL)).status, 503, 'size');
  // A symbolic link is never followed, even to a valid file.
  const real = path.join(dir, 'real.json'); fs.writeFileSync(real, JSON.stringify(GOOD)); fs.rmSync(file); fs.symlinkSync(real, file);
  assert.equal((await get(s, URL)).status, 503, 'symlink');
  s.close(); fs.rmSync(dir, {recursive: true, force: true});
});
test('price file path is validated', () => {
  assert.throws(() => route.validate({market_data: {file: '/x/market-prices.json', extra: 1}}));
  assert.throws(() => route.validate({market_data: {file: '/srv/public-data/other.json'}}), /named market-prices.json/);
  assert.throws(() => route.validate({path: {store: '/srv/store'}, market_data: {file: '/srv/store/market-prices.json'}}));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-')), link = path.join(dir, 'pd'); fs.symlinkSync(os.tmpdir(), link);
  assert.throws(() => route.validate({market_data: {file: path.join(link, 'market-prices.json')}}), /symbolically linked/);
  const c = {path: {store: '/srv/store'}, market_data: {file: '/srv/public-data/market-prices.json'}}; route.validate(c);
  assert.equal(c.market_data.file, '/srv/public-data/market-prices.json');
  fs.rmSync(dir, {recursive: true, force: true});
});

test('price file from the alternative source is served with its source label', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-')), file = path.join(dir, 'market-prices.json');
  const alt = Object.assign({}, GOOD, {source: 'PriceDB'});
  fs.writeFileSync(file, JSON.stringify(alt));
  const s = await serve({market_data: {file}});
  const r = await get(s, URL);
  assert.equal(r.status, 200); assert.deepEqual(JSON.parse(r.body), alt);
  fs.writeFileSync(file, JSON.stringify(Object.assign({}, GOOD, {source: 'Elsewhere'})));
  assert.equal((await get(s, URL + '?x')).status === 200 && JSON.parse((await get(s, URL)).body).source === 'Elsewhere', false);
  s.close(); fs.rmSync(dir, {recursive: true, force: true});
});
