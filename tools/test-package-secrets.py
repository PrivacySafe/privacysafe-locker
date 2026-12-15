#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Packaging test with a synthetic CoinGecko key (never a real one).
1. A key file or filled-in .env left in the tree stops tools/package.py.
2. With the synthetic key in the environment and in a key file outside the tree (as on
   a server), the packages, the browser bundles and the docs contain no trace of it.
Run from the repository root: python3 -I tools/test-package-secrets.py"""
import os, subprocess, sys, tempfile, zipfile, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SECRET = 'CG-SYNTHETIC-' + os.urandom(12).hex()
fail = []
env = dict(os.environ, MD_KEY_FILE='', COINGECKO_API_KEY=SECRET, CG_PRO_API_KEY=SECRET)

for name in ('tools/market-data/coingecko.key', 'tools/market-data/.env', 'deploy/market-data.env'):
    path = os.path.join(ROOT, name)
    with open(path, 'w') as f: f.write(SECRET + '\n')
    try:
        r = subprocess.run([sys.executable, '-I', 'tools/package.py'], cwd=ROOT, env=env, capture_output=True, text=True)
        if r.returncode == 0 or 'refusing credential' not in (r.stdout + r.stderr): fail.append('package.py did not refuse ' + name)
    finally: os.remove(path)

with tempfile.TemporaryDirectory() as d:
    with open(os.path.join(d, 'coingecko.key'), 'w') as f: f.write(SECRET)
    env['MD_KEY_FILE'] = os.path.join(d, 'coingecko.key')
    r = subprocess.run([sys.executable, '-I', 'tools/package.py'], cwd=ROOT, env=env, capture_output=True, text=True)
    if r.returncode != 0: fail.append('package.py failed: ' + (r.stdout + r.stderr)[-300:])
needle = SECRET.encode()
scanned = 0
for z in glob.glob(os.path.join(ROOT, 'dist', '*.zip')):
    with zipfile.ZipFile(z) as zz:
        for n in zz.namelist():
            scanned += 1
            if needle in zz.read(n): fail.append('secret found in %s:%s' % (os.path.basename(z), n))
for base in ('client', 'docs', 'docs-site', 'tools', 'deploy'):
    for dp, dn, fn in os.walk(os.path.join(ROOT, base)):
        dn[:] = [x for x in dn if x != 'node_modules']
        for n in fn:
            try:
                if needle in open(os.path.join(dp, n), 'rb').read(): fail.append('secret found in ' + os.path.relpath(os.path.join(dp, n), ROOT))
            except OSError: pass
print('scanned %d packaged files' % scanned)
print('\n'.join(fail) if fail else 'synthetic key: refused in the tree, absent from every package and bundle')
sys.exit(1 if fail else 0)
