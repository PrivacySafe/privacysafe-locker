/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * AUD-032: one serving process per storage folder. A second holder is refused (also through a
 * symlinked alias of the same folder), the lock comes back when its holder ends, and a second real
 * server process exits without running startup cleanup (an interrupted-upload file it would have
 * removed is still there).
 */
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const {spawn} = require('child_process');
const L = require('./storage-lock');
const acquire = (config) => new Promise((res) => L.acquire(config, (e) => res(e)));

test('one holder per storage folder, aliases included; released when the holder ends', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-lock-')), store = path.join(dir, 'store'); fs.mkdirSync(store);
  fs.symlinkSync(store, path.join(dir, 'alias'));
  try {
    const a = {path: {store}}, alias = {path: {store: path.join(dir, 'alias', '..', 'alias')}};
    assert.strictEqual(await acquire(a), null);
    assert.match(String(await acquire(a)), /already using this storage/);
    assert.match(String(await acquire(alias)), /already using this storage/, 'a path alias is the same storage');
    const other = path.join(dir, 'other'); fs.mkdirSync(other);
    assert.strictEqual(await acquire({path: {store: other}}), null, 'different storage, independent lock'); L.release({path: {store: other}});
    L.release(a);
    assert.strictEqual(await acquire(alias), null, 'free again once the holder ends'); L.release(alias);
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});

test('a second server process on the same storage exits before cleanup and changes nothing', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-two-')), ex = JSON.parse(fs.readFileSync(path.join(__dirname, 'server.conf.example'), 'utf8'));
  const conf = Object.assign({}, ex, {delete_key: crypto.randomBytes(32).toString('hex'),
    path: {store: path.join(dir, 'store'), client: path.join(__dirname, '..', 'client'), temp: path.join(dir, 'temp'), reservations: path.join(dir, 'res'), short_links: path.join(dir, 'short')},
    http: {enabled: true, listen: '127.0.0.1:0'}, https: Object.assign({}, ex.https, {enabled: false}),
    access: Object.assign({}, ex.access, {enabled: false, secret: crypto.randomBytes(32).toString('hex'), accounts_dir: path.join(dir, 'accounts')})});
  const run = (cwd) => { fs.mkdirSync(cwd, {recursive: true}); fs.writeFileSync(path.join(cwd, 'server.conf'), JSON.stringify(conf)); return spawn(process.execPath, [path.join(__dirname, 'server.js')], {cwd}); };
  const first = run(path.join(dir, 'a'));
  try {
    let out1 = ''; first.stdout.on('data', (d) => out1 += d); first.stderr.on('data', (d) => out1 += d);
    for (let i = 0; i < 100 && !/Started server/.test(out1); i++) await new Promise(r => setTimeout(r, 100));
    assert.match(out1, /Started server/, out1);
    const planted = path.join(conf.path.temp, 'a'.repeat(40) + '.tmp'); fs.writeFileSync(planted, 'interrupted upload');
    const second = run(path.join(dir, 'b')); let out2 = '';
    second.stdout.on('data', (d) => out2 += d); second.stderr.on('data', (d) => out2 += d);
    const code = await new Promise((r) => second.on('exit', r));
    assert.strictEqual(code, 1, out2); assert.match(out2, /already using this storage/);
    assert.ok(fs.existsSync(planted), 'the second server did not run startup cleanup');
  } finally { first.kill(); await new Promise(r => first.on('exit', r)); fs.rmSync(dir, {recursive: true, force: true}); }
});

