#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Tests deploy/install-node.py against a local mirror shaped like nodejs.org, signed with a test key.

The archive holds this machine's own node binary (so the version check runs a real node); the test
key is not a Node.js release key, so the bundled keyring must refuse it. Skipped without gpg, gpgv
or a node matching deploy/node-version.
"""
import hashlib, http.server, io, os, shutil, subprocess, sys, tarfile, tempfile, threading, unittest
HERE = os.path.dirname(os.path.abspath(__file__)); TOOL = os.path.join(HERE, 'install-node.py')
with open(os.path.join(HERE, 'node-version')) as _f: VERSION = _f.read().strip()
ARCH = {'x86_64': 'x64', 'aarch64': 'arm64'}.get(os.uname().machine, 'x64'); NAME = 'node-v%s-linux-%s' % (VERSION, ARCH)
NODE = shutil.which('node')
def have():
    if not (shutil.which('gpg') and shutil.which('gpgv') and NODE): return False
    return subprocess.run([NODE, '-p', 'process.versions.node'], capture_output=True, text=True).stdout.strip() == VERSION

@unittest.skipUnless(have(), 'needs gpg, gpgv and node %s' % VERSION)
class InstallNode(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix='nodemirror-'); cls.gnupg = os.path.join(cls.tmp, 'gnupg'); os.mkdir(cls.gnupg, 0o700)
        env = dict(os.environ, GNUPGHOME=cls.gnupg); cls.env = env
        for uid in ('test-releaser@example.org', 'stranger@example.org'):
            subprocess.run(['gpg', '--batch', '--passphrase', '', '--quick-gen-key', uid, 'ed25519', 'sign', '1d'], env=env, check=True, capture_output=True)
        cls.keyring = os.path.join(cls.tmp, 'keys.gpg')
        with open(cls.keyring, 'wb') as f: f.write(subprocess.run(['gpg', '--export', 'test-releaser@example.org'], env=env, capture_output=True, check=True).stdout)
        cls.mirror = os.path.join(cls.tmp, 'dist'); os.makedirs(os.path.join(cls.mirror, 'v' + VERSION))
        handler = lambda *a, **k: http.server.SimpleHTTPRequestHandler(*a, directory=cls.mirror, **k)
        http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
        cls.httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler); threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()
        cls.url = 'http://127.0.0.1:%d' % cls.httpd.server_address[1]
        buf = io.BytesIO()   # the real archive is built once (fast compression): node is over 100 MB
        with tarfile.open(fileobj=buf, mode='w:xz', preset=0) as t:
            t.add(NODE, arcname=NAME + '/bin/node')
            info = tarfile.TarInfo(NAME + '/bin/npm'); info.type = tarfile.SYMTYPE; info.linkname = '../lib/node_modules/npm/bin/npm-cli.js'; t.addfile(info)
        cls.archive_bytes = buf.getvalue()
    @classmethod
    def tearDownClass(cls): cls.httpd.shutdown(); shutil.rmtree(cls.tmp, ignore_errors=True)

    def publish(self, members=None, signer='test-releaser@example.org', list_name=None, tamper=False, folder=None):
        d = os.path.join(self.mirror, folder or ('v' + VERSION)); os.makedirs(d, exist_ok=True); archive = os.path.join(d, NAME + '.tar.xz')
        if members is None:
            with open(archive, 'wb') as f: f.write(self.archive_bytes)
        else:
            with tarfile.open(archive, 'w:xz') as t:
                for n, data in members: i = tarfile.TarInfo(n); i.size = len(data); t.addfile(i, io.BytesIO(data))
        with open(archive, 'rb') as fh: h = hashlib.sha256(fh.read()).hexdigest()
        with open(os.path.join(d, 'SHASUMS256.txt'), 'w') as f: f.write('%s  %s.tar.xz\n' % (h, list_name or NAME))
        subprocess.run(['gpg', '--batch', '--yes', '--local-user', signer, '--clearsign', '--output', os.path.join(d, 'SHASUMS256.txt.asc'), os.path.join(d, 'SHASUMS256.txt')], env=self.env, check=True, capture_output=True)
        if tamper:
            with open(archive, 'ab') as f: f.write(b'tampered')
    def install(self, prefix, keyring=None):
        return subprocess.run([sys.executable, TOOL, '--apply', '--prefix', prefix, '--mirror', self.url, '--keyring', keyring or self.keyring], capture_output=True, text=True)

    def test_verified_install_and_rerun(self):
        self.publish(); prefix = os.path.join(self.tmp, 'ok'); r = self.install(prefix)
        self.assertEqual(r.returncode, 0, r.stderr); self.assertIn('signature and checksum verified', r.stdout)
        got = subprocess.run([os.path.join(prefix, 'node', 'bin', 'node'), '-p', 'process.versions.node'], capture_output=True, text=True).stdout.strip()
        self.assertEqual(got, VERSION); self.assertTrue(os.path.islink(os.path.join(prefix, 'node')))
        self.assertIn('already installed', self.install(prefix).stdout)
    def test_tampered_archive_refused(self):
        self.publish(tamper=True); prefix = os.path.join(self.tmp, 'tampered'); r = self.install(prefix)
        self.assertNotEqual(r.returncode, 0); self.assertIn('does not match its signed checksum', r.stderr); self.assertFalse(os.path.exists(os.path.join(prefix, 'node')))
    def test_unknown_signer_refused(self):
        self.publish(signer='stranger@example.org'); r = self.install(os.path.join(self.tmp, 'stranger'))
        self.assertNotEqual(r.returncode, 0); self.assertIn('not signed by an active Node.js release key', r.stderr)
    def test_bundled_keyring_refuses_test_key(self):
        self.publish(); r = self.install(os.path.join(self.tmp, 'bundled'), keyring=os.path.join(HERE, 'node-release-keys.kbx'))
        self.assertNotEqual(r.returncode, 0); self.assertIn('not signed by an active Node.js release key', r.stderr)
    def test_archive_missing_from_signed_list(self):
        self.publish(list_name='node-v0.0.0-linux-other'); r = self.install(os.path.join(self.tmp, 'missing'))
        self.assertNotEqual(r.returncode, 0); self.assertIn('not in the signed checksum list', r.stderr)
    def test_unsafe_path_refused(self):
        self.publish(members=[('../evil', b'x')]); r = self.install(os.path.join(self.tmp, 'unsafe'))
        self.assertNotEqual(r.returncode, 0); self.assertIn('unsafe path', r.stderr); self.assertFalse(os.path.exists(os.path.join(self.tmp, 'evil')))

    def update(self, prefix):
        return subprocess.run([sys.executable, TOOL, '--update', '--prefix', prefix, '--mirror', self.url, '--keyring', self.keyring], capture_output=True, text=True)
    def test_update_to_the_newest_release(self):
        # An older install (a stand-in "26.0.0"), and the signed list for the 26.x line naming the real build.
        prefix = os.path.join(self.tmp, 'upd'); old = os.path.join(prefix, 'node-v26.0.0-linux-' + ARCH); os.makedirs(os.path.join(old, 'bin'))
        os.symlink('node-v26.0.0-linux-' + ARCH, os.path.join(prefix, 'node'))
        self.publish(folder='latest-v26.x')
        r = self.update(prefix)
        self.assertEqual(r.returncode, 10, r.stderr); self.assertIn('Updated Node.js to ' + VERSION, r.stdout)
        self.assertEqual(os.path.basename(os.path.realpath(os.path.join(prefix, 'node'))), NAME, 'the link now points at the newest verified release')
        r = self.update(prefix)
        self.assertEqual(r.returncode, 0, r.stderr); self.assertIn('nothing to do', r.stdout)
    def test_update_refuses_a_tampered_release(self):
        prefix = os.path.join(self.tmp, 'updbad'); old = os.path.join(prefix, 'node-v26.0.0-linux-' + ARCH); os.makedirs(os.path.join(old, 'bin'))
        os.symlink('node-v26.0.0-linux-' + ARCH, os.path.join(prefix, 'node'))
        self.publish(folder='latest-v26.x', tamper=True)
        r = self.update(prefix)
        self.assertNotEqual(r.returncode, 0); self.assertNotEqual(r.returncode, 10); self.assertIn('does not match its signed checksum', r.stderr)
        self.assertEqual(os.path.basename(os.path.realpath(os.path.join(prefix, 'node'))), 'node-v26.0.0-linux-' + ARCH, 'unchanged')

if __name__ == '__main__':
    unittest.main(verbosity=1)
