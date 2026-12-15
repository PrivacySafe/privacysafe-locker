/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Metadata minimization: no rewrite of unchanged access records (a rewrite refreshes
 * filesystem times and so reveals activity), orphaned Locker limits erased after interrupted
 * deletion, crash leftovers removed, live Lockers untouched, and stored times kept only as
 * precise as their feature needs.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const {spawnSync} = require('node:child_process');
const G = require('./grants'), access = require('./access'), GL = require('./grant-limits'), Q = require('./quota');
const meta = require('./locker-meta'), namespace = require('./identifier-namespace'), lifecycle = require('./lifecycle');

function accessSetup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-mc-'));
  const config = {maximum_file_size: 100000000, path: {store: path.join(dir, 'store'), client: path.join(__dirname, '..', 'client')},
    access: {enabled: true, secret: crypto.randomBytes(32).toString('hex'), accounts_dir: path.join(dir, 'accounts'), quota: {enabled: true, concurrent: 2}}};
  fs.mkdirSync(config.access.accounts_dir, {mode: 0o700}); fs.mkdirSync(config.path.store); access.validate(config);
  return {dir, config, done: () => fs.rmSync(dir, {recursive: true, force: true})};
}
function makeAccess(s) {
  const tok = G.redeem(s.config, G.createInvite(s.config, 'Plus', 7)), out = G.setup(s.config, tok, 'words', 'none');
  G.setRevocation(s.config, out.enroll, crypto.randomBytes(32).toString('base64url'));
  G.confirm(s.config, tok);
  return out;
}
const sig = (f) => { const st = fs.statSync(f); return [st.ino, st.ctimeMs, st.mtimeMs].join(':'); };
const grantFile = (s, gid) => path.join(s.config.access.accounts_dir, 'grants', gid + '.json');

test('successful sign-in with already-reset counters does not rewrite the grant', () => {
  const s = accessSetup(); try {
    const out = makeAccess(s), f = grantFile(s, out.gid), right = out.checks.map(c => c.items);
    const wrong = out.checks.map(c => c.items.map(() => 'nope'));
    const before = sig(f);
    assert.equal(G.answer(s.config, G.challenge(s.config, out.reference).cid, right).ok, true);
    assert.equal(sig(f), before, 'no rewrite: same file, same change and modification times');
    // A failure is a legitimate security change and is persisted; the next success resets it once.
    assert.equal(G.answer(s.config, G.challenge(s.config, out.reference).cid, wrong).ok, false);
    assert.equal(JSON.parse(fs.readFileSync(f, 'utf8')).fail, 1);
    assert.equal(G.answer(s.config, G.challenge(s.config, out.reference).cid, right).ok, true);
    const g = JSON.parse(fs.readFileSync(f, 'utf8')); assert.equal(g.fail, 0); assert.equal(g.pause, 0);
    const reset = sig(f);
    assert.equal(G.answer(s.config, G.challenge(s.config, out.reference).cid, right).ok, true);
    assert.equal(sig(f), reset, 'counters already zero: not rewritten again');
  } finally { s.done(); }
});

test('authentication pause ends on a whole minute and is never shorter', () => {
  const s = accessSetup(); try {
    const out = makeAccess(s), wrong = out.checks.map(c => c.items.map(() => 'nope'));
    const t0 = Date.now();
    for (let i = 0; i < 5; i++) G.answer(s.config, G.challenge(s.config, out.reference).cid, wrong);
    const g = JSON.parse(fs.readFileSync(grantFile(s, out.gid), 'utf8'));
    assert.equal(g.pause % 60000, 0, 'whole minute');
    assert.ok(g.pause >= t0 + 15 * 60000, 'at least the full pause');
    assert.ok(g.pause < Date.now() + 16 * 60000);
  } finally { s.done(); }
});