test('the storage-filesystem lock holds across network namespaces and aliases (no socket involved); a crashed holder leaves nothing stale', {skip: process.platform !== 'linux'}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-flock-')), store = path.join(dir, 'store'); fs.mkdirSync(store); fs.symlinkSync(store, path.join(dir, 'alias'));
  // A separate process taking only the filesystem lock: as a container in another network namespace would,
  // where the abstract socket check cannot see this server.
  const tryLock = (p) => new Promise((res) => { const c = spawn(process.execPath, ['-e', `require(${JSON.stringify(path.join(__dirname, 'storage-lock.js'))}).fileLock({path: {store: ${JSON.stringify(p)}}}, (e, ch) => { process.stdout.write(e ? 'busy' : 'held'); process.exit(0); })`]); let o = ''; c.stdout.on('data', (d) => o += d); c.on('exit', () => res(o)); });
  try {
    const a = {path: {store}}; assert.strictEqual(await acquire(a), null);
    assert.strictEqual(await tryLock(path.join(dir, 'alias')), 'busy', 'refused through an alias, without the socket layer');
    L.release(a);
    assert.strictEqual(await tryLock(store), 'held', 'free once the holder ends');
    // A holder that crashes (SIGKILL) releases the lock: the kernel closes its files and pipes.
    const holder = spawn(process.execPath, ['-e', `require(${JSON.stringify(path.join(__dirname, 'storage-lock.js'))}).fileLock({path: {store: ${JSON.stringify(store)}}}, (e) => { process.stdout.write(e ? 'busy' : 'held'); setInterval(() => {}, 1000); })`]);
    await new Promise((res) => holder.stdout.once('data', res));
    assert.strictEqual(await tryLock(store), 'busy', 'held by the other process');
    holder.kill('SIGKILL'); await new Promise((res) => holder.once('exit', res)); await new Promise((res) => setTimeout(res, 300));
    assert.strictEqual(await tryLock(store), 'held', 'a crash leaves no stale lock');
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});

// Real Linux namespaces (needs unshare and root, as on this kind of test host; skipped otherwise, never passed silently).
const canUnshare = () => { try { return process.platform === 'linux' && require('child_process').spawnSync('unshare', ['-n', '-m', 'true']).status === 0; } catch (_) { return false; } };
test('the storage lock holds against a real network namespace and a bind mount at another path; free storage is accepted', {skip: !canUnshare() && 'needs unshare (root)'}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-ns-')), store = path.join(dir, 'store'), alt = path.join(dir, 'alt'); fs.mkdirSync(store); fs.mkdirSync(alt);
  const lockJs = path.join(__dirname, 'storage-lock.js');
  const other = (storePath, prep) => require('child_process').spawnSync('unshare', ['-n', '-m', 'sh', '-c', (prep ? prep + ' && ' : '') + `${JSON.stringify(process.execPath)} -e ${JSON.stringify(`require(${JSON.stringify(lockJs)}).acquire({path: {store: ${JSON.stringify(storePath)}}}, (e) => { process.stdout.write(e ? 'busy' : 'held'); process.exit(0); })`)}`], {encoding: 'utf8'}).stdout;
  try {
    const a = {path: {store}}; assert.strictEqual(await acquire(a), null);
    assert.strictEqual(other(store), 'busy', 'another network namespace, same path: refused (the socket layer cannot see this holder)');
    assert.strictEqual(other(alt, `mount --bind ${JSON.stringify(store)} ${JSON.stringify(alt)}`), 'busy', 'another network and mount namespace, through a bind mount at another path: refused');
    L.release(a); await new Promise((res) => setTimeout(res, 300));
    assert.strictEqual(other(store), 'held', 'free storage is accepted from another namespace');
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});

test('every mutable folder is locked: a second server sharing only the access-state folder (different file store) is refused', {skip: process.platform !== 'linux'}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-shared-acc-'));
  const conf = (store) => ({path: {store: path.join(dir, store)}, access: {enabled: true, accounts_dir: path.join(dir, 'accounts')}});
  try {
    const a = conf('store-a'), b = conf('store-b');
    for (const c of [a, b]) fs.mkdirSync(c.path.store, {recursive: true});   // servers start with their folders in place
    assert.ok(L.mutableFolders(a).some((d) => d.endsWith('accounts')), 'the access-state folder is among the locked folders');
    assert.strictEqual(await acquire(a), null);
    const second = await acquire(b);
    assert.ok(second && /already using/.test(second.message), 'refused: the access-state folder is held by the first server');
    L.release(a); await new Promise((res) => setTimeout(res, 300));
    assert.strictEqual(await acquire(b), null, 'free once the first ends'); L.release(b);
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});
