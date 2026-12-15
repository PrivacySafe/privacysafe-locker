# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Accessibility (axe-core, WCAG 2.2 AA) on every screen at phone size, plus security and
# privacy checks: no request leaves the site, WebRTC is gone, no cookies, what the
# browser keeps, the response headers, and what the server writes to disk.
# Needs: AXE=/path/to/axe.min.js, CHROMIUM, BASE, DATA (the server's data parent folder,
# for the disk check). Run against a disposable local Locker with access disabled.
import json, os, re, glob
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
AXE = open(os.environ['AXE']).read(); DATA = os.environ.get('DATA')
host = urlparse(BASE).netloc
o = {'axe': {}, 'offsite': [], 'errors': [], 'csp': []}
def watch(p, tag):
    p.on('console', lambda m: (m.type == 'error') and o['errors'].append(tag + ': ' + m.text[:160]))
    p.on('pageerror', lambda e: o['errors'].append(tag + ' pageerror: ' + str(e)[:160]))
    p.on('request', lambda r: (urlparse(r.url).scheme in ('http', 'https', 'ws', 'wss') and urlparse(r.url).netloc != host) and o['offsite'].append(r.url))
    p.add_init_script("document.addEventListener('securitypolicyviolation',e=>{window.__csp=(window.__csp||[]);window.__csp.push(e.violatedDirective+' '+e.blockedURI)})")
def axe(p, name):
    p.wait_for_timeout(350)
    if not p.evaluate('!!window.axe'): p.evaluate(AXE)
    r = p.evaluate("""async () => { const r = await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}, resultTypes: ['violations']});
      return r.violations.map(v => ({id: v.id, impact: v.impact, n: v.nodes.length, target: v.nodes[0].target.join(' '), why: v.nodes[0].failureSummary.slice(0, 160)})) }""")
    o['axe'][name] = r
    o['csp'] += p.evaluate('window.__csp||[]')