test('unchanged tier records and zero refunds are not rewritten', () => {
  const s = accessSetup(); try {
    const out = makeAccess(s), lim = path.join(s.config.access.accounts_dir, out.gid + '.limits');
    const before = sig(lim);
    GL.setTier(s.config, out.gid, 'Plus');
    assert.equal(sig(lim), before, 'same tier: no rewrite');
    GL.setTier(s.config, out.gid, 'Max');
    assert.equal(GL.read(s.config, out.gid).tier, 'Max', 'a real change is written');
    const qf = path.join(s.config.access.accounts_dir, out.gid + '.quota');
    const a = Q.begin(s.config, access, out.gid, 1000000); assert.ok(a.ok);
    const held = sig(qf);
    Q.end(s.config, access, out.gid, a.hold, a.hold.bytes);
    assert.equal(sig(qf), held, 'nothing to refund: allowance record untouched');
    const b = Q.begin(s.config, access, out.gid, 1000000); assert.ok(b.ok);
    const held2 = sig(qf);
    Q.end(s.config, access, out.gid, b.hold, 0);
    assert.notEqual(sig(qf), held2, 'a real refund is persisted');
  } finally { s.done(); }
});

test('website status removes its own stale management index once nothing it names exists', () => {
  const s = accessSetup(); try {
    const code = crypto.randomBytes(32).toString('base64url');
    const verifier = crypto.createHash('sha256').update('psl-invite-v1:' + code).digest('hex');
    const ref = G.shopInvite(s.config, {invitation_verifier: verifier, invitation_expires_at: new Date(Date.now() + 86400000).toISOString(), tier: 'Plus'});
    const mdir = path.join(s.config.access.accounts_dir, 'grants', 'by-management'), inv = path.join(s.config.access.accounts_dir, 'grants', 'invites', verifier + '.json');
    assert.equal(JSON.parse(fs.readFileSync(inv, 'utf8')).exp % 60, 0, 'invitation deadline to the minute');
    assert.equal(G.managedStatus(s.config, ref).status, 'invitation_pending');
    assert.equal(fs.readdirSync(mdir).length, 1);
    // The invitation lapses unused: the next ordinary status check establishes that nothing exists.
    const d = JSON.parse(fs.readFileSync(inv, 'utf8')); d.exp = Math.floor(Date.now() / 1000) - 60; fs.writeFileSync(inv, JSON.stringify(d));
    assert.deepEqual(G.managedStatus(s.config, ref), {status: 'none'});
    assert.deepEqual(fs.readdirSync(mdir), [], 'management index removed');
    assert.equal(fs.existsSync(inv), false, 'expired invitation removed');
  } finally { s.done(); }
});

// ---------- Locker limits (expiry and view count) ----------
function storeSetup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-mo-'));
  const config = {delete_key: crypto.randomBytes(32).toString('hex'), maximum_file_size: 1024,
    path: {store: path.join(dir, 'store'), reservations: path.join(dir, 'res')}};
  fs.mkdirSync(config.path.store); fs.mkdirSync(config.path.reservations);
  return {dir, config, done: () => fs.rmSync(dir, {recursive: true, force: true})};
}
const today = () => Math.floor(Date.now() / namespace.DAY).toString(16).padStart(8, '0');
const ident = (day, n) => 'n1-' + day + '-' + 'A'.repeat(22) + '.' + String(n).padStart(22, 'x');
function publish(c, id, limits) {
  fs.writeFileSync(path.join(c.path.reservations, id), '', {flag: 'wx'});
  meta.write(c, id, limits || {expires: Date.now() + 3600000, views: null, opened: 0});
  fs.writeFileSync(path.join(c.path.store, id), 'ciphertext');
}
const res = (c, id) => path.join(c.path.reservations, id);

test('interrupted deletion: orphaned limits erased, empty reservation kept while the namespace is open, live Lockers untouched', () => {
  const s = storeSetup(); try {
    const c = s.config, live = ident(today(), 1), orphan = ident(today(), 2);
    publish(c, live); publish(c, orphan);
    const liveBefore = fs.readFileSync(res(c, live), 'utf8'), liveSig = sig(res(c, live));
    fs.unlinkSync(path.join(c.path.store, orphan));   // ciphertext deleted, then interrupted before its limits were erased
    assert.deepEqual(meta.eraseOrphans(c), {erased: 1, failed: 0});
    assert.equal(fs.readFileSync(res(c, orphan), 'utf8'), '', 'no expiry or view count left');
    assert.equal(fs.readFileSync(res(c, live), 'utf8'), liveBefore, 'live Locker keeps its limits');
    assert.equal(sig(res(c, live)), liveSig, 'live Locker record not rewritten');
    assert.deepEqual(meta.eraseOrphans(c), {erased: 0, failed: 0}, 'nothing more to do');
    assert.deepEqual(namespace.prune(c), {removed: 0}, 'namespace still open: the empty reservation still blocks reuse');
  } finally { s.done(); }
});

