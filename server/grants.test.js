/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Access with Words or Emojis: one-time invitations made by a sysadmin on the server
 * (only a hash kept), a fixed set of 32 candidates, generic failures with growing pauses,
 * support suspension and burn, expiry (terminal: deleted, never renewable), and the whole flow over HTTP.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const G = require('./grants'), access = require('./access'), GL = require('./grant-limits');

function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-g-'));
  const config = {maximum_file_size: 100000000, path: {store: path.join(dir, 'store'), client: path.join(__dirname, '..', 'client')},
    access: {enabled: true, secret: crypto.randomBytes(32).toString('hex'), accounts_dir: path.join(dir, 'accounts'), quota: {enabled: true, concurrent: 2}}};
  fs.mkdirSync(config.access.accounts_dir, {mode: 0o700}); fs.mkdirSync(config.path.store); access.validate(config);
  return {dir, config, done: () => fs.rmSync(dir, {recursive: true, force: true})};
}
const sessionOf = (config, token) => access.sessionGrant(config, {get: (h) => h === 'X-Locker-Access' ? token : ''});
// Setup in the required order (AUD-055): choices, optional recovery, the mandatory revocation code, then
// confirmation, after which no setup or enrollment capability works.
function make(s, primary, secondary, tier, opts) {
  opts = opts || {};
  const tok = G.redeem(s.config, G.createInvite(s.config, tier || 'Plus', 7)), out = G.setup(s.config, tok, primary, secondary || 'none');
  if (out) {
    out.setupToken = tok;
    if (opts.recovery) out.recoveryEnrolled = G.setRecovery(s.config, out.enroll, opts.recovery);
    out.revocation = opts.revocation || require('crypto').randomBytes(32).toString('base64url');
    out.revocationEnrolled = G.setRevocation(s.config, out.enroll, out.revocation);
    if (opts.confirm !== false) out.token = (G.confirm(s.config, tok) || {}).token;
  }
  return out;
}

test('invitations: one use (even when two setups race), only a hash on disk, expired or malformed refused', () => {
  const s = setup(); try {
    const code = G.createInvite(s.config, 'Plus', 7);
    assert.match(code, /^[A-Z2-7]{4}(-[A-Z2-7]{4}){4}$/);
    const files = fs.readdirSync(path.join(s.config.access.accounts_dir, 'grants', 'invites'));
    assert.strictEqual(files.length, 1); assert.ok(!files[0].includes(code.replace(/-/g, '')) && !fs.readFileSync(path.join(s.config.access.accounts_dir, 'grants', 'invites', files[0]), 'utf8').includes(code));
    const a = G.redeem(s.config, code.toLowerCase()), b = G.redeem(s.config, code);
    assert.ok(a && b, 'redeem only checks; setup claims');
    const first = G.setup(s.config, a, 'words', 'none'), second = G.setup(s.config, b, 'emojis', 'none');
    assert.ok(first, 'one setup succeeds'); assert.strictEqual(second, null, 'the race gives one grant, not two, and its choices are never re-delivered');
    assert.ok(G.setRevocation(s.config, first.enroll, require('crypto').randomBytes(32).toString('base64url')) && G.confirm(s.config, a)); assert.strictEqual(G.setup(s.config, b, 'words', 'none'), null, 'nothing secret after confirmation');
    assert.strictEqual(G.redeem(s.config, code), null, 'gone after use');
    for (const bad of ['', 'AAAA-BBBB', 'AAAA-AAAA-AAAA-AAAA-AAAA', 'x'.repeat(5000)]) assert.strictEqual(G.redeem(s.config, bad), null);
    const old = G.createInvite(s.config, 'Max', 1), f = path.join(s.config.access.accounts_dir, 'grants', 'invites', crypto.createHash('sha256').update(old).digest('hex') + '.json');
    fs.writeFileSync(f, JSON.stringify({tier: 'Max', days: 30, exp: Math.floor(Date.now() / 1000) - 1}));
    assert.strictEqual(G.redeem(s.config, old), null, 'expired'); assert.strictEqual(G.cleanupInvites(s.config), 1);
    assert.throws(() => G.createInvite(s.config, 'Gold', 7)); assert.throws(() => G.createInvite(s.config, 'Pro', 0)); assert.throws(() => G.createInvite(s.config, 'Pro', 31));
  } finally { s.done(); }
});

test('setup shows the checks once, enrolls the revocation code before confirming; the grant gets its tier; nothing secret stored in clear', () => {
  const s = setup(); try {
    const out = make(s, 'emojis', 'words', 'Pro');
    assert.strictEqual(out.checks.length, 2); assert.strictEqual(out.checks[0].items.length, 4); assert.strictEqual(out.revocationEnrolled, true, 'mandatory, during setup');
    assert.strictEqual(sessionOf(s.config, out.token), out.gid);
    assert.strictEqual(GL.policy(s.config, out.gid).tier, 'Pro');
    const raw = fs.readFileSync(path.join(s.config.access.accounts_dir, 'grants', out.gid + '.json'), 'utf8');
    // Words can coincide with public state labels (e.g. 'active'); inspect the
    // sealed record schema instead of substring-matching unrelated JSON fields.
    const record=JSON.parse(raw);
    for(const check of [record.p,record.s]) {
      assert.deepEqual(Object.keys(check).sort(),['ct','iv','k','tag']);
      assert.equal(Buffer.from(check.iv,'base64url').length,12);
      assert.equal(Buffer.from(check.tag,'base64url').length,16);
      assert.ok(Buffer.from(check.ct,'base64url').length>0);
    }
    assert.ok(!raw.includes(JSON.stringify(out.checks[1].items)));
    assert.ok(!raw.includes(JSON.stringify(out.checks[0].items)));
    assert.ok(!/"rv"/.test(raw), 'no revocation data stored');
  } finally { s.done(); }
});

test('the same 32 candidates every time (only the order changes); unknown references look the same', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'emojis');
    const a = G.challenge(s.config, out.reference), b = G.challenge(s.config, out.reference.toLowerCase());
    for (let i = 0; i < 2; i++) {
      assert.strictEqual(a.checks[i].items.length, 32);
      assert.deepStrictEqual([...a.checks[i].items].sort(), [...b.checks[i].items].sort());
      for (const it of out.checks[i].items) assert.ok(a.checks[i].items.includes(it));
    }
    const f1 = G.challenge(s.config, 'PSF-AAAA-BBBB-CCCC'), f2 = G.challenge(s.config, 'PSF-AAAA-BBBB-CCCC');
    assert.deepStrictEqual(Object.keys(f1).sort(), Object.keys(a).sort());
    assert.deepStrictEqual(f1.checks.map(c => [...c.items].sort()), f2.checks.map(c => [...c.items].sort()));
  } finally { s.done(); }
});

test('answers: order doesn’t matter; wrong answers are generic and lead to a pause, even for the right answer', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'emojis'), right = out.checks.map(c => [...c.items].reverse());
    const c1 = G.challenge(s.config, out.reference);
    assert.ok(G.answer(s.config, c1.cid, right).ok);
    const wrong = [right[0], c1.checks[1].items.filter(x => !right[1].includes(x)).slice(0, 4)];
    for (let i = 0; i < 5; i++) assert.strictEqual(G.answer(s.config, G.challenge(s.config, out.reference).cid, wrong).ok, false);
    assert.deepStrictEqual(G.answer(s.config, G.challenge(s.config, out.reference).cid, right), {ok: false, paused: true});
    assert.strictEqual(G.answer(s.config, G.challenge(s.config, 'PSF-AAAA-BBBB-CCCC').cid, right).ok, false);
  } finally { s.done(); }
});

test('over HTTP: invitation, setup, challenge, answer; the session shows the plan; inputs are bounded', async () => {
  const s = setup(); const http = require('http'), {create_app, init_defaults} = require('./server.js');
  const config = Object.assign({}, s.config, {delete_key: crypto.randomBytes(32).toString('hex'), path: Object.assign({}, s.config.path, {reservations: path.join(s.dir, 'res'), temp: path.join(s.dir, 'tmp')})});
  init_defaults(config); for (const d of [config.path.temp, config.path.reservations, config.path.short_links, config.path.reports].filter(Boolean)) fs.mkdirSync(d, {recursive: true});
  const server = create_app(config).listen(0), port = server.address().port;
  const call = (p, body, token) => new Promise((res) => { const data = body ? JSON.stringify(body) : null;
    const r = http.request({port, method: body ? 'POST' : 'GET', path: p, headers: Object.assign({'Content-Type': 'application/json'}, token ? {'X-Locker-Access': token} : {})}, (x) => { let b = ''; x.on('data', (c) => b += c); x.on('end', () => res({status: x.statusCode, body: b ? JSON.parse(b) : null})); });
    r.end(data); });
  try {
    const red = await call('/api/access/redeem', {voucher: G.createInvite(s.config, 'Max', 7)}); assert.strictEqual(red.status, 200);
    const su = await call('/api/access/setup', {setup: red.body.setup, primary: 'emojis', secondary: 'words'}); assert.strictEqual(su.status, 200);
    assert.strictEqual(su.body.token, undefined, 'no session before confirmation');
    assert.strictEqual((await call('/api/access/confirm', {setup: red.body.setup})).status === 200, false, 'not without the revocation code (AUD-055)');
    assert.strictEqual((await call('/api/access/revocation', {enroll: su.body.enroll, verifier: require('crypto').randomBytes(32).toString('base64url')})).status, 200);
    const cf = await call('/api/access/confirm', {setup: red.body.setup}); assert.strictEqual(cf.status, 200); su.body.token = cf.body.token;
    const ch = await call('/api/access/challenge', {reference: su.body.reference}); assert.strictEqual(ch.body.checks[0].items.length, 32);
    assert.strictEqual((await call('/api/access/answer', {cid: ch.body.cid, picks: [['x', 'y', 'z', 'w'], ['a', 'b', 'c', 'd']]})).status, 403);
    // One answer per challenge: the wrong answer used it up; a fresh challenge is needed.
    assert.strictEqual((await call('/api/access/answer', {cid: ch.body.cid, picks: su.body.checks.map(c => c.items)})).status, 403);
    const fresh = async () => (await call('/api/access/challenge', {reference: su.body.reference})).body.cid;
    assert.strictEqual((await call('/api/access/answer', {cid: await fresh(), picks: [new Array(50).fill('x')]})).status, 403);
    const ch2 = {body: {cid: await fresh()}};
    const ok = await call('/api/access/answer', {cid: ch2.body.cid, picks: su.body.checks.map(c => c.items)}); assert.strictEqual(ok.status, 200);
    assert.equal((await call('/api/access/answer',{cid:ch2.body.cid,picks:su.body.checks.map(c=>c.items)})).status,403,'successful challenge cannot be replayed');
    const st = await call('/api/access/status', null, ok.body.token);
    assert.strictEqual(st.body.ready, true); assert.strictEqual(st.body.plan.tier, 'Max'); assert.strictEqual(st.body.reference, su.body.reference);
    const gone = await new Promise((res) => { const r = http.request({port, method: 'POST', path: '/api/access/revoke', headers: {'Content-Type': 'application/json'}}, (x) => { x.resume(); x.on('end', () => res(x.statusCode)); }); r.end('{"code":"nope"}'); });
    assert.strictEqual(gone, 403, 'self-service revoke exists; a code that matches nothing is refused generically');
    assert.ok([400, 413].includes((await call('/api/access/redeem', {voucher: 'x'.repeat(5000)})).status));
    assert.deepStrictEqual(Object.keys((await call('/api/access/settings')).body).sort(), ['enabled', 'support_email']);
  } finally { server.close(); s.done(); }
});

