# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# When hidden photo details can't be removed, nothing is uploaded until the person decides
# (audit round 6): a dialog naming the file, focus on Cancel, Escape and Cancel send
# nothing, and only "Send original" uploads (the original, encrypted on this device).
# Checked against the actual network requests, in English and Arabic.
import json, os
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
BROKEN = """() => { const b = new Blob([new Uint8Array([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16])], {type: 'image/jpeg'}); b.name = 'broken.jpg'; lockerApp.home.doupload(b); }"""
o = {'errors': []}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    for lang in ['en', 'ar']:
        p = b.new_page(viewport={'width': 390, 'height': 844}); p.on('pageerror', lambda e: o['errors'].append(str(e)[:120]))
        p.add_init_script("try{localStorage.setItem('locker-lang','%s')}catch(e){}" % lang)
        ups = []
        p.on('request', lambda r: ups.append(r.url) if r.method == 'POST' and '/up' in r.url else None)
        p.goto(BASE); p.wait_for_selector('#hometiles'); p.evaluate(BROKEN)
        p.wait_for_selector('#lock-options', state='attached', timeout=15000)
        o[lang + '_removal_on_by_default'] = p.is_checked('#lock-meta')
        go = p.locator('.view-lock .btn.primary').last
        go.click(); p.wait_for_selector('[role=alertdialog]', timeout=10000)
        d = p.evaluate("""() => { const d = document.querySelector('[role=alertdialog]');
          return {named: d.textContent.includes('broken.jpg'), focusCancel: document.activeElement.className === 'cancel',
                  cancelText: d.querySelector('.cancel').textContent, buttons: d.querySelectorAll('button').length} }""")
        o[lang + '_dialog_names_the_file'] = d['named']; o[lang + '_focus_starts_on_cancel'] = d['focusCancel']; o[lang + '_two_buttons'] = d['buttons'] == 2
        o[lang + '_cancel_translated'] = (d['cancelText'] != 'Cancel') if lang != 'en' else True
        p.keyboard.press('Escape'); p.wait_for_timeout(800)
        o[lang + '_escape_sends_nothing'] = ups == [] and not p.is_visible('[role=alertdialog]')
        go.click(); p.wait_for_selector('[role=alertdialog]'); p.click('[role=alertdialog] .cancel'); p.wait_for_timeout(800)
        o[lang + '_cancel_sends_nothing'] = ups == []
        go.click(); p.wait_for_selector('[role=alertdialog]'); p.click('[role=alertdialog] button:not(.cancel)')
        p.wait_for_selector('.share-link-row .field', timeout=30000)
        o[lang + '_send_original_uploads_once'] = len(ups) == 1
        p.close()
    b.close()
print(json.dumps(o, indent=1))
