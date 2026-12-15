/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * Temporary storage errors never destroy live Lockers or their short links: serving fails closed
 * (never served while its record can't be read), cleanup deletes only what is conclusively over
 * (expired, used up, missing, erased or malformed record, gone ciphertext) and retries the rest.
 * Errors are simulated (EIO, EACCES, EPERM) because tests run as root, where permissions don't bite. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http'), crypto = require('node:crypto');
const meta = require('./locker-meta'), lifecycle = require('./lifecycle'), shortLinks = require('./short-links'), namespace = require('./identifier-namespace');

function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-err-'));
  const config = {delete_key: crypto.randomBytes(32).toString('hex'), maximum_file_size: 1048576,
    path: {store: path.join(dir, 'store'), reservations: path.join(dir, 'res'), short_links: path.join(dir, 'short'), temp: path.join(dir, 'tmp'), client: path.join(__dirname, '..', 'client')},
    short_links: {enabled: true, domain: 'locker.example.test'}, access: {enabled: false}};
  for (const d of Object.values(config.path)) if (d !== config.path.client) fs.mkdirSync(d);
  const make = (limits) => {
    const id = namespace.issue(config).namespace + crypto.randomBytes(16).toString('base64url');
    fs.writeFileSync(path.join(config.path.reservations, id), '', {flag: 'wx'});
    meta.write(config, id, Object.assign({expires: Date.now() + 3600000, views: null, opened: 0}, limits || {}));
    fs.writeFileSync(path.join(config.path.store, id), crypto.randomBytes(64));
    shortLinks.create(config, id, crypto.randomBytes(16).toString('base64url'));
    return id;
  };
  const exists = (id) => fs.existsSync(path.join(config.path.store, id));
  const links = (id) => fs.readdirSync(config.path.short_links).filter(n => !n.startsWith('.') && (n === id || shortLinks.resolve(config, n) === id)).length;
  return {dir, config, make, exists, links, done: () => fs.rmSync(dir, {recursive: true, force: true})};
}
// Make one fs call fail for paths containing `needle`, with the given error code, while `fn` runs.
function failing(method, needle, code, fn) {
  const orig = fs[method];
  fs[method] = function (p) { if (String(p).includes(needle)) { const e = Error(code + ': simulated'); e.code = code; throw e; } return orig.apply(fs, arguments); };
  try { return fn(); } finally { fs[method] = orig; }
}

for (const code of ['EIO', 'EACCES', 'EPERM']) {
  test(`${code} reading a live Locker's record: not served, not deleted, short links kept; recovers`, () => {
    const s = setup(); try {
      const id = s.make();
      failing('readFileSync', path.join('res', id), code, () => {
        assert.equal(meta.status(s.config, id, Date.now()), 'unavailable');
        assert.equal(meta.expired(s.config, id, null, Date.now()), true, 'serving fails closed');
        assert.equal(meta.removable(s.config, id, Date.now()), false, 'but it is not deletable');
        const r = lifecycle.removeExpired(s.config);
        assert.equal(r.removed, 0); assert.equal(r.retry, 1);
        shortLinks.cleanup(s.config); meta.eraseOrphans(s.config); namespace.prune(s.config);
      });
      assert.ok(s.exists(id), 'ciphertext kept'); assert.equal(s.links(id), 3, 'short-link records kept');
      assert.equal(meta.status(s.config, id, Date.now()), 'live', 'readable again: live, served again');
    } finally { s.done(); }
  });
}

test('an expired Locker whose record is temporarily unreadable is removed once it can be read', () => {
  const s = setup(); try {
    const id = s.make({expires: Date.now() - 1000});
    failing('readFileSync', path.join('res', id), 'EIO', () => { lifecycle.removeExpired(s.config); shortLinks.cleanup(s.config); });
    assert.ok(s.exists(id), 'not judged while unreadable');
    assert.equal(lifecycle.removeExpired(s.config).removed, 1);
    assert.equal(s.exists(id), false); assert.equal(s.links(id), 0, 'records erased with it');
  } finally { s.done(); }
});

test('short-link cleanup keeps records when the ciphertext or a record cannot be checked', () => {
  const s = setup(); try {
    const id = s.make();
    for (const code of ['EIO', 'EACCES']) {
      failing('lstatSync', path.join('store', id), code, () => { assert.equal(shortLinks.cleanup(s.config).removed, 0); });
      assert.equal(s.links(id), 3, code + ' on the ciphertext: records kept');
      const rec = fs.readdirSync(s.config.path.short_links).find(n => n.length === 16);
      failing('readFileSync', path.join('short', rec), code, () => { const r = shortLinks.cleanup(s.config); assert.equal(r.removed, 0); assert.equal(r.retry, 1); });
      assert.equal(s.links(id), 3, code + ' on a record: kept');
    }
    // A storage folder that can't be reached: nothing is judged missing.
    failing('statSync', s.config.path.store, 'EIO', () => {
      assert.equal(shortLinks.cleanup(s.config).removed, 0); assert.equal(lifecycle.removeExpired(s.config).removed, 0);
      assert.equal(namespace.prune(s.config, Date.now() + 3 * 86400000).removed, 0); assert.equal(meta.eraseOrphans(s.config).erased, 0);
    });
    assert.ok(s.exists(id)); assert.equal(s.links(id), 3);
  } finally { s.done(); }
});

