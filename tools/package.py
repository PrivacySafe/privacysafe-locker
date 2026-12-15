#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Build the source archive and the documentation-site archive from explicit allowlists
(never the whole working directory). Refuses hidden files (other than .gitignore and .dockerignore) and symlinks.
Writes dist/privacysafe-locker-<version>-source.zip and dist/privacysafe-locker-<version>-docs.zip
with fixed file order and timestamps. Build the docs first: python3 tools/build-docs-site.py"""
import json, os, sys, zipfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOP = ['.gitignore', 'CHANGELOG.md', 'CONTRIBUTING.md', 'COPYING', 'LICENSE', 'LICENSE-Up1.txt', 'LICENSE_VERIFICATION.md',
       'MAINTAINING.md', 'HACKATHON.md', 'NOTICE', 'README.md', 'REUSE.toml', 'SECURITY.md', 'THIRD_PARTY_SOFTWARE.md',
       'TRADEMARKS.md', 'CODE_OF_CONDUCT.md', 'CONTRIBUTOR_GUIDELINES.md', 'CONTRIBUTORS.md', 'VALUES.md', 'AI_POLICY.md',
       'SPDX-HEADERS.md', 'install.py', 'install.sh', 'LICENSES', 'branding', 'client', 'deploy', 'docs', 'docs-site', 'server', 'tests',
       'third_party', 'tools']
# Every root document must be listed above: a new policy or guide is never silently left out of the package.
_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_unlisted = sorted(n for n in os.listdir(_root) if (n.endswith('.md') or n in ('NOTICE', 'LICENSE', 'COPYING')) and n not in TOP)
if _unlisted: sys.exit('tools/package.py: root documents not listed in TOP: ' + ', '.join(_unlisted))

SKIP_DIRS = {'node_modules', '__pycache__', 'dist', 'generated'}
def walk(base_rel):
    out, full = [], os.path.join(ROOT, base_rel)
    if os.path.isfile(full): return [base_rel]
    for base, dirs, names in os.walk(full):
        for _d in dirs:   # a symlinked folder is refused, never silently skipped or followed
            if os.path.islink(os.path.join(base, _d)): sys.exit('refusing symlinked folder: ' + os.path.relpath(os.path.join(base, _d), ROOT))
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS and not (d == 'lib' and 'privacy-pass-lab/vendor/' in os.path.relpath(base, ROOT).replace(os.sep, '/')))
        for n in sorted(names):
            if n.endswith('.tsbuildinfo'): continue
            p = os.path.relpath(os.path.join(base, n), ROOT)
            if os.path.islink(os.path.join(ROOT, p)): sys.exit('refusing symlink: ' + p)
            # Credentials never ship: a key file or a filled-in .env stops the build.
            if n.endswith(('.key', '.pem', '.p12')) or (n.startswith('.env') and n != '.env.example') or n == 'market-data.env':
                sys.exit('refusing credential or environment file: ' + p)
            if n.startswith('.') and n not in ('.gitignore', '.dockerignore', '.env.example'): sys.exit('refusing hidden file: ' + p)
            if n in ('server.conf', 'config.js') or n.startswith('release-checks-'): sys.exit('refusing installation file: ' + p)
            out.append(p)
    return out
def write(dest, items, prefix):
    with zipfile.ZipFile(dest, 'w', zipfile.ZIP_DEFLATED) as z:
        for p, src in items:
            # Reproducible modes: 755 exactly when the file is executable in the source tree (install.sh must run as ./install.sh), else 644.
            info = zipfile.ZipInfo(prefix + p, date_time=(2026, 1, 1, 0, 0, 0)); info.external_attr = (0o755 if os.stat(src).st_mode & 0o111 else 0o644) << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(info, open(src, 'rb').read())
if __name__ == '__main__':
    for _top in sorted(os.listdir(ROOT)):   # no top-level entry may be a link to files elsewhere
        if os.path.islink(os.path.join(ROOT, _top)): sys.exit('refusing symlinked top-level entry: ' + _top)
    version = json.load(open(os.path.join(ROOT, 'server', 'package.json')))['version']
    os.makedirs(os.path.join(ROOT, 'dist'), exist_ok=True)
    src = sorted(f for t in TOP for f in walk(t))
    dest = os.path.join(ROOT, 'dist', 'privacysafe-locker-%s-source.zip' % version)
    write(dest, [(p, os.path.join(ROOT, p)) for p in src], 'privacysafe-locker/'); print(dest, len(src), 'files')
    site = os.path.join(ROOT, 'docs-site', 'dist', 'privacysafe-locker')
    if os.path.isdir(site):
        docs = []
        for base, dirs, names in os.walk(site):
            for _d in dirs:   # a symlinked folder is refused, never silently skipped or followed
                if os.path.islink(os.path.join(base, _d)): sys.exit('refusing symlinked folder: ' + os.path.relpath(os.path.join(base, _d), ROOT))
            dirs.sort()
            for n in sorted(names): docs.append(os.path.relpath(os.path.join(base, n), site))
        dest = os.path.join(ROOT, 'dist', 'privacysafe-locker-%s-docs.zip' % version)
        write(dest, [(p, os.path.join(site, p)) for p in sorted(docs)], 'privacysafe-locker-docs/'); print(dest, len(docs), 'files')
