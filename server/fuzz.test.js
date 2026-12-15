/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Hostile input on every route: wrong types, prototype-pollution keys, deep nesting,
 * oversized and malformed bodies, path tricks, header injection. Every answer must be
 * a deliberate refusal (never a 5xx or a stack trace), no route may set a cookie, no
 * prototype may change, and the server must keep answering afterwards.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), crypto = require('crypto');
const { create_app, init_defaults } = require('./server.js');

function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-fuzz-'));
  const secret = crypto.randomBytes(32).toString('hex');
  const config = { delete_key: crypto.randomBytes(32).toString('hex'), maximum_file_size: 4096,
    path: { store: path.join(dir, 'store'), client: path.join(__dirname, '..', 'client'), reports: path.join(dir, 'reports') },
    upload_rate_limit: { enabled: true, max_requests: 1000, window_seconds: 60 },
    access: { enabled: true, secret, accounts_dir: path.join(dir, 'accounts') },
    short_links: { enabled: true, domain: 'short.test' }, public_origin: 'https://locker.test' };
  init_defaults(config);
  for (const d of [config.path.store, config.path.temp, config.path.reservations, config.path.short_links, config.path.reports]) fs.mkdirSync(d, { recursive: true });
  require('./access').validate(config);
  const server = create_app(config).listen(0);
  return { config, port: server.address().port, done: () => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
}
function req(port, method, p, headers, body) {
  return new Promise((resolve) => {
    const r = http.request({ port, method, path: p, headers: headers || {} }, (res) => {
      const c = []; res.on('data', (d) => c.push(d)); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(c).toString() }));
    });
    r.on('error', (e) => resolve({ status: 0, headers: {}, body: String(e) })); r.end(body);
  });
}
const nest = (n) => { let v = '"x"'; for (let i = 0; i < n; i++) v = '{"a":' + v + '}'; return v; };
const BODIES = ['', 'null', 'true', '42', '"text"', '[]', '[[[[]]]]', '{', '{"a":', '\u0000\u0001\u0002', '\uFEFF{}', nest(500),
  '{"__proto__":{"polluted":1}}', '{"constructor":{"prototype":{"polluted":1}}}', '{"email":{"$ne":null}}', '{"email":["member@example.org"]}',
  '{"email":"member@example.org\\r\\nSet-Cookie: x=1"}', '{"email":"' + 'a'.repeat(5000) + '@example.org"}', '{"email":"<script>alert(1)</script>@example.org"}',
  '{"ident":"../../etc/passwd"}', '{"ident":"' + 'A'.repeat(22) + '\\u0000"}', '{"ident":{"toString":"x"}}', '{"delkey":"' + 'f'.repeat(64) + '","ident":["a"]}',
  '{"code":"' + 'g'.repeat(64) + '","email":"member@example.org"}', '{"id":"\\u202Eevil","answer":[1,2,3]}', JSON.stringify({ a: 'x'.repeat(300000) })];
const TYPES = ['application/json', 'text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=zz', 'application/json; charset=utf-16'];
const POSTS = ['/up', '/del', '/api/report', '/api/access/redeem', '/api/access/setup', '/api/access/challenge', '/api/access/answer', '/api/access/revoke'];
const GETS = ['/s/' + 'A'.repeat(16), '/s/..%2F..%2Fetc%2Fpasswd', '/s/%00', '/s/<script>', '/store/../../etc/passwd', '/store/%2e%2e%2fserver.conf', '/store/' + 'A'.repeat(22) + '%00',
  '/store/' + 'A'.repeat(5000), '/settings.json?x=<script>', '/api/access/settings', '/api/access/status', '/index.html/../../server/server.js', '/%2e%2e/server/server.conf',
  '/js/../../server/server.conf', '/.git/config', '/server.conf', '/store/', '/s/'];

test('every POST route refuses hostile bodies deliberately, without a 5xx or a cookie', async () => {
  const s = setup(); const seen = {};
  try {
    // Every hostile body as JSON; a representative handful as each other content type.
    for (const route of POSTS) for (const type of TYPES) for (const body of (type === 'application/json' ? BODIES : BODIES.filter((_, i) => i % 5 === 0))) {
      const r = await req(s.port, 'POST', route, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(body) }, body);
      assert.ok(r.status >= 200 && r.status < 500, route + ' ' + type + ' ' + body.slice(0, 40) + ' -> ' + r.status);
      assert.ok(!r.headers['set-cookie'], 'no cookies: ' + route);
      assert.ok(!/at [\w.<>]+ \(|node_modules|\/home\/|Error: /.test(r.body), 'no stack traces: ' + route + ' ' + r.body.slice(0, 80));
      seen[r.status] = (seen[r.status] || 0) + 1;
    }
    assert.strictEqual(({}).polluted, undefined, 'Object.prototype unchanged');
    assert.strictEqual((await req(s.port, 'GET', '/settings.json')).status, 200, 'still answering');
  } finally { s.done(); }
});

