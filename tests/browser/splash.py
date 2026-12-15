# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# First-load splash: shown on the first home load of a session (hidden from screen readers),
# gone within about two seconds leaving the app usable; not again that session; never on a
# Locker link; never with reduced motion; a key skips it at once. The PrivacySafe mark morphs
# into Locker's key. Automated browsers normally
# skip it, so this test presents itself as an ordinary browser.
import json, os, sys, time, glob, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'tools'))
import importlib.util
_spec = importlib.util.spec_from_file_location('flash', os.path.join(os.path.dirname(__file__), '..', '..', 'tools', 'wcag-flash-check.py')); flash = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(flash)
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
HUMAN = "Object.defineProperty(navigator,'webdriver',{get:()=>false})"
o = {'errors': []}
def until(p, js, limit):   # Locker's CSP forbids eval, so poll rather than wait_for_function
    end = time.time() + limit
    while time.time() < end:
        if p.evaluate(js): return True
        time.sleep(0.03)
    return False
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    def page(motion='no-preference'):
        c = b.new_context(viewport={'width': 390, 'height': 844}, reduced_motion=motion)
        p = c.new_page(); p.add_init_script(HUMAN); p.on('pageerror', lambda e: o['errors'].append(str(e)[:120])); return p
    p = page(); p.goto(BASE, wait_until='commit')
    o['starts_as_privacysafe_mark_and_wordmark'] = until(p, "!!document.querySelector('#locker-splash .sp-w-psf') && getComputedStyle(document.querySelector('#locker-splash .sp-ps')).opacity==='1' && getComputedStyle(document.querySelector('#locker-splash .sp-key')).opacity==='0' && getComputedStyle(document.querySelector('#locker-splash .sp-w-psf')).opacity==='1' && getComputedStyle(document.querySelector('#locker-splash .sp-w-lk')).opacity==='0'", 1.5)
    p.wait_for_selector('#locker-splash', state='attached')
    o['shows_on_first_load'] = p.evaluate("!!document.getElementById('locker-splash')")
    o['hidden_from_screen_readers'] = p.evaluate("document.getElementById('locker-splash').getAttribute('aria-hidden')==='true'")
    o['morphs_into_key'] = until(p, "!!document.getElementById('locker-splash') && document.getElementById('locker-splash').classList.contains('keyed')", 2)
    o['live_text_fitted_to_wordmarks'] = until(p, "!!document.querySelector('#locker-splash .sp-w-live') && /translateX/.test(document.querySelector('#locker-splash .sp-w-live').style.transform)", 2)
    o['ends_as_locker_wordmark'] = until(p, "!!document.querySelector('#locker-splash .sp-word.done') && getComputedStyle(document.querySelector('#locker-splash .sp-w-lk')).opacity==='1' && document.querySelector('#locker-splash .sp-w-live').textContent==='LOCKER'", 2)
    o['wordmark_files_load'] = p.evaluate("[...document.querySelectorAll('#locker-splash .sp-word img')].every(i=>i.complete&&i.naturalWidth>0)") if p.evaluate("!!document.getElementById('locker-splash')") else True
    # WCAG 1.3.1 / 4.1.2: the app is covered, not hidden: assistive technology still has it.
    o['app_stays_accessible_during_splash'] = p.evaluate("!!document.getElementById('locker-splash') && getComputedStyle(document.getElementById('tilememo')).visibility==='visible'") and 'Write a memo' in p.locator('body').aria_snapshot()
    p.wait_for_timeout(1800)
    o['gone_and_app_usable'] = p.evaluate("!document.getElementById('locker-splash') && !document.documentElement.classList.contains('locker-splash')") and p.is_visible('#tilememo')
    p.reload(); p.wait_for_timeout(250)
    o['not_again_this_session'] = p.evaluate("!document.getElementById('locker-splash')")
    q = page(); q.goto(BASE + '#notarealkey0123456789'); q.wait_for_timeout(300)
    o['never_on_locker_link'] = q.evaluate("!document.getElementById('locker-splash') && !document.documentElement.classList.contains('locker-splash')")
    r = page('reduce'); r.goto(BASE); r.wait_for_timeout(300)
    o['never_with_reduced_motion'] = r.evaluate("!document.getElementById('locker-splash')") and r.is_visible('#tilememo')
    s = page(); s.goto(BASE); s.wait_for_selector('#locker-splash', state='attached'); t = time.time(); s.keyboard.press('Escape')
    o['key_skips_at_once'] = until(s, "!document.documentElement.classList.contains('locker-splash')", 0.5) and (time.time() - t) < 0.5 and s.is_visible('#tilememo')
    # WCAG 2.5.2: a tap that skips the splash, right over a tile, doesn't activate it.
    t = page(); t.goto(BASE); t.wait_for_selector('#locker-splash', state='attached'); t.wait_for_timeout(300)
    box = t.evaluate("(()=>{const r=document.getElementById('tilememo').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    t.mouse.click(box[0], box[1]); t.wait_for_timeout(700)
    o['skip_tap_activates_nothing'] = t.evaluate("!document.getElementById('locker-splash')") and not t.is_visible('#quickmemo')
    # WCAG 2.3.1: record the splash in each theme and check for flashing.
    for theme in ('dark', 'light'):
        d = tempfile.mkdtemp()
        c = b.new_context(viewport={'width': 390, 'height': 844}, record_video_dir=d, record_video_size={'width': 390, 'height': 844})
        v = c.new_page(); v.add_init_script(HUMAN + (";try{localStorage.setItem('locker-theme','light')}catch(e){}" if theme == 'light' else ''))
        v.goto(BASE); v.wait_for_timeout(2600); c.close()
        try: r = flash.check(glob.glob(d + '/*.webm')[0])
        finally: __import__('shutil').rmtree(d, ignore_errors=True)   # the recording too
        o['no_flashing_' + theme] = r['pass']; o['_flash_' + theme] = r['max_per_second']
    b.close()
print(json.dumps(o, indent=1))