test('successful challenge is one-use without changing grant or admin behavior',()=>{const s=setup();try{const out=make(s,'words','none');const ch=G.challenge(s.config,out.reference),picks=out.checks.map(c=>c.items);assert.equal(G.answer(s.config,ch.cid,picks).ok,true);assert.equal(G.answer(s.config,ch.cid,picks).ok,false);assert.equal(G.answer(s.config,G.challenge(s.config,out.reference).cid,picks).ok,true);}finally{s.done();}});

test('A04: two checks of the same kind never reveal whether a code exists (decoys separated by slot)', () => {
  const s = setup(); try {
    const differ = (ch) => ch.checks.length < 2 || ch.checks[0].kind !== ch.checks[1].kind || [...ch.checks[0].items].sort().join() !== [...ch.checks[1].items].sort().join();
    let sameKindFakes = 0;
    for (let i = 0; i < 300; i++) {
      const ref = 'PSF-' + crypto.randomBytes(6).toString('hex').toUpperCase().replace(/[^A-Z2-7]/g, 'A').slice(0, 4) + '-AAAA-' + String(1000 + i).replace(/[0-9]/g, d => 'BCDEFGHJKL'[d]);
      const ch = G.challenge(s.config, ref);
      if (ch.checks.length === 2 && ch.checks[0].kind === ch.checks[1].kind) { sameKindFakes++; assert.ok(differ(ch), 'unknown code ' + ref + ' shows identical sets'); }
    }
    assert.ok(sameKindFakes > 30, 'exercised ' + sameKindFakes + ' same-kind unknown codes');
    for (const kind of ['words', 'emojis']) {
      const out = make(s, kind, kind), a = G.challenge(s.config, out.reference), b = G.challenge(s.config, out.reference);
      assert.ok(differ(a), 'real ' + kind + '+' + kind);
      for (let i = 0; i < 2; i++) assert.deepStrictEqual([...a.checks[i].items].sort(), [...b.checks[i].items].sort(), 'slot ' + i + ' stable');
    }
  } finally { s.done(); }
});
test('A04: each challenge takes one answer; a wrong answer uses it up, a fresh challenge works', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'none'), right = out.checks.map(c => c.items);
    const c1 = G.challenge(s.config, out.reference);
    const wrong = [c1.checks[0].items.filter(x => !right[0].includes(x)).slice(0, 4)];
    assert.strictEqual(G.answer(s.config, c1.cid, wrong).ok, false);
    assert.strictEqual(G.answer(s.config, c1.cid, right).ok, false, 'the same challenge cannot be answered again');
    assert.strictEqual(G.answer(s.config, G.challenge(s.config, out.reference).cid, right).ok, true);
  } finally { s.done(); }
});
test('A03: setup is refused once the invitation has expired, however recently it was redeemed', () => {
  const s = setup(), real = Date.now; try {
    const code = G.createInvite(s.config, 'Plus', 1);          // valid for 1 day
    Date.now = () => real() + 86400000 - 60000;                      // one minute before it expires
    const token = G.redeem(s.config, code); assert.ok(token, 'redeemed just in time');
    Date.now = () => real() + 86400000 + 60000;                      // two minutes later: expired
    assert.strictEqual(G.setup(s.config, token, 'words', 'none'), null);
  } finally { Date.now = real; s.done(); }
});
test('A03/A02 (disposable access): an interrupted setup is burned, never repaired; a finished one leaves no claim', () => {
  const s = setup(), real = Date.now; try {
    const code = G.createInvite(s.config, 'Plus', 7), dirp = path.join(s.config.access.accounts_dir, 'grants', 'invites');
    const inv = fs.readdirSync(dirp).find(n => n.endsWith('.json'));
    // A crash after the claim and before the grant: the claim is all that is left.
    fs.renameSync(path.join(dirp, inv), path.join(dirp, inv + '.0123456789ab.claimed'));
    assert.strictEqual(G.redeem(s.config, code), null, 'cannot redeem while claimed');
    Date.now = () => real() + 11 * 60000; G.cleanupInvites(s.config); Date.now = real;
    assert.deepStrictEqual(fs.readdirSync(dirp), [], 'the claim is deleted, not restored');
    assert.strictEqual(G.redeem(s.config, code), null, 'the fix is a fresh invitation from support');
    // A crash after the commit, before the claim was removed: the grant it left is burned, not kept.
    const code2 = G.createInvite(s.config, 'Plus', 7), inv2 = fs.readdirSync(dirp).find(n => n.endsWith('.json'));
    const gid2 = JSON.parse(fs.readFileSync(path.join(dirp, inv2), 'utf8')).gid;
    const out2 = G.setup(s.config, G.redeem(s.config, code2), 'words', 'none'); assert.ok(out2); assert.strictEqual(out2.gid, gid2);
    fs.writeFileSync(path.join(dirp, inv2 + '.fedcba987654.claimed'), JSON.stringify({tier: 'Plus', exp: Math.floor(real() / 1000) + 86400, gid: gid2}));
    Date.now = () => real() + 11 * 60000; G.cleanupInvites(s.config); G.cleanupInvites(s.config); Date.now = real;
    assert.strictEqual(G.list(s.config).length, 0, 'the incomplete grant is burned');
    assert.deepStrictEqual(fs.readdirSync(dirp), [], 'no claim, no marker, no second invitation');
  } finally { Date.now = real; s.done(); }
});
test('AUD-044: website invitations get fresh random identities; a repeat is refused; an old verifier never rebuilds a terminated identity', () => {
  const s = setup(); try {
    const code = crypto.randomBytes(32).toString('base64url');
    const verifier = crypto.createHash('sha256').update('psl-invite-v1:' + code).digest('hex');
    const cmd = {invitation_verifier: verifier, invitation_expires_at: new Date(Date.now() + 7 * 86400000).toISOString(), tier: 'Plus'};
    const dirp = path.join(s.config.access.accounts_dir, 'grants', 'invites');
    const ref1 = G.shopInvite(s.config, cmd), inv1 = JSON.parse(fs.readFileSync(path.join(dirp, verifier + '.json'), 'utf8'));
    assert.match(inv1.gid, /^[a-f0-9]{64}$/); assert.ok(!JSON.stringify(inv1).includes(ref1), 'the reference itself is not stored');
    assert.throws(() => G.shopInvite(s.config, cmd), /already exists/, 'a repeat is refused, never answered with the same reference');
    const tok = G.redeem(s.config, code), out = G.setup(s.config, tok, 'words', 'none'); assert.strictEqual(out.gid, inv1.gid);
    assert.throws(() => G.shopInvite(s.config, cmd), /already exists/, 'refused while setup is pending');
    assert.ok(G.setRevocation(s.config, out.enroll, require('crypto').randomBytes(32).toString('base64url')) && G.confirm(s.config, tok)); assert.strictEqual(G.terminate(s.config, out.gid).complete, true);
    const ref2 = G.shopInvite(s.config, cmd), inv2 = JSON.parse(fs.readFileSync(path.join(dirp, verifier + '.json'), 'utf8'));
    assert.notStrictEqual(ref2, ref1, 'a new random reference'); assert.notStrictEqual(inv2.gid, out.gid, 'never the terminated grant id');
    assert.deepStrictEqual(G.managedStatus(s.config, ref1), {status: 'none'}, 'the old reference names nothing');
    assert.strictEqual(G.shopRenew, undefined, 'renewals are support requests, not website commands');
  } finally { s.done(); }
});
test('A04: lookup by reference is one index read: fast at any size, forged entries rejected, removal unindexes', () => {
  const s = setup(); try {
    const a = make(s, 'words', 'none'), b = make(s, 'words', 'none'), gdir = path.join(s.config.access.accounts_dir, 'grants');
    for (let i = 0; i < 3000; i++) fs.writeFileSync(path.join(gdir, crypto.randomBytes(32).toString('hex') + '.json'), '{}');
    const t0 = process.hrtime.bigint(); for (let i = 0; i < 50; i++) G.findByReference(s.config, 'PSF-AAAA-BBBB-CCCC');
    const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 50;
    assert.ok(ms < 5, 'unknown-code lookup took ' + ms.toFixed(2) + ' ms with 3,000 grants');
    assert.strictEqual(G.findByReference(s.config, a.reference), a.gid);
    // A forged index entry (a's reference pointing at b's grant) is refused: the reference is recomputed.
    const idx = fs.readdirSync(path.join(gdir, 'by-reference')).filter(n => /^[a-f0-9]{64}$/.test(n));
    for (const n of idx) if (fs.readFileSync(path.join(gdir, 'by-reference', n), 'utf8') === a.gid) fs.writeFileSync(path.join(gdir, 'by-reference', n), b.gid);
    assert.strictEqual(G.findByReference(s.config, a.reference), null);
    G.terminate(s.config, b.gid);
    assert.strictEqual(G.findByReference(s.config, b.reference), null, 'removed grant is unknown');
  } finally { s.done(); }
});
test('access.attempts_per_hour: 10 to 100,000, default 180; anything else refused at start', () => {
  const s = setup(); try {
    const A = require('./access'), base = s.config.access;
    for (const ok of [undefined, 10, 180, 5000, 100000]) assert.doesNotThrow(() => A.validate(Object.assign({}, s.config, {access: Object.assign({}, base, ok === undefined ? {} : {attempts_per_hour: ok})})), String(ok));
    for (const bad of [0, 9, 100001, 1.5, '180', -1]) assert.throws(() => A.validate(Object.assign({}, s.config, {access: Object.assign({}, base, {attempts_per_hour: bad})})), /attempts_per_hour/, String(bad));
  } finally { s.done(); }
});