test('GET routes refuse path tricks and never serve server files', async () => {
  const s = setup();
  try {
    for (const p of GETS) {
      const r = await req(s.port, 'GET', p);
      assert.ok(r.status < 500, p + ' -> ' + r.status);
      assert.ok(!/delete_key|api_key|"secret"|\[core\]|module\.exports/.test(r.body), 'leaked server file at ' + p);
      assert.ok(!r.headers['set-cookie'], 'no cookies at ' + p);
    }
  } finally { s.done(); }
});

test('header tricks are ignored: huge headers, odd methods, forged forwarding', async () => {
  const s = setup();
  try {
    for (const [m, h] of [['TRACE', {}], ['PUT', {}], ['DELETE', {}], ['OPTIONS', {}], ['GET', { 'X-Forwarded-For': '1.2.3.4, <script>' }], ['GET', { 'Host': 'evil.example' }], ['GET', { 'X-Locker-Access': 'x'.repeat(4000) }]]) {
      const r = await req(s.port, m, '/settings.json', h);
      assert.ok(r.status !== 0 && r.status < 500, m + ' ' + JSON.stringify(h).slice(0, 40) + ' -> ' + r.status);
      assert.ok(!/evil\.example|<script>/.test(r.body), 'reflected input');
    }
  } finally { s.done(); }
});

test('a Locker that never existed, expired, was opened up or is malformed looks exactly the same', async () => {
  const s = setup(); const meta = require('./locker-meta');
  try {
    const id = () => require('./identifier-namespace').issue(s.config).namespace+crypto.randomBytes(16).toString('base64url');
    const expired = id(), used = id(), live = id();
    for (const x of [expired, used, live]) fs.writeFileSync(path.join(s.config.path.store, x), Buffer.alloc(64, 1));
    meta.write(s.config, expired, {expires: Date.now() - 60000, views: null, opened: 0});
    meta.write(s.config, used, {expires: Date.now() + 3600000, views: 1, opened: 1});
    const pick = (r) => JSON.stringify([r.status, r.body, r.headers['content-type'] || '', r.headers['content-length'] || '', r.headers['cache-control'] || ''].map(String));
    const answers = [];
    for (const x of [id(), expired, used, 'short', 'A'.repeat(22) + 'B']) answers.push(pick(await req(s.port, 'GET', '/store/' + x)));
    assert.strictEqual(new Set(answers).size, 1, answers.join(' | '));
    assert.ok(answers[0].includes('404'));
    for (const c of ['A'.repeat(16), 'zzzzzzzzzzzzzzzz']) assert.strictEqual((await req(s.port, 'GET', '/s/' + c)).status, 404);
  } finally { s.done(); }
});

test('no open redirects: ?url=, target=, q=, xt= and forged hosts never steer a redirect away', async () => {
  const s = setup();
  try {
    const evil = ['https://evil.example/', '//evil.example', 'javascript:alert(1)', 'data:text/html,x', '%2F%2Fevil.example', 'magnet:?xt=urn:btih:x'];
    const params = ['url', 'target', 'q', 'xt', 'xs', 'redirect', 'next', 'return', 's'];
    const paths = ['/', '/index.html', '/s/' + 'A'.repeat(16), '/s/AAAAAAAAAAAAAAAA/', '/settings.json'];
    for (const p of paths) for (const k of params) for (const v of evil) {
      for (const host of [undefined, 'evil.example', 'short.test']) {
        const r = await req(s.port, 'GET', p + '?' + k + '=' + encodeURIComponent(v), host ? { Host: host } : {});
        const loc = String(r.headers.location || '');
        assert.ok(!/evil\.example|javascript:|data:|magnet:/i.test(loc), p + '?' + k + '=' + v + ' host=' + host + ' -> ' + loc);
        if (loc) assert.ok(/^(https:\/\/locker\.test\/|\/)/.test(loc), 'redirects only to the Locker origin: ' + loc);
      }
    }
  } finally { s.done(); }
});
