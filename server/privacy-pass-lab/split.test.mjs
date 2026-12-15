// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// AUD-070: issuer and upload service as separate processes with separate permissions.
// The issuer runs here with a real grant and real allowance accounting; the upload
// service runs as an unprivileged user from a copy containing only its own files.
// Requires root (to drop the upload service to `nobody`) and the pinned library.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn, execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, copyFileSync, writeFileSync, chownSync, chmodSync, rmSync, readFileSync, existsSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {createRequire} from 'node:module';
import {randomBytes, createCipheriv, createDecipheriv} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {startIssuer} from './issuer-service.mjs';
import {authorizeDebit} from './locker-adapter.mjs';
import {obtainToken} from './client.mjs';
import {authorization} from './upload-boundary.mjs';
import {parse, FILE} from './epoch-manifest.mjs';
import {prepareUpload} from '../../client/js/private-upload.mjs';
const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const access = require('../access.js'), G = require('../grants.js');
const NOBODY = 65534, root = process.getuid?.() === 0;

function grantSetup() {
  const dir = mkdtempSync(join(tmpdir(), 'pp-split-'));
  const config = {maximum_file_size: 100000000, path: {store: join(dir, 'locker-store'), client: join(here, '..', '..', 'client')},
    access: {enabled: true, secret: randomBytes(32).toString('hex'), accounts_dir: join(dir, 'accounts'), quota: {enabled: true, concurrent: 2}}};
  mkdirSync(config.access.accounts_dir, {mode: 0o700}); mkdirSync(config.path.store); access.validate(config);
  const tok = G.redeem(config, G.createInvite(config, 'Plus', 7)), out = G.setup(config, tok, 'words', 'none');
  G.setRevocation(config, out.enroll, randomBytes(32).toString('base64url'));
  return {dir, config, gid: out.gid, session: G.confirm(config, tok).token};
}
// The upload service gets a copy of exactly the files it may run, readable by `nobody`.
function uploadTree(dir) {
  const t = join(dir, 'upload-role'); mkdirSync(join(t, 'server', 'privacy-pass-lab'), {recursive: true});
  for (const f of ['upload-service.mjs', 'upload-verifier.mjs', 'epoch-manifest.mjs', 'policy.mjs', 'upload-boundary.mjs']) copyFileSync(join(here, f), join(t, 'server', 'privacy-pass-lab', f));
  copyFileSync(join(here, '..', 'size-policy.js'), join(t, 'server', 'size-policy.js'));
  execFileSync('chmod', ['-R', 'a+rX', dir]); chmodSync(join(dir, 'accounts'), 0o700);
  return join(t, 'server', 'privacy-pass-lab', 'upload-service.mjs');
}
function startUpload(script, cfg, {asRoot = false} = {}) {
  const f = join(dirname(cfg.store), 'upload-' + randomBytes(4).toString('hex') + '.json');
  writeFileSync(f, JSON.stringify(cfg), {mode: 0o644});
  const args = asRoot ? [process.execPath, script, f] : ['-u', 'nobody', '--', process.execPath, script, f];
  return spawn(asRoot ? args[0] : 'runuser', asRoot ? args.slice(1) : args, {stdio: ['ignore', 'ignore', 'pipe']});
}
const exited = p => new Promise(r => p.on('exit', c => r(c)));
async function until(fn, ms = 8000) { const end = Date.now() + ms; for (;;) { try { const v = await fn(); if (v) return v; } catch {} if (Date.now() > end) return null; await new Promise(r => setTimeout(r, 100)); } }