// ---------- Disposable access: expiry and burn are terminal; nothing is kept (owner directive) ----------
const V = (e) => Buffer.from(crypto.hkdfSync('sha512', e, Buffer.from('PrivacySafe Locker recovery v1'), Buffer.from('verifier'), 32)).toString('base64url');
const gdir = (s) => path.join(s.config.access.accounts_dir, 'grants');
const grantPath = (s, gid) => path.join(gdir(s), gid + '.json');
function leftovers(s, out) {   // every file under the access folder that still mentions this access
  const found = [], walk = (d) => { for (const n of fs.readdirSync(d)) { const f = path.join(d, n), st = fs.statSync(f); if (st.isDirectory()) walk(f); else { const t = fs.readFileSync(f, 'utf8'); if (n.includes(out.gid) || t.includes(out.gid) || t.includes(out.reference)) found.push(path.relative(s.config.access.accounts_dir, f)); } } };
  walk(s.config.access.accounts_dir); return found;
}
function realPicks(s, out) { return out.checks.map(c => c.items); }

test('an interrupted burn is finished by cleanup and never restores access', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'none');
    fs.renameSync(grantPath(s, out.gid), grantPath(s, out.gid) + '.purging');   // crash after the gate closed
    assert.strictEqual(sessionOf(s.config, out.token), null); assert.strictEqual(G.findByReference(s.config, out.reference), null);
    G.cleanupGrants(s.config); assert.deepStrictEqual(leftovers(s, out), []);
  } finally { s.done(); }
});
test('AUD-022: after recovery the whole candidate set changes; the old grid does not single out the new choices', () => {
  const s = setup(); try {
    let telling = 0;
    for (let t = 0; t < 100; t++) {
      const v = V(crypto.randomBytes(32)), out = make(s, 'words', 'none', undefined, {recovery: v});   // enrolled during setup
      const before = new Set(G.challenge(s.config, out.reference).checks[0].items);
      assert.deepStrictEqual(new Set(G.challenge(s.config, out.reference).checks[0].items), before, 'stable within a generation');
      const k = G.rekey(s.config, G.recoverStart(s.config, v).token, 'words', 'none');
      const after = G.challenge(s.config, k.reference).checks[0].items, added = after.filter(x => !before.has(x));
      if (added.length === 4 && k.checks[0].items.every(x => added.includes(x))) telling++;
    }
    assert.ok(telling <= 2, telling + '/100 grids gave the new choices away (before the fix: about 95/100)');
  } finally { s.done(); }
});
test('AUD-023: a recovery token is bound to the current state: rekey, ending access or a second use refuse it', () => {
  const s = setup(); try {
    const v = V(crypto.randomBytes(32)), out = make(s, 'words', 'none', undefined, {recovery: v}); assert.ok(out.recoveryEnrolled);
    const a = G.recoverStart(s.config, v), b = G.recoverStart(s.config, v);
    assert.ok(G.rekey(s.config, a.token, 'words', 'none'), 'first completion');
    assert.strictEqual(G.rekey(s.config, b.token, 'words', 'none'), null, 'a concurrent second completion fails');
    assert.strictEqual(G.rekey(s.config, a.token, 'words', 'none'), null, 'single use');
    const c = G.recoverStart(s.config, v); G.terminate(s.config, out.gid);
    assert.strictEqual(G.rekey(s.config, c.token, 'words', 'none'), null, 'ended access');
    const d = JSON.parse(Buffer.from(c.token.split('.')[0], 'base64url').toString()); assert.ok(d.exp - Date.now() <= 5 * 60000, 'five minutes at most');
  } finally { s.done(); }
});
test('AUD-026: a recovery phrase can only be enrolled with the capability setup issued, once', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'none', undefined, {confirm: false});   // still pending: enrollment is possible only now
    assert.strictEqual(G.setRecovery(s.config, 'forged.token', V(crypto.randomBytes(32))), null);
    assert.strictEqual(G.setRecovery(s.config, out.enroll, V(crypto.randomBytes(32))), true);
    assert.strictEqual(G.setRecovery(s.config, out.enroll, V(crypto.randomBytes(32))), false, 'set once');
    const session = G.confirm(s.config, out.setupToken).token;
    assert.strictEqual(G.setRecovery(s.config, session, V(crypto.randomBytes(32))), null, 'a session token cannot enroll');
    assert.strictEqual(fs.readdirSync(path.join(gdir(s), 'by-recovery')).filter(n => !n.endsWith('.tmp')).length, 1, 'no orphaned index');
  } finally { s.done(); }
});

const RV = (c) => Buffer.from(crypto.hkdfSync('sha512', Buffer.from(c), Buffer.from('PrivacySafe Locker revocation v1'), Buffer.from('verifier'), 32)).toString('base64url');
test('access has no time limit: it keeps working, and maintenance never ends it by age', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'none');
    const g = JSON.parse(fs.readFileSync(grantPath(s, out.gid), 'utf8'));
    assert.strictEqual(g.until, undefined, 'no deadline is stored'); assert.strictEqual(G.renew, undefined); assert.strictEqual(G.setStatus, undefined, 'no suspend or resume');
    for (let i = 0; i < 3; i++) G.cleanupGrants(s.config);
    assert.strictEqual(sessionOf(s.config, out.token), out.gid);
    assert.ok(G.challenge(s.config, out.reference).checks[0].items.length === 32 && fs.existsSync(grantPath(s, out.gid)));
  } finally { s.done(); }
});
test('self-service revocation: enrolled at setup only, ends access at once, generic for any other code, nothing left', () => {
  const s = setup(); try {
    const code = crypto.randomBytes(32), v = RV(code), rv = V(crypto.randomBytes(32)), out = make(s, 'words', 'emojis', undefined, {revocation: v, recovery: rv});
    assert.ok(out.revocationEnrolled && out.recoveryEnrolled, 'both enrolled during setup');
    assert.strictEqual(G.setRevocation(s.config, out.token, v), null, 'a session cannot enroll');
    assert.strictEqual(G.setRevocation(s.config, out.enroll, RV(crypto.randomBytes(32))), false, 'set once, and never after confirming');
    const rec = G.recoverStart(s.config, rv), ch = G.challenge(s.config, out.reference);
    assert.strictEqual(G.revoke(s.config, RV(crypto.randomBytes(32))), false, 'another code: nothing happens');
    assert.strictEqual(G.revoke(s.config, 'x'), false); assert.strictEqual(sessionOf(s.config, out.token), out.gid, 'still active');
    assert.deepStrictEqual(G.revoke(s.config, v), {disabled: true, complete: true}, 'reported only once access is gone');
    assert.strictEqual(sessionOf(s.config, out.token), null); assert.strictEqual(G.rekey(s.config, rec.token, 'words', 'none'), null);
    assert.deepStrictEqual(G.answer(s.config, ch.cid, realPicks(s, out)), {ok: false}); assert.strictEqual(G.recoverStart(s.config, rv), null);
    assert.strictEqual(G.revoke(s.config, v), false, 'a second use finds nothing');
    G.cleanupGrants(s.config); assert.deepStrictEqual(leftovers(s, out), [], 'no grant, index, verifier, limits or allowance remains');
  } finally { s.done(); }
});
test('every ending path is the same terminate(): repeatable, complete, and a replacement is independent', () => {
  const s = setup(); try {
    const v = V(crypto.randomBytes(32)), out = make(s, 'words', 'emojis', undefined, {recovery: v}); assert.ok(out.recoveryEnrolled);
    G.terminate(s.config, out.gid); G.terminate(s.config, out.gid);
    assert.strictEqual(sessionOf(s.config, out.token), null); assert.strictEqual(G.recoverStart(s.config, v), null);
    assert.deepStrictEqual(leftovers(s, out), [], 'not even a tombstone');
    const fresh = make(s, 'words', 'none'); assert.notStrictEqual(fresh.gid, out.gid); assert.notStrictEqual(fresh.reference, out.reference);
    assert.deepStrictEqual(leftovers(s, out), [], 'the replacement records nothing about the old access');
    const src = fs.readFileSync(path.join(__dirname, 'grants.js'), 'utf8');
    assert.strictEqual((src.match(/purgeLocked\(config, gid\)/g) || []).length >= 1 && !/function burn\(/.test(src), true, 'one termination implementation');
  } finally { s.done(); }
});
test('ended or incomplete access never shows its real choices', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'none'), g = JSON.parse(fs.readFileSync(grantPath(s, out.gid), 'utf8'));
    delete g.cg; fs.writeFileSync(grantPath(s, out.gid), JSON.stringify(g));
    const items = G.challenge(s.config, out.reference).checks[0].items;
    assert.ok(!out.checks[0].items.every(x => items.includes(x)), 'incomplete record: fake grid');
    assert.strictEqual(sessionOf(s.config, out.token), null, 'and no session');
  } finally { s.done(); }
});
test('previously shared files are untouched by revocation, termination, replacement and maintenance', () => {
  const s = setup(); try {
    const f = path.join(s.config.path.store, 'n1-00000001-' + 'A'.repeat(22) + '.' + 'B'.repeat(22)), data = crypto.randomBytes(4096);
    fs.writeFileSync(f, data); const t = fs.statSync(f).mtimeMs;
    const a = make(s, 'words', 'none'), code = RV(crypto.randomBytes(32)); G.setRevocation(s.config, a.enroll, code); G.revoke(s.config, code);
    const b = make(s, 'words', 'none'); G.terminate(s.config, b.gid); make(s, 'words', 'none'); G.cleanupGrants(s.config);
    assert.ok(fs.readFileSync(f).equals(data)); assert.strictEqual(fs.statSync(f).mtimeMs, t);
  } finally { s.done(); }
});

