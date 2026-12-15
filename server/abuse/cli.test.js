/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * The administrator commands against a running guard (HTTP-level backend, temporary folders):
 * addresses from standard input stay out of argv; timed and permanent rules; previews; modes;
 * status shows counts only; nothing the tool does leaves a history. Synthetic addresses only. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), {spawn, spawnSync} = require('child_process');

function start() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-cli-'));
  const conf = path.join(dir, 'abuse.conf');
  fs.writeFileSync(conf, JSON.stringify({backend: 'http', state_dir: path.join(dir, 'state'), events_socket: path.join(dir, 'run', 'events.sock'), admin_socket: path.join(dir, 'run', 'admin.sock'), policy_dir: path.join(dir, 'policy'), asn_min_entries: 1}));
  const g = spawn(process.execPath, [path.join(__dirname, 'guard.js'), conf], {stdio: ['ignore', 'pipe', 'pipe']});
  return new Promise((resolve) => {
    g.stdout.on('data', () => resolve({dir, conf, g, done: () => { g.kill(); fs.rmSync(dir, {recursive: true, force: true}); }}));
  });
}
function cli(s, args, input) {
  const r = spawnSync(process.execPath, [path.join(__dirname, 'cli.js'), ...args], {input: input || '', env: Object.assign({}, process.env, {LOCKER_GUARD_CONF: s.conf, SSH_CLIENT: ''}), encoding: 'utf8'});
  return {code: r.status, out: r.stdout, err: r.stderr};
}

test('administrator commands end to end', async () => {
  const s = await start();
  try {
    let r = cli(s, ['block-ip', '--duration', '1h'], '192.0.2.44\n');
    assert.equal(r.code, 0, r.err); assert.match(r.out, /the address you entered/, 'an address read from standard input is not echoed');
    assert.ok(!r.out.includes('192.0.2.44'));
    r = cli(s, ['block-ip', '192.0.2.45']);
    assert.notEqual(r.code, 0); assert.match(r.err, /--duration .* --permanent/, 'no default to permanent');
    r = cli(s, ['block-network', '198.51.100.0/24', '--permanent']); assert.equal(r.code, 0, r.err);
    r = cli(s, ['block-network', '10.0.0.0/7', '--duration', '1h']); assert.match(r.err, /broader/);
    r = cli(s, ['abuse-status']); assert.equal(r.code, 0, r.err);
    assert.match(r.out, /active administrative ip blocks:\s+1/); assert.match(r.out, /active administrative network blocks:\s+1/);
    assert.ok(!/192\.0\.2\.44|198\.51\.100/.test(r.out), 'status shows counts, not addresses');
    r = cli(s, ['abuse-list', '--administrator']); assert.match(r.out, /198\.51\.100\.0\/24/, 'listing addresses is the explicit operation');
    r = cli(s, ['unblock-ip', '198.51.100.9']); assert.match(r.out, /Still blocked by broader rules.*network 198\.51\.100\.0\/24/);
    r = cli(s, ['unblock-network'], '198.51.100.0/24\n'); assert.equal(r.code, 0, r.err); assert.match(r.out, /Confirmed removed from every enforcement layer/);
    r = cli(s, ['clear-automatic', '192.0.2.0/24']); assert.equal(r.code, 0, r.err); assert.match(r.out, /Lifted 0 automatic block\(s\) inside 192\.0\.2\.0\/24; evidence cleared: all/);
    // ASN: install a dataset from standard input, preview, then block.
    const data = '64496 203.0.113.0/24\n64496 2001:db8:5::/48\n64497 203.0.113.128/25\n';
    r = cli(s, ['asn-dataset', 'install', '--source-date', '2026-12-14'], data); assert.equal(r.code, 0, r.err); assert.match(r.out, /3 prefixes/);
    r = cli(s, ['block-asn', 'AS64496', '--duration', '1h']); assert.notEqual(r.code, 0); assert.match(r.out + r.err, /Preview of AS64496: 1 IPv4 prefixes \(128 addresses\).*1 more-specific/s); assert.match(r.err, /--yes/);
    r = cli(s, ['block-asn', 'AS64496', '--duration', '1h', '--yes']); assert.equal(r.code, 0, r.err); assert.match(r.out, /Rule recorded: AS64496/); assert.match(r.out, /web server copy: written/);
    r = cli(s, ['block-asn', 'AS64512', '--permanent', '--yes']); assert.notEqual(r.code, 0);
    r = cli(s, ['defense-mode', 'emergency']); assert.match(r.err, /--duration/);
    r = cli(s, ['defense-mode', 'elevated', '--duration', '10m']); assert.match(r.out, /ELEVATED for 10 min/);
    r = cli(s, ['abuse-doctor']); assert.match(r.out, /WARNING\s+HTTP-level enforcement/); assert.match(r.out, /PASS\s+administrator rules for the web server/);
    const saved = fs.readFileSync(path.join(s.dir, 'state', 'rules.json'), 'utf8');
    assert.ok(!saved.includes('192.0.2.44') && !saved.includes('198.51.100') && !saved.includes('AS64496'), 'only permanent or --persist rules are saved: ' + saved);
    assert.deepEqual(fs.readdirSync(path.join(s.dir, 'state')).sort(), ['asn', 'rules.json']);
  } finally { s.done(); }
});

