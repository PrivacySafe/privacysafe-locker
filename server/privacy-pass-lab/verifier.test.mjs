// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// AUD-073 and AUD-075: the upload role's verifier never lets a spent token be redeemed again
// and never lets a bad manifest escape as an exception. Real RSA-4096 tokens from the real
// issuer code; a controlled clock and manifest folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, renameSync, writeFileSync, mkdirSync, existsSync, readFileSync} from 'node:fs';
import * as fsx from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createIssuer} from './library.mjs';
import {obtainToken} from './client.mjs';
import {fromIssuer, publish, FILE} from './epoch-manifest.mjs';
import {createVerifier, SKEW} from './upload-verifier.mjs';
import {createRedemption, TTL} from './policy.mjs';

const ISSUER = 'locker.test', ORIGIN = 'locker.test', T0 = 1_900_000_000_000;
const lab = await createIssuer({ceiling: 2097152, perDoubling: 1, issuer: ISSUER, origin: ORIGIN, authorizeDebit: () => true});
const cls = lab.redemption.directory()[0];
async function mint() {
  return Buffer.from(await obtainToken({issuerPublicKey: cls.spki, challenge: lab.redemption.challenge(), sendBlindedRequest: async (r) => new Uint8Array(await lab.issue('s', cls.cap, Buffer.from(r)))}));
}
const base = fromIssuer(lab, {issuer: ISSUER, origin: ORIGIN, notBefore: T0, ttl: TTL});
const at = (notBefore, extra = {}) => ({...base, not_before: notBefore, not_after: notBefore + TTL, ...extra});
function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'pp-verifier-')), manifests = join(dir, 'manifest'), state = join(dir, 'state.json');
  mkdirSync(manifests); publish(manifests, base);
  let now = T0 + 1000;
  const clock = {set: (t) => { now = t; }, get: () => now};
  const make = (o = {}) => createVerifier({manifestDir: manifests, stateFile: state, startedAt: T0 - 1, clock: () => now, issuer: ISSUER, origin: ORIGIN, ...o});
  return {dir, manifests, state, clock, make, done: () => rmSync(dir, {recursive: true, force: true})};
}
const redeem = (v, token) => { const c = v.current(); return c ? c.redemption.redeem(token, 100) : null; };
const token = await mint(), token2 = await mint();

test('AUD-073 reproduction: a manifest that disappears and comes back never revives a spent token', () => {
  const s = setup(), v = s.make();
  try {
    assert.ok(redeem(v, token), 'first redemption accepted');
    assert.equal(redeem(v, token), null, 'second refused');
    renameSync(join(s.manifests, FILE), join(s.dir, 'away'));
    assert.equal(v.current(), null, 'no manifest: refused');
    renameSync(join(s.dir, 'away'), join(s.manifests, FILE));
    assert.ok(v.current(), 'the identical manifest is usable again');
    assert.equal(redeem(v, token), null, 'but the spent token stays spent');
    assert.ok(redeem(v, token2), 'an unspent token of the same epoch still works');
  } finally { s.done(); }
});

test('AUD-073: unreadable, malformed and empty manifests are refused without losing spent state', () => {
  const s = setup(), v = s.make();
  try {
    assert.ok(redeem(v, token));
    const f = join(s.manifests, FILE), good = readFileSync(f);
    for (const bad of ['', '{', 'null', JSON.stringify({v: 1}), good.toString().replace('"v":1', '"v":2')]) {
      writeFileSync(f, bad); assert.equal(v.current(), null, 'malformed: ' + bad.slice(0, 12));
    }
    rmSync(f); mkdirSync(f); assert.equal(v.current(), null, 'a read error (a folder in its place) is refused'); rmSync(f, {recursive: true});
    writeFileSync(f, good);
    assert.equal(redeem(v, token), null, 'restored: the token is still spent');
  } finally { s.done(); }
});

test('AUD-073: a different manifest for the same epoch blocks that epoch for good, even if the first returns', () => {
  const s = setup(), v = s.make();
  try {
    assert.ok(redeem(v, token));
    publish(s.manifests, at(T0, {classes: base.classes.map((c) => ({cap: c.cap + 1, key: c.key}))}));
    assert.equal(v.current(), null, 'changed manifest refused');
    publish(s.manifests, base);
    assert.equal(v.current(), null, 'the original no longer counts either');
    assert.equal(redeem(v, token2), null);
  } finally { s.done(); }
});

test('AUD-073: expiry is permanent: a clock set back never revives an epoch or its tokens', () => {
  const s = setup(), v = s.make();
  try {
    assert.ok(redeem(v, token));
    s.clock.set(T0 + TTL + 1); assert.equal(v.current(), null, 'expired');
    s.clock.set(T0 + 1000); assert.equal(v.current(), null, 'clock rolled back: still expired');
    assert.equal(redeem(v, token2), null, 'not even unspent tokens of that epoch');
  } finally { s.done(); }
});