// ---------- AUD-024/033: setup is one recoverable transaction with a single commit point ----------
const invDir = (s) => path.join(gdir(s), 'invites');
function age(f) { const t = (Date.now() - 20 * 60000) / 1000; fs.utimesSync(f, t, t); }
function strays(s) { return fs.readdirSync(s.config.access.accounts_dir).filter(n => /\.(limits|quota)$/.test(n)).length + fs.readdirSync(path.join(gdir(s), 'by-reference')).filter(n => /^[a-f0-9]{64}$/.test(n)).length; }
test('AUD-024 (disposable access): a crash before the commit leaves no grant and no strays; the invitation is not restored', () => {
  const s = setup(); try {
    const code = G.createInvite(s.config, 'Pro', 7), tok = G.redeem(s.config, code);
    const open = fs.openSync;   // fail exactly at the commit: the grant's own durable write
    fs.openSync = function (f, ...a) { if (/[a-f0-9]{64}\.json\.[a-f0-9]{12}\.tmp$/.test(String(f))) throw Object.assign(Error('disk full'), {code: 'ENOSPC'}); return open.call(fs, f, ...a); };
    try { assert.throws(() => G.setup(s.config, tok, 'words', 'none')); } finally { fs.openSync = open; }
    assert.strictEqual(G.list(s.config).length, 0, 'no grant');
    for (const n of fs.readdirSync(invDir(s))) age(path.join(invDir(s), n));
    for (const n of fs.readdirSync(s.config.access.accounts_dir).filter(n => /\.limits$/.test(n))) age(path.join(s.config.access.accounts_dir, n));
    G.cleanupInvites(s.config); G.cleanupGrants(s.config);
    assert.strictEqual(strays(s), 0, 'no stray tier record or index');
    assert.deepStrictEqual(fs.readdirSync(invDir(s)), [], 'the claim is deleted');
    assert.strictEqual(G.redeem(s.config, code), null, 'not restored: a fresh invitation is the fix');
  } finally { s.done(); }
});
test('AUD-024 (disposable access): a failure writing the tier leaves no grant; the invitation is not restored', () => {
  const s = setup(); try {
    const code = G.createInvite(s.config, 'Max', 7), tok = G.redeem(s.config, code), real = GL.setTier;
    GL.setTier = () => { throw Error('permission denied'); };
    try { assert.throws(() => G.setup(s.config, tok, 'words', 'none')); } finally { GL.setTier = real; }
    assert.strictEqual(G.list(s.config).length, 0);
    for (const n of fs.readdirSync(invDir(s))) age(path.join(invDir(s), n));
    G.cleanupInvites(s.config); assert.strictEqual(G.redeem(s.config, code), null);
  } finally { s.done(); }
});
test('AUD-024 (disposable access): a lost answer is never re-delivered; a reused invitation burns the unconfirmed setup', () => {
  const s = setup(); try {
    const code = G.createInvite(s.config, 'Pro', 7), tok = G.redeem(s.config, code), out = G.setup(s.config, tok, 'words', 'emojis');
    const claim = path.join(invDir(s), crypto.createHash('sha256').update(code.replace(/-/g, '')).digest('hex') + '.json.aaaaaaaaaaaa.claimed');
    fs.writeFileSync(claim, '{}'); age(claim); G.cleanupInvites(s.config);
    assert.ok(!fs.existsSync(claim), 'a claim left after the commit is cleared, not restored');
    // Pending is not access.
    assert.strictEqual(G.confirm(s.config, 'forged.token'), null);
    const grid = G.challenge(s.config, out.reference).checks[0].items; assert.ok(!out.checks[0].items.every(x => grid.includes(x)), 'no real grid before confirmation');
    // The answer was lost: a retried setup gets nothing (the choices were given once).
    assert.strictEqual(G.setup(s.config, tok, 'emojis', 'none'), null, 'never re-delivered');
    const g = JSON.parse(fs.readFileSync(path.join(s.config.access.accounts_dir, 'grants', out.gid + '.json'), 'utf8'));
    assert.ok(g.sx <= Math.floor(Date.now() / 1000) + 30 * 60, 'an unconfirmed setup lives at most 30 minutes');
    // Reusing the invitation burns the incomplete setup: nothing to resume, nothing restored.
    assert.strictEqual(G.redeem(s.config, code), null);
    assert.strictEqual(G.list(s.config).length, 0, 'the pending grant is deleted');
    assert.strictEqual(G.confirm(s.config, tok), null, 'and cannot be confirmed afterwards');
  } finally { s.done(); }
});
test('disposable access: a confirmed setup can never be redone, and an unconfirmed one is deleted after 30 minutes', () => {
  const s = setup(), real = Date.now; try {
    const code = G.createInvite(s.config, 'Plus', 7), tok = G.redeem(s.config, code), out = G.setup(s.config, tok, 'words', 'none');
    assert.ok(out); Date.now = () => real() + 31 * 60000; G.cleanupGrants(s.config); Date.now = real;
    assert.strictEqual(G.list(s.config).length, 0, 'deleted at 30 minutes, not at the invitation deadline');
    const code2 = G.createInvite(s.config, 'Plus', 7), tok2 = G.redeem(s.config, code2);
    const o2 = G.setup(s.config, tok2, 'words', 'none'); assert.ok(o2 && G.setRevocation(s.config, o2.enroll, require('crypto').randomBytes(32).toString('base64url')) && G.confirm(s.config, tok2));
    assert.strictEqual(G.redeem(s.config, code2), null); assert.strictEqual(G.setup(s.config, tok2, 'words', 'none'), null);
    assert.strictEqual(G.list(s.config).length, 1, 'redeeming a used invitation never touches active access');
  } finally { Date.now = real; s.done(); }
});
test('AUD-024: a setup never confirmed by its deadline is deleted completely', () => {
  const s = setup(); try {
    const tok = G.redeem(s.config, G.createInvite(s.config, 'Plus', 7)), out = G.setup(s.config, tok, 'words', 'none');
    const g = JSON.parse(fs.readFileSync(grantPath(s, out.gid), 'utf8')); g.sx = Math.floor(Date.now() / 1000) - 1; fs.writeFileSync(grantPath(s, out.gid), JSON.stringify(g));
    assert.strictEqual(G.confirm(s.config, tok), null);
    G.cleanupGrants(s.config); G.cleanupInvites(s.config); assert.deepStrictEqual(leftovers(s, out), []);   // maintenance runs both
  } finally { s.done(); }
});
test('AUD-024: a grant never gets the default tier by accident; a damaged one fails closed', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'none', 'Pro');
    assert.strictEqual(JSON.parse(fs.readFileSync(grantPath(s, out.gid), 'utf8')).tier, undefined, 'the tier lives only in its tier record (AUD-060)');
    assert.strictEqual(GL.policy(s.config, out.gid).tier, 'Pro');
    fs.unlinkSync(path.join(s.config.access.accounts_dir, out.gid + '.limits'));
    assert.throws(() => GL.policy(s.config, out.gid), /refused/, 'a grant without its tier record fails closed, never the default tier');
  } finally { s.done(); }
});

test('revocation reports accurately when deleting records must still finish; access is disabled first', () => {
  const s = setup(); try {
    const code = RV(crypto.randomBytes(32)), out = make(s, 'words', 'none', undefined, {revocation: code}); assert.ok(out.revocationEnrolled);
    const quota = path.join(s.config.access.accounts_dir, out.gid + '.quota'); fs.mkdirSync(quota, {recursive: true}); fs.writeFileSync(path.join(quota, 'x'), '');   // a real failure: can't be unlinked
    const r = G.revoke(s.config, code);
    assert.deepStrictEqual(r, {disabled: true, complete: false}, 'disabled, cleanup pending: never reported complete');
    assert.strictEqual(sessionOf(s.config, out.token), null, 'no access in the meantime');
    fs.rmSync(quota, {recursive: true}); G.cleanupGrants(s.config); assert.deepStrictEqual(leftovers(s, out), [], 'cleanup finishes it');
  } finally { s.done(); }
});
test('revocation that cannot close the gate is an error, never success', () => {
  const s = setup(); try {
    const code = RV(crypto.randomBytes(32)), out = make(s, 'words', 'none', undefined, {revocation: code}); assert.ok(out.revocationEnrolled);
    const ren = fs.renameSync; fs.renameSync = function (a, b) { if (String(b).endsWith('.purging')) throw Object.assign(Error('read-only'), {code: 'EROFS'}); return ren.call(fs, a, b); };
    try { assert.throws(() => G.revoke(s.config, code)); } finally { fs.renameSync = ren; }
    assert.strictEqual(sessionOf(s.config, out.token), out.gid, 'access unchanged, and the person is told so');
  } finally { s.done(); }
});

test('AUD-043: only pending access is confirmed, once; a finished setup capability never issues another session', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'none'); assert.ok(out.token, 'the first confirmation starts a session');
    assert.strictEqual(G.confirm(s.config, out.setupToken), null, 'the same setup token again: nothing');
    const v = crypto.createHash('sha256').update(String(fs.readdirSync(path.join(s.config.access.accounts_dir, 'grants', 'invites')).length)).digest('hex');   // (unused value; keeps the folder listing honest)
    assert.deepStrictEqual(fs.readdirSync(path.join(s.config.access.accounts_dir, 'grants', 'invites')), [], 'no setup marker or invitation remains after confirmation');
    // Even if the marker had survived (a failed deletion), the grant is no longer pending: still nothing.
    const tok2 = G.redeem(s.config, G.createInvite(s.config, 'Plus', 7)), out2 = G.setup(s.config, tok2, 'words', 'none');
    const marker = fs.readdirSync(path.join(s.config.access.accounts_dir, 'grants', 'invites')).find(n => n.endsWith('.setup'));
    const saved = fs.readFileSync(path.join(s.config.access.accounts_dir, 'grants', 'invites', marker));
    assert.ok(G.setRevocation(s.config, out2.enroll, require('crypto').randomBytes(32).toString('base64url')) && G.confirm(s.config, tok2)); fs.writeFileSync(path.join(s.config.access.accounts_dir, 'grants', 'invites', marker), saved);
    assert.strictEqual(G.confirm(s.config, tok2), null, 'a restored marker reopens nothing'); assert.ok(v && out2);
  } finally { s.done(); }
});
test('AUD-045: termination never reports complete while records remain; credentials go first; cleanup finishes without keeping secrets', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'emojis'), gdir = path.join(s.config.access.accounts_dir, 'grants');
    const quota = path.join(s.config.access.accounts_dir, out.gid + '.quota'); fs.mkdirSync(quota, {recursive: true}); fs.writeFileSync(path.join(quota, 'x'), '');
    const r = G.terminate(s.config, out.gid);
    assert.deepStrictEqual(r, {disabled: true, complete: false}, 'disabled, cleanup pending');
    assert.ok(!fs.existsSync(path.join(gdir, out.gid + '.json')) && !fs.existsSync(path.join(gdir, out.gid + '.json.purging')), 'the credential-bearing record is gone at once');
    const todo = fs.readFileSync(path.join(gdir, out.gid + '.json.cleanup'), 'utf8');
    assert.strictEqual(todo, '', 'the unfinished-termination marker holds nothing at all');
    assert.strictEqual(sessionOf(s.config, out.token), null, 'no access in the meantime');
    G.cleanupGrants(s.config); assert.ok(fs.existsSync(path.join(gdir, out.gid + '.json.cleanup')), 'still unfinished, still not claimed complete');
    fs.rmSync(quota, {recursive: true}); G.cleanupGrants(s.config);
    assert.deepStrictEqual(leftovers(s, out), [], 'cleanup finished: nothing remains, no tombstone');
  } finally { s.done(); }
});
test('AUD-044: grant ids are fresh random values, never derived from the invitation', () => {
  const s = setup(); try {
    const dirp = path.join(s.config.access.accounts_dir, 'grants', 'invites'), seen = new Set();
    for (let i = 0; i < 5; i++) { const code = G.createInvite(s.config, 'Plus', 7), v = fs.readdirSync(dirp).find(n => n.endsWith('.json') && !seen.has(n)); seen.add(v);
      const gid = JSON.parse(fs.readFileSync(path.join(dirp, v), 'utf8')).gid; assert.match(gid, /^[a-f0-9]{64}$/);
      const derived = crypto.createHmac('sha256', require('./access').derive(s.config, 'grant-id-from-invitation-v1')).update(v.replace('.json', '')).digest('hex');
      assert.notStrictEqual(gid, derived, 'not the old derivation'); assert.ok(code); }
  } finally { s.done(); }
});

