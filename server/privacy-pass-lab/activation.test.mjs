// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// AUD-069 charging and activation-gate tests with the real upstream library.
// Synthetic sessions only; no customer data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createIssuer} from './library.mjs';
import {obtainToken} from './client.mjs';
import {classes, container, previousClass, modulus, MAX_CLASSES} from './policy.mjs';
import {admitAnonymousUpload, authorization} from './upload-boundary.mjs';
import size from '../size-policy.js';
const sha = b => createHash('sha256').update(b).digest();
const ceiling = size.limits(100, 'MB').maxCipher;

test('classes are real container sizes, increasing, bounded, one granularity for everyone', () => {
  for (const g of [1, 2, 4, 8]) {
    const list = classes(ceiling, g);
    assert(list.length <= MAX_CLASSES && list.every((c, i) => i === 0 || c > list[i - 1]) && list.at(-1) <= ceiling);
    assert.equal(list[0], container(size.paddedSize(0)));
    // Every class except a possible capped top is the container of a padding class.
    for (const c of list.slice(0, -1)) { let n = 0, hit = false; for (;;) { const p = size.paddedSize(n), k = container(p); if (k === c) { hit = true; break; } if (k > c) break; n = p + 1; } assert(hit, String(c)); }
    // The largest allowed plaintext is always coverable.
    assert(list.at(-1) >= container(size.paddedSize(size.limits(100, 'MB').maxPlain)));
  }
  assert.throws(() => classes(ceiling, 3));
});

test('AUD-069 audit case: 2 MiB custom limit, 1,200,000-byte file stays authorizable', () => {
  const L = 2097152, cipher = container(size.paddedSize(1200000));
  assert.equal(cipher, 1314888);
  for (const g of [1, 2, 4, 8]) {
    const list = classes(ceiling, g), cap = list.find(c => c >= cipher);
    assert(cap <= L || previousClass(list, cap) < L, 'granularity ' + g);
  }
  // Exhaustive: any file valid under direct authorization is authorizable under the straddle rule.
  const list = classes(ceiling, 2);
  for (let L2 = 270000; L2 < ceiling; L2 = Math.floor(L2 * 1.07)) for (let p = 0; ; ) {
    const c = container(size.paddedSize(p)); if (c > L2) break;
    const cap = list.find(x => x >= c); assert(cap <= L2 || previousClass(list, cap) < L2);
    p = size.paddedSize(p) + 1;
  }
});

function lab(opts = {}) {
  const calls = [];
  return createIssuer({ceiling: 4 * 1048576, issuer: 'issuer.example', origin: 'origin.example',
    authorizeDebit: (s, c, prev) => { calls.push([s, c, prev]); return s === 'synthetic-session'; }, ...opts}).then(l => ({l, calls}));
}

test('full-length malformed blinded values are refused before any debit', async () => {
  const {l, calls} = await lab();
  const {cap, spki} = l.redemption.directory()[0];
  const n = modulus(spki);
  const req = m => Buffer.concat([Buffer.from([0, 2, sha(spki)[31]]), Buffer.from(m.toString(16).padStart(1024, '0'), 'hex')]);
  for (const m of [0n, 1n, n - 1n, n, n + 1n, 2n ** 4096n - 1n]) {
    assert.equal(req(m).length, 515);
    assert.equal(await l.issue('synthetic-session', cap, req(m)), null, 'm=' + m.toString(16).slice(0, 8));
  }
  assert.equal(calls.length, 0, 'no debit attempted for any malformed value');
});

test('debit happens once per valid issuance, carries the previous class, and a refused debit issues nothing', async () => {
  const {l, calls} = await lab();
  const list = l.classes(), i = 2, {cap, spki} = l.redemption.directory()[i];
  const t = await obtainToken({issuerPublicKey: spki, challenge: l.redemption.challenge(), sendBlindedRequest: r => l.issue('synthetic-session', cap, Buffer.from(r))});
  assert.equal(t.length, 610);
  assert.deepEqual(calls, [['synthetic-session', cap, list[i - 1]]]);
  await assert.rejects(obtainToken({issuerPublicKey: spki, challenge: l.redemption.challenge(), sendBlindedRequest: r => l.issue('terminated-session', cap, Buffer.from(r))}));
});

