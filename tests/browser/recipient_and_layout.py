# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Checks carried over from the retired email-era JavaScript suites (limits, privacy, viewers,
# languages, mobile), on the current interface and an open test server:
# - nothing downloads before the recipient chooses Open; the key leaves the address bar once opened
# - a two-open limit lets exactly two recipients open, then the Locker is gone; no cookies
# - a custom expiry date in another time zone is accepted and summarized
# - viewers: PDF never embedded (download with explanation); GIF held still under reduced motion until Play,
#   with zoom and rotate; an unsupported image format gets a download explanation
# - right-to-left languages set the page direction; the chosen language is remembered
# - landscape phone, tablet and 200% text: no sideways scrolling
# - footer Privacy & Terms and Report Abuse follow the server's own settings
# - at 320 px in German, no button or field is clipped by its container or squeezed below 120 px
# Run: BASE=http://127.0.0.1:8090/ CHROMIUM=/path/to/chrome python3 tests/browser/recipient_and_layout.py
import base64, io, json, os
from playwright.sync_api import sync_playwright
from PIL import Image
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
o = {'errors': []}
def b64(data): return base64.b64encode(data).decode()
PDF = b'%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n'
frames = [Image.new('RGB', (40, 40), c) for c in ('red', 'blue')]; g = io.BytesIO()
frames[0].save(g, format='GIF', save_all=True, append_images=frames[1:], duration=200, loop=0); GIF = g.getvalue()
def upload(p, data, name, mime, setup=None):
    p.goto(BASE); p.wait_for_selector('#hometiles')
    p.evaluate('([d,n,m]) => { const b = new Blob([Uint8Array.from(atob(d), c => c.charCodeAt(0))], {type: m}); b.name = n; lockerApp.home.doupload(b); }', [b64(data), name, mime])
    p.wait_for_selector('text=Ready to encrypt')
    if setup: setup(p)
    p.get_by_role('button', name='Lock it').last.click()
    try: p.get_by_role('button', name='Send original').click(timeout=2000)
    except Exception: pass
    p.wait_for_selector('.share-link-row .field', timeout=30000)
    return p.eval_on_selector('.share-link-row .field', 'e => e.dataset.link || e.value')