test('AUD-073: a restarted upload service refuses the epoch it may have redeemed tokens in', () => {
  const s = setup(), v = s.make();
  try {
    assert.ok(redeem(v, token));
    assert.ok(existsSync(s.state), 'the newest epoch is recorded');
    const saved = JSON.parse(readFileSync(s.state, 'utf8'));
    assert.deepEqual(Object.keys(saved), ['v', 'high', 'seen'], 'one epoch time and one clock reading: nothing about tokens or people');
    const again = s.make();                                  // same clock, even an earlier startedAt
    assert.equal(again.current(), null, 'that epoch is refused after a restart');
    assert.equal(redeem(again, token), null);
    s.clock.set(T0 + 1000 - 60_000); const rolled = s.make({startedAt: T0 - 120_000});
    assert.equal(rolled.current(), null, 'also with the clock set back before the restart');
    publish(s.manifests, at(T0 + TTL)); s.clock.set(T0 + TTL + 10);
    assert.ok(again.current(), 'the next epoch works');
  } finally { s.done(); }
});

test('AUD-073: unreadable verifier state refuses to start rather than forgetting', () => {
  const s = setup();
  try {
    writeFileSync(s.state, 'not json');
    assert.throws(() => s.make(), /state/);
    writeFileSync(s.state, JSON.stringify({v: 1, high: 'x', seen: 1}));
    assert.throws(() => s.make(), /state/);
  } finally { s.done(); }
});

test('AUD-075: future-dated, out-of-order, overlapping, foreign and over-long manifests are refused, never thrown', () => {
  const s = setup(), v = s.make();
  try {
    publish(s.manifests, at(T0 + 60_000)); assert.doesNotThrow(() => v.current()); assert.equal(v.current(), null, 'future-dated');
    publish(s.manifests, base); assert.ok(v.current(), 'the current epoch');
    publish(s.manifests, at(T0 + 60_000)); assert.equal(v.current(), null, 'overlaps the current epoch');
    s.clock.set(T0 + TTL + 10); publish(s.manifests, at(T0 + TTL)); assert.ok(v.current(), 'the next epoch, back to back');
    publish(s.manifests, base); assert.equal(v.current(), null, 'older than one already seen');
    publish(s.manifests, at(T0 + TTL, {issuer: 'other.test'})); assert.equal(v.current(), null, 'another issuer');
    publish(s.manifests, at(T0 + TTL, {origin: 'other.test'})); assert.equal(v.current(), null, 'another origin');
    s.clock.set(T0 + 2 * TTL + 10); publish(s.manifests, at(T0 + 2 * TTL, {not_after: T0 + 4 * TTL})); assert.equal(v.current(), null, 'a window longer than five minutes');
    assert.ok(SKEW <= 5000, 'only small clock jitter is tolerated');
  } finally { s.done(); }
});

test('AUD-073: redemption is atomic under concurrency and fails closed when the spent set is full', async () => {
  const s = setup(), v = s.make();
  try {
    const results = await Promise.all(Array.from({length: 32}, () => Promise.resolve().then(() => redeem(v, token))));
    assert.equal(results.filter(Boolean).length, 1, 'exactly one of 32 concurrent redemptions wins');
  } finally { s.done(); }
  const r = createRedemption({entries: [{cap: cls.cap, spki: cls.spki}], issuer: ISSUER, origin: ORIGIN, context: Buffer.from(base.context, 'base64url'), maxSpent: 1});
  const fresh = await mint();
  assert.ok(r.redeem(token, 100), 'first token fills the set');
  assert.equal(r.redeem(fresh, 100), null, 'a full spent set refuses every further token');
});

test('durability: no epoch is accepted unless its state reached disk; a failed write leaves no temporary file', () => {
  const s = setup();
  try {
    // The state folder is missing (or unwritable): the epoch is refused, no token is redeemed.
    const missing = join(s.dir, 'gone', 'state.json');
    const v = s.make({stateFile: missing});
    assert.equal(v.current(), null, 'refused when the state cannot be written');
    assert.equal(redeem(v, token), null);
    assert.equal(existsSync(join(s.dir, 'gone')), false);
    // A writable folder: written atomically (only the state file remains, mode 0600).
    const w = s.make();
    assert.ok(w.current());
    const {readdirSync, statSync} = fsx;
    assert.deepEqual(readdirSync(s.dir).sort(), ['manifest', 'state.json'], 'no temporary files left beside the state');
    assert.equal(statSync(s.state).mode & 0o777, 0o600);
    // After a simulated power loss that lost the newest state (an older file) and a clock set back
    // to inside the old epoch, a new process still refuses that epoch: it started after it.
    writeFileSync(s.state, JSON.stringify({v: 1, high: T0 - TTL, seen: T0 - TTL}));
    s.clock.set(T0 + 500);
    const after = s.make({startedAt: T0 + 400});
    assert.equal(after.current(), null, 'started after the epoch began: its spent tokens are unknown, so it is refused');
  } finally { s.done(); }
});