test('split issuer and upload: genuine issuance, anonymous upload, retrieval, revocation, fail-closed starts', {skip: !root && 'needs root to drop privileges'}, async () => {
  const s = grantSetup(), manifestDir = join(s.dir, 'manifest'), store = join(s.dir, 'upload-store'), port = 18000 + Math.floor(Math.random() * 1000);
  try {
    const iss = await startIssuer({ceiling: 4 * 1048576, issuer: 'issuer.example', origin: '127.0.0.1:' + port, authorizeDebit: authorizeDebit(s.config), manifestDir});
    const script = uploadTree(s.dir); mkdirSync(store, {mode: 0o700}); chownSync(store, NOBODY, NOBODY);
    const cfg = {manifest_dir: manifestDir, store, port, poll_ms: 100, forbidden_paths: [s.config.access.accounts_dir]};
    // Fail-closed starts: as root, with readable access state, or with an access key in its config.
    assert.equal(await exited(startUpload(script, cfg, {asRoot: true})), 77, 'refuses to run as root');
    assert.equal(await exited(startUpload(script, {...cfg, forbidden_paths: [manifestDir]})), 77, 'refuses when a forbidden path is readable');
    assert.equal(await exited(startUpload(script, {...cfg, access: {}})), 78, 'refuses any access configuration');
    assert.equal(await exited(startUpload(script, {...cfg, forbidden_paths: [s.config.access.accounts_dir, s.config.path.store]})), 77, 'refuses when it could read the Locker store of the access side');
    // The manifest predates this start, so the service stays closed until the next epoch.
    let up = startUpload(script, cfg);
    const base = 'http://127.0.0.1:' + port;
    assert.equal(await until(async () => (await fetch(base + '/api/upload/epoch')).status === 503), true, 'closed on an older manifest');
    await iss.rotate();
    const epoch = await until(async () => { const r = await fetch(base + '/api/upload/epoch'); return r.ok && (await r.json()).digest; });
    assert.equal(epoch, iss.digest(), 'client-visible manifest digest matches across issuer and upload service');

    const dir = iss.directory(), cls = dir.classes[3];
    const getToken = async (session = s.session, c = cls) => Buffer.from(await obtainToken({issuerPublicKey: Buffer.from(c.key, 'base64url'),
      challenge: Buffer.from(dir.challenge, 'base64url'), sendBlindedRequest: r => iss.issue(session, c.cap, dir.challenge, Buffer.from(r))}));
    // Client-side encryption with a key the services never see.
    const key = randomBytes(32), iv = randomBytes(12), plain = randomBytes(300000);
    const c = createCipheriv('aes-256-gcm', key, iv), body = Buffer.concat([iv, c.update(plain), c.final(), c.getAuthTag()]);
    const put = (t, extra = {}, b = body, declared = b.length) => fetch(base + '/up', {method: 'POST', body: b,
      headers: {Authorization: authorization(t), 'X-Locker-Ciphertext-Bytes': String(declared), ...extra}});

    const t1 = await getToken();
    assert.equal((await put(t1, {'X-Locker-Access': s.session})).status, 403, 'the access credential is refused at the upload service');
    const ok = await put(t1); assert.equal(ok.status, 200);
    const {id} = await ok.json();
    assert.equal((await put(t1)).status, 403, 'a spent token cannot be reused');
    const t2 = await getToken();
    assert.equal((await put(t2, {}, randomBytes(cls.cap + 1))).status, 403, 'a token cannot exceed its class');
    assert.equal((await put(t2, {}, Buffer.concat([body, Buffer.alloc(10)]), body.length)).status, 413, 'more bytes than declared are refused and not stored');

    const got = Buffer.from(await (await fetch(base + '/store/' + id)).arrayBuffer());
    const d = createDecipheriv('aes-256-gcm', key, got.subarray(0, 12)); d.setAuthTag(got.subarray(-16));
    assert.deepEqual(Buffer.concat([d.update(got.subarray(12, -16)), d.final()]), plain, 'retrieved and decrypted on the client');

    // The real client code path: separate issuer origin, manifest consistency check.
    const calls = []; let directoryFor = () => iss.directory();
    const router = async (url, o = {}) => {
      const u = String(url); calls.push([u, o.method || 'GET', {...(o.headers || {})}]);
      if (!u.startsWith('https://issuer.example/')) return fetch(url, o);
      if (!o.method) return new Response(JSON.stringify(directoryFor()));
      const h = o.headers, r = await iss.issue(h['X-Locker-Access'], Number(h['X-Locker-Capacity']), h['X-Locker-Challenge'], Buffer.from(o.body));
      return r ? new Response(r, {headers: {'Content-Type': 'application/private-token-response'}}) : new Response(null, {status: 403});
    };
    const args = {base: base + '/', issuerBase: 'https://issuer.example/', session: s.session, bytes: body.length, request: router, load: () => import('./client.mjs')};
    const prep = await prepareUpload(args);
    const r2 = await fetch(base + '/up', {method: 'POST', body, headers: prep.headers});
    assert.equal(r2.status, 200, 'a token built by the real client code is accepted by the separate upload service');
    assert(calls.some(([u, m]) => u.startsWith('https://issuer.example/') && m === 'POST'), 'issuance went to the issuer origin');
    assert(calls.filter(([u]) => !u.startsWith('https://issuer.example/')).every(([, , h]) => !('X-Locker-Access' in h)), 'the upload origin never receives the access credential');
    assert(!('X-Locker-Access' in prep.headers) && Object.keys(prep.headers).length === 2);
    calls.length = 0;
    directoryFor = () => { const d = iss.directory(); d.classes[2].key = d.classes[3].key; return d; }; // an individualized key
    await assert.rejects(prepareUpload(args), 'a directory that does not match the published manifest is refused');
    assert(!calls.some(([, m]) => m === 'POST'), 'refused before any token request, so no allowance is spent');
    directoryFor = () => iss.directory();

    // Termination stops issuance at once and does not touch what was already shared.
    assert(G.terminate(s.config, s.gid).complete);
    await assert.rejects(getToken(), 'no token after termination');
    assert.equal((await fetch(base + '/store/' + id)).status, 200, 'earlier files are unaffected');

    // Manifest integrity: an extra field or a second manifest for the same epoch closes the service.
    const bytes = readFileSync(join(manifestDir, FILE));
    assert.throws(() => parse(Buffer.from(bytes.toString().replace('{"v":1', '{"private_key":"x","v":1'))));
    const m = JSON.parse(bytes); m.classes[0].key = dir.classes[1].key;
    writeFileSync(join(manifestDir, FILE), JSON.stringify(m));
    assert.equal(await until(async () => (await fetch(base + '/api/upload/epoch')).status === 503), true, 'equivocation fails closed');
    // Restart: earlier tokens are never honoured again.
    up.kill(); await exited(up); await iss.rotate(); up = startUpload(script, cfg);
    assert.equal(await until(async () => (await fetch(base + '/api/upload/epoch')).status === 503), true, 'restart waits for a fresh epoch');
    up.kill(); await exited(up);
    // Storage holds only encrypted bytes under random names: no grant, session or token.
    for (const n of execFileSync('ls', ['-A', store]).toString().split('\n').filter(Boolean)) {
      const b = readFileSync(join(store, n)); assert(!b.includes(Buffer.from(s.session)) && !b.includes(Buffer.from(s.gid)));
    }
  } finally { rmSync(s.dir, {recursive: true, force: true}); }
});
