#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""The upstream repositories for the internet-facing daemons: nginx.org for nginx and the Tor
Project's repository for tor. They ship new releases and security fixes before the distributions.

Each repository is added the careful way: its signing key is downloaded over verified HTTPS and must
contain the documented primary fingerprint; only documented fingerprints go into a keyring of its own;
the source is restricted to that keyring (Signed-By), so the key vouches for nothing else; and the
packages are pinned to the repository. If a repository has no build for this release (nginx.org has
none for Debian unstable, for example), it is removed again and the distribution's package is used.

  python3 deploy/upstream_repos.py --refresh   re-download and re-verify the keys of configured repositories
"""
import os, re, shutil, subprocess, sys, tempfile, urllib.request

# Fingerprints as published by nginx (nginx.org/en/linux_packages.html) and the Tor Project
# (support.torproject.org, deb.torproject.org); a key file holding other keys keeps only these.
REPOS = {
    'nginx': {'key_url': 'https://nginx.org/keys/nginx_signing.key',
              'required': '573BFD6B3D8FBC641079A6ABABF5BD827BD9BF62',
              'allowed': {'573BFD6B3D8FBC641079A6ABABF5BD827BD9BF62', '9E9BE90EACBCDE69FE9B204CBCDCD8A38D88A2B3'},
              'keyring': '/usr/share/keyrings/nginx-archive-keyring.gpg',
              'uri': {'ubuntu': 'https://nginx.org/packages/ubuntu', 'debian': 'https://nginx.org/packages/debian'},
              'component': 'nginx', 'pin': 'nginx*', 'origin': 'nginx.org',
              'source': '/etc/apt/sources.list.d/nginx.org.sources', 'preferences': '/etc/apt/preferences.d/nginx.org.pref'},
    'tor': {'key_url': 'https://deb.torproject.org/torproject.org/A3C4F0F979CAA22CDBA8F512EE8CBC9E886DDD89.asc',
            'required': 'A3C4F0F979CAA22CDBA8F512EE8CBC9E886DDD89',
            'allowed': {'A3C4F0F979CAA22CDBA8F512EE8CBC9E886DDD89'},
            'keyring': '/usr/share/keyrings/deb.torproject.org-keyring.gpg',   # the Tor Project's keyring package keeps it current
            'uri': {'ubuntu': 'https://deb.torproject.org/torproject.org', 'debian': 'https://deb.torproject.org/torproject.org'},
            'component': 'main', 'pin': 'tor tor-geoipdb deb.torproject.org-keyring', 'origin': 'deb.torproject.org',
            'source': '/etc/apt/sources.list.d/torproject.sources', 'preferences': '/etc/apt/preferences.d/torproject.pref'},
}


CODENAMES = {('ubuntu', '24.04'): 'noble', ('ubuntu', '26.04'): 'resolute', ('debian', '13'): 'trixie', ('trisquel', '12'): 'noble'}


def target(info):
    """(family, suite) for the repositories, or (family, None) when the release cannot be named with certainty.
    Trisquel uses the Ubuntu release it is built on; Debian unstable and testing carry no VERSION_ID."""
    distro = info.get('ID', '').lower(); version = info.get('VERSION_ID', '')
    major = version.split('.')[0] if distro in ('debian', 'trisquel') else '.'.join(version.split('.')[:2])
    if distro == 'debian':
        return 'debian', info.get('VERSION_CODENAME') or CODENAMES.get(('debian', major)) or (None if version else 'sid')
    if distro == 'trisquel':
        return 'ubuntu', info.get('UBUNTU_CODENAME') or CODENAMES.get(('trisquel', major))
    return 'ubuntu', info.get('UBUNTU_CODENAME') or info.get('VERSION_CODENAME') or CODENAMES.get(('ubuntu', major))


def fingerprints(keyfile):
    out = subprocess.run(['gpg', '--batch', '--show-keys', '--with-colons', keyfile], capture_output=True, text=True).stdout
    keys, take = [], False
    for line in out.splitlines():
        f = line.split(':')
        if f[0] == 'pub': take = True
        elif f[0] == 'fpr' and take: keys.append(f[9].upper()); take = False
    return keys


def verified_keyring(name, data):
    """Binary keyring bytes holding only documented keys, or SystemExit if the primary key is missing."""
    r = REPOS[name]
    with tempfile.TemporaryDirectory(prefix='locker-keys-') as home:
        raw = os.path.join(home, 'download.key')
        with open(raw, 'wb') as fh: fh.write(data)   # closed (flushed) before gpg reads it
        found = fingerprints(raw)
        if r['required'] not in found:
            raise SystemExit('Refusing the %s signing key: it does not contain %s (found: %s)' % (name, r['required'], ', '.join(found) or 'no keys'))
        keep = [k for k in found if k in r['allowed']]
        env = dict(os.environ, GNUPGHOME=home)
        subprocess.run(['gpg', '--batch', '--quiet', '--import', raw], env=env, check=True, capture_output=True)
        out = subprocess.run(['gpg', '--batch', '--export', *keep], env=env, check=True, capture_output=True).stdout
        if not out: raise SystemExit('Refusing the %s signing key: nothing to export' % name)
        return out, keep, [k for k in found if k not in r['allowed']]


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'privacysafe-locker-installer'})
    with urllib.request.urlopen(req, timeout=60) as resp:   # HTTPS with certificate verification
        return resp.read()


def write(path, text_or_bytes, mode=0o644):
    tmp = path + '.new'
    with open(tmp, 'wb') as f: f.write(text_or_bytes if isinstance(text_or_bytes, bytes) else text_or_bytes.encode())
    os.chmod(tmp, mode); os.replace(tmp, path)


def remove(name):
    r = REPOS[name]
    for p in (r['source'], r['preferences']):
        if os.path.exists(p): os.unlink(p)


def setup(names, info, apply, run):
    """Add each named repository; returns the names actually in use (others fall back to the distribution)."""
    family, suite = target(info)
    used = []
    for name in names:
        r = REPOS[name]
        if not suite:   # never guess a release name: an unknown suite would be a broken (or wrong) repository
            print('+ NOTE cannot name this release for the %s repository; using the distribution package' % name); continue
        if not apply:
            print('+ ADD upstream repository %s %s %s (signing key %s, verified; packages pinned)' % (r['uri'][family], suite, r['component'], r['required']))
            used.append(name); continue
        data, keep, dropped = verified_keyring(name, fetch(r['key_url']))
        write(r['keyring'], data)
        print('Verified the %s signing key: %s%s' % (name, ', '.join(keep), ('; left out undocumented keys ' + ', '.join(dropped)) if dropped else ''))
        write(r['source'], 'Types: deb\nURIs: %s\nSuites: %s\nComponents: %s\nSigned-By: %s\n' % (r['uri'][family], suite, r['component'], r['keyring']))
        write(r['preferences'], 'Package: %s\nPin: origin %s\nPin-Priority: 900\n' % (r['pin'], r['origin']))
        res = subprocess.run(['apt-get', 'update'], capture_output=True, text=True)
        host = r['uri'][family].split('/')[2]
        failed = res.returncode != 0 or any(host in l and (l.startswith('E:') or l.startswith('Err:') or 'does not have a Release file' in l) for l in (res.stdout + res.stderr).splitlines())
        if failed:
            remove(name); subprocess.run(['apt-get', 'update'], capture_output=True)
            print('+ NOTE %s has no %s build for %s here; using the distribution package (kept current by updates)' % (host, name, suite))
            continue
        used.append(name)
    return used


def refresh():
    """Re-download and re-verify the keys of configured repositories (nginx renews its key's expiry)."""
    for name, r in REPOS.items():
        if not os.path.exists(r['source']): continue
        if name == 'tor' and shutil.which('dpkg-query') and subprocess.run(['dpkg-query', '-W', 'deb.torproject.org-keyring'], capture_output=True).returncode == 0:
            continue   # the Tor Project's keyring package maintains it
        data, keep, _ = verified_keyring(name, fetch(r['key_url']))
        write(r['keyring'], data); print('refreshed the %s signing key: %s' % (name, ', '.join(keep)))


if __name__ == '__main__':
    if sys.argv[1:] == ['--refresh']:
        refresh()
    else:
        print(__doc__); sys.exit(2)
