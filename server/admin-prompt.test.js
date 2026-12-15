/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
// AUD-051: secrets typed at the admin tool's prompts are never echoed to the terminal. Driven through a real
// pseudo-terminal (Python's pty module); skipped where python3 is missing.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const havePython = cp.spawnSync('python3', ['-c', 'import pty']).status === 0;
test('sensitive CLI prompts do not echo what is typed; piped input still works', {skip: !havePython && 'needs python3'}, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-prompt-')), conf = path.join(dir, 'server.conf');
  const ex = JSON.parse(fs.readFileSync(path.join(__dirname, 'server.conf.example'), 'utf8'));
  // Every folder isolated: tests never write into the source tree.
  const c = Object.assign({}, ex, {path: Object.assign({}, ex.path, {store: path.join(dir, 'store'), temp: path.join(dir, 'temp'), reservations: path.join(dir, 'res'), short_links: path.join(dir, 'short'), reports: path.join(dir, 'reports')}), access: {enabled: true, secret: require('crypto').randomBytes(32).toString('hex'), accounts_dir: path.join(dir, 'accounts')}});
  for (const d of ['store', 'temp', 'accounts']) fs.mkdirSync(path.join(dir, d)); fs.writeFileSync(conf, JSON.stringify(c), {mode: 0o600});
  const secret = 'PSF-QRST-UVWX-YZ23';   // well-formed, matches no access
  const driver = `
import os, pty, sys, time, select
pid, fd = pty.fork()
if pid == 0:
    os.execvp(sys.argv[1], sys.argv[1:])
out = b''
def read(t):
    global out
    end = time.time() + t
    while time.time() < end:
        r, _, _ = select.select([fd], [], [], 0.1)
        if r:
            try: out += os.read(fd, 4096)
            except OSError: return
read(3)
os.write(fd, ${JSON.stringify(secret)}.encode() + b'\\r')
read(4)
sys.stdout.write(out.decode('utf8', 'replace'))
`;
  try {
    const r = cp.spawnSync('python3', ['-c', driver, process.execPath, path.join(__dirname, 'locker-admin.js'), conf, 'access-status', '--offline'], {encoding: 'utf8', timeout: 20000});
    assert.match(r.stdout, /not shown/, 'the hidden prompt was shown: ' + r.stdout);
    assert.ok(!r.stdout.includes(secret), 'the typed access code never appears on the terminal');
    const piped = cp.spawnSync(process.execPath, [path.join(__dirname, 'locker-admin.js'), conf, 'access-status', '--offline'], {input: secret + '\n', encoding: 'utf8', timeout: 20000});
    assert.ok(!(piped.stdout + piped.stderr).includes(secret), 'piped input works and is not repeated back');
    assert.match(piped.stdout + piped.stderr, /No current access has that code|not set up/i, 'the piped code was read and answered: ' + piped.stdout + piped.stderr);
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});
