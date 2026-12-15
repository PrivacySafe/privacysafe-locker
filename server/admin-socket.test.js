/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * D33: locker-admin talks to the running server over an owner-only Unix socket; access codes come
 * from standard input, never the command line; destructive commands need confirmation; --offline
 * works only while the server is stopped (same storage lock); doctor reveals nothing personal.
 */
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const {spawn, spawnSync} = require('child_process');
const G = require('./grants'), access = require('./access');
test('locker-admin through the running server: socket, stdin codes, confirmation, offline only when stopped', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-cli-')), ex = JSON.parse(fs.readFileSync(path.join(__dirname, 'server.conf.example'), 'utf8'));
  const conf = Object.assign({}, ex, {delete_key: crypto.randomBytes(32).toString('hex'),
    path: {store: path.join(dir, 'store'), client: path.join(__dirname, '..', 'client'), temp: path.join(dir, 'temp'), reservations: path.join(dir, 'res'), short_links: path.join(dir, 'short')},
    http: {enabled: true, listen: '127.0.0.1:0'}, https: Object.assign({}, ex.https, {enabled: false}),
    access: Object.assign({}, ex.access, {enabled: true, secret: crypto.randomBytes(32).toString('hex'), accounts_dir: path.join(dir, 'run', 'accounts')})});
  fs.mkdirSync(path.join(dir, 'run', 'accounts'), {recursive: true, mode: 0o700}); fs.mkdirSync(path.join(dir, 'srv'));
  const cf = path.join(dir, 'srv', 'server.conf'); fs.writeFileSync(cf, JSON.stringify(conf));
  const cli = (args, input) => spawnSync(process.execPath, [path.join(__dirname, 'locker-admin.js'), cf].concat(args), {input: input || '', encoding: 'utf8', timeout: 20000});
  const srv = spawn(process.execPath, [path.join(__dirname, 'server.js')], {cwd: path.join(dir, 'srv'), env: {...process.env, LOCKER_DEVELOPMENT: '1'}}); let log = '';
  srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => log += d);
  try {
    for (let i = 0; i < 100 && !/Started server/.test(log); i++) await new Promise(r => setTimeout(r, 100));
    const sock = path.join(dir, 'run', 'locker-admin.sock');
    assert.strictEqual(fs.statSync(sock).mode & 0o777, 0o600, 'owner-only socket');
    const inv = JSON.parse(cli(['invite', '--tier', 'Plus', '--json']).stdout).code; assert.match(inv, /^[A-Z2-7]{4}(-[A-Z2-7]{4}){4}$/);
    const config = JSON.parse(fs.readFileSync(cf, 'utf8')); access.validate(config);
    const st = G.redeem(config, inv), out = G.setup(config, st, 'words', 'none'); G.setRevocation(config, out.enroll, require('crypto').randomBytes(32).toString('base64url')); G.confirm(config, st);
    let r = cli(['access-status', out.reference]); assert.notStrictEqual(r.status, 0); assert.match(r.stderr, /command line/, 'codes are refused as arguments');
    r = cli(['access-status'], out.reference + '\n'); assert.strictEqual(r.status, 0, r.stderr); assert.match(r.stdout, /Access: Active/); assert.match(r.stdout, /Tier: Plus/); assert.doesNotMatch(r.stdout, /Uploads remaining|Upload allowance remaining/i);
    { const t = cli(['tier-set', '--tier', 'Max'], out.reference + '\n'); assert.strictEqual(t.status, 0, t.stderr);
      const st = cli(['access-status'], out.reference + '\n'); assert.match(st.stdout, /Tier: Max/, 'AUD-060: status shows the tier just set, through the running server'); }
    assert.doesNotMatch(r.stdout, /Checks|words|emojis|Recovery|Revocation|paused/i, 'support sees only existence and tier: never how the person signs in');
    assert.doesNotMatch(r.stdout, /Checks|emoji|words|Recovery|Revocation|paused/i, 'nothing about how the person signs in, recovery or revocation');
    r = cli(['tier-set', '--tier', 'Pro'], out.reference + '\n'); assert.strictEqual(r.status, 0, r.stderr);
    r = cli(['revoke'], out.reference + '\n'); assert.notStrictEqual(r.status, 0); assert.match(r.stderr, /Not confirmed/);
    r = cli(['revoke', '--confirm', 'revoke'], out.reference + '\n'); assert.strictEqual(r.status, 0, r.stderr); assert.match(r.stdout, /Access removed/);
    assert.ok(!(r.stdout + r.stderr).includes(out.reference) && !(r.stdout + r.stderr).includes(out.gid), 'no code or id echoed');
    r = cli(['access-status'], out.reference + '\n'); assert.notStrictEqual(r.status, 0); assert.match(r.stderr, /No current access/);
    r = cli(['doctor']); assert.strictEqual(r.status, 0, r.stderr); assert.match(r.stdout, /No administrative history files: none/);
    r = cli(['maintenance', '--offline']); assert.strictEqual(r.status, 0, 'online: the server answers even with --offline');
    // Offline is only for a stopped server: the storage lock decides.
    srv.kill(); await new Promise(res => srv.on('exit', res));
    r = cli(['doctor']); assert.notStrictEqual(r.status, 0); assert.match(r.stderr, /isn't running/);
    r = cli(['doctor', '--offline']); assert.strictEqual(r.status, 0, r.stderr); assert.match(r.stdout, /Storage ownership: not checked/);
  } finally { try { srv.kill(); } catch (_) {} fs.rmSync(dir, {recursive: true, force: true}); }
});
