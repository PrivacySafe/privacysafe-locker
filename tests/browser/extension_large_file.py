# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# The browser extension sends a large file (16 MiB and up) in a segmented session, like the
# website (D55); the website opens it byte-identical, and so does the extension, decrypting as it
# downloads (D58). A small local recording proxy in front of
# the Locker sees every request the extension makes (its background requests are not visible to
# the test browser). Uses the same TEST-ONLY extension copy as extension_e2e.py (pre-granted
# http://127.0.0.1 and the local test address accepted); everything else is the shipped code.
# BASE: an open (no access) Locker. EXT_MB (default 24). Synthetic random files only.
import hashlib, http.server, json, os, re, shutil, socketserver, sys, tempfile, threading, time, urllib.request
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
MB = int(os.environ.get('EXT_MB', '24'))
SRC = os.environ.get('LOCKER_EXTENSION_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'privacysafe-locker-extension')
seen = []
class Proxy(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def relay(self):
        n = int(self.headers.get('Content-Length') or 0); body = self.rfile.read(n) if n else None
        seen.append((self.command, urlparse(self.path).path, n))
        h = {k: v for k, v in self.headers.items() if k.lower() not in ('host', 'connection', 'content-length')}
        req = urllib.request.Request(BASE.rstrip('/') + self.path, data=body, headers=h, method=self.command)
        try: r = urllib.request.urlopen(req, timeout=120); status, rh, data = r.status, r.headers, r.read()
        except urllib.error.HTTPError as e: status, rh, data = e.code, e.headers, e.read()
        self.send_response(status)
        for k, v in rh.items():
            if k.lower() not in ('transfer-encoding', 'connection', 'content-length'): self.send_header(k, v)
        self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data)
    do_GET = do_POST = do_DELETE = do_HEAD = relay
class Server(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True
proxy = Server(('127.0.0.1', 0), Proxy); threading.Thread(target=proxy.serve_forever, daemon=True).start()
origin = 'http://127.0.0.1:%d' % proxy.server_address[1]
o = {'errors': []}
tmp = tempfile.mkdtemp(); ext = os.path.join(tmp, 'extension'); shutil.copytree(SRC, ext)
m = json.load(open(os.path.join(ext, 'manifest.json'))); m['host_permissions'] = ['http://127.0.0.1/*']
json.dump(m, open(os.path.join(ext, 'manifest.json'), 'w'))
core = open(os.path.join(ext, 'js', 'core.js')).read()
core = core.replace("if (u.protocol !== 'https:' && !(u.protocol === 'http:' && ONION_RE.test(u.hostname)))", "if (u.protocol !== 'https:' && !(u.protocol === 'http:' && (ONION_RE.test(u.hostname) || u.hostname === '127.0.0.1')))")
assert '127.0.0.1' in core; open(os.path.join(ext, 'js', 'core.js'), 'w').write(core)
src = os.path.join(tmp, 'large.bin')
with open(src, 'wb') as f:
    for _ in range(MB): f.write(os.urandom(1 << 20))
SHA = hashlib.sha256(open(src, 'rb').read()).hexdigest()
with sync_playwright() as pw:
    ctx = pw.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=EXE, channel=None if EXE else 'chromium', headless=True, accept_downloads=True, args=['--disable-extensions-except=' + ext, '--load-extension=' + ext], viewport={'width': 380, 'height': 760})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker', timeout=15000)
    eid = sw.url.split('/')[2]
    p = ctx.new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
    p.goto('chrome-extension://%s/popup.html' % eid); p.fill('#origin', origin); p.click('#connect-form button[type=submit]')
    p.wait_for_selector('#sharing:not(.hidden)', timeout=15000)
    p.set_input_files('#file', src); p.click('#upload-btn')
    link = ''
    for _ in range(4 * (120 + 4 * MB)):
        link = p.input_value('#share-link')
        if '#' in link: break
        p.wait_for_timeout(250)
    o['status_after_upload'] = p.inner_text('#status')[:80]
    o['link_made'] = bool(re.search(r'#n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.\+?[A-Za-z0-9_-]{43}$', link))
    posts = [x for x in seen if x[0] == 'POST']
    segs = [x for x in posts if x[1] == '/up/segment']
    o['segmented'] = any(x[1] == '/up/begin' for x in posts) and any(x[1] == '/up/finish' for x in posts) and not any(x[1] == '/up' for x in posts)
    o['segments'] = len(segs); o['largest_request_mb'] = round(max([x[2] for x in posts] or [0]) / 1048576, 1)
    o['no_request_over_8_mib'] = all(x[2] <= 8 * 1048576 for x in posts)
    if o['link_made']:
        w = ctx.new_page(); w.goto(link.replace(origin, BASE.rstrip('/')))
        w.get_by_role('button', name='Open Locker').click()
        w.wait_for_selector('a[download]', state='attached', timeout=(120 + 4 * MB) * 1000)
        with w.expect_download(timeout=(120 + 4 * MB) * 1000) as d: w.locator('#dlbtn').dispatch_event('click')
        got = os.path.join(tmp, 'got.bin'); d.value.save_as(got)
        o['website_opens_byte_identical'] = hashlib.sha256(open(got, 'rb').read()).hexdigest() == SHA
        # The extension opens the same large Locker itself, decrypting as it downloads.
        p.bring_to_front(); p.click('.task-tab[data-task=open]'); p.fill('#download-link', link); p.click('#download-btn')
        p.wait_for_selector('#download-result:not(.hidden)', timeout=(120 + 4 * MB) * 1000)
        with p.expect_download(timeout=(120 + 4 * MB) * 1000) as d2: p.click('#save')
        got2 = os.path.join(tmp, 'got2.bin'); d2.value.save_as(got2)
        o['extension_opens_byte_identical'] = hashlib.sha256(open(got2, 'rb').read()).hexdigest() == SHA
    ctx.close()
proxy.shutdown(); shutil.rmtree(tmp, ignore_errors=True)
o['no_page_errors'] = not o.pop('errors')
print(json.dumps(o, indent=1))
bad = [k for k, v in o.items() if v is False]
print('all checks passed' if not bad else 'FAILED: ' + ', '.join(bad)); sys.exit(1 if bad else 0)
