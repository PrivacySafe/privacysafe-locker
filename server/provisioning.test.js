/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * The shop's provisioning interface over real HTTP: only two commands, only exact fields,
 * a token that works nowhere else (a stolen shop token can't upload, open, delete or list
 * anything), one-time nonces bound to this process (replays refused), and invitations that redeem through the normal setup
 * while Locker keeps only their verifier.
 */
'use strict';
const test = require('node:test'), assert = require('node:assert'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const G = require('./grants'), GL = require('./grant-limits'), access = require('./access');
const TOKEN = crypto.randomBytes(32).toString('base64url');
function start() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-prov-'));
  const config = {delete_key: crypto.randomBytes(32).toString('hex'), maximum_file_size: 3000000,
    path: {store: path.join(dir, 'store'), client: path.join(__dirname, '..', 'client'), reservations: path.join(dir, 'res'), temp: path.join(dir, 'tmp')},
    access: {enabled: true, secret: crypto.randomBytes(32).toString('hex'), accounts_dir: path.join(dir, 'accounts'), quota: {enabled: true, concurrent: 1}},
    provisioning: {enabled: true, token_sha256: crypto.createHash('sha256').update(TOKEN).digest('hex')}};
  const {create_app, init_defaults} = require('./server.js'); init_defaults(config);
  for (const d of [config.path.store, config.path.temp, config.path.reservations, config.path.short_links, config.path.reports].filter(Boolean)) fs.mkdirSync(d, {recursive: true});
  access.validate(config); require('./provisioning').validate(config);
  const s = create_app(config).listen(0);
  return {dir, config, port: s.address().port, done: () => { s.close(); fs.rmSync(dir, {recursive: true, force: true}); }};
}
function rawCall(port, method, p, body, headers) {
  return new Promise((res) => { const data = body === undefined ? null : (typeof body === 'string' ? body : JSON.stringify(body));
    const r = http.request({port, method, path: p, headers: Object.assign({'Content-Type': 'application/json'}, headers || {})}, (x) => { let b = ''; x.on('data', c => b += c); x.on('end', () => { let j = null; try { j = JSON.parse(b); } catch (_) {} res({status: x.statusCode, body: j, raw: b, headers: x.headers}); }); });
    r.end(data); });
}
const SESSION = '/api/provision/session';
async function session(port, headers) {   // a fresh epoch and one-time nonce, as the plugin gets them
  const h = headers && headers.Authorization ? {Authorization: headers.Authorization} : {Authorization: 'Bearer ' + TOKEN};
  return (await rawCall(port, 'POST', SESSION, {}, h)).body;
}
async function call(port, method, p, body, headers) {   // commands get a fresh session unless the test sets one
  if (body && typeof body === 'object' && !Array.isArray(body) && p.startsWith('/api/provision/') && p !== SESSION && body.nonce === undefined) {
    const se = await session(port, headers), b = Object.assign({}, body); delete b.idempotency_ref; delete b.issued_at;
    body = Object.assign({epoch: se.epoch, nonce: se.nonce}, b);
  }
  return rawCall(port, method, p, body, headers);
}
const auth = (ref, tok) => ({Authorization: 'Bearer ' + (tok || TOKEN), 'Idempotency-Key': ref});
const ref = () => crypto.randomBytes(32).toString('hex');
const iso = (msFromNow) => new Date(Date.now() + msFromNow).toISOString().replace(/\.\d{3}Z$/, 'Z');
function invitation(code, r) { return {invitation_verifier: crypto.createHash('sha256').update('psl-invite-v1:' + code).digest('hex'), invitation_expires_at: iso(86400000), tier: 'Plus', }; }

