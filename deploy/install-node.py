#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Install the pinned official Node.js runtime for PrivacySafe Locker, verified.

Ubuntu's own nodejs packages are too old for Locker (Node.js 26.14.0 or later is required) and sit in
the community-maintained universe section. This installs the Node.js project's own build instead,
into its own folder, without adding any package repository:

  1. download SHASUMS256.txt.asc (the release checksums, signed by a Node.js releaser);
  2. check the signature with gpgv against the active release keys shipped in this bundle
     (deploy/node-release-keys.kbx, from github.com/nodejs/release-keys);
  3. download the archive for this machine and check its SHA-256 against the signed list;
  4. unpack it safely, check that its node reports the expected version, then switch the
     "node" link to it atomically.

Every check fails closed: nothing is installed unless all of them pass.

  sudo python3 deploy/install-node.py            # plan only
  sudo python3 deploy/install-node.py --apply    # install (or confirm) the pinned version
"""
import argparse, hashlib, os, platform, re, shutil, subprocess, sys, tarfile, tempfile, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
FLOOR = (26, 14, 0)
ARCH = {'x86_64': 'x64', 'amd64': 'x64', 'aarch64': 'arm64', 'arm64': 'arm64'}


def pinned():
    with open(os.path.join(HERE, 'node-version'), encoding='utf-8') as fh: v = fh.read().strip()
    if not re.fullmatch(r'\d+\.\d+\.\d+', v) or tuple(map(int, v.split('.'))) < FLOOR:
        raise SystemExit('deploy/node-version must name Node.js %s or later' % '.'.join(map(str, FLOOR)))
    return v


def fetch(url, dest):
    req = urllib.request.Request(url, headers={'User-Agent': 'privacysafe-locker-installer'})
    with urllib.request.urlopen(req, timeout=60) as r, open(dest, 'wb') as f:
        shutil.copyfileobj(r, f)


def verified_sums(asc, keyring):
    """The checksum list, only if a key in the bundled keyring signed it."""
    out = asc + '.verified'
    r = subprocess.run(['gpgv', '--keyring', keyring, '--output', out, asc], capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit('Refusing: the Node.js checksum list is not signed by an active Node.js release key.\n' + r.stderr.strip())
    with open(out, encoding='utf-8') as fh: return fh.read()


def safe_extract(archive, dest):
    with tarfile.open(archive) as t:
        for m in t.getmembers():
            p = os.path.normpath(m.name)
            if p.startswith('/') or p.startswith('..') or (m.issym() or m.islnk()) and (os.path.isabs(m.linkname) or os.path.normpath(os.path.join(os.path.dirname(p), m.linkname)).startswith('..')):
                raise SystemExit('Refusing: unsafe path in the Node.js archive: ' + m.name)
        t.extractall(dest)


def install(base, name, version, a):
    """Download, verify (signed checksums, then SHA-256), unpack safely and switch the link to it."""
    target, link = os.path.join(a.prefix, name), os.path.join(a.prefix, 'node')
    os.makedirs(a.prefix, mode=0o755, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='locker-node-') as tmp:
        asc = os.path.join(tmp, 'SHASUMS256.txt.asc'); fetch(base + 'SHASUMS256.txt.asc', asc)
        sums = verified_sums(asc, a.keyring)
        want = [l.split()[0] for l in sums.splitlines() if l.strip().endswith('  ' + name + '.tar.xz')]
        if len(want) != 1 or not re.fullmatch(r'[0-9a-f]{64}', want[0]):
            raise SystemExit('Refusing: %s.tar.xz is not in the signed checksum list' % name)
        archive = os.path.join(tmp, name + '.tar.xz'); fetch(base + name + '.tar.xz', archive)
        with open(archive, 'rb') as fh: h = hashlib.sha256(fh.read()).hexdigest()
        if h != want[0]:
            raise SystemExit('Refusing: the downloaded archive does not match its signed checksum')
        unpack = os.path.join(tmp, 'unpack'); os.mkdir(unpack); safe_extract(archive, unpack)
        run = subprocess.run([os.path.join(unpack, name, 'bin', 'node'), '-p', 'process.versions.node'], capture_output=True, text=True)
        got = run.stdout.strip()
        if 'libatomic' in run.stderr:   # Node.js 25 and later link against it on GNU/Linux
            raise SystemExit('Refusing: Node.js needs libatomic. Install it first (Debian, Ubuntu, Trisquel: sudo apt-get install libatomic1), then run this again.')
        if got != version:
            raise SystemExit('Refusing: the unpacked node reports %r, not %s' % (got, version))
        if os.path.exists(target): shutil.rmtree(target)
        shutil.move(os.path.join(unpack, name), target)
        subprocess.run(['chown', '-R', 'root:root', target], check=False)
        tmplink = link + '.new'
        if os.path.lexists(tmplink): os.unlink(tmplink)
        os.symlink(name, tmplink); os.replace(tmplink, link)   # atomic switch to the verified runtime
    for old in sorted(d for d in os.listdir(a.prefix) if d.startswith('node-v') and d != name):   # keep the previous one only
        keep = os.path.basename(os.path.realpath(link))
        if old != keep and len([d for d in os.listdir(a.prefix) if d.startswith('node-v')]) > 2: shutil.rmtree(os.path.join(a.prefix, old), ignore_errors=True)
    return target


def installed(prefix):
    m = re.match(r'node-v(\d+)\.(\d+)\.(\d+)-', os.path.basename(os.path.realpath(os.path.join(prefix, 'node'))))
    return tuple(map(int, m.groups())) if m else None


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('--apply', action='store_true', help='install the pinned version (default: plan only)')
    ap.add_argument('--update', action='store_true', help='install the newest Node.js 26 release if it is newer than the installed one (exit status 10 when it updated)')
    ap.add_argument('--prefix', default='/opt/privacysafe-locker-runtime', help='runtime folder (default: %(default)s)')
    ap.add_argument('--mirror', default='https://nodejs.org/dist', help=argparse.SUPPRESS)   # tests use a local mirror
    ap.add_argument('--keyring', default=os.path.join(HERE, 'node-release-keys.kbx'), help=argparse.SUPPRESS)
    a = ap.parse_args()
    arch = ARCH.get(platform.machine().lower())
    if not arch:
        raise SystemExit('Unsupported processor: %s (x86_64 and aarch64 are supported)' % platform.machine())
    if os.geteuid() != 0 and a.prefix.startswith('/opt/') and (a.apply or a.update):
        raise SystemExit('--apply and --update need root (sudo)')
    if a.update:
        # The newest 26.x release, read from the Node.js project's signed checksum list for that line.
        base = '%s/latest-v%d.x/' % (a.mirror.rstrip('/'), FLOOR[0])
        with tempfile.TemporaryDirectory(prefix='locker-node-') as tmp:
            asc = os.path.join(tmp, 'SHASUMS256.txt.asc'); fetch(base + 'SHASUMS256.txt.asc', asc)
            names = re.findall(r'node-v(\d+\.\d+\.\d+)-linux-%s\.tar\.xz' % arch, verified_sums(asc, a.keyring))
        if not names: raise SystemExit('Refusing: no GNU/Linux %s build in the signed checksum list' % arch)
        newest = max(tuple(map(int, v.split('.'))) for v in names)
        if newest < FLOOR: raise SystemExit('Refusing: the newest release is below Locker\'s minimum')
        have = installed(a.prefix)
        if have and newest <= have:
            print('Node.js %s is the newest %d.x release; nothing to do' % ('.'.join(map(str, have)), FLOOR[0])); return 0
        v = '.'.join(map(str, newest))
        install(base, 'node-v%s-linux-%s' % (v, arch), v, a)
        print('Updated Node.js to %s (signature and checksum verified)' % v); return 10
    version = pinned()
    name = 'node-v%s-linux-%s' % (version, arch)
    target, link = os.path.join(a.prefix, name), os.path.join(a.prefix, 'node')
    if not a.apply:
        print('Would install the official Node.js %s (%s) in %s, verified with the bundled release keys, and point %s at it.' % (version, arch, target, link))
        return 0
    if os.path.isfile(os.path.join(target, 'bin', 'node')) and os.path.realpath(link) == os.path.realpath(target):
        print('Node.js %s is already installed and verified at %s' % (version, target)); return 0
    install('%s/v%s/' % (a.mirror.rstrip('/'), version), name, version, a)
    print('Installed the official Node.js %s at %s (signature and checksum verified)' % (version, target))
    return 0


if __name__ == '__main__':
    sys.exit(main())
