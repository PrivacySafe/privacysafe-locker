# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# The browser extension against a Locker with access on (Privacy Pass, D53): the extension
# obtains one blind token from the issuer and spends it on the upload service, which never
# sees the access token. Checks the requests the extension makes, that the upload request
# carries no access credential, and that the website opens the Locker.
# BASE: the https address of the deployment (served by its web server, issuer and upload
# roles split). PTCONF, PTDIR, PTSERVER, PTUSER: as in private_token_e2e.py; a synthetic
# grant signs the extension in. Uses a TEST-ONLY copy of the extension whose manifest
# pre-grants BASE, so no person has to approve a site permission; the code is the shipped code.
# ROUTE_LOG (optional): a file where the test's web server records, per request, the path,
# the role it went to and the authorization scheme (never a value). The extension's own
# requests come from its service worker, which the browser does not report to the test, so
# the request checks read this log when it is given.
# EXT_MB (default 24; 0 skips): a large file is then sent too, in a segmented session (D55) that
# spends one token at /up/begin; the website opens it byte-identical.
import hashlib, json, os, re, shutil, subprocess, sys, tempfile
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
BASE = os.environ['BASE']; EXE = os.environ.get('CHROMIUM') or None
SRC = os.environ.get('LOCKER_EXTENSION_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'privacysafe-locker-extension')
host = urlparse(BASE).hostname; origin = BASE.rstrip('/')
def grant():
    AS = ['runuser', '-u', os.environ['PTUSER'], '--'] if os.environ.get('PTUSER') else []
    srv = os.environ['PTSERVER']
    js = ("const fs=require('fs'),c=require('crypto'),A=require(%r),G=require(%r);const cfg=JSON.parse(fs.readFileSync(%r));A.validate(cfg);"
          "const t=G.redeem(cfg,G.createInvite(cfg,'Plus',7)),o=G.setup(cfg,t,'words','none');G.setRevocation(cfg,o.enroll,c.randomBytes(32).toString('base64url'));"
          "console.log(G.confirm(cfg,t).token)") % (os.path.join(srv, 'access.js'), os.path.join(srv, 'grants.js'), os.environ['PTCONF'])
    return subprocess.check_output(AS + ['node', '-e', js], cwd=os.environ.get('PTDIR')).decode().strip()
o = {'errors': []}
tmp = tempfile.mkdtemp(); ext = os.path.join(tmp, 'extension'); shutil.copytree(SRC, ext)
m = json.load(open(os.path.join(ext, 'manifest.json'))); m['host_permissions'] = [origin + '/*']
json.dump(m, open(os.path.join(ext, 'manifest.json'), 'w'))
LOG = os.environ.get('ROUTE_LOG'); start = os.path.getsize(LOG) if LOG and os.path.exists(LOG) else 0
MEMO = 'private token extension memo ' + os.urandom(5).hex(); token = grant()
with sync_playwright() as pw:
    args = ['--disable-extensions-except=' + ext, '--load-extension=' + ext, '--ignore-certificate-errors']
    if host not in ('127.0.0.1', 'localhost'): args.append('--host-resolver-rules=MAP %s 127.0.0.1' % host)
    ctx = pw.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=EXE, channel=None if EXE else 'chromium', headless=True, args=args, viewport={'width': 380, 'height': 760}, ignore_https_errors=True)
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker', timeout=15000)
    eid = sw.url.split('/')[2]
    seen = []
    def on_req(r):
        u = urlparse(r.url)
        if u.hostname == host: seen.append({'m': r.method, 'p': u.path, 'h': {k.lower(): v for k, v in r.headers.items()}})
    ctx.on('request', on_req)
    # The service worker's own requests: record them from inside the worker is not possible
    # without changing code, so the upload request is also checked on the server side below.
    sw.evaluate("t => chrome.storage.session.set({'locker-access': {origin: %s, token: t}})" % json.dumps(origin), token)
    p = ctx.new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
    p.goto('chrome-extension://%s/popup.html' % eid); p.fill('#origin', origin); p.click('#connect-form button[type=submit]')
    p.wait_for_selector('#sharing:not(.hidden)', timeout=20000); o['connected_signed_in'] = True
    p.fill('#memo', MEMO); p.click('#upload-btn')
    link = ''
    for _ in range(240):
        link = p.input_value('#share-link')
        if '#' in link: break
        p.wait_for_timeout(250)
    o['status_after_upload'] = p.inner_text('#status')[:80]
    # The full link, or the compact short link (the secret alone after #) when the server offers short links.
    o['link_has_key_in_fragment'] = bool(re.search(r'#(n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.)?\+?[A-Za-z0-9_-]{43}$', link))
    w = ctx.new_page(); w.goto(link)
    if w.is_visible('text=Open Locker'): w.get_by_role('button', name='Open Locker').click()
    w.wait_for_selector('main >> text=' + MEMO[:24], timeout=30000); o['website_opens_extension_locker'] = True
    MB = int(os.environ.get('EXT_MB', '24'))
    if MB:
        big = os.path.join(tmp, 'large.bin')
        with open(big, 'wb') as f:
            for _ in range(MB): f.write(os.urandom(1 << 20))
        SHA = hashlib.sha256(open(big, 'rb').read()).hexdigest()
        mid = os.path.getsize(LOG) if LOG and os.path.exists(LOG) else 0
        p.bring_to_front(); p.click('#new-upload') if p.is_visible('#new-upload') else None
        p.set_input_files('#file', big); p.click('#upload-btn')
        biglink = ''
        for _ in range(4 * (120 + 4 * MB)):
            biglink = p.input_value('#share-link')
            if '#' in biglink and biglink != link: break
            p.wait_for_timeout(250)
        o['large_link_made'] = biglink != link and '#' in biglink
        if not o['large_link_made']: o['large_status'] = p.inner_text('#status')[:160]
        if o['large_link_made']:
            w = ctx.new_page(); w.goto(biglink); w.get_by_role('button', name='Open Locker').click()
            w.wait_for_selector('a[download]', state='attached', timeout=(120 + 4 * MB) * 1000)
            with w.expect_download(timeout=(120 + 4 * MB) * 1000) as d: w.locator('#dlbtn').dispatch_event('click')
            got = os.path.join(tmp, 'got.bin'); d.value.save_as(got)
            o['large_website_opens_byte_identical'] = hashlib.sha256(open(got, 'rb').read()).hexdigest() == SHA
        if LOG:
            with open(LOG) as f: f.seek(mid); big_log = [json.loads(l) for l in f if l.strip()]
            bp = [x for x in big_log if x['m'] == 'POST']
            begins = [x for x in bp if x['p'] == '/up/begin']
            o['large_segmented_one_token'] = len(begins) == 1 and begins[0]['scheme'] == 'PrivateToken' and any(x['p'] == '/up/segment' for x in bp) and not any(x['p'] == '/up' for x in bp)
            o['large_upload_carries_no_access_credential'] = all(not x['access'] and not x['cookie'] for x in bp if x['p'].startswith('/up'))
            o['large_token_from_issuer'] = sum(1 for x in bp if x['role'] == 'issuer' and x['p'] == '/api/access/upload-token') >= 1
    ctx.close()
