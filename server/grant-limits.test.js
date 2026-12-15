/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Tiers and per-grant custom limits: enforced by the server's allowance, isolated per
 * grant, never refilled by policy edits, and administered by reference with dry runs,
 * reasons and an audit that holds no emails or secrets.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), cp = require('child_process');
const access = require('./access'), quota = require('./quota'), GL = require('./grant-limits'), T = require('./tiers');

function setup(extra) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-grants-'));
  const config = Object.assign({maximum_file_size: 104857600, path: {store: path.join(dir, 'store'), client: path.join(__dirname, '..', 'client')},
    access: {enabled: true, secret: crypto.randomBytes(32).toString('hex'), accounts_dir: path.join(dir, 'accounts'), quota: {enabled: true, concurrent: 16}}}, extra || {});
  fs.mkdirSync(config.access.accounts_dir, {mode: 0o700}); fs.mkdirSync(config.path.store);
  const G = require('./grants');
  const ids = [0, 1].map(() => G.setup(config, G.redeem(config, G.createInvite(config, 'Starter', 7)), 'words', 'none').gid);
  fs.writeFileSync(path.join(dir, 'server.conf'), JSON.stringify(Object.assign({}, config, {delete_key: 'd'.repeat(64)})));
  return {dir, config, ids, done: () => fs.rmSync(dir, {recursive: true, force: true})};
}
const use = (c, id, bytes) => { const r = quota.begin(c, access, id, c.maximum_file_size); if (!r.ok) return false; quota.end(c, access, id, r.hold, bytes); return true; };
// The allowance part of a policy (the plan's retention, concurrency and names travel with it).
const lim = (p) => ({uploads: p.uploads, bytes: p.bytes, maxFile: p.maxFile, refillHours: p.refillHours});
function cli(t, args) { return cp.spawnSync(process.execPath, [path.join(__dirname, 'locker-admin.js'), path.join(t.dir, 'server.conf'), ...args], {encoding: 'utf8'}); }

test('the four tiers are exactly the recommended plans (24, 64, 128 and unlimited uploads)', () => {
  assert.deepStrictEqual(T.TIERS.Starter, {uploads: 24, bytes: 1073741824, maxFile: T.DEFAULT_FILE});
  assert.deepStrictEqual(T.TIERS.Plus, {uploads: 64, bytes: 4294967296, maxFile: T.DEFAULT_FILE});
  assert.deepStrictEqual(T.TIERS.Max, {uploads: 128, bytes: 10737418240, maxFile: T.DEFAULT_FILE});
  assert.deepStrictEqual(T.TIERS.Pro, {uploads: 'unlimited', bytes: 53687091200, maxFile: T.DEFAULT_FILE});
  const days = (n) => T.effective(n).maxRetention / 86400;
  assert.deepStrictEqual(['Starter', 'Plus', 'Max', 'Pro'].map(days), [7, 14, 21, 30]);
  assert.deepStrictEqual(['Starter', 'Plus', 'Max', 'Pro'].map((n) => T.effective(n).defaultRetention), [86400, 86400, 86400, 86400]);
  assert.deepStrictEqual(['Starter', 'Plus', 'Max', 'Pro'].map((n) => T.effective(n).concurrent), [1, 2, 3, 4]);
});

