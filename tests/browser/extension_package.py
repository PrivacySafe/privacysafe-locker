#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# The extension's Chromium store package, exactly as shipped: built from the sibling extension
# repository in a throwaway copy, extracted, and loaded unmodified in Chromium. The service worker
# starts, the popup renders (English and German), and the manifest holds no Firefox-only keys.
# (The Firefox package is checked with Mozilla's addons-linter; see the extension's TESTING notes.)
#   CHROMIUM=... python3 tests/browser/extension_package.py
import json, os, shutil, subprocess, sys, tempfile, zipfile
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
EXT = os.environ.get('LOCKER_EXTENSION_DIR') or os.path.join(ROOT, '..', 'privacysafe-locker-extension')
EXE = os.environ.get('CHROMIUM') or None
o = {}
tmp = tempfile.mkdtemp(); src = os.path.join(tmp, 'src'); shutil.copytree(EXT, src, ignore=shutil.ignore_patterns('dist', 'node_modules'))
subprocess.run([sys.executable, 'tools/package.py'], cwd=src, check=True, capture_output=True)
z = [f for f in os.listdir(os.path.join(src, 'dist')) if f.endswith('-chromium.zip')][0]
unpacked = os.path.join(tmp, 'chromium'); zipfile.ZipFile(os.path.join(src, 'dist', z)).extractall(unpacked)
m = json.load(open(os.path.join(unpacked, 'manifest.json')))
o['manifest_chromium_only'] = 'scripts' not in m['background'] and 'browser_specific_settings' not in m and m['background'].get('service_worker') == 'background.js'
# The Privacy Pass bundle brings the licenses of the code bundled into it, and only then.
pp = ['0BSD.txt', 'Apache-2.0.txt', 'BSD-2-Clause.txt', 'BSD-3-Clause.txt', 'MIT.txt', 'MPL-2.0.txt']
bundled = os.path.exists(os.path.join(unpacked, 'js', 'privacy-pass-bundle.mjs'))
o['licenses_shipped'] = sorted(os.listdir(os.path.join(unpacked, 'LICENSES'))) == sorted(['AGPL-3.0-or-later.txt', 'CC-BY-SA-4.0.txt', 'OFL-1.1.txt'] + (pp if bundled else []))
o['privacy_pass_bundle_shipped'] = bundled
with sync_playwright() as pw:
    for lang in ('en', 'de'):
        c = pw.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=EXE, channel=None if EXE else 'chromium', headless=True, locale=lang,
            args=['--disable-extensions-except=' + unpacked, '--load-extension=' + unpacked, '--lang=' + lang])
        sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker', timeout=15000)
        p = c.new_page(); errors = []; p.on('pageerror', lambda e: errors.append(str(e)[:120]))
        p.goto('chrome-extension://%s/popup.html' % sw.url.split('/')[2]); p.wait_for_selector('#origin', timeout=10000); p.wait_for_timeout(400)
        o['service_worker_' + lang] = sw.url.endswith('/background.js')
        o['popup_renders_' + lang] = p.locator('button').count() > 0 and not errors
        o['popup_language_' + lang] = p.evaluate('document.documentElement.lang').split('-')[0] == lang
        c.close()
shutil.rmtree(tmp, ignore_errors=True)
print(json.dumps(o, indent=1))
