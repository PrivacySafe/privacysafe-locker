/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
// The admin tool on a server with access turned off: no admin socket exists, so it says so instead of
// crashing; offline maintenance works while no server runs and is refused while one holds the storage.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const L = require('./storage-lock');
test('admin tool with access off: a clear message, no crash; offline only while no server holds the storage', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-off-')), conf = path.join(dir, 'server.conf');
  const ex = JSON.parse(fs.readFileSync(path.join(__dirname, 'server.conf.example'), 'utf8'));
  const c = Object.assign({}, ex, {path: Object.assign({}, ex.path, {store: path.join(dir, 'store'), temp: path.join(dir, 'temp'), reservations: path.join(dir, 'res'), short_links: path.join(dir, 'short')}), access: {enabled: false}});
  for (const d of ['store', 'temp', 'res', 'short']) fs.mkdirSync(path.join(dir, d)); fs.writeFileSync(conf, JSON.stringify(c), {mode: 0o600});
  const run = (args) => cp.spawnSync(process.execPath, [path.join(__dirname, 'locker-admin.js'), conf, ...args], {encoding: 'utf8', cwd: dir});
  try {
    let r = run(['maintenance']);
    assert.notStrictEqual(r.status, 0); assert.match(r.stderr + r.stdout, /access turned off, so it has no admin socket/); assert.doesNotMatch(r.stderr + r.stdout, /paths\[0\]|TypeError|at /, 'no crash');
    r = run(['maintenance', '--offline']); assert.strictEqual(r.status, 0, r.stderr); assert.match(r.stdout, /Tidied 0 item/);
    const held = await new Promise((res) => L.acquire({path: {store: c.path.store}}, (e) => res(e)));
    assert.strictEqual(held, null);
    r = run(['maintenance', '--offline']); assert.notStrictEqual(r.status, 0); assert.match(r.stderr + r.stdout, /already using this storage/, 'refused while a server holds the storage');
    L.release({path: {store: c.path.store}});
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});
