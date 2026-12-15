# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Local Transfer end to end: the sender's codes are recorded as they're shown, then fed to
# the receiver through a stand-in QR reader (Chromium on GNU/Linux has none) in shuffled
# order, with the fake camera. Checks: codes carry no words and no plain text, wrong words
# fail, the right words give back the exact file, the camera stops when all codes are in,
# browsers without a reader say so, and axe finds no violations.
import json, os, random
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
AXE = open(os.environ['AXE']).read() if os.environ.get('AXE') else None
o = {'errors': [], 'axe': {}}
def axe(p, name):
    if not AXE: return
    if not p.evaluate('!!window.axe'): p.evaluate(AXE)
    o['axe'][name] = p.evaluate("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v => v.id + ': ' + v.nodes[0].target.join(' '))")
SECRET = 'meet at the north gate at noon ' * 60
def receive_codes(page):
    # Camera codes and Nearby are two labeled choices. Where Nearby is usable it starts selected,
    # so pick camera codes explicitly, then Receive.
    page.wait_for_selector('#lt-codes'); page.wait_for_timeout(300); page.check('#lt-codes')
    page.click('.lt-choose .btn.ghost')

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE, args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
    s = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); s.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
    s.add_init_script("window.__frames = new Set(); document.addEventListener('DOMContentLoaded', () => { const f = window.lockerQRCodeSVG; window.lockerQRCodeSVG = function (v, opts) { if (/^PSL(?:T[12]|K2):/.test(v)) window.__frames.add(v); return f(v, opts) } })")
    s.goto(BASE + '#local'); s.wait_for_selector('#localview'); axe(s, 'local transfer')
    s.click('.lt-choose .btn.primary'); s.fill('#lt-text', SECRET); axe(s, 'send form'); s.click('.lt-body .btn.ghost')
    s.wait_for_selector('.lt-qr svg', timeout=20000)
    o['words_hidden'] = s.evaluate("document.querySelector('.lt-words').hidden")
    words = s.evaluate("document.querySelector('.lt-words').textContent"); o['four_words'] = len(words.split()) == 4; axe(s, 'sending')
    s.wait_for_timeout(4000)
    frames = s.evaluate("[...window.__frames]"); total = int(frames[0].split(':')[2].split('/')[1])
    while len(frames) < total: s.wait_for_timeout(1000); frames = s.evaluate("[...window.__frames]")
    o['frames'] = len(frames)
    o['no_words_or_text_in_codes'] = not any(w in f for f in frames for w in words.split()) and not any('north gate' in f for f in frames)
    random.shuffle(frames)
    r = b.new_context(viewport={'width': 390, 'height': 844}, permissions=['camera']).new_page(); r.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
    r.add_init_script("window.__codes = %s; let at = 0; window.BarcodeDetector = class { constructor() {} detect() { const c = window.__codes[at++ %% window.__codes.length]; return Promise.resolve([{rawValue: c}]); } };" % json.dumps(frames))
    r.goto(BASE + '#local'); r.wait_for_selector('#localview'); receive_codes(r); r.click('.lt-body .btn.primary')
    r.wait_for_selector('#lt-words-in', timeout=30000)
    o['camera_stopped'] = r.evaluate("!document.querySelector('.lt-video') || !document.querySelector('.lt-video').srcObject || document.querySelector('.lt-video').srcObject.getTracks().every(t => t.readyState === 'ended')")
    axe(r, 'enter words')
    r.fill('#lt-words-in', 'wrong words entirely here'); r.click('.lt-body .btn.primary'); r.wait_for_selector('.lt-body [role=status]:has-text("open these encrypted codes")', timeout=20000); o['wrong_words_refused'] = True
    r.fill('#lt-words-in', words.upper()); r.click('.lt-body .btn.primary'); r.wait_for_selector('.lt-body a[download]', timeout=20000)
    with r.expect_download() as d: r.click('.lt-body a[download]')
    got = open(d.value.path(), 'rb').read(); o['file_exact'] = got == SECRET.encode()
    if not o['file_exact']: o['diff'] = [len(got), len(SECRET.encode()), got[:40].hex(), SECRET.encode()[:20].hex()]
    # Enhanced mode: ciphertext frames and private key are separate.
    s.reload();s.wait_for_selector('#localview');s.click('.lt-choose .btn.primary')
    s.fill('#lt-text','enhanced optical test');s.check('#lt-enhanced');s.click('.lt-body .btn.ghost')
    s.wait_for_function("[...window.__frames].some(x=>x.startsWith('PSLT2:'))")
    payload=s.evaluate("[...window.__frames].filter(x=>x.startsWith('PSLT2:'))")
    assert not s.evaluate("[...window.__frames].some(x=>x.startsWith('PSLK2:'))")
    s.get_by_role('button',name='Show private key QR').click();s.wait_for_function("[...window.__frames].some(x=>x.startsWith('PSLK2:'))")
    private_key=s.evaluate("[...window.__frames].find(x=>x.startsWith('PSLK2:'))")
    assert not any(private_key.split(':')[-1] in frame for frame in payload)
    rr=b.new_context(permissions=['camera'],accept_downloads=True,viewport={'width':390,'height':844}).new_page()
    rr.add_init_script("window.__incoming=[];window.BarcodeDetector=class{async detect(){return window.__incoming.splice(0).map(rawValue=>({rawValue}))}}")
    rr.goto(BASE+'#local');rr.wait_for_selector('#localview');receive_codes(rr);rr.click('.lt-body .btn.primary')
    rr.evaluate('x=>window.__incoming.push(...x)',payload)
    rr.get_by_text('All encrypted codes received. Ask the sender',exact=False).wait_for(timeout=30000)
    rr.click('.lt-body .btn.primary');rr.evaluate('x=>window.__incoming.push(x)',private_key)
    rr.wait_for_selector('.lt-body a[download]',timeout=30000)
    with rr.expect_download() as d:rr.click('.lt-body a[download]')
    o['enhanced_optical_exact']=open(d.value.path(),'rb').read()==b'enhanced optical test'
    n = b.new_context().new_page(); n.add_init_script("delete window.BarcodeDetector"); n.goto(BASE + '#local'); n.wait_for_selector('#localview'); n.click('.lt-choose .btn.ghost')
    o['no_reader_explained'] = 'Chrome on Android' in n.inner_text('.lt-body')
    b.close()
print(json.dumps(o, indent=1))
