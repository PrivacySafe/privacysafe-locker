# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Sounds: Lock it plays "lock", then "file_sent"; a slow upload loops the Dukas and a slow
# download the Strauss, each stopping when done; Copy plays "confirm"; nothing plays on Secrets, while a key is revealed,
# or with Sounds off. The sound files are served as audio.
import json, os, urllib.request, time
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
SPY = """window.__played=[];window.__paused=[];
HTMLMediaElement.prototype.play=function(){window.__played.push((this.src||'').split('/').pop());return Promise.resolve()};
HTMLMediaElement.prototype.pause=function(){window.__paused.push((this.src||'').split('/').pop())};"""
o = {'errors': []}
for n in ['lock.mp3', 'file_sent.mp3', 'call_outgoing.ogg']:
    r = urllib.request.urlopen(BASE + 'sounds/' + n); o['served_' + n] = r.status == 200 and r.headers.get('content-type', '').startswith('audio/')
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    def page():
        p = b.new_page(viewport={'width': 390, 'height': 844}); p.on('pageerror', lambda e: o['errors'].append(str(e)[:120])); p.add_init_script(SPY); return p
    p = page(); p.goto(BASE); p.wait_for_selector('#hometiles')
    o['on_by_default'] = p.evaluate('window.lockerSound.enabled()')
    p.click('#tilememo'); p.fill('#quickmemo', 'quick'); p.click('#quicklock'); p.wait_for_selector('#lock-options', state='attached')
    p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=30000); p.wait_for_timeout(1600)
    played = p.evaluate('window.__played')
    o['lock_then_file_sent'] = played[:2] == ['lock.mp3', 'file_sent.mp3']
    o['quick_upload_no_waiting_loop'] = not any('call_outgoing' in x for x in played)
    p.locator('.share-link-row .btn.primary').first.click(); p.wait_for_timeout(200)
    o['copy_plays_confirm'] = p.evaluate('window.__played').count('confirm.mp3') == 1
    p.locator('.share-link-row > .btn[aria-pressed]').first.click(); p.wait_for_timeout(100)
    o['quiet_while_key_revealed'] = p.evaluate("window.lockerSound.play('confirm') === null")
    p.goto(BASE + '#secret'); p.wait_for_timeout(400)
    o['quiet_on_secrets'] = p.evaluate("window.lockerSound.play('confirm') === null")
    p.close()
    # A slow upload: the waiting loop starts, then stops when it's done.
    p = page()
    def slow(route):
        if route.request.method == 'POST' and '/up' in route.request.url: time.sleep(2.5)
        route.continue_()
    p.route('**/up**', slow)
    p.goto(BASE); p.wait_for_selector('#hometiles'); p.click('#tilememo'); p.fill('#quickmemo', 'slow'); p.click('#quicklock'); p.wait_for_selector('#lock-options', state='attached')
    p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=30000); p.wait_for_timeout(300)
    played = p.evaluate('window.__played'); paused = p.evaluate('window.__paused')
    o['slow_upload_loops_waiting_sound'] = any('call_outgoing' in x for x in played)
    o['waiting_sound_stops_when_done'] = any('call_outgoing' in x for x in paused) and played[-1] == 'file_sent.mp3'
    o['sender_hears_no_unlock'] = 'unlock.mp3' not in played
    p.locator('.share-link-row > .btn[aria-pressed]').first.click(); p.wait_for_timeout(100)   # the link is masked until shown
    link = p.evaluate("document.querySelector('.share-link-row .field').value")
    # WCAG 1.4.2 Audio Control: turning Sounds off stops a waiting loop that is already playing.
    p.locator('.share-link-row > .btn[aria-pressed="true"]').first.click(); p.wait_for_timeout(100)   # hide the link again (revealed keys keep Locker silent)
    p.evaluate("window.__paused=[]"); p.evaluate("window.lockerSound.wait(true)"); p.wait_for_timeout(1500)
    p.evaluate("window.lockerSound.set(false)")
    o['sounds_off_stops_playing_loop'] = any('call_outgoing' in x for x in p.evaluate('window.__paused'))
    p.evaluate("window.lockerSound.set(true)")
    # Off means off.
    p.click('#locker-settings-open'); p.wait_for_timeout(200)
    o['settings_shows_on'] = p.is_checked('#locker-sounds'); p.uncheck('#locker-sounds'); p.keyboard.press('Escape')
    o['off_plays_nothing'] = p.evaluate("window.lockerSound.play('confirm') === null") and p.evaluate("localStorage.getItem('locker-sounds')") == 'off'
    # The recipient (another browser) hears "unlock" when the Locker opens.
    q = b.new_context().new_page(); q.add_init_script(SPY); q.goto(link)
    q.get_by_role('button', name='Open Locker').click(); q.wait_for_timeout(2500)   # nothing downloads until Open
    heard = q.evaluate('window.__played'); o['recipient_hears_unlock'] = 'unlock.mp3' in heard and 'error.mp3' not in heard
    # A slow download and decrypt: the Strauss loops, then stops when the Locker opens.
    r = b.new_context().new_page(); r.add_init_script(SPY)
    def slow_get(route):
        time.sleep(2.5); route.continue_()
    r.route('**/store/**', slow_get); r.goto(link)
    r.get_by_role('button', name='Open Locker').click(); r.wait_for_timeout(4500)
    heard = r.evaluate('window.__played'); paused = r.evaluate('window.__paused')
    o['slow_download_plays_strauss'] = any(x.startswith('setup_music') for x in heard)
    o['strauss_stops_when_open'] = any(x.startswith('setup_music') for x in paused) and heard[-1] == 'unlock.mp3'
    b.close()
print(json.dumps(o, indent=1))
