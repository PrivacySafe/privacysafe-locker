// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Bounded token prefetch (owner opt-in, privacy_pass.prefetch): at most one token, memory only,
// used for the next upload no larger than its class while its epoch has time left, otherwise dropped.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createRuntime} from './runtime.mjs';
import {createRedemption} from './policy.mjs';
import {digest} from './epoch-manifest.mjs';
import {prefetchToken, takePrefetched, dropPrefetched, cipherSize, PREFETCH_MARGIN} from '../../client/js/private-upload.mjs';
const v = Object.fromEntries(Object.entries(JSON.parse(readFileSync(new URL('locker-rsa4096-vector.json', import.meta.url)))).map(([k, x]) => [k, Buffer.from(x, 'hex')]));
const cap = 1048576, issuer = 'issuer.example', origin = 'origin.example', base = 'https://origin.example/';
const context = v.token_challenge.subarray(19, 51);
const OP = {};
async function setup({serverNow = 1_000_000, notBefore = 1_000_000 - 60_000, notAfter = 1_000_000 + 240_000, date = true, gate = null} = {}) {
  const rt = createRuntime({ceiling: cap, issuer, origin, factory: () => ({redemption: createRedemption({entries: [{cap, spki: v.pkI}], issuer, origin, context}), issue: async () => v.token_response})});
  const d = {...await rt.directory(), manifest_window: {not_before: notBefore, not_after: notAfter}};
  const ch = Buffer.from(d.challenge, 'base64url'), at = 4 + issuer.length;
  const m = {v: 1, issuer, origin, context: ch.subarray(at + 1, at + 33).toString('base64url'), not_before: notBefore, not_after: notAfter, classes: d.classes};
  const calls = [];
  const request = async (url, o) => {
    calls.push(String(url));
    if (String(url).endsWith('/api/upload/epoch')) return new Response(JSON.stringify({digest: digest(m)}));
    if (!o.method) return new Response(JSON.stringify(d), {headers: date ? {Date: new Date(serverNow).toUTCString()} : {}});
    if (gate) await new Promise((resolve, reject) => { gate.push(resolve); o.signal?.addEventListener('abort', () => reject(Object.assign(Error('aborted'), {name: 'AbortError'})), {once: true}); if (o.signal?.aborted) reject(Error('aborted')); });
    return new Response(v.token_response, {headers: {'Content-Type': 'application/private-token-response'}});
  };
  const load = async () => ({obtainToken: async ({sendBlindedRequest}) => { await sendBlindedRequest(v.token_request); return v.token; }});
  return {request, load, calls};
}

test('cipherSize matches the encryption worker for every padding regime', () => {
  const src = readFileSync(new URL('../../client/js/encryption.js', import.meta.url), 'utf8');
  const head = src.slice(0, src.indexOf('function plkEqual'));
  const ctx = {TextEncoder, TextDecoder}; vm.createContext(ctx); vm.runInContext(head.replace(/^const /gm, 'var ') + '\nthis.f=plkCipherSize;', ctx);
  for (const n of [0, 1, 262144, 262145, 1048575, 1048576, 3_000_001, 99_999_999, 2147483648]) assert.equal(cipherSize(n), ctx.f(n), 'size ' + n);
  assert.throws(() => cipherSize(-1)); assert.throws(() => cipherSize(2147483649));
});

test('a held token is used once, for an upload no larger than its class, with the real size declared', async () => {
  const f = await setup();
  assert.equal(await prefetchToken({base, session: 'synthetic', op: OP, plaintextBytes: 1000, request: f.request, load: f.load, now: () => 50}), true);
  assert.equal(takePrefetched({op: OP, session: 'synthetic', base, bytes: cap + 1, now: 60}), null, 'larger than the class: dropped');
  assert.equal(takePrefetched({op: OP, session: 'synthetic', base, bytes: 1000, now: 60}), null, 'dropped means gone');
  await prefetchToken({base, session: 'synthetic', op: OP, plaintextBytes: 1000, request: f.request, load: f.load, now: () => 50});
  const a = takePrefetched({op: OP, session: 'synthetic', base, bytes: 300000, now: 60});
  assert.equal(a.mode, 'private-token'); assert.equal(a.prefetched, true);
  assert.deepEqual(Object.keys(a.headers).sort(), ['Authorization', 'X-Locker-Ciphertext-Bytes']);
  assert.equal(a.headers['X-Locker-Ciphertext-Bytes'], '300000');
  assert.equal(takePrefetched({op: OP, session: 'synthetic', base, bytes: 300000, now: 61}), null, 'single use');
});

test('deadline follows the issuer clock (Date header), not this device; margin and other origins refuse', async () => {
  // The device clock is a day off; the epoch has 240 s left on the server.
  const f = await setup();
  await prefetchToken({base, session: 'synthetic', op: OP, plaintextBytes: 1000, request: f.request, load: f.load, now: () => 86_400_000});
  assert.notEqual(takePrefetched({op: OP, session: 'synthetic', base, bytes: 1000, now: 86_400_000 + 240_000 - PREFETCH_MARGIN - 1}), null);
  await prefetchToken({base, session: 'synthetic', op: OP, plaintextBytes: 1000, request: f.request, load: f.load, now: () => 0});
  assert.equal(takePrefetched({op: OP, session: 'synthetic', base, bytes: 1000, now: 240_000 - PREFETCH_MARGIN}), null, 'too close to the epoch end');
  await prefetchToken({base, session: 'synthetic', op: OP, plaintextBytes: 1000, request: f.request, load: f.load, now: () => 0});
  assert.equal(takePrefetched({op: OP, session: 'synthetic', base: 'https://other.example/', bytes: 1000, now: 1}), null, 'another origin never gets it');
  await prefetchToken({base, session: 'synthetic', op: OP, plaintextBytes: 1000, request: f.request, load: f.load, now: () => 0});
  dropPrefetched(); assert.equal(takePrefetched({op: OP, session: 'synthetic', base, bytes: 1000, now: 1}), null, 'dropped on cancel');
});