test('Pro: no upload count (an explicit "unlimited", never a large number), still exactly 50 GiB (53,687,091,200) encrypted bytes', () => {
  const t = setup(); try {
    GL.setTier(t.config, t.ids[0], 'Pro');
    const NOW0 = Date.now(), small = 300000;
    let ok = 0; for (let i = 0; i < 1000; i++) { const r = quota.begin(t.config, access, t.ids[0], small, NOW0); if (!r.ok) break; quota.end(t.config, access, t.ids[0], r.hold, small, NOW0); ok++; }
    assert.strictEqual(ok, 1000, 'a thousand small uploads: the count never runs out');
    const d = quota.detail(t.config, access, t.ids[0]);
    assert.strictEqual(d.remaining.uploads, 'unlimited');
    assert.ok(d.remaining.bytes <= 53687091200 - 1000 * small + 50 * 1048576, JSON.stringify(d.remaining));
    const u = quota.usage(t.config, access, t.ids[0]);
    assert.strictEqual(u.uploads, 'unlimited'); assert.strictEqual(u.uploads_remaining, 'unlimited'); assert.strictEqual(u.bytes, 53687091200);
    // Bytes cap on its own: many uploads allowed, but no more than 50 GiB in total (512 uploads of 100 MiB)
    GL.setOverride(t.config, t.ids[1], {uploads: 100000, bytes: 53687091200, maxFile: 104857600});
    const NOW = Date.now();   // one moment: no refill while the loop runs, however slow the machine
    let total = 0; for (let i = 0; i < 520; i++) { const r = quota.begin(t.config, access, t.ids[1], 104857600, NOW); if (!r.ok) break; const got = Math.min(104857600, r.hold.bytes); quota.end(t.config, access, t.ids[1], r.hold, got, NOW); total += got; }
    assert.strictEqual(total, 53687091200, String(total));
  } finally { t.done(); }
});

test('a custom limit for one grant leaves every other grant unchanged; clearing reverts at once', () => {
  const t = setup(); try {
    GL.setOverride(t.config, t.ids[0], {uploads: 3, bytes: 5000000, maxFile: 2000000});
    assert.deepStrictEqual(lim(GL.policy(t.config, t.ids[1]).limits), {...T.TIERS.Starter, maxFile: t.config.maximum_file_size, refillHours: 24});
    assert.strictEqual(GL.policy(t.config, t.ids[0]).limits.uploads, 3);
    const r = quota.begin(t.config, access, t.ids[0], 104857600); assert.strictEqual(r.hold.maxFile, 2000000, 'per-file limit travels with the hold'); quota.end(t.config, access, t.ids[0], r.hold, 0);
    GL.clearOverride(t.config, t.ids[0]);
    assert.deepStrictEqual(lim(GL.policy(t.config, t.ids[0]).limits), {...T.TIERS.Starter, maxFile: t.config.maximum_file_size, refillHours: 24});
  } finally { t.done(); }
});

test('policy changes never refill what was used; lowering takes effect at once', () => {
  const t = setup(); try {
    for (let i = 0; i < 22; i++) use(t.config, t.ids[0], 1000);
    assert.strictEqual(quota.detail(t.config, access, t.ids[0]).remaining.uploads, 2);
    GL.setTier(t.config, t.ids[0], 'Max');
    assert.ok(quota.detail(t.config, access, t.ids[0]).remaining.uploads <= 3, 'a bigger tier does not hand back used uploads');
    GL.setOverride(t.config, t.ids[0], {uploads: 1, bytes: 2000000, maxFile: 1048576});
    const d = quota.detail(t.config, access, t.ids[0]);
    assert.ok(d.remaining.uploads <= 1 && d.remaining.bytes <= 2000000, 'remaining is capped to the lower limit');
  } finally { t.done(); }
});

test('custom limits are bounded: no zero, negative, fractional or over-the-server file sizes (uploads may be an explicit "unlimited")', () => {
  const ok = {uploads: 10, bytes: 10000000, maxFile: 5000000};
  assert.ok(T.validate(ok, 104857600));
  for (const bad of [{...ok, uploads: 0}, {...ok, bytes: -1}, {...ok, maxFile: 20000000}, {...ok, refillHours: 0}, {...ok, refillHours: 12}, {...ok, refillHours: 24}, {...ok, uploads: Infinity}, {...ok, bytes: 1e15},
    {...ok, uploads: 1.5}, {...ok, extra: 1}, {uploads: 1, bytes: 1e7, maxFile: 1e6}, null, [], '10'])
    assert.throws(() => T.validate(bad, 104857600), JSON.stringify(bad));
  assert.throws(() => T.validate({...ok, maxFile: 200000000, bytes: 300000000}, 104857600), /server/);
});

