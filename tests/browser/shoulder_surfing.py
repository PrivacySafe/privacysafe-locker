# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Protection from people nearby (shoulder surfing and screen recording): keys in links,
# QR codes, passphrases and generated secrets stay hidden until Show; Copy works without
# showing; Paste sits beside key and passphrase fields; the quantum-resistance note shows.
import json, os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
o = {'errors': []}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, permissions=['clipboard-read', 'clipboard-write'])
    p = ctx.new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
    p.goto(BASE); p.wait_for_selector('#hometiles')
    o['quantum_note'] = p.inner_text('.foot-quantum')[:40]
    p.click('#tilememo'); p.fill('#quickmemo', 'nearby'); p.click('#quicklock'); p.wait_for_selector('#lock-options', state='attached'); p.click('.lock-summary-row .btn')
    p.check('#lock-pass'); o['lock_pass_hidden'] = p.get_attribute('#lock-pass-value', 'type') == 'password'
    p.locator('.lock-pass .pass-row button', has_text='Copy').click(); p.wait_for_timeout(200)
    o['lock_pass_copied'] = p.evaluate('navigator.clipboard.readText()') == p.input_value('#lock-pass-value')
    p.uncheck('#lock-pass'); p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=30000)
    f = p.locator('.share-link-row .field').first; full = f.get_attribute('data-link'); key = full.split('#')[1]
    o['link_masked'] = key not in f.input_value() and '\u2022' in f.input_value() and f.input_value().split('#')[0] == full.split('#')[0]
    p.locator('.share-link-row').first.locator('button', has_text='Copy').click(); p.wait_for_timeout(200)
    o['copy_gives_full_link'] = p.evaluate('navigator.clipboard.readText()') == full
    p.locator('.share-link-row').first.locator('button', has_text='Show').click(); o['show_reveals_link'] = f.input_value() == full
    # The QR code (it holds the key) waits behind its own button, then is still blurred until tapped.
    o['qr_hidden_until_asked'] = not p.is_visible('.share-qr-code svg')
    (p.is_visible('.share-qr-more > summary') or p.click('.share-ways > summary')); p.click('.share-qr-more > summary'); p.wait_for_timeout(200)
    blurred = "getComputedStyle(document.querySelector('.share-qr-code svg')).filter.includes('blur')"
    o['qr_blurred_by_default'] = p.evaluate(blurred) and p.is_visible('.share-qr-tap')
    p.click('.share-qr-tap'); o['qr_tap_reveals'] = not p.evaluate(blurred)
    p.click('.share-qr-eye'); o['qr_eye_hides_again'] = p.evaluate(blurred)
    p.click('.share-qr-eye'); o['qr_eye_shows'] = not p.evaluate(blurred)
    # Going to the background (app switcher snapshot) hides everything again
    p.evaluate("Object.defineProperty(document, 'visibilityState', {value: 'hidden', configurable: true}); document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange'))")   # away, then back (as a browser signals both)
    o['background_rehides_qr'] = p.evaluate(blurred)
    o['background_rehides_link'] = '\u2022' in f.input_value()
    # Contact cards show their QR (made to be shared)
    p.goto(BASE + '#contact'); p.wait_for_selector('#contactview'); p.fill('#contact-name', 'Alex Rivera')
    p.click('.contact-form-actions .btn.primary'); p.wait_for_selector('#lock-options', state='attached'); p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=30000)
    o['contact_qr_shown'] = p.is_visible('.share-qr-code svg') and not p.is_visible('.share-qr-tap')
    # Paste beside the key and passphrase prompts
    p.goto(BASE); p.wait_for_selector('#hometiles'); p.click('#tilememo'); p.fill('#quickmemo', 'paste test'); p.click('#quicklock'); p.wait_for_selector('#lock-options', state='attached')
    p.click('.lock-summary-row .btn'); p.check('#lock-pass'); words = p.input_value('#lock-pass-value'); link = None
    p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=30000)
    link = p.locator('.share-link-row .field').first.get_attribute('data-link')
    r = ctx.new_page(); r.goto(link); r.get_by_role('button', name='Open Locker').click(); r.wait_for_selector('#unlock-pass', timeout=20000)
    r.evaluate('t => navigator.clipboard.writeText(t)', words); r.locator('.pass-form .pass-row button', has_text='Paste').click(); r.wait_for_timeout(200)
    o['paste_fills_passphrase'] = r.input_value('#unlock-pass') == words
    # Secrets: hidden until Show secrets
    p.goto(BASE + '#secret'); p.wait_for_timeout(600)
    p.click('.secret-list-item[data-mode=password]'); p.wait_for_timeout(300)   # Secrets opens on its list
    o['secrets_hidden_by_default'] = p.evaluate("document.querySelector('.secret-results').classList.contains('is-hidden') && getComputedStyle(document.querySelector('.secret-text')).filter.includes('blur')")
    p.click('.secret-reveal'); o['secrets_show'] = not p.evaluate("document.querySelector('.secret-results').classList.contains('is-hidden')")
    (p.is_visible('.secret-list-item') or p.click('.secret-back')); p.click('.secret-list-item[data-mode=checksum]'); p.wait_for_timeout(300); o['checksum_not_hidden'] = not p.is_visible('.secret-reveal')
    j = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); j.add_init_script("try{localStorage.setItem('locker-lang','ja')}catch(e){}")
    j.goto(BASE); j.wait_for_selector('#hometiles'); o['quantum_note_ja'] = j.inner_text('.foot-quantum')[:12]
    b.close()
print(json.dumps(o, indent=1, ensure_ascii=False))