test('nothing is held without a manifest window, a Date header, or enough epoch left', async () => {
  for (const opts of [{date: false}, {notAfter: 1_000_000 + PREFETCH_MARGIN}]) {
    const f = await setup(opts);
    assert.equal(await prefetchToken({base, session: 'synthetic', op: OP, plaintextBytes: 1000, request: f.request, load: f.load}), false);
    assert.equal(takePrefetched({op: OP, session: 'synthetic', base, bytes: 1000}), null);
  }
  // A direct-mode server never gets a prefetch request with the access credential.
  await assert.rejects(prefetchToken({base, session: 'synthetic', op: OP, plaintextBytes: 1000, request: async () => new Response('{"mode":"direct"}')}));
  assert.equal(takePrefetched({op: OP, session: 'synthetic', base, bytes: 1000}), null);
});

// Lifecycle (review of 9 December): a canceled, superseded or taken operation never restores a token.
const tick = () => new Promise(r => setTimeout(r, 5));
test('cancel while issuance is in flight: the late answer is discarded and the request aborted', async () => {
  const gate = [], f = await setup({gate});
  const p = prefetchToken({base, session: 'synthetic', op: OP, plaintextBytes: 1000, request: f.request, load: f.load, now: () => 0}).catch(() => false);
  while (!gate.length) await tick();
  dropPrefetched();                       // the person cancels
  gate[0]();                              // the issuer answers anyway
  assert.equal(await p.catch(() => false), false);
  assert.equal(takePrefetched({op: OP, session: 'synthetic', base, bytes: 1000, now: 1}), null);
});
test('a late answer that still arrives after cancellation is never stored', async () => {
  // A fetch that ignores the abort signal (some engines finish a request already sent).
  const f = await setup(); let release; const slow = async (url, o) => { if (o.method) await new Promise(r => { release = r; }); return f.request(url, {...o, signal: undefined}); };
  const p = prefetchToken({base, session: 'synthetic', op: OP, plaintextBytes: 1000, request: slow, load: f.load, now: () => 0});
  while (!release) await tick();
  dropPrefetched(); release();
  assert.equal(await p, false);
  assert.equal(takePrefetched({op: OP, session: 'synthetic', base, bytes: 1000, now: 1}), null);
});
test('a second file chosen while the first is in flight supersedes it; only the second can be used', async () => {
  const gate = [], f = await setup({gate}), first = {}, second = {};
  const p1 = prefetchToken({base, session: 'synthetic', op: first, plaintextBytes: 1000, request: f.request, load: f.load, now: () => 0}).catch(() => false);
  while (gate.length < 1) await tick();
  const p2 = prefetchToken({base, session: 'synthetic', op: second, plaintextBytes: 1000, request: f.request, load: f.load, now: () => 0});
  while (gate.length < 2) await tick();
  gate[1](); assert.equal(await p2, true);
  gate[0](); assert.equal(await p1, false);
  assert.equal(takePrefetched({op: first, session: 'synthetic', base, bytes: 1000, now: 1}), null, 'the superseded operation gets nothing');
  await prefetchToken({base, session: 'synthetic', op: second, plaintextBytes: 1000, request: (await setup()).request, load: f.load, now: () => 0});
  assert.notEqual(takePrefetched({op: second, session: 'synthetic', base, bytes: 1000, now: 1}), null);
});
test('taking while issuance is still in flight cancels it; it cannot land for a later upload', async () => {
  const gate = [], f = await setup({gate});
  const p = prefetchToken({base, session: 'synthetic', op: OP, plaintextBytes: 1000, request: f.request, load: f.load, now: () => 0}).catch(() => false);
  while (!gate.length) await tick();
  assert.equal(takePrefetched({op: OP, session: 'synthetic', base, bytes: 1000, now: 1}), null, 'nothing ready: a fresh token is used instead');
  gate[0](); assert.equal(await p.catch(() => false), false);
  assert.equal(takePrefetched({op: OP, session: 'synthetic', base, bytes: 1000, now: 2}), null);
});
test('another operation, replaced or ended access, and no operation never get the token', async () => {
  for (const [label, take] of [['another operation', {op: {}, session: 'synthetic'}], ['access replaced', {op: OP, session: 'other'}], ['signed out', {op: OP, session: ''}], ['no operation', {op: null, session: 'synthetic'}]]) {
    const f = await setup();
    assert.equal(await prefetchToken({base, session: 'synthetic', op: OP, plaintextBytes: 1000, request: f.request, load: f.load, now: () => 0}), true);
    assert.equal(takePrefetched({...take, base, bytes: 1000, now: 1}), null, label);
    assert.equal(takePrefetched({op: OP, session: 'synthetic', base, bytes: 1000, now: 1}), null, label + ': and it is gone');
  }
  const f = await setup();
  assert.equal(await prefetchToken({base, session: '', op: OP, plaintextBytes: 1000, request: f.request, load: f.load}), false, 'no access, no prefetch');
  assert.equal(await prefetchToken({base, session: 'synthetic', plaintextBytes: 1000, request: f.request, load: f.load}), false, 'no operation, no prefetch');
  assert.equal(f.calls.length, 0, 'and no request at all');
});
