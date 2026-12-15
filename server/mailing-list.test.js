/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto'), http = require('node:http');
const ML = require('./mailing-list');
const {create_app, init_defaults} = require('./server');
test('only an https address with a host name and nothing identifying is accepted', () => {
  for (const ok of ['https://example.org/locker-updates/', 'https://updates.example.org/?product=locker']) assert.ok(ML.validUrl(ok), ok);
  for (const bad of ['http://example.org/', 'javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'https://user:pw@example.org/', 'https://user@example.org/',
    'https://192.0.2.1/', 'https://localhost/', 'https://example.org/\nx', 'https://exa mple.org/', 'https://example.org/"><script>', '//example.org/', 'example.org', '', 'https://' + 'a'.repeat(2050) + '.org/'])
    assert.ok(!ML.validUrl(bad), bad);
});
test('a malformed setting stops the server; a missing address only turns the invitation off', () => {
  for (const m of [{url: 'http://example.org/'}, {enabled: 'yes', url: 'https://example.org/'}, {enabled: true, url: 'https://example.org/', extra: 1}, 'https://example.org/', []])
    assert.throws(() => ML.check({mailing_list: m}), /mailing_list/);
  for (const m of [undefined, null, {}, {enabled: false, url: ''}, {enabled: true, url: ''}, {enabled: true}]) assert.doesNotThrow(() => ML.check({mailing_list: m}));
  assert.equal(ML.settings({deployment: 'test', mailing_list: {enabled: true, url: ''}}), null);
});
test('shown on free deployments only, and only when turned on with a valid address', () => {
  const m = {enabled: true, url: 'https://example.org/locker-updates/'};
  assert.deepEqual(ML.settings({deployment: 'test', mailing_list: m}), {url: 'https://example.org/locker-updates/'});
  assert.deepEqual(ML.settings({mailing_list: m}), {url: 'https://example.org/locker-updates/'}, 'an older free install');
  assert.equal(ML.settings({deployment: 'production', mailing_list: m}), null);
  assert.equal(ML.settings({deployment: 'test', access: {enabled: true}, mailing_list: m}), null, 'access needed: the paid modal stays');
  assert.equal(ML.settings({deployment: 'test', mailing_list: {enabled: false, url: m.url}}), null);
  assert.equal(ML.settings({deployment: 'test'}), null, 'existing installations without the setting');
});
test('/settings.json carries the address unchanged for every visitor, and nothing else about it', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-ml-'));
  const config = {delete_key: crypto.randomBytes(32).toString('hex'), maximum_file_size: 1048576, access: {enabled: false}, deployment: 'test',
    path: {store: path.join(dir, 'store'), client: path.join(__dirname, '..', 'client')}, public_origin: 'https://locker.example.test',
    short_links: {enabled: false}, mailing_list: {enabled: true, url: 'https://example.org/locker-updates/'}};
  init_defaults(config); for (const d of [config.path.store, config.path.temp, config.path.reservations, config.path.short_links]) fs.mkdirSync(d, {recursive: true});
  const server = http.createServer(create_app(config)); await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const get = (h) => new Promise((res, rej) => http.get({host: '127.0.0.1', port: server.address().port, path: '/settings.json', headers: h}, (r) => { let b = ''; r.on('data', (c) => b += c); r.on('end', () => res(JSON.parse(b))); }).on('error', rej));
  const a = await get({'User-Agent': 'one', 'X-Forwarded-For': '192.0.2.1'}), b = await get({'User-Agent': 'two', Cookie: 'x=1'});
  assert.deepEqual(a.mailing_list, {url: 'https://example.org/locker-updates/'}); assert.deepEqual(a.mailing_list, b.mailing_list);
  server.close(); fs.rmSync(dir, {recursive: true});
  assert.ok(!fs.readdirSync(__dirname).some((f) => /subscri|newsletter|mailing.*\.(db|json)$/i.test(f)), 'no subscription store in Locker');
});