test('shop invitation: verifier only, redeems through normal setup; no renewal route; stale replays recreate nothing', async () => {
  const t = start(); try {
    const code = crypto.randomBytes(32).toString('base64url'), r = ref(), body = invitation(code, r);
    const a = await call(t.port, 'POST', '/api/provision/invitations', body, auth(r));
    assert.strictEqual(a.status, 201); assert.match(a.body.management_ref, /^[A-Za-z0-9_-]{43}$/);
    assert.strictEqual(a.headers['cache-control'], 'no-store');
    const stored = fs.readdirSync(path.join(t.config.access.accounts_dir, 'grants', 'invites')).map(f => fs.readFileSync(path.join(t.config.access.accounts_dir, 'grants', 'invites', f), 'utf8')).join();
    assert.ok(!stored.includes(code) && !stored.includes(a.body.management_ref), 'neither the invitation nor the reference is stored');
    // The same verifier again (even with a fresh nonce): refused, never answered again; nothing new is created.
    const rep = await call(t.port, 'POST', '/api/provision/invitations', body, auth(r));
    assert.strictEqual(rep.status, 409); assert.ok(!rep.body.management_ref, 'no stored answer is replayed');
    assert.strictEqual((await call(t.port, 'POST', '/api/provision/invitations', Object.assign({}, body, {tier: 'Pro'}), auth(r))).status, 409);
    assert.strictEqual(fs.readdirSync(path.join(t.config.access.accounts_dir, 'grants', 'invites')).length, 1, 'still one invitation');
    assert.ok(!fs.existsSync(path.join(t.config.access.accounts_dir, 'provisioning')), 'no replay records on disk');
    // AUD-044: the exact request again (same epoch and nonce) is refused before anything happens.
    const s1 = await session(t.port), once = Object.assign(invitation(crypto.randomBytes(32).toString('base64url')), {epoch: s1.epoch, nonce: s1.nonce});
    assert.strictEqual((await call(t.port, 'POST', '/api/provision/invitations', once, auth(ref()))).status, 201);
    assert.strictEqual((await call(t.port, 'POST', '/api/provision/invitations', Object.assign({}, once, {invitation_verifier: crypto.randomBytes(32).toString('hex')}), auth(ref()))).status, 401, 'a nonce works once');
    const s2 = await session(t.port);
    assert.strictEqual((await call(t.port, 'POST', '/api/provision/invitations', Object.assign(invitation(crypto.randomBytes(32).toString('base64url')), {epoch: crypto.randomBytes(16).toString('base64url'), nonce: s2.nonce}), auth(ref()))).status, 401, 'another epoch is refused');
    assert.strictEqual(fs.readdirSync(path.join(t.config.access.accounts_dir, 'grants', 'invites')).filter(n => n.endsWith('.json')).length, 2, 'refused requests created nothing');
    // No automated renewal: the route doesn't exist.
    const r2 = ref();
    assert.strictEqual((await call(t.port, 'POST', '/api/provision/entitlements/renew', {management_ref: a.body.management_ref, tier: 'Max', paid_through: iso(200 * 86400000), idempotency_ref: r2}, auth(r2))).status, 404);
    const out = G.setup(t.config, G.redeem(t.config, code), 'words', 'none');
    assert.ok(out && out.reference); assert.strictEqual(GL.policy(t.config, out.gid).tier, 'Plus');
    // AUD-039 / AUD-044: after the access is burned, the captured request can never be replayed (its
    // nonce is spent), and even fresh authorized provisioning with the old verifier cannot rebuild the
    // terminated identity: it gets a new random reference and a new random grant id.
    const se0 = await session(t.port), captured = Object.assign({}, body, {epoch: se0.epoch, nonce: se0.nonce}); delete captured.idempotency_ref;
    G.redeem(t.config, code); G.terminate(t.config, out.gid);   // reusing the invitation burns the unconfirmed setup
    assert.strictEqual((await call(t.port, 'POST', '/api/provision/invitations', captured, auth(r))).status, 201, 'a fresh authorized command');
    assert.strictEqual((await call(t.port, 'POST', '/api/provision/invitations', captured, auth(r))).status, 401, 'its nonce works once');
    const again = JSON.parse(fs.readFileSync(path.join(t.config.access.accounts_dir, 'grants', 'invites', body.invitation_verifier + '.json'), 'utf8'));
    assert.notStrictEqual(again.gid, out.gid, 'the terminated grant id is never rebuilt');
    assert.strictEqual((await call(t.port, 'POST', '/api/provision/access/status', {management_ref: a.body.management_ref}, {Authorization: 'Bearer ' + TOKEN})).body.status, 'none', 'the old reference names nothing');
    assert.strictEqual((await call(t.port, 'POST', '/api/provision/invitations/abandon', {invitation_verifier: body.invitation_verifier}, auth(ref()))).body.status, 'none');
    // A shop invitation must be redeemed within 30 days.
    const r5 = ref(), long = Object.assign(invitation(crypto.randomBytes(32).toString('base64url'), r5), {invitation_expires_at: iso(31 * 86400000)});
    assert.notStrictEqual((await call(t.port, 'POST', '/api/provision/invitations', long, auth(r5))).status, 201);
  } finally { t.done(); }
});

