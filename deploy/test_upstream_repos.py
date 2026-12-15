#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Tests deploy/upstream_repos.py offline with test keys: the documented primary key is required, undocumented
keys are left out of the keyring, and a repository without a build for this release falls back cleanly."""
import os, shutil, subprocess, sys, tempfile, unittest
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import upstream_repos as U

@unittest.skipUnless(shutil.which('gpg'), 'needs gpg')
class Upstream(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix='upstream-'); cls.home = os.path.join(cls.tmp, 'gnupg'); os.mkdir(cls.home, 0o700)
        env = dict(os.environ, GNUPGHOME=cls.home); cls.env = env
        for uid in ('primary@example.org', 'second@example.org', 'stranger@example.org'):
            subprocess.run(['gpg', '--batch', '--passphrase', '', '--quick-gen-key', uid, 'ed25519', 'sign', '1d'], env=env, check=True, capture_output=True)
        cls.fpr = {}
        for uid in ('primary', 'second', 'stranger'):
            out = subprocess.run(['gpg', '--with-colons', '--list-keys', uid + '@example.org'], env=env, capture_output=True, text=True).stdout
            cls.fpr[uid] = [l.split(':')[9] for l in out.splitlines() if l.startswith('fpr')][0]
    @classmethod
    def tearDownClass(cls): shutil.rmtree(cls.tmp, ignore_errors=True)
    def key(self, *uids):
        return subprocess.run(['gpg', '--export', *[u + '@example.org' for u in uids]], env=self.env, capture_output=True, check=True).stdout
    def use(self, allowed):
        U.REPOS['test'] = dict(U.REPOS['nginx'], required=self.fpr['primary'], allowed={self.fpr[u] for u in allowed})
    def test_primary_required(self):
        self.use(['primary'])
        with self.assertRaises(SystemExit) as e: U.verified_keyring('test', self.key('second', 'stranger'))
        self.assertIn('does not contain', str(e.exception))
    def test_undocumented_keys_left_out(self):
        self.use(['primary', 'second'])
        data, keep, dropped = U.verified_keyring('test', self.key('primary', 'second', 'stranger'))
        self.assertEqual(set(keep), {self.fpr['primary'], self.fpr['second']}); self.assertEqual(dropped, [self.fpr['stranger']])
        f = os.path.join(self.tmp, 'ring.gpg')
        with open(f, 'wb') as fh: fh.write(data)
        self.assertEqual(set(U.fingerprints(f)), {self.fpr['primary'], self.fpr['second']}, 'the stranger key is not in the keyring')
    def test_targets(self):
        self.assertEqual(U.target({'ID': 'ubuntu', 'VERSION_CODENAME': 'noble'}), ('ubuntu', 'noble'))
        self.assertEqual(U.target({'ID': 'trisquel', 'VERSION_CODENAME': 'ecne', 'UBUNTU_CODENAME': 'noble'}), ('ubuntu', 'noble'), 'Trisquel uses its Ubuntu base')
        self.assertEqual(U.target({'ID': 'debian', 'VERSION_CODENAME': 'trixie'}), ('debian', 'trixie'))
        self.assertEqual(U.target({'ID': 'debian'}), ('debian', 'sid'), 'unstable and testing carry no VERSION_ID')
        self.assertEqual(U.target({'ID': 'debian', 'VERSION_ID': '13'}), ('debian', 'trixie'), 'a missing codename is mapped, never defaulted to sid')
        self.assertEqual(U.target({'ID': 'ubuntu', 'VERSION_ID': '24.04'}), ('ubuntu', 'noble'))
        self.assertEqual(U.target({'ID': 'trisquel', 'VERSION_ID': '12.0'}), ('ubuntu', 'noble'))
        self.assertEqual(U.target({'ID': 'ubuntu', 'VERSION_ID': '30.04'}), ('ubuntu', None), 'an unknown release is not guessed')
    def test_fallback_when_no_build(self):
        # apt-get update reports the repository has no Release file: the source and pin are removed again.
        self.use(['primary'])
        d = os.path.join(self.tmp, 'apt'); os.makedirs(d, exist_ok=True)
        U.REPOS['test'].update(keyring=os.path.join(d, 'k.gpg'), source=os.path.join(d, 't.sources'), preferences=os.path.join(d, 't.pref'))
        shim = os.path.join(self.tmp, 'bin'); os.makedirs(shim, exist_ok=True)
        with open(os.path.join(shim, 'apt-get'), 'w') as fh: fh.write("#!/bin/sh\n[ -f %s ] && echo 'E: The repository https://nginx.org/packages/debian sid Release does not have a Release file.' >&2 && exit 100\nexit 0\n" % U.REPOS['test']['source'])
        os.chmod(os.path.join(shim, 'apt-get'), 0o755)
        real_fetch, real_path = U.fetch, os.environ['PATH']
        U.fetch = lambda url: self.key('primary'); os.environ['PATH'] = shim + ':' + real_path
        try: used = U.setup(['test'], {'ID': 'debian'}, True, None)
        finally: U.fetch = real_fetch; os.environ['PATH'] = real_path
        self.assertEqual(used, []); self.assertFalse(os.path.exists(U.REPOS['test']['source'])); self.assertFalse(os.path.exists(U.REPOS['test']['preferences']))
    def test_published_fingerprints(self):
        self.assertEqual(U.REPOS['nginx']['required'], '573BFD6B3D8FBC641079A6ABABF5BD827BD9BF62')
        self.assertEqual(U.REPOS['tor']['required'], 'A3C4F0F979CAA22CDBA8F512EE8CBC9E886DDD89')

if __name__ == '__main__':
    unittest.main(verbosity=1)
