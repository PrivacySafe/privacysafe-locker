# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Screen security (after Signal): on by default; when the page is hidden, Locker's screen is
# replaced by a plain panel; text fields opt out of spellcheck and writing extensions; the page
# opts out of browser translation. Turning it off in Settings stops the hiding.
import json, os
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
HIDE = "Object.defineProperty(document,'visibilityState',{get:()=>'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))"
SHOW = "Object.defineProperty(document,'visibilityState',{get:()=>'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'))"
STATE = "(()=>({veiled:document.documentElement.classList.contains('locker-veiled'),main:getComputedStyle(document.querySelector('#locker-main')).visibility,panel:document.body.getAttribute('data-veil')||''}))()"
o = {'errors': []}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    p = b.new_page(viewport={'width': 390, 'height': 844}); p.on('pageerror', lambda e: o['errors'].append(str(e)[:120]))
    p.goto(BASE); p.wait_for_selector('#hometiles'); p.click('#tilememo'); p.fill('#quickmemo', 'Meet at six.')
    o['on_by_default'] = p.evaluate('window.lockerScreenSecurity.get()')
    p.evaluate(HIDE); s = p.evaluate(STATE)
    o['hidden_page_shows_nothing'] = s['veiled'] and s['main'] == 'hidden' and 'away' in s['panel']
    p.screenshot(path='/tmp/veil.png')
    p.evaluate(SHOW); s = p.evaluate(STATE)
    o['visible_again_restores'] = not s['veiled'] and s['main'] == 'visible'
    o['memo_box_no_spellcheck_or_extensions'] = p.evaluate("(()=>{const t=document.querySelector('#quickmemo');return t.spellcheck===false&&t.getAttribute('data-gramm')==='false'&&t.getAttribute('data-enable-grammarly')==='false'&&t.getAttribute('data-lt-active')==='false'})()")
    o['page_opts_out_of_translation'] = p.evaluate("document.querySelector('#locker-main').getAttribute('translate')==='no' && !!document.querySelector('meta[name=google][content=notranslate]')")
    p.click('#locker-settings-open'); p.wait_for_timeout(200)
    o['settings_shows_it_on'] = p.is_checked('#locker-screen-security')
    p.uncheck('#locker-screen-security'); p.keyboard.press('Escape')
    p.evaluate(HIDE); s = p.evaluate(STATE)
    o['turning_off_stops_hiding'] = not s['veiled'] and s['main'] == 'visible'
    p.evaluate(SHOW)
    o['off_is_remembered'] = p.evaluate("localStorage.getItem('locker-screen-security')") == 'off'
    b.close()
print(json.dumps(o, indent=1))