def options(p):
    if p.get_attribute('#lock-options', 'hidden') is not None: p.click('.lock-summary-row .btn')
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    s = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); s.on('pageerror', lambda e: o['errors'].append('sender: ' + str(e)[:150]))
    # Two opens, then gone; nothing fetched before Open; key leaves the address bar.
    def two(p): options(p); p.select_option('#lock-quick-views', '2') if p.locator('#lock-quick-views').count() else None
    link = upload(s, b'two opens', 'two.txt', 'text/plain', two)
    opened = []
    for i in range(3):
        c = b.new_context(); r = c.new_page(); fetched = []
        r.on('request', lambda q, f=fetched: f.append(q.url) if '/store/' in q.url else None)
        r.goto(link); r.wait_for_timeout(1200)
        if i == 0: o['nothing_downloaded_before_open'] = fetched == []
        if r.get_by_role('button', name='Open Locker').count(): r.get_by_role('button', name='Open Locker').click(); r.wait_for_timeout(2500)
        if i == 0: o['key_left_address_bar_after_open'] = len(r.evaluate('location.hash')) < 10   # removed once the Locker is opened
        opened.append('two opens' in r.inner_text('main') or r.locator('#downloaded_filename:visible').count() > 0)
        o.setdefault('cookies', []).extend(x['name'] for x in c.cookies()); c.close()
    o['two_opens_then_gone'] = opened == [True, True, False]
    # Custom expiry in another time zone.
    def custom(p):
        options(p); p.select_option('#lock-expiry', 'custom')
        p.fill('#lock-date', p.eval_on_selector('#lock-date', 'e => e.max')); p.fill('#lock-time', '09:30')
        zones = p.eval_on_selector('#lock-zone', 'e => [...e.options].map(x => x.value)')
        p.select_option('#lock-zone', 'Asia/Tokyo' if 'Asia/Tokyo' in zones else zones[-1])
        o['custom_summary'] = p.inner_text('#lock-summary')[:80]
    upload(s, b'custom date', 'date.txt', 'text/plain', custom); o['custom_date_locked'] = True
    # Viewers, as a recipient with reduced motion.
    r = b.new_context(viewport={'width': 1280, 'height': 900}, reduced_motion='reduce').new_page(); r.on('pageerror', lambda e: o['errors'].append('recipient: ' + str(e)[:150]))
    def open_as_recipient(link):
        r.goto(link); r.get_by_role('button', name='Open Locker').click(); r.wait_for_selector('#downloaded_filename:visible', timeout=30000); r.wait_for_timeout(1200)
    open_as_recipient(upload(s, PDF, 'hello.pdf', 'application/pdf'))
    # PDFs can carry active content: never embedded; the recipient gets a download and an explanation.
    o['pdf_not_embedded'] = r.locator('iframe, object, embed').count() == 0   # nothing embedded anywhere on the page
    o['pdf_download_explained'] = r.locator('.downloadexplain').count() > 0 and r.locator('#dlbtn:visible').count() > 0
    open_as_recipient(upload(s, GIF, 'anim.gif', 'image/gif'))
    o['gif_still_under_reduced_motion'] = r.evaluate("(() => { const i = document.querySelector('#previewimg img'); return !!i && !i.src.startsWith('blob:') })()")
    if r.get_by_text('Play animation').count():
        r.get_by_text('Play animation').click(); r.wait_for_timeout(300)
        o['gif_plays_on_request'] = r.evaluate("document.querySelector('#previewimg img').src.startsWith('blob:')")
    else: o['gif_plays_on_request'] = False
    o['zoom_and_rotate_offered'] = r.locator('.viewer-zoom').count() > 0 and r.get_by_text('Rotate').count() > 0
    open_as_recipient(upload(s, b'not really an image', 'photo.heic', 'image/heic'))
    o['unsupported_format_explained'] = r.locator('.downloadexplain').count() > 0 and len(r.inner_text('.downloadexplain').strip()) > 10
    # Right-to-left languages and a remembered choice.
    q = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); q.goto(BASE); q.wait_for_selector('#hometiles')
    for lang in ('ar', 'he'):
        q.select_option('#lang-select', lang); q.wait_for_timeout(300)
        o['rtl_' + lang] = q.evaluate("document.documentElement.dir") == 'rtl' and q.evaluate("document.documentElement.lang") == lang
    q.select_option('#lang-select', 'ja'); q.reload(); q.wait_for_selector('#hometiles')
    o['language_remembered'] = q.evaluate("document.documentElement.lang") == 'ja'
    # Footer Privacy & Terms and Report Abuse follow this server's own settings, never another operator's.
    f = b.new_context().new_page(); f.goto(BASE); f.wait_for_selector('#hometiles'); f.wait_for_timeout(500)
    st = f.evaluate("fetch('./settings.json').then(r => r.json())"); links = st.get('operator_links') or {}
    got = f.evaluate("['foot-privacy','foot-abuse'].map(i => { const a = document.getElementById(i); return a.hidden ? null : a.getAttribute('href') })")
    want = [links.get('privacy'), links.get('abuse') or ('mailto:' + st['support_email'] if st.get('support_email') else None)]
    o['footer_links_follow_server_settings'] = got == want
    # No clipped or squeezed controls on the narrowest phone in a long-word language: every visible
    # button and field lies inside its clipping container and the screen, and fields stay usable.
    CLIPPED = """() => [...document.querySelectorAll('button, input:not([type=radio]):not([type=checkbox]), select, textarea, a.btn')]
      .filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden], .sr-only'))
      .filter(e => { const r = e.getBoundingClientRect(); if (r.width === 0) return false;
        let a = e.parentElement; while (a && !['hidden', 'clip', 'auto', 'scroll'].includes(getComputedStyle(a).overflowX)) a = a.parentElement;
        const box = a ? a.getBoundingClientRect() : {left: 0, right: innerWidth};
        const narrow = /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) && r.width < 120 && !e.classList.contains('lang-select');   // the header's globe picker is icon-sized by design
        return narrow || r.right > box.right + 1 || r.left < box.left - 1 || r.right > innerWidth + 1; })
      .map(e => (e.id || e.className || e.tagName) + ' ' + Math.round(e.getBoundingClientRect().width) + 'px')"""
    n = b.new_context(viewport={'width': 320, 'height': 740}); n.add_init_script("localStorage.setItem('locker-lang','de')"); q2 = n.new_page()
    q2.goto(BASE); q2.wait_for_selector('#hometiles'); q2.click('#tilememo'); q2.fill('#quickmemo', 'x'); q2.click('#quicklock'); q2.wait_for_selector('#lock-options', state='attached')
    if q2.get_attribute('#lock-options', 'hidden') is not None: q2.click('.lock-summary-row .btn')
    q2.check('#lock-pass'); q2.wait_for_timeout(300)
    o['clipped'] = ['lock: ' + x for x in q2.evaluate(CLIPPED)]
    q2.locator('.view-lock .btn.primary').last.click(); q2.wait_for_selector('.share-link-row .field', timeout=30000); q2.wait_for_timeout(300)
    o['clipped'] += ['done: ' + x for x in q2.evaluate(CLIPPED)]
    o['no_clipped_or_squeezed_controls_320_de'] = o['clipped'] == []
    n.close()
    # No sideways scrolling: landscape phone, tablet, and 200% text on a phone.
    o['layout'] = []
    for name, vp, zoom in [('landscape', (844, 390), 1), ('tablet', (820, 1180), 1), ('text-200', (390, 844), 2)]:
        t = b.new_context(viewport={'width': vp[0], 'height': vp[1]}).new_page(); t.goto(BASE); t.wait_for_selector('#hometiles')
        # The CSP blocks injected style sheets; script-set styles simulate the user's text size.
        if zoom != 1: t.evaluate("document.documentElement.style.setProperty('font-size', '200%', 'important')"); t.wait_for_timeout(300)
        for screen in ('home', 'lock'):
            if screen == 'lock': t.click('#tilememo'); t.fill('#quickmemo', 'layout'); t.click('#quicklock'); t.wait_for_selector('text=Ready to encrypt')
            over = t.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            if over > 1: o['layout'].append('%s/%s: %dpx sideways' % (name, screen, over))
    b.close()
o['no_cookies'] = not o.pop('cookies', [])
print(json.dumps(o, indent=1, ensure_ascii=False))