// ---------- AUD-055: enrollment authority ends with setup ----------
test('AUD-055: after confirming, the old enrollment capability cannot install recovery or revocation authority', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'none');   // recovery skipped, revocation enrolled, confirmed
    const v = V(crypto.randomBytes(32));
    assert.strictEqual(G.setRecovery(s.config, out.enroll, v), false, 'no recovery authority after confirming');
    assert.strictEqual(G.recoverStart(s.config, v), null, 'so nothing can recover the access');
    assert.strictEqual(G.setRevocation(s.config, out.enroll, RV(crypto.randomBytes(32))), false, 'no revocation authority after confirming');
    assert.strictEqual(sessionOf(s.config, out.token), out.gid, 'the original session is untouched');
    assert.strictEqual(G.hasRecovery(s.config, out.gid), false);
  } finally { s.done(); }
});
test('AUD-055: the auditor\'s takeover sequence (enroll after setup, recover, replace the Access Words) fails at its first step', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'none'), v = V(crypto.randomBytes(32));
    const enrolled = G.setRecovery(s.config, out.enroll, v), r = G.recoverStart(s.config, v);
    assert.strictEqual(enrolled, false); assert.strictEqual(r, null);
    assert.strictEqual(sessionOf(s.config, out.token), out.gid, 'the original session stays valid');
  } finally { s.done(); }
});
test('AUD-055: the revocation code is mandatory: setup cannot be confirmed without it; recovery can be skipped', () => {
  const s = setup(); try {
    const tok = G.redeem(s.config, G.createInvite(s.config, 'Plus', 7)), out = G.setup(s.config, tok, 'words', 'none');
    assert.strictEqual(G.confirm(s.config, tok), null, 'no confirmation without the revocation code');
    assert.ok(G.pending(JSON.parse(fs.readFileSync(grantPath(s, out.gid), 'utf8'))), 'still pending, not active');
    assert.strictEqual(G.setRevocation(s.config, out.enroll, RV(crypto.randomBytes(32))), true);
    const c = G.confirm(s.config, tok); assert.ok(c && c.token, 'confirmed once the code is enrolled, recovery skipped');
    assert.strictEqual(G.hasRecovery(s.config, out.gid), false, 'skipping recovery is allowed');
  } finally { s.done(); }
});
test('AUD-055: an interrupted setup is burned with its enrolled credentials; nothing of it is kept', () => {
  const s = setup(); const real = Date.now; try {
    const rv = V(crypto.randomBytes(32)), code = RV(crypto.randomBytes(32));
    const out = make(s, 'words', 'none', undefined, {recovery: rv, revocation: code, confirm: false});
    Date.now = () => real() + 31 * 60000; G.cleanupGrants(s.config); G.cleanupInvites(s.config); Date.now = real;
    assert.deepStrictEqual(leftovers(s, out), [], 'grant, recovery and revocation indexes all gone');
    assert.strictEqual(G.recoverStart(s.config, rv), null); assert.strictEqual(G.revoke(s.config, code), false);
  } finally { Date.now = real; s.done(); }
});

// ---------- AUD-056: unreadable is never absent ----------
function managedGrant(s) {   // a website-made, confirmed grant and its management reference
  const code = crypto.randomBytes(32).toString('base64url'), verifier = crypto.createHash('sha256').update('psl-invite-v1:' + code).digest('hex');
  const ref = G.shopInvite(s.config, {invitation_verifier: verifier, invitation_expires_at: new Date(Date.now() + 86400000).toISOString(), tier: 'Plus'});
  const tok = G.redeem(s.config, code), out = G.setup(s.config, tok, 'words', 'none');
  G.setRevocation(s.config, out.enroll, RV(crypto.randomBytes(32))); out.token = G.confirm(s.config, tok).token;
  return {ref, out, f: grantPath(s, out.gid)};
}
test('AUD-056: expiring through the website terminates for real even when existsSync cannot see the grant', () => {
  const s = setup(); const ex = fs.existsSync; try {
    const {ref, out, f} = managedGrant(s);
    fs.existsSync = function (p) { return p === f ? false : ex.call(fs, p); };   // the auditor's fault injection
    const r = G.managedExpire(s.config, ref); fs.existsSync = ex;
    assert.deepStrictEqual(r, {status: 'none'});
    assert.strictEqual(fs.existsSync(f), false, 'the grant is really gone'); assert.strictEqual(sessionOf(s.config, out.token), null, 'its session is invalid');
  } finally { fs.existsSync = ex; s.done(); }
});
test('AUD-056: when the grant cannot be read, expiring is an error and the management index (and the WordPress reference) stays', () => {
  const s = setup(); const rd = fs.readFileSync, rn = fs.renameSync; try {
    let m = managedGrant(s);   // unreadable: still terminated for real (disabling is a rename, which needs no read)
    fs.readFileSync = function (p, ...a) { if (p === m.f) throw Object.assign(Error('denied'), {code: 'EACCES'}); return rd.call(fs, p, ...a); };
    assert.deepStrictEqual(G.managedExpire(s.config, m.ref), {status: 'none'}); fs.readFileSync = rd;
    assert.strictEqual(sessionOf(s.config, m.out.token), null, 'really ended');
    m = managedGrant(s);       // cannot be disabled (the rename fails): an error, and the reference stays
    fs.renameSync = function (a, b) { if (a === m.f) throw Object.assign(Error('denied'), {code: 'EACCES'}); return rn.call(fs, a, b); };
    assert.throws(() => G.managedExpire(s.config, m.ref), /denied/, 'an error, never "none"'); fs.renameSync = rn;
    assert.strictEqual(G.managedStatus(s.config, m.ref).status, 'active', 'still managed: the reference still works');
    assert.strictEqual(sessionOf(s.config, m.out.token), m.out.gid);
  } finally { fs.readFileSync = rd; fs.renameSync = rn; s.done(); }
});
test('AUD-056: maintenance never removes the indexes of live access when it cannot inspect the grant', () => {
  const s = setup(); const ex = fs.existsSync, ls = fs.lstatSync; try {
    const {ref, out, f} = managedGrant(s), real = Date.now;
    fs.existsSync = function (p) { return p === f ? false : ex.call(fs, p); };
    fs.lstatSync = function (p, ...a) { if (p === f) throw Object.assign(Error('I/O error'), {code: 'EIO'}); return ls.call(fs, p, ...a); };
    Date.now = () => real() + 3600000; G.cleanupGrants(s.config); Date.now = real;
    fs.existsSync = ex; fs.lstatSync = ls;
    assert.strictEqual(G.findByReference(s.config, out.reference), out.gid, 'the reference index survived');
    assert.strictEqual(G.managedStatus(s.config, ref).status, 'active', 'the management index survived');
    assert.strictEqual(sessionOf(s.config, out.token), out.gid);
  } finally { fs.existsSync = ex; fs.lstatSync = ls; s.done(); }
});

// ---------- terminal deletion ----------
test('terminal deletion: only records that name the grant, inside the access-state folders, are ever touched', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'emojis', undefined, {recovery: V(crypto.randomBytes(32))}), other = make(s, 'words', 'none');
    const bait = path.join(s.dir, 'bait.txt'); fs.writeFileSync(bait, out.gid);
    const keep = path.join(gdir(s), 'by-reference', 'unrelated.0123456789ab.tmp'); fs.writeFileSync(keep, other.gid);
    assert.deepStrictEqual(G.terminate(s.config, out.gid), {disabled: true, complete: true});
    assert.strictEqual(fs.readFileSync(bait, 'utf8'), out.gid, 'nothing outside the access-state folders is touched');
    assert.ok(fs.existsSync(keep), 'records of other access are untouched'); assert.strictEqual(sessionOf(s.config, other.token), other.gid);
    assert.deepStrictEqual(leftovers(s, out), []);
  } finally { s.done(); }
});
test('terminal deletion: terminated access stays dead after a restart', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'none'), code = out.revocation;
    assert.deepStrictEqual(G.terminate(s.config, out.gid), {disabled: true, complete: true});
    for (const m of ['./grants', './access', './grant-limits', './quota']) delete require.cache[require.resolve(m)];
    const G2 = require('./grants'), access2 = require('./access');
    assert.strictEqual(access2.sessionGrant(s.config, {get: (h) => h === 'X-Locker-Access' ? out.token : ''}), null, 'no session after the restart');
    assert.strictEqual(G2.findByReference(s.config, out.reference), null); assert.strictEqual(G2.revoke(s.config, code), false);
    assert.strictEqual(fs.readdirSync(gdir(s)).filter((n) => n.startsWith(out.gid)).length, 0, 'no grant, purging or cleanup record');
  } finally { s.done(); }
});

// ---------- no deterministic identifiers ----------
test('obsolete records are rejected, never reconstructed: invitations without a random grant id, plain-verifier management indexes', () => {
  const s = setup(); try {
    const code = G.createInvite(s.config, 'Plus', 7), dirp = path.join(gdir(s), 'invites'), inv = fs.readdirSync(dirp).find((n) => n.endsWith('.json'));
    const body = JSON.parse(fs.readFileSync(path.join(dirp, inv), 'utf8')); delete body.gid; fs.writeFileSync(path.join(dirp, inv), JSON.stringify(body));
    assert.strictEqual(G.setup(s.config, G.redeem(s.config, code), 'words', 'none'), null, 'no grant id: refused');
    const {ref} = managedGrant(s), mg = path.join(gdir(s), 'by-management'), idx = fs.readdirSync(mg)[0];
    fs.writeFileSync(path.join(mg, idx), 'a'.repeat(64) + '\n');   // the obsolete plain-verifier format
    assert.throws(() => G.managedStatus(s.config, ref), /Damaged/, 'an obsolete index is an error, not a derived identity');
    assert.strictEqual(fs.readFileSync(path.join(__dirname, 'grants.js'), 'utf8').includes('grant-id-from-invitation'), false, 'no derivation code remains');
  } finally { s.done(); }
});