test('interrupted issuance after the debit is charged conservatively and returns nothing', async () => {
  let now = 0, debits = 0;
  const l = await createIssuer({ceiling: 4 * 1048576, issuer: 'issuer.example', origin: 'origin.example', clock: () => now, ttl: 1000,
    authorizeDebit: () => { debits++; now = 1000; return true; }}); // the epoch ends while signing
  const {cap, spki} = l.redemption.directory()[0];
  await assert.rejects(obtainToken({issuerPublicKey: spki, challenge: l.redemption.challenge(), sendBlindedRequest: r => l.issue('s', cap, Buffer.from(r))}));
  assert.equal(debits, 1, 'allowance stays debited; no grant-linked refund');
});

test('expiry, replay and restart: tokens live only within their own epoch and process', async () => {
  let now = 0;
  const a = await createIssuer({ceiling: 4 * 1048576, issuer: 'issuer.example', origin: 'origin.example', clock: () => now, ttl: 300000, authorizeDebit: () => true});
  const get = async l => { const {cap, spki} = l.redemption.directory()[0]; return {cap, t: Buffer.from(await obtainToken({issuerPublicKey: spki, challenge: l.redemption.challenge(), sendBlindedRequest: r => l.issue('s', cap, Buffer.from(r))}))}; };
  const x = await get(a), y = await get(a);
  assert(a.redemption.redeem(x.t, x.cap));
  assert.equal(a.redemption.redeem(x.t, x.cap), null, 'replay refused');
  const restarted = await createIssuer({ceiling: 4 * 1048576, issuer: 'issuer.example', origin: 'origin.example', authorizeDebit: () => true});
  assert.equal(restarted.redemption.redeem(y.t, y.cap), null, 'a restart never honours earlier tokens');
  now = 300000;
  assert.equal(a.redemption.redeem(y.t, y.cap), null, 'an outstanding token dies with its epoch');
});

test('an admitted upload may outlive its epoch but not the transfer bound', async () => {
  let now = 0, t = 0;
  const l = await createIssuer({ceiling: 4 * 1048576, issuer: 'issuer.example', origin: 'origin.example', clock: () => now, ttl: 300000, authorizeDebit: () => true});
  const {cap, spki} = l.redemption.directory()[0];
  const tok = Buffer.from(await obtainToken({issuerPublicKey: spki, challenge: l.redemption.challenge(), sendBlindedRequest: r => l.issue('s', cap, Buffer.from(r))}));
  const gate = admitAnonymousUpload(l.redemption, {authorization: authorization(tok), 'x-locker-ciphertext-bytes': '3000'}, {clock: () => t, maxTransferMs: 60000});
  assert(gate && gate.consume(1000));
  now = 300000; assert(gate.consume(1000), 'epoch change does not cut an admitted transfer');
  t = 60001; assert.equal(gate.consume(1000), false, 'transfer bound enforced'); assert.equal(gate.finish(), false);
});

test('the default anonymous transfer bound follows the declared size', async () => {
  let t = 0;
  const l = await createIssuer({ceiling: 4 * 1048576, issuer: 'issuer.example', origin: 'origin.example', authorizeDebit: () => true});
  const top = l.redemption.directory().at(-1);
  const tok = Buffer.from(await obtainToken({issuerPublicKey: top.spki, challenge: l.redemption.challenge(), sendBlindedRequest: r => l.issue('s', top.cap, Buffer.from(r))}));
  const gate = admitAnonymousUpload(l.redemption, {authorization: authorization(tok), 'x-locker-ciphertext-bytes': '3000'}, {clock: () => t});
  const bound = 30 * 60 * 1000 + Math.ceil(3000 / 131072) * 1000;
  t = bound; assert(gate.consume(1000), 'still inside the scaled bound');
  t = bound + 1; assert.equal(gate.consume(1000), false, 'past the scaled bound');
});

test('D53: with access on, only split Privacy Pass roles start outside development', async () => {
  const {requireHostedPrivacyPass} = await import('./runtime.mjs');
  const access = {access: {enabled: true}};
  assert.throws(() => requireHostedPrivacyPass({...access}, {}), /development-only/, 'direct refused');
  assert.throws(() => requireHostedPrivacyPass({...access, upload_authorization: 'direct'}, {}), /development-only/);
  assert.throws(() => requireHostedPrivacyPass({...access, upload_authorization: 'private-token'}, {}), /single-process/, 'combined refused');
  assert.doesNotThrow(() => requireHostedPrivacyPass({...access, upload_authorization: 'private-token', privacy_pass: {role: 'issuer'}}, {}));
  assert.doesNotThrow(() => requireHostedPrivacyPass({...access, upload_authorization: 'direct'}, {LOCKER_DEVELOPMENT: '1'}), 'regression suites only');
  assert.doesNotThrow(() => requireHostedPrivacyPass({access: {enabled: false}}, {}), 'open service: nothing to authorize');
});