test('conclusive states are still removed promptly: expired, used up, missing, erased, malformed, gone', () => {
  const s = setup(); try {
    const expired = s.make({expires: Date.now() - 1}), used = s.make({views: 1, opened: 1}), missing = s.make(), erased = s.make(), bad = s.make(), gone = s.make(), live = s.make();
    fs.unlinkSync(path.join(s.config.path.reservations, missing));
    fs.writeFileSync(path.join(s.config.path.reservations, erased), '');
    fs.writeFileSync(path.join(s.config.path.reservations, bad), '{"expires":');
    fs.unlinkSync(path.join(s.config.path.store, gone));
    assert.deepEqual([expired, used, missing, erased, bad].map(i => meta.status(s.config, i, Date.now())), ['expired', 'used', 'missing', 'empty', 'malformed']);
    assert.equal(lifecycle.removeExpired(s.config).removed, 5);
    meta.eraseOrphans(s.config); shortLinks.cleanup(s.config);
    for (const i of [expired, used, missing, erased, bad, gone]) { assert.equal(s.exists(i), false); assert.equal(s.links(i), 0, 'registry consistent with the store'); }
    assert.ok(s.exists(live)); assert.equal(s.links(live), 3);
    // A registry record that can never be valid goes too.
    fs.writeFileSync(path.join(s.config.path.short_links, crypto.randomBytes(12).toString('base64url')), 'not an id');
    assert.equal(shortLinks.cleanup(s.config).removed, 1);
  } finally { s.done(); }
});

test('interrupted write and interrupted deletion stay consistent across metadata and the registry', () => {
  const s = setup(); try {
    const a = s.make(), b = s.make();
    // Interrupted write: a temporary file next to a valid record; the record still rules.
    fs.writeFileSync(path.join(s.config.path.reservations, a + '.' + 'c'.repeat(24) + '.tmp'), '{"expires":1');
    assert.equal(meta.status(s.config, a, Date.now()), 'live');
    // Interrupted deletion: ciphertext gone, limits and records left.
    fs.unlinkSync(path.join(s.config.path.store, b));
    // ... and a failure while erasing them: retried next sweep, nothing lost meanwhile.
    failing('renameSync', 'res', 'EIO', () => { meta.eraseOrphans(s.config); });
    assert.equal(meta.status(s.config, b, Date.now()), 'live', 'limits still there after the failed erase');
    meta.eraseOrphans(s.config);
    assert.equal(meta.status(s.config, b, Date.now()), 'empty'); assert.equal(s.links(b), 0);
    assert.deepEqual(fs.readdirSync(s.config.path.reservations).filter(n => n.endsWith('.tmp')), []);
    assert.equal(meta.status(s.config, a, Date.now()), 'live'); assert.equal(s.links(a), 3);
  } finally { s.done(); }
});

test('downloads and resolution answer 503 (never the file) while the record is unreadable', async () => {
  const s = setup();
  const {create_app, init_defaults} = require('./server');
  const config = Object.assign({}, s.config, {public_origin: 'https://locker.example.test', upload_rate_limit: {enabled: false}});
  init_defaults(config);
  const server = create_app(config).listen(0), port = server.address().port;
  const get = (p) => new Promise((ok, no) => http.get({port, path: p, headers: {Host: 'locker.example.test', 'Sec-Fetch-Dest': 'empty', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Site': 'same-origin'}}, r => { r.resume(); r.on('end', () => ok(r.statusCode)); }).on('error', no));
  try {
    const id = s.make({views: 1});
    const code = fs.readdirSync(s.config.path.short_links).find(n => n.length === 16);
    const orig = fs.readFileSync, needle = path.join('res', id);
    fs.readFileSync = function (p) { if (String(p).includes(needle)) { const e = Error('EIO'); e.code = 'EIO'; throw e; } return orig.apply(fs, arguments); };
    try {
      assert.equal(await get('/store/' + id), 503);
      assert.equal(await get('/api/short/' + code), 503);
      assert.equal(await get('/s/' + code), 503);
    } finally { fs.readFileSync = orig; }
    assert.equal(meta.read(s.config, id).opened, 0, 'no open used while unavailable');
    assert.equal(await get('/api/short/' + code), 200);
  } finally { server.close(); s.done(); }
});