test('cleanup failure is retried at the next sweep', () => {
  const s = storeSetup(); try {
    const c = s.config, id = ident(today(), 3);
    publish(c, id, {expires: Date.now() - 1000, views: null, opened: 0});
    const rename = fs.renameSync; let n = 0;
    fs.renameSync = function () { if (n++ === 0) { const e = Error('simulated I/O error'); e.code = 'EIO'; throw e; } return rename.apply(fs, arguments); };
    try {
      assert.equal(lifecycle.removeExpired(c).removed, 1, 'ciphertext removed');
    } finally { fs.renameSync = rename; }
    assert.notEqual(fs.readFileSync(res(c, id), 'utf8'), '', 'the erase failed: limits still there');
    assert.deepEqual(fs.readdirSync(c.path.reservations).filter(x => x.endsWith('.tmp')), [], 'a failed write leaves no temporary file');
    assert.deepEqual(meta.eraseOrphans(c), {erased: 1, failed: 0}, 'next sweep finishes it');
    assert.equal(fs.readFileSync(res(c, id), 'utf8'), '');
  } finally { s.done(); }
});

test('process termination between deletion and erasure, then maintenance', () => {
  const s = storeSetup(); try {
    const c = s.config, id = ident(today(), 4);
    publish(c, id);
    // A real process deletes the ciphertext, leaves a half-done metadata write and is killed.
    const script = `const fs=require('fs');fs.unlinkSync(${JSON.stringify(path.join(c.path.store, id))});` +
      `fs.writeFileSync(${JSON.stringify(res(c, id) + '.' + 'a'.repeat(24) + '.tmp')},'{"expires":1');process.kill(process.pid,'SIGKILL');`;
    const r = spawnSync(process.execPath, ['-e', script]);
    assert.equal(r.signal, 'SIGKILL');
    assert.notEqual(fs.readFileSync(res(c, id), 'utf8'), '');
    assert.deepEqual(meta.eraseOrphans(c), {erased: 2, failed: 0}, 'limits erased and the leftover temporary file removed');
    assert.deepEqual(fs.readdirSync(c.path.reservations).sort(), [id]);
    assert.equal(fs.readFileSync(res(c, id), 'utf8'), '');
  } finally { s.done(); }
});

test('after the namespace closes, maintenance removes the empty reservation and erasing never recreates it', () => {
  const s = storeSetup(); try {
    const c = s.config, old = ident('00005000', 5);
    publish(c, old); fs.unlinkSync(path.join(c.path.store, old));
    meta.eraseOrphans(c);
    assert.equal(namespace.prune(c).removed, 1);
    assert.equal(fs.existsSync(res(c, old)), false);
    assert.equal(meta.erase(c, old), true);
    assert.equal(fs.existsSync(res(c, old)), false, 'no reservation recreated');
  } finally { s.done(); }
});

test('expiry is kept only as precisely as needed and never later than asked', () => {
  const c = {lifecycle: {retention_seconds: 86400}, maximum_file_size: 1024}, now = Date.UTC(2026, 11, 14, 10, 17, 43, 512);
  const auto = meta.fromRequest(c, {}, now), chosen = meta.fromRequest(c, {expires: '3600'}, now);
  assert.equal(auto.expires % 60000, 0); assert.ok(auto.expires <= now + 86400000 && auto.expires > now + 86400000 - 60000);
  assert.equal(chosen.expires % 1000, 0); assert.ok(chosen.expires <= now + 3600000 && chosen.expires > now + 3600000 - 1000);
});