test('without a running guard, a clear message', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-cli-'));
  fs.writeFileSync(path.join(dir, 'c'), JSON.stringify({backend: 'http', admin_socket: path.join(dir, 'none.sock')}));
  const r = spawnSync(process.execPath, [path.join(__dirname, 'cli.js'), 'abuse-status'], {env: Object.assign({}, process.env, {LOCKER_GUARD_CONF: path.join(dir, 'c')}), encoding: 'utf8'});
  assert.match(r.stderr, /guard is not running/);
  fs.rmSync(dir, {recursive: true, force: true});
});

test('asn-dataset update: HTTPS download validated by the guard; redirects refused', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-asnup-'));
  const ossl = (args) => spawnSync('openssl', args, {cwd: dir});
  ossl(['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-256', '-nodes', '-days', '1', '-subj', '/CN=t-ca', '-addext', 'basicConstraints=critical,CA:TRUE', '-addext', 'keyUsage=critical,keyCertSign', '-keyout', 'ca.key', '-out', 'ca.pem']);
  ossl(['req', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-256', '-nodes', '-subj', '/CN=localhost', '-keyout', 'k.pem', '-out', 'r.csr']);
  fs.writeFileSync(path.join(dir, 'ext'), 'subjectAltName=DNS:localhost\nbasicConstraints=CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\n');
  ossl(['x509', '-req', '-in', 'r.csr', '-CA', 'ca.pem', '-CAkey', 'ca.key', '-CAcreateserial', '-days', '1', '-extfile', 'ext', '-out', 'c.pem']);
  const srv = require('https').createServer({key: fs.readFileSync(path.join(dir, 'k.pem')), cert: fs.readFileSync(path.join(dir, 'c.pem'))}, (req, res) => {
    if (req.url === '/moved') { res.writeHead(302, {Location: '/data'}); return res.end(); }
    res.writeHead(200); res.end(require('zlib').gzipSync('64496\t192.0.2.0/24\t9\n64497\t198.51.100.0/24\t9\n'));
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const s = await start();
  try {
    const run = (url) => {
      const c = JSON.parse(fs.readFileSync(s.conf)); c.asn_update_url = url; fs.writeFileSync(s.conf, JSON.stringify(c));
      return new Promise((resolve) => {
        const p = spawn(process.execPath, [path.join(__dirname, 'cli.js'), 'asn-dataset', 'update'], {env: Object.assign({}, process.env, {LOCKER_GUARD_CONF: s.conf, NODE_EXTRA_CA_CERTS: path.join(dir, 'ca.pem')})});
        let out = '', err = ''; p.stdout.on('data', (d) => out += d); p.stderr.on('data', (d) => err += d); p.on('close', (code) => resolve({code, out, err}));
      });
    };
    let r = await run('https://localhost:' + port + '/moved');
    assert.notEqual(r.code, 0); assert.match(r.err, /302 \(redirects are not followed\)/);
    r = await run('https://localhost:' + port + '/data');
    assert.equal(r.code, 0, r.err); assert.match(r.out, /2 prefixes/);
  } finally { s.done(); srv.close(); fs.rmSync(dir, {recursive: true, force: true}); }
});