shutil.rmtree(tmp, ignore_errors=True)
if LOG:
    with open(LOG) as f: f.seek(start); log = [json.loads(l) for l in f if l.strip()]
    log = log[:next((i for i, x in enumerate(log) if x['p'] == '/up/begin'), len(log))]   # the memo's requests (a large file follows)
    posts = [x for x in log if x['m'] == 'POST']
    o['requests_seen'] = sorted(set('%s %s' % (x['role'], x['p']) for x in posts))
    ups = [x for x in posts if x['p'] == '/up']
    o['one_upload'] = len(ups) == 1
    o['token_issued_by_issuer'] = any(x['role'] == 'issuer' and x['p'] == '/api/access/upload-token' for x in posts)
    o['upload_uses_private_token'] = bool(ups) and all(x['scheme'] == 'PrivateToken' for x in ups)
    o['upload_carries_no_access_credential'] = bool(ups) and all(not x['access'] and not x['cookie'] for x in ups)
    o['upload_role_sees_no_access_request'] = not any(x['role'] == 'upload' and x['access'] for x in log)
o['no_page_errors'] = not o['errors']
print(json.dumps(o, indent=1))
bad = [k for k, v in o.items() if v is False]
print('all checks passed' if not bad else 'FAILED: ' + ', '.join(bad)); sys.exit(1 if bad else 0)
