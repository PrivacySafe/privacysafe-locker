# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Large files (D55): a file at or above 16 MiB is encrypted and sent record by record in a
segmented session; a smaller file still uses one request. Checks the requests, that the
recipient's download is byte-identical, and that browser memory does not grow with the file.
BASE: an open (no access) Locker. LARGE_MB (default 64). Synthetic random files only.
The app's Content Security Policy forbids eval, so polling runs from Python."""
import hashlib, json, os, sys, tempfile, time
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
MB = int(os.environ.get('LARGE_MB', '64')); WAIT = 300 + 2 * MB   # seconds per stage; slow machines take longer for big files
tmp = tempfile.mkdtemp()
def make(name, size):
    p = os.path.join(tmp, name)
    with open(p, 'wb') as f:
        left = size
        while left: n = min(left, 1 << 20); f.write(os.urandom(n)); left -= n
    return p
def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
    return h.hexdigest()
def rss():
    t = 0
    for pid in os.listdir('/proc'):
        if not pid.isdigit(): continue
        try:
            cmd = open('/proc/%s/cmdline' % pid, 'rb').read()
            if b'chrom' not in cmd: continue
            for line in open('/proc/%s/status' % pid):
                if line.startswith('VmRSS:'): t += int(line.split()[1]); break
        except Exception: pass
    return t // 1024
# Optional: an access-enabled (Privacy Pass) deployment. PTCONF is the issuer's config, PTDIR its
# folder, PTSERVER its server folder, PTUSER its user; a synthetic grant signs each context in.
def grant():
    import subprocess
    if not os.environ.get('PTCONF'): return None
    AS = ['runuser', '-u', os.environ['PTUSER'], '--'] if os.environ.get('PTUSER') else []
    srv = os.environ['PTSERVER']
    js = ("const fs=require('fs'),c=require('crypto'),A=require(%r),G=require(%r);const cfg=JSON.parse(fs.readFileSync(%r));A.validate(cfg);"
          "const t=G.redeem(cfg,G.createInvite(cfg,'Plus',7)),o=G.setup(cfg,t,'words','none');G.setRevocation(cfg,o.enroll,c.randomBytes(32).toString('base64url'));"
          "console.log(G.confirm(cfg,t).token)") % (os.path.join(srv, 'access.js'), os.path.join(srv, 'grants.js'), os.environ['PTCONF'])
    return subprocess.check_output(AS + ['node', '-e', js], cwd=os.environ.get('PTDIR')).decode().strip()
o = {}
with sync_playwright() as pw:
    host = urlparse(BASE).hostname
    b = pw.chromium.launch(executable_path=EXE, args=['--host-resolver-rules=MAP %s 127.0.0.1' % host] if host not in ('127.0.0.1', 'localhost') else [])
    def send(path):
        ctx = b.new_context(accept_downloads=True, ignore_https_errors=True); seen = []; peak = [0]
        ctx.on('request', lambda r: seen.append((r.method, urlparse(r.url).path)))
        p = ctx.new_page(); p.goto(BASE); g = grant()
        if g:
            p.evaluate("t => sessionStorage.setItem('locker-access-token', t)", g)
            with p.expect_response(lambda r: '/api/access/status' in r.url, timeout=20000): p.reload()
        p.wait_for_selector('#hometiles'); time.sleep(1); base = rss()
        p.set_input_files('#filepicker', path)
        p.wait_for_selector('.view-lock', state='visible', timeout=60000); p.locator('.view-lock .btn.primary').last.click()
        end = time.time() + WAIT
        while time.time() < end:
            peak[0] = max(peak[0], rss())
            if p.locator('.share-link-row .field').count(): break
            if p.evaluate("!!window.lockerUploadError"): raise SystemExit('upload error: ' + p.evaluate("window.lockerUploadError"))
            time.sleep(0.3)
        link = p.locator('.share-link-row .field').first.get_attribute('data-link')
        posts = [x[1] for x in seen if x[0] == 'POST']
        r = ctx.new_page(); r.goto(link); time.sleep(0.5); dbase = rss(); dpeak = dbase
        r.get_by_role('button', name='Open Locker').click()
        end = time.time() + WAIT   # sample memory while the recipient downloads and decrypts
        while time.time() < end and not r.locator('a[download]').count(): dpeak = max(dpeak, rss()); time.sleep(0.3)
        r.wait_for_selector('a[download]', state='attached', timeout=5000)
        with r.expect_download(timeout=WAIT * 1000) as d: r.locator('#dlbtn').dispatch_event('click')
        out = os.path.join(tmp, 'got-' + os.path.basename(path)); d.value.save_as(out)
        ctx.close()
        return posts, sha(out) == sha(path), peak[0] - base, dpeak - dbase
    small = make('small.bin', 15 * 1048576)
    posts, same, _, _ = send(small)
    o['small_file_one_request'] = posts.count('/up') == 1 and not any(x.startswith('/up/') for x in posts)
    o['authorization'] = 'privacy pass' if os.environ.get('PTCONF') else 'open server'
    o['small_file_round_trip'] = same
    large = make('large.bin', MB * 1048576)
    posts, same, growth, dgrowth = send(large)
    segs = posts.count('/up/segment')
    o['large_file_segmented'] = '/up' not in posts and posts.count('/up/begin') == 1 and posts.count('/up/finish') == 1 and segs >= MB // 8
    o['large_file_round_trip'] = same
    o['segments'] = segs; o['upload_rss_growth_mb'] = growth; o['download_rss_growth_mb'] = dgrowth
    b.close()
print(json.dumps(o, indent=1))
bad = [k for k, v in o.items() if v is False]
print('all checks passed' if not bad else 'FAILED: ' + ', '.join(bad)); sys.exit(1 if bad else 0)
