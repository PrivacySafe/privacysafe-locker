#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Hide or reveal (experimental), end to end in a real browser, on synthetic images and text:
# - listed among the private tools only when the server enables it; no code loaded before opening
# - photo: hide with the default four-word passphrase, verified, saved explicitly; revealed from
#   the saved file; enhanced security (random key) the same; JPEG input becomes a PNG carrier
# - text: hidden and revealed; the visible text is unchanged (emoji and Arabic covers)
# - a wrong passphrase gives the generic answer; a revealed link is never a clickable link
# - inspect: invisible characters, EXIF in a JPEG, data after the end of an image
# - no network requests beyond the tool's own scripts; no accessibility violations (axe)
#   BASE (enabled) GBASE (disabled) CHROMIUM AXE python3 tests/browser/steganography.py
import io, json, os, re, tempfile
from playwright.sync_api import sync_playwright
from PIL import Image
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); OFF = os.environ.get('GBASE', 'http://127.0.0.1:8091/')
EXE = os.environ.get('CHROMIUM') or None; AXE = os.environ.get('AXE')
tmp = tempfile.mkdtemp(); o = {'errors': []}
def photo(path, fmt, exif=False, trailer=b''):
    im = Image.new('RGB', (640, 480))
    px = im.load()
    for y in range(480):
        for x in range(640): px[x, y] = ((x * 255) // 640, (y * 255) // 480, ((x + y) * 3) & 255)
    buf = io.BytesIO()
    if exif:
        e = Image.Exif(); e[0x010F] = 'TestCamera'; im.save(buf, fmt, exif=e.tobytes())
    else: im.save(buf, fmt)
    open(path, 'wb').write(buf.getvalue() + trailer); return path
PNG = photo(os.path.join(tmp, 'harbor.png'), 'PNG'); JPG = photo(os.path.join(tmp, 'harbor.jpg'), 'JPEG')
EXIFJ = photo(os.path.join(tmp, 'camera.jpg'), 'JPEG', exif=True, trailer=b'extra bytes after the end')
MSG = 'Meet at the north entrance at 6:30. Bring the spare keys.'; LINK = 'https://locker.example.org/#n1-0000abcd-hidden'

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    c = b.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True); p = c.new_page()
    p.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
    reqs = []; p.on('request', lambda r: reqs.append((r.method, r.url)))
    def open_tool(base=BASE):
        p.goto(base + '#secret'); p.wait_for_selector('.secret-list-item')
    def choose(action):   # Hide (In a photo / In text), Reveal or Inspect
        mode, hide_in = {'hide-photo': ('hide', 'photo'), 'hide-text': ('hide', 'text'), 'reveal': ('reveal', None), 'inspect': ('inspect', None)}[action]
        p.check('input[name="hr-mode"][value="%s"]' % mode)
        if hide_in: p.check('input[name="hr-hide-in"][value="%s"]' % hide_in)
        p.wait_for_timeout(150)
    def wait_status(pattern, timeout=60000):
        for _ in range(timeout // 250):
            t = ' '.join(p.locator('.hr-status').all_inner_texts())
            if re.search(pattern, t): return t
            p.wait_for_timeout(250)
        return ' '.join(p.locator('.hr-status').all_inner_texts())

    # Off: not listed. On: listed, and no tool code before it is opened.
    open_tool(OFF); o['not_listed_when_disabled'] = p.locator('.secret-list-item[data-mode=hide]').count() == 0
    open_tool(); o['listed_when_enabled'] = p.locator('.secret-list-item[data-mode=hide]').count() == 1
    o['no_code_before_opening'] = p.evaluate("typeof window.lockerStegoUI === 'undefined' && typeof window.lockerStegoText === 'undefined'")
    o['beta_marked_in_list'] = p.locator('.secret-list-item[data-mode=hide] .beta-tag').count() == 1 and p.locator('.secret-list-item .beta-tag').count() == 1
    p.click('.secret-list-item[data-mode=hide]'); p.wait_for_selector('.hr-panel')
    o['beta_marked_in_title'] = p.locator('#secret-kind-title .beta-tag').count() == 1
    o['beta_note_first'] = p.is_visible('.hr-beta') and p.evaluate("(function(){var b=document.querySelector('.hr-beta'), l=document.querySelector('.hr-lead'); return !!(b && l && (b.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING));})()")
    reqs.clear()

    # Photo, default passphrase (four words), verified and saved, then revealed from the saved file.
    words = p.input_value('#hr-hp-pass'); o['default_four_words'] = len(words.split()) == 4
    p.set_input_files('#hr-photo', PNG); p.fill('#hr-message', MSG); p.click('.hr-panel .btn.primary')
    o['photo_verified'] = bool(re.search('checked', wait_status('checked|found|large')))
    with p.expect_download() as d: p.click('.hr-result a.btn')
    saved = os.path.join(tmp, 'carrier.png'); d.value.save_as(saved)
    o['saved_is_png'] = open(saved, 'rb').read(8) == b'\x89PNG\r\n\x1a\n' and d.value.suggested_filename == 'harbor.png'
    choose('reveal'); p.set_input_files('#hr-rphoto', saved); p.fill('#hr-rv-pass', words.upper())
    p.click('.hr-panel .btn.primary'); wait_status('Hidden message|No hidden')
    o['photo_revealed'] = p.input_value('#hr-revealed') == MSG
    p.fill('#hr-rv-pass', 'wrong words entirely here'); p.click('.hr-panel .btn.primary')
    o['wrong_passphrase_generic'] = 'No hidden message' in wait_status('No hidden')

    # Enhanced security: a random key, masked until shown; JPEG input becomes a PNG carrier.
    choose('hide-photo'); p.check('input[name="hr-hp-mode"][value="key"]'); p.wait_for_timeout(100)
    key = p.input_value('#hr-hp-key'); o['key_256_bit_masked'] = len(key) == 43 and p.get_attribute('#hr-hp-key', 'type') == 'password'
    p.set_input_files('#hr-photo', JPG); p.fill('#hr-message', LINK); p.click('.hr-panel .btn.primary'); wait_status('checked|found|large')
    with p.expect_download() as d2: p.click('.hr-result a.btn')
    saved2 = os.path.join(tmp, 'carrier2.png'); d2.value.save_as(saved2)
    o['jpeg_input_becomes_png'] = open(saved2, 'rb').read(4) == b'\x89PNG'
    choose('reveal'); p.check('input[name="hr-rv-mode"][value="key"]'); p.set_input_files('#hr-rphoto', saved2); p.fill('#hr-rv-key', key)
    p.click('.hr-panel .btn.primary'); wait_status('Hidden message|No hidden')
    o['key_revealed_link_as_text'] = p.input_value('#hr-revealed') == LINK and p.locator('.hr-result a').count() == 0 and 'plain text' in p.inner_text('.hr-result')

    # Shortcut from the Done screen: the tool opens with the Locker's link ready to hide; the link
    # is handed over in memory only (not in the address bar, not in storage). Not offered when off.
    before_shortcut = list(reqs)   # making the test Locker uploads (legitimately); the tool's own traffic is judged without it
    for flag, expect in ((False, 0), (True, 1)):   # off: the client flag cleared, as on a server that does not offer it
        p.goto(BASE); p.wait_for_selector('#hometiles'); p.wait_for_timeout(300)
        if not flag: p.evaluate('window.lockerStego = false')
        p.click('#tilememo'); p.fill('#quickmemo', 'shortcut test'); p.click('#quicklock')
        p.wait_for_selector('#lock-options', state='attached'); p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=30000)
        o['shortcut_offered_%s' % ('on' if expect else 'off')] = p.locator('.share-hide').count() == expect
    link = p.eval_on_selector('.share-link-row .field', 'e => e.dataset.link || e.value')
    p.click('.share-ways > summary'); p.click('.share-hide'); p.wait_for_selector('#hr-message')   # under More ways to share
    o['shortcut_prefills_link'] = p.input_value('#hr-message') == link and (p.is_checked('input[name="hr-mode"][value="hide"]') and p.is_checked('input[name="hr-hide-in"][value="photo"]'))
    o['shortcut_link_not_in_address_or_storage'] = link.split('#')[1] not in p.url and not p.evaluate("(k) => [...Array(localStorage.length).keys()].some(i => (localStorage.getItem(localStorage.key(i)) || '').includes(k)) || [...Array(sessionStorage.length).keys()].some(i => (sessionStorage.getItem(sessionStorage.key(i)) || '').includes(k))", link.split('#')[1])
    o['shortcut_used_once'] = p.evaluate('window.lockerStegoPrefill') is None
    reqs[:] = before_shortcut

    # Shortcut from the lock options: the photo being sent (as edited so far) is handed to the tool.
    before_more = list(reqs)
    p.goto(BASE); p.wait_for_selector('#hometiles'); p.wait_for_timeout(300)
    p.evaluate("""() => new Promise(res => { const c = document.createElement('canvas'); c.width = 320; c.height = 240; const g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 320, 240); gr.addColorStop(0, '#FF6428'); gr.addColorStop(1, '#3C5A78'); g.fillStyle = gr; g.fillRect(0, 0, 320, 240);
      c.toBlob(b => { lockerApp.home.doupload(new File([b], 'sunset.png', {type: 'image/png'})); res(); }, 'image/png'); })""")
    p.wait_for_selector('.hr-from-photo', timeout=20000); p.click('.hr-from-photo'); p.wait_for_selector('#hr-photo')
    o['photo_shortcut_hands_over_file'] = p.evaluate("() => { const f = document.getElementById('hr-photo').files; return f.length === 1 && f[0].name === 'sunset.png' && f[0].size > 0; }")
    p.fill('#hr-message', 'from the lock screen'); p.click('.hr-panel .btn.primary')
    o['photo_shortcut_hides'] = 'checked' in wait_status('checked|found|large|damaged')
    # Shortcut from the secret generator: the generated secret becomes the message, exactly.
    p.goto(BASE + '#secret'); p.wait_for_selector('.secret-list-item'); p.click('.secret-list-item[data-mode=passphrase]'); p.wait_for_timeout(400)
    p.get_by_role('button', name='Show secret').click(); p.wait_for_timeout(300)
    p.locator('.secret-actions summary').first.click(); p.wait_for_selector('.hr-from-secret')   # under More, with Send in a Locker
    p.evaluate("() => { window.__copied = null; navigator.clipboard.writeText = (t) => { window.__copied = t; return Promise.resolve(); }; }")
    p.locator('.secret-actions .btn.primary').first.click(); p.wait_for_timeout(200); copied = p.evaluate('window.__copied')
    p.locator('.hr-from-secret').first.click(); p.wait_for_selector('#hr-message')
    o['secret_shortcut_hands_over_secret'] = bool(copied) and p.input_value('#hr-message') == copied
    # Shortcut from the memo: Hide in text, handed over in full; a memo too long for text is
    # reported as too large, never cut. Hidden when the server does not offer the tool.
    p.goto(BASE); p.wait_for_selector('#hometiles'); p.wait_for_timeout(300); p.evaluate('window.lockerStego = false; document.documentElement.classList.remove("stego-on")')
    p.click('#tilememo'); o['memo_shortcut_hidden_when_off'] = p.locator('#memohide').is_hidden()
    p.goto(BASE); p.wait_for_selector('#hometiles'); p.wait_for_timeout(300); p.click('#tilememo'); p.fill('#quickmemo', 'Meet at six by the river')
    p.click('#memohide'); p.wait_for_selector('#hr-tmessage')
    p.wait_for_timeout(200)
    o['memo_shortcut_hands_over_text'] = p.input_value('#hr-tmessage') == 'Meet at six by the river' and (p.is_checked('input[name="hr-mode"][value="hide"]') and p.is_checked('input[name="hr-hide-in"][value="text"]'))
    o['shortcut_focus_on_heading'] = p.evaluate("document.activeElement && /^H[12]$/.test(document.activeElement.tagName)")
    long_memo = 'x' * 600
    p.goto(BASE); p.wait_for_selector('#hometiles'); p.wait_for_timeout(300); p.click('#tilememo'); p.fill('#quickmemo', long_memo); p.click('#memohide'); p.wait_for_selector('#hr-tmessage')
    p.fill('#hr-cover', 'Ordinary words'); p.click('.hr-panel .btn.primary')
    o['memo_too_long_reported_not_cut'] = len(p.input_value('#hr-tmessage')) == 600 and '600 of 465 bytes' in wait_status('too long|Too large|checked|found')   # reported in UTF-8 bytes, before sealing
    reqs[:] = before_more

    # The largest message the field allows (16,000 characters) hides and reveals through the interface.
    choose('hide-photo'); p.check('input[name="hr-hp-mode"][value="key"]'); big = 'A' * 16000; k3 = p.input_value('#hr-hp-key')
    p.set_input_files('#hr-photo', PNG); p.fill('#hr-message', big); p.click('.hr-panel .btn.primary'); st3 = wait_status('checked|found|large|damaged')
    with p.expect_download() as d3: p.click('.hr-result a.btn')
    saved3 = os.path.join(tmp, 'carrier3.png'); d3.value.save_as(saved3)
    choose('reveal'); p.check('input[name="hr-rv-mode"][value="key"]'); p.set_input_files('#hr-rphoto', saved3); p.fill('#hr-rv-key', k3)
    p.click('.hr-panel .btn.primary'); wait_status('Hidden message|No hidden')
    o['largest_message_round_trip'] = 'checked' in st3 and p.input_value('#hr-revealed') == big

    # Text: hidden and revealed; visible text unchanged.
    for cover in ['See you at the meetup! 👩‍👩‍👧', 'مرحبا بكم في الاجتماع']:
        choose('hide-text'); p.fill('#hr-cover', cover); p.fill('#hr-tmessage', 'six o clock')
        tw = p.input_value('#hr-ht-pass'); p.click('.hr-panel .btn.primary'); wait_status('checked|found|large')
        out = p.input_value('#hr-text-out')
        ok = re.sub('[\u2061-\u2064]', '', out) == cover and len(out) > len(cover)
        choose('reveal'); p.check('input[name="hr-where"][value="text"]'); p.fill('#hr-rtext', out); p.fill('#hr-rv-pass', tw)
        p.click('.hr-panel .btn.primary'); wait_status('Hidden message|No hidden')
        o.setdefault('text_round_trips', []).append(ok and p.input_value('#hr-revealed') == 'six o clock')
    o['text_round_trips'] = all(o['text_round_trips'])

    # Inspect: invisible characters; EXIF and trailing data in a JPEG. Never "nothing hidden".
    choose('inspect'); p.fill('#hr-itext', 'a\u200bb\u202ec\u2062'); p.set_input_files('#hr-iphoto', EXIFJ); p.click('.hr-panel .btn.primary'); p.wait_for_timeout(600)
    found = ' '.join(p.locator('.hr-findings li').all_inner_texts())
    o['inspect_findings'] = all(x in found for x in ['Zero-width', 'Direction', 'Hidden-message', 'EXIF', 'after the image']) and 'Nothing unusual' not in found
    p.fill('#hr-itext', 'plain words'); p.set_input_files('#hr-iphoto', []); p.click('.hr-panel .btn.primary'); p.wait_for_timeout(300)
    o['inspect_none_says_not_proof'] = 'may still be present' in ' '.join(p.locator('.hr-status').all_inner_texts()) and p.locator('.hr-findings li').count() == 0

    # No network requests beyond loading the tool's own scripts (and fonts or images already in use).
    o['requests_after_opening'] = sorted(set(m + ' ' + re.sub(r'^https?://[^/]+', '', u) for m, u in reqs if not re.search(r'\.(woff2?|svg|png|webp)(\?|$)', u)))
    o['no_unexpected_requests'] = all(r.startswith('GET /js/stego-') or r == 'GET /js/encryption.js' for r in o['requests_after_opening'])   # the worker reuses encryption.js
    if AXE:   # the checker runs in a separate context that allows its inline script; the checks above ran under the real policy
        ca = b.new_context(viewport={'width': 390, 'height': 844}, bypass_csp=True); p = ca.new_page(); open_tool(); p.click('.secret-list-item[data-mode=hide]'); p.wait_for_selector('.hr-panel')
        p.add_script_tag(content=open(AXE).read())
        v = p.evaluate("async () => (await axe.run(document.querySelector('.hr-box'), {runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']})).violations.map(x => x.id)")
        o['axe_violations'] = v; o['no_axe_violations'] = v == []
    b.close()
o['no_page_errors'] = o['errors'] == []
print(json.dumps(o, indent=1, ensure_ascii=False))