// ---------- storage errors are never destructive (refinements after AUD-056) ----------
test('setup never overwrites a grant it cannot read; revocation reports a storage error, never "no match"', () => {
  const s = setup(); const ls = fs.lstatSync, rd = fs.readFileSync; try {
    const out = make(s, 'words', 'none'), f = grantPath(s, out.gid), before = rd.call(fs, f, 'utf8');
    // An invitation naming the same grant (as damaged storage could produce), while the grant is unreadable.
    const code = G.createInvite(s.config, 'Plus', 7), dirp = path.join(gdir(s), 'invites'), inv = fs.readdirSync(dirp).find((n) => n.endsWith('.json'));
    const body = JSON.parse(rd.call(fs, path.join(dirp, inv), 'utf8')); body.gid = out.gid; fs.writeFileSync(path.join(dirp, inv), JSON.stringify(body));
    fs.lstatSync = function (p, ...a) { if (p === f) throw Object.assign(Error('I/O error'), {code: 'EIO'}); return ls.call(fs, p, ...a); };
    assert.strictEqual(G.setup(s.config, G.redeem(s.config, code), 'words', 'none'), null, 'refused');
    fs.lstatSync = ls; assert.strictEqual(rd.call(fs, f, 'utf8'), before, 'the grant was not overwritten');
    fs.readFileSync = function (p, ...a) { if (p === f) throw Object.assign(Error('I/O error'), {code: 'EIO'}); return rd.call(fs, p, ...a); };
    assert.throws(() => G.revoke(s.config, out.revocation), /I\/O/, 'an error, never "no match"');
    fs.readFileSync = rd; assert.strictEqual(sessionOf(s.config, out.token), out.gid, 'access unchanged');
    assert.deepStrictEqual(G.revoke(s.config, out.revocation), {disabled: true, complete: true}, 'works once storage recovers');
  } finally { fs.lstatSync = ls; fs.readFileSync = rd; s.done(); }
});
test('invitation maintenance keeps a pending setup\'s marker when storage errors hide the grant; the setup can still be confirmed', () => {
  const s = setup(); const ls = fs.lstatSync; try {
    const out = make(s, 'words', 'none', undefined, {confirm: false}), f = grantPath(s, out.gid);
    fs.lstatSync = function (p, ...a) { if (p === f) throw Object.assign(Error('I/O error'), {code: 'EIO'}); return ls.call(fs, p, ...a); };
    G.cleanupInvites(s.config); fs.lstatSync = ls;
    const c = G.confirm(s.config, out.setupToken); assert.ok(c && c.token, 'still confirmable after the transient error');
  } finally { fs.lstatSync = ls; s.done(); }
});
test('durability: if the folder cannot be synced after disabling, expiring is an error (never success); a retry completes', () => {
  const s = setup(); const fsy = fs.fsyncSync; try {
    const {ref, out} = managedGrant(s);
    fs.fsyncSync = function () { throw Object.assign(Error('I/O error'), {code: 'EIO'}); };
    assert.throws(() => G.managedExpire(s.config, ref), /I\/O/, 'not reported as done: it may not survive a power loss');
    fs.fsyncSync = fsy;
    assert.notStrictEqual(G.managedStatus(s.config, ref), null, 'the management reference survives, so support can retry');
    assert.deepStrictEqual(G.managedExpire(s.config, ref), {status: 'none'}, 'the retry completes');
    assert.strictEqual(sessionOf(s.config, out.token), null); assert.strictEqual(fs.existsSync(grantPath(s, out.gid)), false);
  } finally { fs.fsyncSync = fsy; s.done(); }
});

// ---------- AUD-057: failed and interrupted writes leave no credential-bearing files ----------
const Q = require('./quota'), accDir = (s) => s.config.access.accounts_dir;
const tmpsOf = (s, gid) => [gdir(s), accDir(s)].flatMap((d) => fs.readdirSync(d).filter((n) => n.startsWith(gid) && n.endsWith('.tmp')));
for (const [stage, inject] of [
  ['opening', () => { const o = fs.openSync; fs.openSync = function (p, ...a) { if (String(p).endsWith('.tmp')) throw Object.assign(Error('injected'), {code: 'EIO'}); return o.call(fs, p, ...a); }; return () => { fs.openSync = o; }; }],
  ['writing', () => { const o = fs.writeSync; fs.writeSync = function () { throw Object.assign(Error('injected'), {code: 'ENOSPC'}); }; return () => { fs.writeSync = o; }; }],
  ['syncing', () => { const o = fs.fsyncSync; fs.fsyncSync = function () { throw Object.assign(Error('injected'), {code: 'EIO'}); }; return () => { fs.fsyncSync = o; }; }],
  ['renaming', () => { const o = fs.renameSync; fs.renameSync = function (a, b) { if (String(a).endsWith('.tmp')) throw Object.assign(Error('injected'), {code: 'EIO'}); return o.call(fs, a, b); }; return () => { fs.renameSync = o; }; }]]) {
  test('AUD-057: a grant write failing while ' + stage + ' leaves no temporary file behind', () => {
    const s = setup(); try {
      const out = make(s, 'words', 'none'), restore = inject();
      try { assert.throws(() => G.setRecovery(s.config, out.enroll, V(crypto.randomBytes(32))) || G.terminate(s.config, out.gid) || G.managedTier(s.config, 'x'.repeat(43), 'Max')); } catch (_) {}
      // A grant record rewrite (the path the auditor broke): a failed answer check rewrites the counters.
      try { G.answer(s.config, G.challenge(s.config, out.reference).cid, [['a', 'b', 'c', 'd'], []]); } catch (_) {}
      restore();
      assert.deepStrictEqual(tmpsOf(s, out.gid), [], 'nothing of the failed write remains');
    } finally { s.done(); }
  });
}
test('AUD-057: tier and allowance writes that fail leave no temporary file behind', () => {
  const s = setup(); const o = fs.renameSync; try {
    const out = make(s, 'words', 'none');
    fs.renameSync = function (a, b) { if (String(a).endsWith('.tmp')) throw Object.assign(Error('injected'), {code: 'EIO'}); return o.call(fs, a, b); };
    assert.throws(() => GL.setTier(s.config, out.gid, 'Max'));
    assert.throws(() => Q.begin(s.config, access, out.gid, 1048576));
    fs.renameSync = o;
    assert.deepStrictEqual(tmpsOf(s, out.gid), []);
  } finally { fs.renameSync = o; s.done(); }
});
test('AUD-057: an interrupted write (process killed before the rename) is removed by termination, which reports complete only then', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'none'), g = grantPath(s, out.gid);
    const left = [g + '.0123456789ab.tmp', path.join(accDir(s), out.gid + '.limits.0123456789ab.tmp'), path.join(accDir(s), out.gid + '.quota.0123456789ab.tmp')];
    for (const f of left) fs.copyFileSync(fs.existsSync(f.replace(/\.0123456789ab\.tmp$/, '')) ? f.replace(/\.0123456789ab\.tmp$/, '') : g, f);   // credential-bearing copies, as a crash leaves them
    const ro = fs.unlinkSync; let blocked = true;
    fs.unlinkSync = function (p) { if (blocked && p === left[0]) throw Object.assign(Error('injected'), {code: 'EIO'}); return ro.call(fs, p); };
    assert.deepStrictEqual(G.terminate(s.config, out.gid), {disabled: true, complete: false}, 'never "complete" while a temporary copy remains');
    blocked = false; fs.unlinkSync = ro;
    G.cleanupGrants(s.config);
    for (const f of left) assert.strictEqual(fs.existsSync(f), false, path.basename(f) + ' removed');
    assert.deepStrictEqual(leftovers(s, out), []);
  } finally { s.done(); }
});
test('AUD-057: maintenance removes abandoned temporary files of live access at a synchronous safe boundary', () => {
  const s = setup(); const real = Date.now; try {
    const out = make(s, 'words', 'none'), old = grantPath(s, out.gid) + '.aaaaaaaaaaaa.tmp', fresh = grantPath(s, out.gid) + '.bbbbbbbbbbbb.tmp';
    fs.copyFileSync(grantPath(s, out.gid), old); fs.utimesSync(old, new Date(real() - 120000), new Date(real() - 120000));
    fs.copyFileSync(grantPath(s, out.gid), fresh);
    G.cleanupGrants(s.config);
    assert.strictEqual(fs.existsSync(old), false, 'abandoned: removed'); assert.strictEqual(fs.existsSync(fresh), false, 'no write can be in progress at this synchronous boundary');
    assert.strictEqual(sessionOf(s.config, out.token), out.gid, 'the access itself is untouched');
  } finally { Date.now = real; s.done(); }
});

// ---------- AUD-058: nothing recreates terminated access records ----------
for (const [how, end] of [
  ['self-service revocation', (s, out) => G.revoke(s.config, out.revocation)],
  ['admin revocation (terminate)', (s, out) => G.terminate(s.config, out.gid)],
  ['WordPress expiry', (s, out, ref) => G.managedExpire(s.config, ref)]]) {
  test('AUD-058: an upload that finishes after ' + how + ' never recreates the allowance record', () => {
    const s = setup(); try {
      const code = crypto.randomBytes(32).toString('base64url'), verifier = crypto.createHash('sha256').update('psl-invite-v1:' + code).digest('hex');
      const ref = G.shopInvite(s.config, {invitation_verifier: verifier, invitation_expires_at: new Date(Date.now() + 86400000).toISOString(), tier: 'Plus'});
      const tok = G.redeem(s.config, code), out = G.setup(s.config, tok, 'words', 'none'); out.revocation = RV(crypto.randomBytes(32));
      G.setRevocation(s.config, out.enroll, out.revocation); out.token = G.confirm(s.config, tok).token;
      const h = Q.begin(s.config, access, out.gid, 10000000); assert.ok(h.ok, 'upload started while access was current');
      end(s, out, ref);
      const quota = path.join(accDir(s), out.gid + '.quota'), limits = path.join(accDir(s), out.gid + '.limits');
      assert.strictEqual(fs.existsSync(quota), false);
      Q.end(s.config, access, out.gid, h.hold, 5000000);   // ordinary completion
      Q.end(s.config, access, out.gid, h.hold, 0);         // failed, canceled or cut-off upload
      assert.strictEqual(fs.existsSync(quota), false, 'the settlement was discarded'); assert.strictEqual(fs.existsSync(limits), false);
      assert.deepStrictEqual(Q.begin(s.config, access, out.gid, 1000), {ok: false, reason: 'paused'}, 'nothing new starts');
      assert.deepStrictEqual(leftovers(s, out), [], 'nothing of the terminated access exists');
    } finally { s.done(); }
  });
}
test('AUD-058: stale administrative operations never recreate the records of terminated access', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'none'); G.terminate(s.config, out.gid);
    assert.throws(() => GL.setTier(s.config, out.gid, 'Max'), /No current access/);
    assert.throws(() => GL.setOverride(s.config, out.gid, {uploads: 1, bytes: 1048576, maxFile: 1048576, concurrent: 1}), /No current access/);
    assert.strictEqual(Q.resetGrant(s.config, access, out.gid), false);
    assert.deepStrictEqual(leftovers(s, out), []);
  } finally { s.done(); }
});