test('a stolen shop token works nowhere else: no upload, open, delete, report, listing or admin', async () => {
  const t = start(); try {
    const h = {Authorization: 'Bearer ' + TOKEN};
    for (const [m, p] of [['POST', '/up'], ['GET', '/store/' + 'a'.repeat(22)], ['POST', '/del'], ['POST', '/api/report'], ['GET', '/api/access/status'], ['GET', '/api/provision/invitations'], ['POST', '/api/provision/files'], ['POST', '/api/provision/keys'], ['GET', '/api/provision/'], ['POST', '/api/provision/../up']]) {
      const r = await call(t.port, m, p, m === 'POST' ? {} : undefined, h);
      assert.ok(![200, 201].includes(r.status) || (p === '/api/access/status' && r.body.ready === false), m + ' ' + p + ' -> ' + r.status);
    }
    const st = await call(t.port, 'GET', '/api/access/status', undefined, h);
    assert.strictEqual(st.body.ready, false, 'the shop token is not a session');
  } finally { t.done(); }
});

test('only exact commands: wrong token, extra or missing fields, keys, locators and personal data are refused', async () => {
  const t = start(); try {
    const code = crypto.randomBytes(32).toString('base64url'), r = ref(), good = invitation(code, r);
    assert.strictEqual((await call(t.port, 'POST', '/api/provision/invitations', good, {'Idempotency-Key': r})).status, 401);
    assert.strictEqual((await call(t.port, 'POST', '/api/provision/invitations', good, auth(r, crypto.randomBytes(32).toString('base64url')))).status, 401);
    assert.strictEqual((await call(t.port, 'POST', '/api/provision/invitations', good, {Authorization: 'Basic ' + TOKEN, 'Idempotency-Key': r})).status, 401);
    assert.strictEqual((await rawCall(t.port, 'POST', '/api/provision/invitations', Object.assign({}, good, {epoch: 'x', nonce: 'y'}), auth(ref()))).status, 400, 'a malformed session is refused');
    for (const extra of [{file_key: 'x'}, {seed: 'x'}, {passphrase: 'x'}, {email: 'a@example.org'}, {ident: 'a'.repeat(22)}, {fragment: '#k'}, {customer: 'x'}]) {
      const r1 = ref(), body = Object.assign(invitation(code, r1), extra);
      assert.strictEqual((await call(t.port, 'POST', '/api/provision/invitations', body, auth(r1))).status, 400, JSON.stringify(extra));
    }
    // A literal "__proto__" key in the raw JSON (prototype pollution attempt)
    const rp = ref(), raw = JSON.stringify(invitation(code, rp)).replace(/^\{/, '{"__proto__":{"polluted":1},');
    assert.strictEqual((await call(t.port, 'POST', '/api/provision/invitations', raw, auth(rp))).status, 400);
    assert.strictEqual({}.polluted, undefined);
    for (const bad of [{tier: 'Gold'}, {term_days: 0}, {term_days: '30'}, {invitation_verifier: 'zz'}, {invitation_expires_at: '2026-13-40T00:00:00Z'}]) {
      const r1 = ref(); assert.strictEqual((await call(t.port, 'POST', '/api/provision/invitations', Object.assign(invitation(code, r1), bad), auth(r1))).status, 400, JSON.stringify(bad));
    }
    const r5 = ref(); assert.ok([400, 413].includes((await call(t.port, 'POST', '/api/provision/invitations', JSON.stringify(Object.assign(invitation(code, r5), {pad: 'x'.repeat(5000)})), auth(r5))).status));
    const inv = path.join(t.config.access.accounts_dir, 'grants', 'invites');
    assert.ok(!fs.existsSync(inv) || fs.readdirSync(inv).length === 0, 'nothing was created by refused commands');
  } finally { t.done(); }
});

test('every kind of answer carries no-referrer, a CSP and nosniff (pages, uploads, downloads found or not, shop, access, Nearby, unknown paths)', async () => {
  const t = start(); try {
    for (const [m, p] of [['GET', '/'], ['GET', '/store/' + 'a'.repeat(22)], ['GET', '/store/bad'], ['POST', '/up'], ['POST', '/api/provision/invitations'], ['GET', '/api/access/status'], ['POST', '/api/nearby/open'], ['GET', '/nope'], ['GET', '/settings.json']]) {
      const r = await call(t.port, m, p, m === 'POST' ? {} : undefined);
      assert.strictEqual(r.headers['referrer-policy'], 'no-referrer', m + ' ' + p);
      assert.ok(r.headers['content-security-policy'], 'CSP on ' + m + ' ' + p);
      assert.strictEqual(r.headers['x-content-type-options'], 'nosniff', m + ' ' + p);
    }
  } finally { t.done(); }
});

test('access administration by management reference: status, tier, expire (terminate), cancel; no listing; CLI access invisible', async () => {
  const t = start(); try {
    const P = '/api/provision', st = async (m) => (await call(t.port, 'POST', P + '/access/status', {management_ref: m}, {Authorization: 'Bearer ' + TOKEN})).body;
    const code = crypto.randomBytes(32).toString('base64url'), r = ref();
    const m = (await call(t.port, 'POST', P + '/invitations', invitation(code, r), auth(r))).body.management_ref;
    assert.match(m, /^[A-Za-z0-9_-]{43}$/);
    assert.deepStrictEqual(await st(m), {status: 'invitation_pending', tier: 'Plus'});
    const r2 = ref(); assert.strictEqual((await call(t.port, 'POST', P + '/access/tier', {idempotency_ref: r2, management_ref: m, tier: 'Max'}, auth(r2))).status, 200);
    assert.strictEqual((await st(m)).tier, 'Max', 'tier changed before redemption');
    const tok = G.redeem(t.config, code), out = G.setup(t.config, tok, 'words', 'none');
    assert.strictEqual((await st(m)).status, 'setup_pending');
    G.setRevocation(t.config, out.enroll, require('crypto').randomBytes(32).toString('base64url'));   // mandatory before confirming (AUD-055)
    const session = G.confirm(t.config, tok).token;
    assert.deepStrictEqual(await st(m), {status: 'active', tier: 'Max'});
    const r3 = ref(); await call(t.port, 'POST', P + '/access/tier', {idempotency_ref: r3, management_ref: m, tier: 'Pro'}, auth(r3));
    assert.strictEqual(GL.policy(t.config, out.gid).tier, 'Pro');
    const r4 = ref(), ex = await call(t.port, 'POST', P + '/access/expire', {idempotency_ref: r4, management_ref: m}, auth(r4));
    assert.deepStrictEqual([ex.status, ex.body], [200, {status: 'none'}]);
    assert.deepStrictEqual(await st(m), {status: 'none'});
    assert.strictEqual(access.sessionGrant(t.config, {get: (h) => h === 'X-Locker-Access' ? session : ''}), null, 'the session ends');
    const files = [], walk = (d) => { for (const n of fs.readdirSync(d)) { const f = path.join(d, n); if (fs.statSync(f).isDirectory()) walk(f); else files.push(n + ':' + fs.readFileSync(f, 'utf8')); } };
    walk(t.config.access.accounts_dir); assert.ok(!files.some(x => x.includes(out.gid)), 'nothing about the expired access remains');
    const r5 = ref(); assert.deepStrictEqual((await call(t.port, 'POST', P + '/access/expire', {idempotency_ref: r5, management_ref: m}, auth(r5))).body, {status: 'none'}, 'expiring again is harmless');
    const fresh = await call(t.port, 'POST', P + '/invitations', invitation(code, r), auth(r));   // fresh authorized provisioning, not a replay
    assert.strictEqual(fresh.status, 201); assert.notStrictEqual(fresh.body.management_ref, m, 'never the expired reference (AUD-044)');
    assert.strictEqual((await st(m)).status, 'none', 'the expired reference stays gone');
    assert.strictEqual((await call(t.port, 'POST', P + '/invitations/abandon', {invitation_verifier: invitation(code).invitation_verifier}, auth(ref()))).body.status, 'none');
    // Cancel an unused invitation; active access must be expired instead.
    const c2 = crypto.randomBytes(32).toString('base64url'), r6 = ref(), m2 = (await call(t.port, 'POST', P + '/invitations', invitation(c2, r6), auth(r6))).body.management_ref;
    const r7 = ref(); assert.deepStrictEqual((await call(t.port, 'POST', P + '/invitations/cancel', {idempotency_ref: r7, management_ref: m2}, auth(r7))).body, {status: 'none'});
    assert.strictEqual(G.redeem(t.config, c2), null);
    const c3 = crypto.randomBytes(32).toString('base64url'), r8 = ref(), m3 = (await call(t.port, 'POST', P + '/invitations', invitation(c3, r8), auth(r8))).body.management_ref;
    const t3 = G.redeem(t.config, c3); const o3 = G.setup(t.config, t3, 'words', 'none'); G.setRevocation(t.config, o3.enroll, require('crypto').randomBytes(32).toString('base64url')); G.confirm(t.config, t3);
    const r9 = ref(); assert.strictEqual((await call(t.port, 'POST', P + '/invitations/cancel', {idempotency_ref: r9, management_ref: m3}, auth(r9))).status, 409, 'cancel never ends active access');
    // Access made with the admin tool has no management reference: invisible here. No listing exists.
    const cli = G.setup(t.config, G.redeem(t.config, G.createInvite(t.config, 'Plus', 7)), 'words', 'none'); assert.ok(cli);
    assert.deepStrictEqual(await st(crypto.randomBytes(32).toString('base64url')), {status: 'none'});
    for (const pth of ['/access/list', '/access', '/grants']) assert.strictEqual((await call(t.port, 'POST', P + pth, {}, {Authorization: 'Bearer ' + TOKEN})).status, 404, pth);
    assert.strictEqual((await call(t.port, 'POST', P + '/access/status', {management_ref: m3}, {})).status, 401, 'status needs the token');
  } finally { t.done(); }
});

test('disposable access: provisioning requests are short-lived; repeats are refused; no answers are kept', async () => {
  const t = start(); try {
    const P = '/api/provision', now = () => Math.floor(Date.now() / 1000);
    const send = (body, r) => call(t.port, 'POST', P + '/invitations', body, auth(r));
    const code = crypto.randomBytes(32).toString('base64url');
    // AUD-044: one-time nonces bound to this process's epoch, expiring on a monotonic clock.
    const se = await session(t.port); assert.match(se.epoch, /^[A-Za-z0-9_-]{22}$/); assert.match(se.nonce, /^[A-Za-z0-9_-]{43}$/);
    const ok = await send(Object.assign(invitation(code), {epoch: se.epoch, nonce: se.nonce}), ref());
    assert.strictEqual(ok.status, 201);
    assert.strictEqual((await send(Object.assign(invitation(crypto.randomBytes(32).toString('base64url')), {epoch: se.epoch, nonce: se.nonce}), ref())).status, 401, 'the same nonce again: refused');
    const late = await session(t.port), realHr = process.hrtime.bigint;
    process.hrtime.bigint = () => realHr() + 121000000000n;   // two minutes and a second later, whatever the wall clock says
    try { assert.strictEqual((await send(Object.assign(invitation(crypto.randomBytes(32).toString('base64url')), {epoch: late.epoch, nonce: late.nonce}), ref())).status, 401, 'an expired nonce is refused'); }
    finally { process.hrtime.bigint = realHr; }
    const realNow = Date.now, wall = await session(t.port); Date.now = () => realNow() - 3600000;   // a wall clock moved back an hour reopens nothing
    try { assert.strictEqual((await send(Object.assign(invitation(crypto.randomBytes(32).toString('base64url')), {epoch: wall.epoch, nonce: wall.nonce}), ref())).status, 201, 'wall-clock changes do not matter'); }
    finally { Date.now = realNow; }
    // A restart: a new epoch and an empty nonce table, so nothing issued before it is accepted.
    const before = await session(t.port); delete require.cache[require.resolve('./provisioning')];
    const {create_app} = require('./server.js'), s2 = create_app(t.config).listen(0), port2 = s2.address().port;
    try {
      const after = await session(port2); assert.notStrictEqual(after.epoch, before.epoch, 'a new epoch on every start');
      assert.strictEqual((await call(port2, 'POST', P + '/invitations', Object.assign(invitation(crypto.randomBytes(32).toString('base64url')), {epoch: before.epoch, nonce: before.nonce}), auth(ref()))).status, 401, 'a request from before the restart is refused');
    } finally { s2.close(); }
    const walk = (d) => fs.readdirSync(d).flatMap(n => { const f = path.join(d, n); return fs.statSync(f).isDirectory() ? walk(f) : [f]; });
    assert.ok(!walk(t.config.access.accounts_dir).some(f => /provisioning/.test(f)), 'no replay records on disk');
  } finally { t.done(); }
});

test('disposable access: an invitation whose answer was lost is abandoned by its verifier and deleted at once; access is never touched', async () => {
  const t = start(); try {
    const inv = path.join(t.config.access.accounts_dir, 'grants', 'invites'), mg = path.join(t.config.access.accounts_dir, 'grants', 'by-management');
    const code = crypto.randomBytes(32).toString('base64url'), r = ref(), body = invitation(code, r);
    const a = await call(t.port, 'POST', '/api/provision/invitations', body, auth(r)); assert.strictEqual(a.status, 201);
    assert.strictEqual(fs.readdirSync(inv).length, 1); assert.strictEqual(fs.readdirSync(mg).length, 1);
    // The plugin never got the answer: it knows only the verifier it sent.
    const ab = (rr) => ({idempotency_ref: rr, invitation_verifier: body.invitation_verifier});
    const r1 = ref(), x = await call(t.port, 'POST', '/api/provision/invitations/abandon', ab(r1), auth(r1));
    assert.strictEqual(x.status, 200); assert.deepStrictEqual(x.body, {status: 'none'});
    assert.deepStrictEqual(fs.readdirSync(inv), [], 'the invitation is deleted at once, not left to expire');
    assert.deepStrictEqual(fs.readdirSync(mg), [], 'and its management index entry');
    assert.strictEqual(G.redeem(t.config, code), null);
    const st = await call(t.port, 'POST', '/api/provision/access/status', {management_ref: a.body.management_ref}, {Authorization: 'Bearer ' + TOKEN});
    assert.strictEqual(st.body.status, 'none');
    const r2 = ref(); assert.strictEqual((await call(t.port, 'POST', '/api/provision/invitations/abandon', ab(r2), auth(r2))).body.status, 'none', 'abandoning twice is harmless');
    // A set-up invitation is access: abandon refuses it (that is expire).
    const code2 = crypto.randomBytes(32).toString('base64url'), r3 = ref(), b2 = invitation(code2, r3);
    assert.strictEqual((await call(t.port, 'POST', '/api/provision/invitations', b2, auth(r3))).status, 201);
    const tok = G.redeem(t.config, code2); const o2 = G.setup(t.config, tok, 'words', 'none'); assert.ok(o2 && G.setRevocation(t.config, o2.enroll, require('crypto').randomBytes(32).toString('base64url')) && G.confirm(t.config, tok));
    // After setup nothing links the verifier to the access any more (AUD-044), so abandon finds nothing to remove.
    const r4 = ref(), ab4 = await call(t.port, 'POST', '/api/provision/invitations/abandon', {idempotency_ref: r4, invitation_verifier: b2.invitation_verifier}, auth(r4));
    assert.deepStrictEqual(ab4.body, {status: 'none'}); assert.strictEqual(G.list(t.config).length, 1, 'the access is untouched');
    const r5 = ref(); assert.strictEqual((await call(t.port, 'POST', '/api/provision/invitations/abandon', {idempotency_ref: r5, invitation_verifier: 'nothex'}, auth(r5))).status, 400);
  } finally { t.done(); }
});

test('AUD-048: an unreadable management index is unavailable (503), never none; expire reports disabled with cleanup pending honestly', async () => {
  const t = start(); try {
    const code = crypto.randomBytes(32).toString('base64url'), a = await call(t.port, 'POST', '/api/provision/invitations', invitation(code), auth(ref()));
    const mg = path.join(t.config.access.accounts_dir, 'grants', 'by-management'), [idx] = fs.readdirSync(mg), saved = fs.readFileSync(path.join(mg, idx));
    fs.unlinkSync(path.join(mg, idx)); fs.mkdirSync(path.join(mg, idx)); fs.writeFileSync(path.join(mg, idx, 'x'), '');   // unreadable: a directory where the index belongs
    const st = await call(t.port, 'POST', '/api/provision/access/status', {management_ref: a.body.management_ref}, {Authorization: 'Bearer ' + TOKEN});
    assert.strictEqual(st.status, 503, 'storage error: unavailable'); assert.notStrictEqual(st.body.status, 'none');
    fs.rmSync(path.join(mg, idx), {recursive: true}); fs.writeFileSync(path.join(mg, idx), saved);
    assert.strictEqual((await call(t.port, 'POST', '/api/provision/access/status', {management_ref: a.body.management_ref}, {Authorization: 'Bearer ' + TOKEN})).body.status, 'invitation_pending');
    const tok = G.redeem(t.config, code), out = G.setup(t.config, tok, 'words', 'none'); G.setRevocation(t.config, out.enroll, require('crypto').randomBytes(32).toString('base64url')); assert.ok(G.confirm(t.config, tok));
    const quota = path.join(t.config.access.accounts_dir, out.gid + '.quota'); fs.mkdirSync(quota, {recursive: true}); fs.writeFileSync(path.join(quota, 'x'), '');   // undeletable allowance record
    const ex = await call(t.port, 'POST', '/api/provision/access/expire', {management_ref: a.body.management_ref}, auth(ref()));
    assert.deepStrictEqual(ex.body, {status: 'disabled', cleanup: 'pending'}, 'disabled now, not claimed complete');
    assert.strictEqual((await call(t.port, 'POST', '/api/provision/access/status', {management_ref: a.body.management_ref}, {Authorization: 'Bearer ' + TOKEN})).body.status, 'none', 'the access is gone');
    fs.rmSync(quota, {recursive: true}); G.cleanupGrants(t.config);
    assert.ok(!fs.readdirSync(path.join(t.config.access.accounts_dir, 'grants')).some(n => n.startsWith(out.gid)), 'cleanup finished it');
  } finally { t.done(); }
});