def lock(p):
    p.wait_for_selector('text=Ready to encrypt', timeout=15000); p.get_by_role('button', name='Lock it').last.click()
    p.wait_for_selector('.share-link-row .field', timeout=30000); return p.eval_on_selector('.share-link-row .field', 'e => e.dataset.link || e.value')
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE, args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, permissions=['camera', 'microphone'])
    p = ctx.new_page(); watch(p, 'sender')
    resp = p.goto(BASE); o['headers'] = {k: v for k, v in resp.headers.items() if k in ('content-security-policy', 'permissions-policy', 'referrer-policy', 'x-frame-options', 'cross-origin-opener-policy', 'cross-origin-resource-policy', 'x-content-type-options', 'x-dns-prefetch-control', 'origin-agent-cluster')}
    p.wait_for_selector('#hometiles'); axe(p, 'home')
    o['webrtc'] = p.evaluate("[typeof RTCPeerConnection, typeof webkitRTCPeerConnection, typeof RTCDataChannel]")
    p.click('#tilememo'); axe(p, 'memo')
    (p.is_visible('#takevoice') or p.click('#hometoolsbtn')); p.click('#takevoice'); p.wait_for_selector('.rec-stop:visible'); axe(p, 'voice'); p.get_by_role('button', name='Cancel').click()
    (p.is_visible('#takevideo') or p.click('#hometoolsbtn')); p.click('#takevideo'); p.wait_for_selector('.camera-buttons .btn.primary:visible'); axe(p, 'video'); p.get_by_role('button', name='Cancel').click()
    p.click('#takephoto'); p.wait_for_selector('.camera-buttons .btn.primary:not([disabled])'); axe(p, 'viewfinder'); p.get_by_role('button', name='Cancel').click()
    p.goto(BASE + '#secret'); p.wait_for_timeout(500); axe(p, 'secrets')
    p.goto(BASE + '#contact'); p.wait_for_selector('#contactview'); axe(p, 'contact editor')
    p.click('.contact-plus'); p.wait_for_selector('.svc-grid'); axe(p, 'service picker'); p.keyboard.press('Escape')
    p.click('.contact-photo-edit'); p.wait_for_selector('.action-list'); axe(p, 'photo menu'); p.keyboard.press('Escape')
    p.fill('#contact-name', 'Alex Rivera'); p.fill('.contact-edit-row:nth-child(2) input', 'alex@example.org')
    p.click('.contact-form-actions >> text=Preview'); p.wait_for_selector('#contact-preview .contact-card')
    p.click('#contact-preview .contact-tools >> text=QR code'); axe(p, 'contact preview with QR')
    p.click('#contact-preview .contact-tools >> text=Export'); p.wait_for_selector('.export-option'); axe(p, 'export sheet'); p.keyboard.press('Escape')
    p.click('.contact-form-actions .btn.primary'); link = lock(p); axe(p, 'contact owner view')
    r = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); watch(r, 'recipient')
    r.goto(link); axe(r, 'open screen'); r.get_by_role('button', name='Open Locker').click(); r.wait_for_selector('.contact-card'); axe(r, 'contact recipient')
    # After opening: the key is gone from the address bar and the tab title names nothing private.
    o['after_open'] = r.evaluate("({hash: location.hash, title: document.title})")
    p.goto(BASE); p.wait_for_selector('#hometiles')
    p.evaluate('''()=>{const c=document.createElement('canvas');c.width=400;c.height=300;const g=c.getContext('2d');g.fillStyle='#39c';g.fillRect(0,0,400,300);
      c.toBlob(b=>{b.name='Photo.png';lockerApp.home.doupload(b)},'image/png')}''')
    p.wait_for_selector('.lock-photo img'); axe(p, 'lock step with photo')
    p.click('.lock-photo-actions .btn'); p.wait_for_selector('.editor-ov'); axe(p, 'photo editor')
    p.click('.editor-tab >> text=Adjust'); axe(p, 'photo editor adjust'); p.click('.editor-top .btn.primary')
    p.wait_for_selector('.lock-edit-note:not(:empty)'); link2 = lock(p)
    # Passphrase screens
    p.goto(BASE); p.wait_for_selector('#hometiles'); p.click('#tilememo'); p.fill('#quickmemo', 'pass audit'); p.click('#quicklock')
    p.wait_for_selector('#lock-options', state='attached'); p.click('.lock-summary-row .btn'); p.check('#lock-pass'); axe(p, 'lock step: passphrase')
    p.check('#lock-pass-only'); axe(p, 'lock step: passphrase only'); p.check('#lock-pass-both')
    link4 = lock(p); (p.is_visible('.share-split > summary') or p.click('.share-ways > summary')); p.click('.share-split > summary'); axe(p, 'done screen: passphrase card and key separately')
    nokey = p.locator('.share-split .share-link').nth(0).locator('.field').input_value()
    u = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); watch(u, 'pass-recipient')
    u.goto(link4); u.get_by_role('button', name='Open Locker').click(); u.wait_for_selector('#unlock-pass', timeout=20000); axe(u, 'unlock prompt')
    u.goto(nokey); u.wait_for_selector('#locker-key', timeout=20000); axe(u, 'key prompt')
    o['csp'] += u.evaluate('window.__csp||[]')
    p.evaluate('''()=>{const b=new Blob([new Uint8Array([0x4D,0x5A,0x90,0,3,0])],{type:'application/octet-stream'});b.name='setup.exe';lockerApp.home.doupload(b)}''') if False else None
    q = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); watch(q, 'recipient2'); q.goto(link2); q.get_by_role('button', name='Open Locker').click()
    q.wait_for_selector('#downloaded_filename:visible'); axe(q, 'recipient photo')
    # Hostile links: nothing runs, nothing is fetched elsewhere, and the page says it can't open.
    h = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); watch(h, 'hostile-link'); fired = []
    h.on('dialog', lambda d: (fired.append(d.message), d.dismiss()))
    o['hostile_links'] = {}
    for frag in ['<img src=x onerror=alert(1)>', 'javascript:alert(1)', '%3Cscript%3Ealert(1)%3C/script%3E', 'A' * 5000, 'A' * 42 + '!', '../../server.conf',
                 'A' * 43 + '&<svg onload=alert(1)>', '"><iframe src=javascript:alert(1)>', '\u202Egpj.exe', 'noref<script>alert(1)</script>',
                 '~' + 'A' * 43, '~' + 'A' * 44 + '<b>', '@' + 'A' * 21, '@' + 'A' * 22 + '"><svg onload=alert(1)>', '@<img src=x onerror=alert(1)>']:
        label = '%d chars: %s' % (len(frag), frag[:24])
        h.goto(BASE + '#' + frag); h.wait_for_timeout(500)
        o['hostile_links'][label] = h.evaluate("(document.querySelector('#downloadprogress')||{}).textContent || document.querySelector('main').innerText.slice(0,60)")[:70]
    o['hostile_dialogs'] = fired; o['csp'] += h.evaluate('window.__csp||[]')
    o['cookies'] = ctx.cookies() + r.context.cookies()
    o['localStorage'] = p.evaluate('Object.keys(localStorage).map(k=>k.replace(/[A-Za-z0-9_-]{22}$/, "<id>"))')
    o['sessionStorage'] = p.evaluate('Object.keys(sessionStorage)')
    o['recipient_storage'] = r.evaluate('[Object.keys(localStorage), Object.keys(sessionStorage)]')
    b.close()
if DATA:
    found = []
    for f in glob.glob(DATA + '/**/*', recursive=True):
        if not os.path.isfile(f) or f.endswith(('.conf', '.log', '/log')) or '/run/' in f: continue
        data = open(f, 'rb').read()
        for needle in [b'127.0.0.1', b'Mozilla', b'HeadlessChrome', b'Alex Rivera', b'alex@example.org', b'Photo.png', b'PNG']:
            if needle in data and not (needle == b'PNG' and len(data) > 1000): found.append((f.replace(DATA, ''), needle.decode()))
    o['disk_leaks'] = found
    o['disk_files'] = sorted(set(os.path.relpath(os.path.dirname(f), DATA) for f in glob.glob(DATA + '/**/*', recursive=True) if os.path.isfile(f)))
print(json.dumps(o, indent=1, ensure_ascii=False))