// ---------- AUD-059: lookup errors are errors, never "no match" ----------
test('AUD-059: revocation, recovery and reference index read errors are errors (try again), never "invalid" or "not found"', () => {
  const s = setup(); const rd = fs.readFileSync; try {
    const rv = V(crypto.randomBytes(32)), out = make(s, 'words', 'none', undefined, {recovery: rv});
    fs.readFileSync = function (p, ...a) { if (/by-(revocation|recovery|reference)/.test(String(p))) throw Object.assign(Error('simulated I/O error'), {code: 'EIO'}); return rd.call(fs, p, ...a); };
    assert.throws(() => G.revoke(s.config, out.revocation), /I\/O/, 'revocation: an error, not "invalid code"');
    assert.throws(() => G.recoverStart(s.config, rv), /I\/O/, 'recovery: an error, not "no match"');
    assert.throws(() => G.findByReference(s.config, out.reference), /I\/O/, 'reference: an error, not "not found"');
    assert.throws(() => GL.findByReference(s.config, access, out.reference), /I\/O/, 'admin lookup: an error, not "not found"');
    fs.readFileSync = rd;
    assert.strictEqual(sessionOf(s.config, out.token), out.gid, 'access unchanged');
    assert.deepStrictEqual(G.revoke(s.config, out.revocation), {disabled: true, complete: true}, 'works once storage recovers');
  } finally { fs.readFileSync = rd; s.done(); }
});

// ---------- AUD-060 and stored fields ----------
test('AUD-060: status reports the authoritative tier after a change; tier records hold no dates', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'none', 'Plus');
    assert.strictEqual(G.info(s.config, out.gid).tier, 'Plus');
    Q.withGrant(s.config, out.gid, () => GL.setTier(s.config, out.gid, 'Max'));
    assert.strictEqual(G.info(s.config, out.gid).tier, 'Max', 'the current tier, not a stale copy');
    const d = Q.detail(s.config, access, out.gid);
    assert.strictEqual(d.tier, 'Max'); assert.ok(Number.isInteger(d.remaining.uploads) && Number.isInteger(d.remaining.bytes), 'current allowance numbers');
    const rec = JSON.parse(fs.readFileSync(path.join(accDir(s), out.gid + '.limits'), 'utf8'));
    assert.deepStrictEqual(Object.keys(rec).sort(), ['tier', 'v'], 'current tier only: no change date, no history');
  } finally { s.done(); }
});

// ---------- AUD-061 to AUD-063: termination finds every record by content and is complete only when nothing is left ----------
const everything = (s, gid) => {   // every file anywhere in the access state that names the grant
  const out = [], walk = (d) => { for (const n of fs.readdirSync(d)) { const f = path.join(d, n), st = fs.lstatSync(f); if (st.isDirectory()) walk(f); else if (n.includes(gid) || fs.readFileSync(f, 'utf8').includes(gid)) out.push(path.relative(accDir(s), f)); } };
  walk(accDir(s)); return out;
};
test('AUD-061: abandoned temporary files in every access folder are removed by termination', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'none', undefined, {recovery: V(crypto.randomBytes(32))}), g = gdir(s);
    const planted = ['by-reference', 'by-recovery', 'by-revocation', 'by-management', 'invites'].map((d) => { fs.mkdirSync(path.join(g, d), {recursive: true}); const f = path.join(g, d, crypto.randomBytes(32).toString('hex') + '.0123456789ab.tmp'); fs.writeFileSync(f, d === 'by-management' ? JSON.stringify({v: 'a'.repeat(64), g: out.gid}) : out.gid); return f; });
    assert.deepStrictEqual(G.terminate(s.config, out.gid), {disabled: true, complete: true});
    for (const f of planted) assert.strictEqual(fs.existsSync(f), false, path.relative(g, f) + ' removed');
    assert.deepStrictEqual(everything(s, out.gid), [], 'nothing anywhere names the grant');
  } finally { s.done(); }
});
test('AUD-062: setup markers go with termination on every path (revocation during setup, admin, WordPress, invitation reuse)', () => {
  const s = setup(); try {
    const setupMarkers = () => fs.readdirSync(path.join(gdir(s), 'invites')).filter((n) => n.endsWith('.setup'));
    let out = make(s, 'words', 'none', undefined, {confirm: false});
    assert.strictEqual(setupMarkers().length, 1);
    assert.deepStrictEqual(G.revoke(s.config, out.revocation), {disabled: true, complete: true}, 'self-service revocation during setup');
    assert.deepStrictEqual(setupMarkers(), []); assert.deepStrictEqual(everything(s, out.gid), []);
    out = make(s, 'words', 'none', undefined, {confirm: false});
    assert.deepStrictEqual(G.terminate(s.config, out.gid), {disabled: true, complete: true}, 'admin termination'); assert.deepStrictEqual(setupMarkers(), []);
    const code = crypto.randomBytes(32).toString('base64url'), verifier = crypto.createHash('sha256').update('psl-invite-v1:' + code).digest('hex');
    const ref = G.shopInvite(s.config, {invitation_verifier: verifier, invitation_expires_at: new Date(Date.now() + 86400000).toISOString(), tier: 'Plus'});
    const tok = G.redeem(s.config, code), w = G.setup(s.config, tok, 'words', 'none');
    assert.deepStrictEqual(G.managedExpire(s.config, ref), {status: 'none'}, 'WordPress expiry during setup'); assert.deepStrictEqual(setupMarkers(), []); assert.deepStrictEqual(everything(s, w.gid), []);
    const c2 = G.createInvite(s.config, 'Plus', 7), t2 = G.redeem(s.config, c2), o2 = G.setup(s.config, t2, 'words', 'none');
    assert.strictEqual(G.redeem(s.config, c2), null, 'reusing a consumed invitation burns the unconfirmed setup');
    assert.deepStrictEqual(setupMarkers(), []); assert.deepStrictEqual(everything(s, o2.gid), []);
  } finally { s.done(); }
});
test('AUD-062: an interrupted invitation claim is removed by termination', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'none', undefined, {confirm: false});
    const claim = path.join(gdir(s), 'invites', crypto.randomBytes(32).toString('hex') + '.json.0123456789ab.claimed');
    fs.writeFileSync(claim, JSON.stringify({tier: 'Plus', exp: 1, gid: out.gid}));
    assert.deepStrictEqual(G.terminate(s.config, out.gid), {disabled: true, complete: true});
    assert.strictEqual(fs.existsSync(claim), false); assert.deepStrictEqual(everything(s, out.gid), []);
  } finally { s.done(); }
});
const POINTS = [
  ['cleanup-record creation', (op, p) => op === 'open' && /\.json\.cleanup$/.test(p)],
  ['cleanup-record rename', (op, p) => op === 'rename' && /\.json\.cleanup$/.test(p)],
  ['grant-folder sync', (op, p) => op === 'fsyncdir' && /grants$/.test(p)],
  ['credential removal', (op, p) => op === 'unlink' && /\.json\.purging$/.test(p)],
  ['recovery-index removal', (op, p) => op === 'unlink' && /by-recovery/.test(p)],
  ['revocation-index removal', (op, p) => op === 'unlink' && /by-revocation/.test(p)],
  ['management-index removal', (op, p) => op === 'unlink' && /by-management/.test(p)],
  ['reference-index removal', (op, p) => op === 'unlink' && /by-reference/.test(p)],
  ['allowance removal', (op, p) => op === 'unlink' && /\.quota$/.test(p)],
  ['tier removal', (op, p) => op === 'unlink' && /\.limits$/.test(p)],
  ['setup-marker removal', (op, p) => op === 'unlink' && /\.setup$/.test(p)],
  ['temporary-file removal', (op, p) => op === 'unlink' && /\.tmp$/.test(p) && !/cleanup/.test(p)]];