test('admin tool: limits and tier through the server commands (offline while stopped), codes on stdin, nothing logged', () => {
  const t = setup(); try {
    const ref = GL.reference(t.config, access, t.ids[0]);
    const run = (args, input) => cp.spawnSync(process.execPath, [path.join(__dirname, 'locker-admin.js'), path.join(t.dir, 'server.conf'), ...args, '--offline'], {encoding: 'utf8', input: input || ''});
    // Custom limits keep the ordinary rolling 24-hour refill: no custom periods (an old --refill-hours flag changes nothing).
    let r = run(['limits-set', '--uploads', '30', '--bytes', '3000000000', '--max-file', '50000000', '--refill-hours', '12'], ref + '\n');
    assert.strictEqual(r.status, 0, r.stderr);
    assert.deepStrictEqual(lim(GL.policy(t.config, t.ids[0]).limits), {uploads: 30, bytes: 3000000000, maxFile: 50000000, refillHours: 24});
    // An explicit unlimited upload count for one grant (bytes still limited).
    assert.strictEqual(run(['limits-set', '--uploads', 'unlimited', '--bytes', '3000000000', '--max-file', '50000000'], ref + '\n').status, 0);
    assert.strictEqual(GL.policy(t.config, t.ids[0]).limits.uploads, 'unlimited');
    assert.strictEqual(run(['tier-set', '--tier', 'Max'], ref + '\n').status, 0); assert.strictEqual(GL.policy(t.config, t.ids[0]).tier, 'Max');
    assert.strictEqual(run(['limits-clear'], ref + '\n').status, 0); assert.deepStrictEqual(lim(GL.policy(t.config, t.ids[0]).limits), {...T.TIERS.Max, maxFile: t.config.maximum_file_size, refillHours: 24});
    assert.strictEqual(JSON.parse(run(['limits-show'], ref + '\n').stdout).tier, 'Max');
    // Fails closed: a file larger than the server allows, an unknown code, a code on the command line.
    assert.notStrictEqual(run(['limits-set', '--uploads', '5', '--bytes', '9000000000', '--max-file', '900000000', '--refill-hours', '24'], ref + '\n').status, 0);
    assert.notStrictEqual(run(['limits-show'], 'PSF-AAAA-AAAA-AAAA\n').status, 0);
    assert.match(run(['limits-show', ref]).stderr, /command line/);
    // No activity history: no audit or log file, no reason flag.
    const all = [], walk = (d) => { for (const n of fs.readdirSync(d)) { const f = path.join(d, n); if (fs.statSync(f).isDirectory()) walk(f); else all.push(n); } };
    walk(t.config.access.accounts_dir);
    assert.ok(!all.some(n => /audit|\.jsonl$|\.log$|history/i.test(n)), 'no history file: ' + all.join());
    assert.ok(!cli(t, ['help']).stdout.includes('--reason'));
  } finally { t.done(); }
});
test('a symlinked or damaged limits record fails closed instead of granting anything', () => {
  const t = setup(); try {
    const f = path.join(t.config.access.accounts_dir, t.ids[0] + '.limits');
    fs.writeFileSync(path.join(t.dir, 'evil.json'), JSON.stringify({v: 1, tier: 'Pro'}));
    fs.rmSync(f, {force: true}); fs.symlinkSync(path.join(t.dir, 'evil.json'), f);
    assert.throws(() => GL.policy(t.config, t.ids[0]));
    assert.throws(() => quota.begin(t.config, access, t.ids[0], 1000000));
    fs.unlinkSync(f); fs.writeFileSync(f, JSON.stringify({v: 1, tier: 'Platinum'}));
    assert.throws(() => GL.policy(t.config, t.ids[0]));
  } finally { t.done(); }
});

