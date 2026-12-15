/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
// Cross-site guard: only Locker's own pages and direct actions may change anything; requests
// without browser origin signals (servers, curl) are left to their own authentication.
const test = require('node:test'), assert = require('node:assert/strict');
const { crossSiteGuard } = require('./security');
function run(guard, method, headers, host, reqPath) {
  let passed = false, status = 0;
  const req = { method, protocol: 'https', path: reqPath || '/up', get: (h) => (h.toLowerCase() === 'host' ? (host || 'privacysafe.locker') : headers[Object.keys(headers).find((k) => k.toLowerCase() === h.toLowerCase())]) };
  const res = { status(c) { status = c; return this; }, type() { return this; }, send() { return this; } };
  guard(req, res, () => { passed = true; });
  return passed ? 'allowed' : status;
}
const guard = crossSiteGuard({ public_origin: 'https://privacysafe.locker', onion_service: { hostname: 'abcdefghijklmnopqrstuvwxyz234567abcdefghijklmnopqrstuv.onion' } });
test('reading pages and settings is never affected', () => {
  for (const m of ['GET', 'HEAD', 'OPTIONS']) for (const p of ['/', '/settings.json', '/s/ABCDEFGH', '/api/access/status'])
    assert.equal(run(guard, m, { 'Sec-Fetch-Site': 'cross-site', Origin: 'https://evil.example' }, undefined, p), 'allowed', m + ' ' + p);
});
test('a cross-site page cannot download (and so use up a view of) a Locker', () => {
  const id = '/store/n1-0000abcd-' + 'A'.repeat(22) + '.' + 'B'.repeat(22);
  for (const h of [{ 'Sec-Fetch-Site': 'cross-site' }, { 'Sec-Fetch-Site': 'same-site' }, { Origin: 'https://evil.example' }, { Origin: 'null' }])
    assert.equal(run(guard, 'GET', h, undefined, id), 403, JSON.stringify(h));
  for (const h of [{ 'Sec-Fetch-Site': 'same-origin' }, { 'Sec-Fetch-Site': 'none' }, {}])
    assert.equal(run(guard, 'GET', h, undefined, id), 'allowed', JSON.stringify(h));
});
test('own pages and direct actions may change things', () => {
  for (const m of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    assert.equal(run(guard, m, { 'Sec-Fetch-Site': 'same-origin' }), 'allowed');
    assert.equal(run(guard, m, { 'Sec-Fetch-Site': 'none' }), 'allowed');
    assert.equal(run(guard, m, { Origin: 'https://privacysafe.locker' }), 'allowed');
    assert.equal(run(guard, m, { Origin: 'http://abcdefghijklmnopqrstuvwxyz234567abcdefghijklmnopqrstuv.onion' }), 'allowed');
  }
});
test('cross-site and same-site requests are refused', () => {
  for (const site of ['cross-site', 'same-site']) assert.equal(run(guard, 'POST', { 'Sec-Fetch-Site': site }), 403);
  for (const origin of ['https://evil.example', 'null', 'https://privacysafe.locker.evil.example', 'http://privacysafe.locker', 'https://short.privacysafe.locker'])
    assert.equal(run(guard, 'POST', { Origin: origin }), 403, origin);
  // Sec-Fetch-Site wins over a matching Origin (it is set by the browser, never by the page).
  assert.equal(run(guard, 'POST', { 'Sec-Fetch-Site': 'cross-site', Origin: 'https://privacysafe.locker' }), 403);
});
test('requests without browser origin signals are left to their own authentication', () => {
  assert.equal(run(guard, 'POST', {}), 'allowed');
});
test('an origin matching the request host is accepted when no public origin is configured', () => {
  const local = crossSiteGuard({});
  assert.equal(run(local, 'POST', { Origin: 'https://127.0.0.1:8090' }, '127.0.0.1:8090'), 'allowed');
  assert.equal(run(local, 'POST', { Origin: 'https://evil.example' }, '127.0.0.1:8090'), 403);
});

test('A01: the download route refuses embedding, navigation and prefetch, even same-origin; allows fetch/XHR and scripts', () => {
  const {downloadRefusal, isDownloadPath} = require('./security');
  const r = (h) => downloadRefusal({get: (k) => h[Object.keys(h).find(x => x.toLowerCase() === k.toLowerCase())]});
  assert.equal(r({'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'no-cors'}), 'mode');        // <img>, <script>, <link>
  assert.equal(r({'Sec-Fetch-Site': 'none', 'Sec-Fetch-Mode': 'navigate'}), 'mode');              // typed into the address bar
  assert.equal(r({'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors', 'Sec-Purpose': 'prefetch'}), 'prefetch');
  assert.equal(r({'X-Moz': 'prefetch'}), 'prefetch');
  assert.equal(r({'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'cors'}), 'cross-site');
  assert.equal(r({'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors'}), null);              // Locker's own page
  assert.equal(r({'Sec-Fetch-Site': 'none', 'Sec-Fetch-Mode': 'cors'}), null);                     // the extension (measured)
  assert.equal(r({}), null);                                                                       // scripts: no browser signals
  for (const p of ['/store/x', '/STORE/x', '//store/x', '/Store/x']) assert.ok(isDownloadPath(p), p);
  for (const p of ['/stores/x', '/', '/api/store/x']) assert.ok(!isDownloadPath(p), p);
});