function inject(preds) {
  const o = {open: fs.openSync, rename: fs.renameSync, unlink: fs.unlinkSync, fsync: fs.fsyncSync}, fds = new Map();
  const fail = (op, p) => preds.some((f) => f(op, String(p)));
  fs.openSync = function (p, ...a) { if (fail('open', p)) throw Object.assign(Error('injected'), {code: 'EIO'}); const fd = o.open.call(fs, p, ...a); fds.set(fd, String(p)); return fd; };
  fs.renameSync = function (a, b) { if (fail('rename', b)) throw Object.assign(Error('injected'), {code: 'EIO'}); return o.rename.call(fs, a, b); };
  fs.unlinkSync = function (p) { if (fail('unlink', p)) throw Object.assign(Error('injected'), {code: 'EIO'}); return o.unlink.call(fs, p); };
  fs.fsyncSync = function (fd) { if (fail('fsyncdir', fds.get(fd) || '')) throw Object.assign(Error('injected'), {code: 'EIO'}); return o.fsync.call(fs, fd); };
  return () => { fs.openSync = o.open; fs.renameSync = o.rename; fs.unlinkSync = o.unlink; fs.fsyncSync = o.fsync; };
}
function fullGrant(s) {   // a website-made grant with every kind of record, plus a setup marker and temporary files naming it
  const {ref, out} = managedGrant(s), g = gdir(s);
  Q.begin(s.config, access, out.gid, 1048576);
  fs.writeFileSync(path.join(g, 'invites', crypto.randomBytes(32).toString('hex') + '.setup'), JSON.stringify({gid: out.gid, sx: 1}));
  fs.mkdirSync(path.join(g, 'by-revocation'), {recursive: true}); fs.writeFileSync(path.join(g, 'by-revocation', crypto.randomBytes(32).toString('hex') + '.0123456789ab.tmp'), out.gid);
  fs.writeFileSync(path.join(g, out.gid + '.json.abcdefabcdef.tmp'), '{}');
  fs.mkdirSync(path.join(g, 'by-recovery'), {recursive: true}); fs.writeFileSync(path.join(g, 'by-recovery', crypto.randomBytes(32).toString('hex')), out.gid);
  return {ref, out};
}
for (const [name, pred] of POINTS) {
  for (const combined of [false, true]) {
    test('AUD-063: ' + (combined ? 'cleanup-record failure together with ' : '') + name + ' failure: never complete while anything remains; a retry finishes it', () => {
      const s = setup(); let restore = () => {}; try {
        const {out} = fullGrant(s);
        restore = inject(combined ? [POINTS[0][1], pred] : [pred]);
        let r = null; try { r = G.terminate(s.config, out.gid); } catch (_) {}
        restore(); restore = () => {};
        const left = everything(s, out.gid).filter((f) => !f.endsWith('.json.cleanup'));
        if (r && r.complete) assert.deepStrictEqual(left, [], 'reported complete, so nothing may remain');
        assert.strictEqual(sessionOf(s.config, out.token), null, 'access is disabled whatever failed');
        assert.deepStrictEqual(G.terminate(s.config, out.gid), {disabled: true, complete: true}, 'the retry finishes it');
        assert.deepStrictEqual(everything(s, out.gid), [], 'and nothing at all remains');
      } finally { restore(); s.done(); }
    });
  }
}
test('AUD-063: a restart between a failed and a retried termination changes nothing: the retry finds every record by content', () => {
  const s = setup(); let restore = () => {}; try {
    const {out} = fullGrant(s);
    restore = inject([POINTS[0][1], POINTS[5][1]]);   // the auditor's combination
    const r = G.terminate(s.config, out.gid); restore(); restore = () => {};
    assert.deepStrictEqual(r, {disabled: true, complete: false});
    for (const m of ['./grants', './access', './grant-limits', './quota']) delete require.cache[require.resolve(m)];
    assert.deepStrictEqual(require('./grants').terminate(s.config, out.gid), {disabled: true, complete: true});
    assert.deepStrictEqual(everything(s, out.gid), []);
  } finally { restore(); s.done(); }
});

test('AUD-064 to 066: incomplete temporary writes and old lock artifacts are removed without attributing them', () => {
  const s = setup(); try {
    const out = make(s, 'words', 'none'), g = gdir(s), other = make(s, 'words', 'none');
    const dirs = ['by-reference','by-recovery','by-revocation','by-management','invites'];
    const files = dirs.map((d,i) => {fs.mkdirSync(path.join(g,d),{recursive:true});const f=path.join(g,d,crypto.randomBytes(32).toString('hex')+'.0123456789ab.tmp');fs.writeFileSync(f,i%2 ? out.gid.slice(0,13) : '');return f;});
    const marker=path.join(g,out.gid+'.json.cleanup.0123456789ab.tmp');fs.writeFileSync(marker,'');files.push(marker);
    const lock=path.join(accDir(s),out.gid+'.quota.lock');fs.mkdirSync(lock);
    assert.deepStrictEqual(G.terminate(s.config,out.gid),{disabled:true,complete:true});
    for(const f of [...files,lock]) assert.strictEqual(fs.existsSync(f),false);
    assert.strictEqual(sessionOf(s.config,other.token),other.gid);
  } finally {s.done();}
});
test('AUD-067: deletion uses the structured owner, not a coincidental verifier value',()=>{
  const s=setup();try {
    const a=make(s,'words','none');const ref=G.shopInvite(s.config,{invitation_verifier:a.gid,invitation_expires_at:new Date(Date.now()+86400000).toISOString(),tier:'Plus'});
    assert.strictEqual(G.managedStatus(s.config,ref).status,'invitation_pending');
    assert.deepStrictEqual(G.terminate(s.config,a.gid),{disabled:true,complete:true});
    assert.strictEqual(G.managedStatus(s.config,ref).status,'invitation_pending');
  }finally{s.done();}
});
test('anti-correlation: allowance has no persistent reservation and administrative status has no balance',()=>{
  const s=setup();try {
    const a=make(s,'words','none'), q=require('./quota'), now=Math.floor(Date.now()/q.EPOCH_MS)*q.EPOCH_MS;
    const hold=q.begin(s.config,access,a.gid,1048576,now);assert.ok(hold.ok);
    const f=path.join(accDir(s),a.gid+'.quota'), raw=fs.readFileSync(f), d=crypto.createDecipheriv('aes-256-gcm',access.derive(s.config,'upload-quota-record-v1'),raw.subarray(0,12));d.setAAD(Buffer.from(a.gid));d.setAuthTag(raw.subarray(12,28));
    const st=JSON.parse(Buffer.concat([d.update(raw.subarray(28)),d.final()]));assert.deepStrictEqual(Object.keys(st).sort(),['b','e','n','t','v']);assert.strictEqual(st.e,96,'e: refill steps in the period (a constant, no time information)');assert.strictEqual(st.t,Math.floor(now/q.EPOCH_MS));
    const ref=GL.reference(s.config,access,a.gid);assert.deepStrictEqual(require('./admin-socket').run(s.config,'access-status',{ref}),{access:'active',tier:'Plus'});
    q.end(s.config,access,a.gid,hold.hold,262144,now);const after=q.detail(s.config,access,a.gid,now);q.end(s.config,access,a.gid,hold.hold,0,now);assert.deepStrictEqual(q.detail(s.config,access,a.gid,now),after);
    assert.deepStrictEqual(G.terminate(s.config,a.gid),{disabled:true,complete:true});assert.strictEqual(fs.existsSync(f),false);
  }finally{s.done();}
});

test('AUD-068: management absence does not certify pending local cleanup',()=>{
  const s=setup();try {
    const code=crypto.randomBytes(32).toString('base64url'),v=crypto.createHash('sha256').update('psl-invite-v1:'+code).digest('hex');
    const ref=G.shopInvite(s.config,{invitation_verifier:v,invitation_expires_at:new Date(Date.now()+86400000).toISOString(),tier:'Plus'});
    const tok=G.redeem(s.config,code),a=G.setup(s.config,tok,'words','none');assert.ok(G.setRevocation(s.config,a.enroll,crypto.randomBytes(32).toString('base64url')));const session=G.confirm(s.config,tok).token;
    const dir=path.join(gdir(s),'by-revocation'),f=path.join(dir,fs.readdirSync(dir)[0]),unlink=fs.unlinkSync;
    let result;try{fs.unlinkSync=function(p,...args){if(p===f)throw Object.assign(Error('synthetic'),{code:'EIO'});return unlink.call(fs,p,...args);};result=G.managedExpire(s.config,ref);}finally{fs.unlinkSync=unlink;}
    assert.deepStrictEqual(result,{status:'disabled',cleanup:'pending'});assert.strictEqual(sessionOf(s.config,session),null);assert.deepStrictEqual(G.managedExpire(s.config,ref),{status:'none'});assert.ok(fs.existsSync(f));G.cleanupGrants(s.config);assert.ok(!fs.existsSync(f));
  }finally{s.done();}
});


test('experimental issuer debit charges full class exactly once per issuance and cannot recreate terminated allowance',()=>{
  const s=setup();try {
    const a=make(s,'words','none'), q=require('./quota'), now=Math.floor(Date.now()/q.EPOCH_MS)*q.EPOCH_MS;
    const before=q.detail(s.config,access,a.gid,now).remaining;
    assert.strictEqual(q.debitToken(s.config,access,a.gid,1048576,now),true);
    const after=q.detail(s.config,access,a.gid,now).remaining;
    assert.deepStrictEqual(after,{uploads:before.uploads-1,bytes:before.bytes-1048576});
    assert.strictEqual(q.debitToken(s.config,access,a.gid,s.config.maximum_file_size+1,now),false);
    assert.deepStrictEqual(q.detail(s.config,access,a.gid,now).remaining,after);
    assert(G.terminate(s.config,a.gid).complete);
    assert.strictEqual(q.debitToken(s.config,access,a.gid,1048576,now),false);
    assert(!fs.existsSync(path.join(accDir(s),a.gid+'.quota')));
  }finally{s.done();}
});

test('current epoch token issuance cap is conservative and cannot survive termination',()=>{
  const s=setup();try{
    const a=make(s,'words','none'),q=require('./quota'),epoch={},now=Math.floor(Date.now()/q.EPOCH_MS)*q.EPOCH_MS;
    for(let i=0;i<4;i++)assert.equal(q.debitToken(s.config,access,a.gid,1048576,now,epoch),true);
    assert.equal(q.debitToken(s.config,access,a.gid,1048576,now,epoch),false);
    assert(G.terminate(s.config,a.gid).complete);
    assert.equal(q.debitToken(s.config,access,a.gid,1048576,now,epoch),false);
    q.clearTokenBudget(epoch);
    assert(!fs.existsSync(path.join(accDir(s),a.gid+'.quota')));
  }finally{s.done();}
});

test('AUD-069 straddle rule: the class covering a grant maximum is allowed only when the class below it is under that maximum',()=>{
  const s=setup();try {
    s.config.maximum_file_size=2097152;
    const a=make(s,'words','none'), q=require('./quota'), now=Math.floor(Date.now()/q.EPOCH_MS)*q.EPOCH_MS;
    const before=q.detail(s.config,access,a.gid,now).remaining;
    assert.strictEqual(q.debitToken(s.config,access,a.gid,4194304,now),false,'strict rule without a class list is unchanged');
    assert.strictEqual(q.debitToken(s.config,access,a.gid,2400000,now,null,2097152),false,'previous class not below the maximum');
    assert.strictEqual(q.debitToken(s.config,access,a.gid,2400000,now,null,2500000),false,'previous above the class is invalid');
    assert.strictEqual(q.debitToken(s.config,access,a.gid,2400000,now,null,-1),false,'invalid previous');
    assert.deepStrictEqual(q.detail(s.config,access,a.gid,now).remaining,before,'refusals never debit');
    assert.strictEqual(q.debitToken(s.config,access,a.gid,2400000,now,null,1600000),true,'straddling class allowed');
    assert.deepStrictEqual(q.detail(s.config,access,a.gid,now).remaining,{uploads:before.uploads-1,bytes:before.bytes-2400000},'the full class is charged');
  }finally{s.done();}
});
