# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# The browser extension end to end against a real Locker, both directions:
#   extension sends a memo, the website opens it; the website sends one, the extension
#   opens it. Uses a temporary TEST-ONLY copy of the extension that differs in exactly two
#   ways, so no person has to approve a site permission: the manifest pre-grants
#   http://127.0.0.1, and the address check accepts that local test address. Everything
#   else (popup, background engine, encryption worker) is the shipped code.
import json, os, re, shutil, tempfile
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
SRC = os.environ.get('LOCKER_EXTENSION_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'privacysafe-locker-extension')   # the extension repository (sibling or LOCKER_EXTENSION_DIR)
o = {'errors': []}
tmp = tempfile.mkdtemp(); ext = os.path.join(tmp, 'extension'); shutil.copytree(SRC, ext)
m = json.load(open(os.path.join(ext, 'manifest.json'))); m['host_permissions'] = ['http://127.0.0.1/*']
json.dump(m, open(os.path.join(ext, 'manifest.json'), 'w'))
core = open(os.path.join(ext, 'js', 'core.js')).read()
core = core.replace("if (u.protocol !== 'https:' && !(u.protocol === 'http:' && ONION_RE.test(u.hostname)))", "if (u.protocol !== 'https:' && !(u.protocol === 'http:' && (ONION_RE.test(u.hostname) || u.hostname === '127.0.0.1')))")
assert '127.0.0.1' in core; open(os.path.join(ext, 'js', 'core.js'), 'w').write(core)
origin = BASE.rstrip('/'); MEMO = 'extension memo ' + os.urandom(5).hex(); WEB = 'website memo ' + os.urandom(5).hex()
with sync_playwright() as pw:
    ctx = pw.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=EXE, channel=None if EXE else 'chromium', headless=True, args=['--disable-extensions-except=' + ext, '--load-extension=' + ext], viewport={'width': 380, 'height': 760})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker', timeout=15000)
    eid = sw.url.split('/')[2]
    p = ctx.new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
    p.goto('chrome-extension://%s/popup.html' % eid); p.fill('#origin', origin); p.click('#connect-form button[type=submit]')
    p.wait_for_selector('#sharing:not(.hidden)', timeout=15000); o['connected'] = True
    # 1. Extension sends; the website opens it
    p.fill('#memo', MEMO); p.click('#upload-btn')
    # (The extension's CSP forbids eval, so poll the field instead of wait_for_function.)
    link = ''
    for _ in range(120):
        link = p.input_value('#share-link')
        if '#' in link: break
        p.wait_for_timeout(250)
    o['status_after_upload'] = p.inner_text('#status')[:80]
    o['link_has_key_in_fragment'] = bool(re.search(r'#n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.\+?[A-Za-z0-9_-]{43}$', link)) and '?' not in link.split('#')[0].replace('?s=', '')
    w = ctx.new_page(); w.goto(link)
    if w.is_visible('text=Open Locker'): w.get_by_role('button', name='Open Locker').click()
    w.wait_for_selector('main >> text=' + MEMO[:18], timeout=30000); o['website_opens_extension_locker'] = True
    # 2. The website sends; the extension opens it
    w.goto(BASE); w.wait_for_selector('#hometiles'); w.click('#tilememo'); w.fill('#quickmemo', WEB); w.click('#quicklock')
    w.wait_for_selector('#lock-options', state='attached'); w.locator('.view-lock .btn.primary').last.click()
    w.wait_for_selector('.share-link-row .field', timeout=30000); weblink = w.locator('.share-link-row .field').first.get_attribute('data-link')
    p.click('.task-tab[data-task=open]'); p.fill('#download-link', weblink); p.click('#download-btn')
    p.wait_for_selector('#download-result:not(.hidden)', timeout=30000)
    with p.expect_download() as d: p.click('#save')
    got = open(d.value.path(), encoding='utf-8', errors='replace').read()
    o['extension_opens_website_locker'] = WEB in got
    o['popup_never_shows_key_in_status'] = weblink.split('#')[1] not in p.inner_text('#status')
    ctx.close()
shutil.rmtree(tmp, ignore_errors=True)
print(json.dumps(o, indent=1))
