#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Screenshots for the documentation, taken from the real app in each language, on an
# iPhone-sized screen (390 points wide, 2x), in the dark theme unless a shot shows the light one.
# Pages show them with {{shot:name|alt text}}; see docs-site/README.md.
#
#   BASE=http://127.0.0.1:8090/ [GBASE=... GCONF=...] CHROMIUM=... \
#     python3 tools/docs-screenshots.py [lang ...]        (default: all 17)
#
# BASE is a Locker without access required; GBASE/GCONF a test Locker that requires access
# (for the access and Plans screens). Writes docs-site/assets/screens/<lang>/<name>.webp.
import io, json, os, re, shutil, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'docs-site', 'assets', 'screens')
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); GBASE = os.environ.get('GBASE'); GCONF = os.environ.get('GCONF')
EXE = os.environ.get('CHROMIUM') or None
# Screens show a realistic HTTPS address: map the example names to this machine (an HTTPS
# proxy in front of the test servers) and accept its test certificate.
RESOLVE = os.environ.get('RESOLVE', 'MAP locker.example.org 127.0.0.1, MAP access.example.org 127.0.0.1')
ARGS = ['--host-resolver-rules=' + RESOLVE, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']
EXT = os.environ.get('LOCKER_EXTENSION_DIR') or os.path.join(ROOT, '..', 'privacysafe-locker-extension')
LANGS = sys.argv[1:] or ['en', 'es', 'fr', 'de', 'pt', 'zh-CN', 'zh-HK', 'ja', 'ar', 'he', 'ru', 'hi', 'bn', 'tr', 'ko', 'vi', 'sw']
MEMO = {'en': 'Meet at the north entrance at 6:30. Bring the signed lease and the spare keys.'}
PHOTO_JS = '''() => new Promise(res => { const c = document.createElement('canvas'); c.width = 1200; c.height = 800; const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 800); sky.addColorStop(0, '#FF6428'); sky.addColorStop(.55, '#FFB57A'); sky.addColorStop(1, '#3C5A78'); g.fillStyle = sky; g.fillRect(0, 0, 1200, 800);
  g.fillStyle = '#FFE7B0'; g.beginPath(); g.arc(840, 380, 90, 0, 7); g.fill();
  g.fillStyle = '#26324A'; g.beginPath(); g.moveTo(0, 800); g.lineTo(0, 520); g.lineTo(260, 330); g.lineTo(470, 520); g.lineTo(700, 300); g.lineTo(1000, 560); g.lineTo(1200, 450); g.lineTo(1200, 800); g.fill();
  g.fillStyle = '#1A1916'; g.fillRect(0, 690, 1200, 110);
  c.toBlob(b => { b.name = 'Harbor.png'; lockerApp.home.doupload(b); res(); }, 'image/png'); })'''
EXE_JS = '''() => { const b = new Blob([new Uint8Array([77,90,144,0,3,0,0,0,4,0,0,0,255,255,0,0])], {type: 'application/octet-stream'}); b.name = 'invoice.pdf.exe'; lockerApp.home.doupload(b); }'''
log = []
# Synthetic photos for Hide or reveal (no real photos anywhere).
def _hr_photo(path, exif=False):
    im = Image.new('RGB', (900, 600)); px = im.load()
    for y in range(600):
        for x in range(900): px[x, y] = (min(255, 120 + x // 6), min(255, 60 + y // 4), 160 - y // 6)
    e = Image.Exif(); e[0x010F] = 'ExampleCam'
    im.save(path, 'JPEG', quality=88, **({'exif': e.tobytes()} if exif else {}))
    return path
_HR = tempfile.mkdtemp(); HR_PHOTO = _hr_photo(os.path.join(_HR, 'Harbor.jpg')); HR_EXIF = _hr_photo(os.path.join(_HR, 'Camera.jpg'), True)
HR_CARRIER = os.path.join(_HR, 'Harbor.png'); HR_WORDS = ['']
# A well-formed link (namespace prefix, identifier, key) to a Locker that does not exist: the
# server answers 'not found' and the recipient sees the can't-open screen.
import time as _time
GONE_LINK = 'n1-%08x-%s.%s' % (int(_time.time() // 86400), 'G' * 22, 'K' * 43)

def save(page, lang, name, clip=None, full=False):
    d = os.path.join(OUT, lang); os.makedirs(d, exist_ok=True)
    page.wait_for_timeout(500)
    png = page.screenshot(clip=clip, full_page=full)
    Image.open(io.BytesIO(png)).convert('RGB').save(os.path.join(d, name + '.webp'), 'WEBP', quality=65, method=6)

# ONLY=name,name captures just those screens (after a change that touches a few screens).
ONLY = set(filter(None, os.environ.get('ONLY', '').split(',')))
def shot(lang, name, fn):
    if ONLY and name not in ONLY: return
    try: fn(); log.append((lang, name, 'ok'))
    except Exception as e: log.append((lang, name, 'FAILED ' + str(e).split('\n')[0][:110]))

def run(pw, lang):
    b = pw.chromium.launch(executable_path=EXE, args=ARGS)
    def ctx(base_locale=None, scheme='dark'):
        c = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, color_scheme=scheme, has_touch=True, is_mobile=True, locale=lang, ignore_https_errors=True, permissions=['microphone', 'camera'])
        c.add_init_script("try{localStorage.setItem('locker-lang','%s')}catch(e){}" % lang)
        return c
    c = ctx(); p = c.new_page()
    def home(): p.goto(BASE); p.wait_for_selector('#hometiles'); p.wait_for_timeout(300)
    def memo_text(): return MEMO.get(lang, MEMO['en'])
    st = {}
    def s_home(): home(); save(p, lang, 'home'); p.click('#hometoolsbtn'); p.wait_for_timeout(300); save(p, lang, 'home-record')
    def s_memo(): home(); p.click('#tilememo'); p.fill('#quickmemo', memo_text()); save(p, lang, 'memo')
    def s_lock(): p.click('#quicklock'); p.wait_for_selector('#lock-options', state='attached'); save(p, lang, 'lock-it')
    def s_options():
        p.click('.lock-summary-row .btn'); p.wait_for_timeout(300)
        p.locator('#lock-options').scroll_into_view_if_needed(); save(p, lang, 'lock-options')
    def s_pass():
        p.check('#lock-pass'); p.wait_for_timeout(300)
        p.locator('.pass-row').first.evaluate("e => e.scrollIntoView({block: 'center'})"); p.wait_for_timeout(150); save(p, lang, 'lock-passphrase')
        p.uncheck('#lock-pass')
    def s_done():
        p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=30000)
        st['link'] = p.locator('.share-link-row .field').first.get_attribute('data-link'); p.evaluate('window.scrollTo(0,0)'); save(p, lang, 'done')
        p.click('.share-ways > summary'); p.wait_for_timeout(300); save(p, lang, 'done-ways'); p.click('.share-ways > summary')
    def s_settings():
        p.click('#locker-settings-open'); p.wait_for_selector('#locker-settings-panel:not([hidden])'); save(p, lang, 'settings'); p.keyboard.press('Escape')
    for n, f in [('home', s_home), ('memo', s_memo), ('lock-it', s_lock), ('lock-options', s_options), ('lock-passphrase', s_pass), ('done', s_done), ('settings', s_settings)]: shot(lang, n, f)
    # Voice changer, Done with a passphrase, the footer, and the light theme (Locker follows the device).
    c2 = ctx(); c2.set_default_timeout(60000); q = c2.new_page()
    def s_voice():
        q.goto(BASE); q.wait_for_selector('#hometiles'); q.click('#hometoolsbtn'); q.wait_for_selector('#takevoice:visible'); q.click('#takevoice')
        q.wait_for_selector('.rec-voices:not([hidden])', timeout=10000); q.select_option('.rec-voices select', 'robot'); q.wait_for_timeout(1500); save(q, lang, 'voice-changer')
        q.click('.rec-stop'); q.wait_for_selector('.rec-preview:not([hidden])', timeout=10000); q.wait_for_timeout(300)
    def s_done_pass():
        q.goto(BASE); q.wait_for_selector('#hometiles'); q.click('#tilememo'); q.fill('#quickmemo', MEMO.get(lang, MEMO['en'])); q.click('#quicklock')
        q.wait_for_selector('#lock-options', state='attached')
        if q.get_attribute('#lock-options', 'hidden') is not None: q.click('.lock-summary-row .btn')
        q.check('#lock-pass'); q.locator('.view-lock .btn.primary').last.click(); q.wait_for_selector('.share-link-row .field', timeout=30000)
        q.wait_for_timeout(500); save(q, lang, 'done-passphrase', full=True)
    def s_footer():
        q.goto(BASE); q.wait_for_selector('#hometiles'); q.click('.foot-more-btn'); q.wait_for_timeout(300)
        q.locator('#footer').scroll_into_view_if_needed(); save(q, lang, 'footer-more')
    for n, f in [('voice-changer', s_voice), ('done-passphrase', s_done_pass), ('footer-more', s_footer)]: shot(lang, n, f)
    # Hide or reveal (experimental; only when the server enables it).
    def s_hr_open():
        q.goto(BASE + '#secret'); q.wait_for_selector('.secret-list-item')
        if not q.locator('.secret-list-item[data-mode=hide]').count(): raise Exception('Hide or reveal not enabled on this server')
        q.click('.secret-list-item[data-mode=hide]'); q.wait_for_selector('.hr-panel')
    def s_hr_photo():
        s_hr_open(); q.set_input_files('#hr-photo', HR_PHOTO); q.fill('#hr-message', MEMO.get(lang, MEMO['en'])); q.wait_for_timeout(300); save(q, lang, 'hide-photo', full=True)
    def s_hr_done():
        q.click('.hr-panel .btn.primary'); q.wait_for_selector('.hr-result:not([hidden])', timeout=60000); q.locator('.hr-result').scroll_into_view_if_needed(); save(q, lang, 'hide-photo-done')
        with q.expect_download() as d: q.click('.hr-result a.btn')
        d.value.save_as(HR_CARRIER); HR_WORDS[0] = q.input_value('#hr-hp-pass')
    def s_hr_reveal():
        q.check('input[name="hr-mode"][value="reveal"]'); q.set_input_files('#hr-rphoto', HR_CARRIER); q.fill('#hr-rv-pass', HR_WORDS[0])
        q.click('.hr-panel .btn.primary'); q.wait_for_selector('#hr-revealed', timeout=60000); q.locator('#hr-revealed').scroll_into_view_if_needed(); save(q, lang, 'reveal-done')
    def s_hr_text():
        q.check('input[name="hr-mode"][value="hide"]'); q.check('input[name="hr-hide-in"][value="text"]'); q.fill('#hr-cover', 'See you at the meetup!'); q.fill('#hr-tmessage', 'Room 4B, 6:30')
        q.click('.hr-panel .btn.primary'); q.wait_for_selector('#hr-text-out', timeout=60000); q.locator('.hr-result').scroll_into_view_if_needed(); save(q, lang, 'hide-text-done')
    def s_hr_inspect():
        q.check('input[name="hr-mode"][value="inspect"]'); q.fill('#hr-itext', 'Totally ordinary text\u200b with\u2062 a few\u200f surprises'); q.set_input_files('#hr-iphoto', HR_EXIF)
        q.click('.hr-panel .btn.primary'); q.wait_for_selector('.hr-findings li'); q.wait_for_timeout(300); q.locator('.hr-findings').scroll_into_view_if_needed(); save(q, lang, 'inspect-done')
    for n, f in [('hide-photo', s_hr_photo), ('hide-photo-done', s_hr_done), ('reveal-done', s_hr_reveal), ('hide-text-done', s_hr_text), ('inspect-done', s_hr_inspect)]: shot(lang, n, f)
    c2.close()
    c3 = ctx(scheme='light'); r = c3.new_page()
    def s_light_home(): r.goto(BASE); r.wait_for_selector('#hometiles'); save(r, lang, 'home-light')
    def s_light_settings(): r.click('#locker-settings-open'); r.wait_for_timeout(400); save(r, lang, 'settings-light')
    for n, f in [('home-light', s_light_home), ('settings-light', s_light_settings)]: shot(lang, n, f)
    c3.close()
    # A Locker with a passphrase, for the recipient's passphrase prompt
    def s_make_pass():
        home(); p.click('#tilememo'); p.fill('#quickmemo', memo_text()); p.click('#quicklock'); p.wait_for_selector('#lock-options', state='attached')
        p.click('.lock-summary-row .btn'); p.check('#lock-pass'); p.wait_for_timeout(300)
        p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=40000)
        st['plink'] = p.locator('.share-link-row .field').first.get_attribute('data-link')
    shot(lang, '(passphrase locker)', s_make_pass)
    # Photo: the Lock it step, the editor, and the recipient's view
    def s_photo():
        home(); p.evaluate(PHOTO_JS); p.wait_for_selector('.lock-photo-actions .btn', timeout=20000); save(p, lang, 'photo-lock')
    def s_editor():
        p.click('.lock-photo-actions .btn'); p.wait_for_selector('.editor-img'); p.wait_for_timeout(600); save(p, lang, 'photo-editor')
        p.click('.editor-top .btn.ghost') if p.locator('.editor-top .btn.ghost').count() else p.keyboard.press('Escape')
    def s_photo_done():
        p.wait_for_timeout(300); p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=40000)
        st['photo'] = p.locator('.share-link-row .field').first.get_attribute('data-link')
    for n, f in [('photo-lock', s_photo), ('photo-editor', s_editor), ('(photo locker)', s_photo_done)]: shot(lang, n, f)
    def s_exe():
        home(); p.evaluate(EXE_JS); p.wait_for_selector('#lock-options', state='attached', timeout=20000)
        p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=40000)
        st['exe'] = p.locator('.share-link-row .field').first.get_attribute('data-link')
    shot(lang, '(program locker)', s_exe)
    # Tools
    def route(name, r, wait):
        def f(): p.goto('about:blank'); p.goto(BASE + r); p.wait_for_selector(wait); p.wait_for_timeout(500); save(p, lang, name)
        return f
    def s_secret_tool():
        p.goto('about:blank'); p.goto(BASE + '#secret'); p.wait_for_selector('.secret-list-item'); p.click('.secret-list-item[data-mode=password]'); p.wait_for_timeout(500); save(p, lang, 'secret-password')
    def s_upload_failed():
        def fail(route):
            if route.request.method == 'POST' and '/up' in route.request.url: route.abort('connectionreset')
            else: route.continue_()
        p.route('**/*', fail)
        try:
            p.emulate_media(reduced_motion='reduce')   # the still "OOPS!" frame, as the animation ends
            home(); p.click('#tilememo'); p.fill('#quickmemo', memo_text()); p.click('#quicklock'); p.wait_for_selector('#lock-options', state='attached')
            p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.view-lock .oops', timeout=20000); p.wait_for_timeout(600)
            save(p, lang, 'upload-failed')
        finally: p.unroute('**/*', fail); p.emulate_media(reduced_motion='no-preference')
    for n, f in [('secret-password', s_secret_tool), ('upload-failed', s_upload_failed)]: shot(lang, n, f)
    for n, f in [('secrets', route('secrets', '#secret', '#secretview, .secret-tabs, main')), ('checksum', route('checksum', '#secret/checksum', 'main')),
                 ('contact', route('contact', '#contact', '#contactview')), ('local-transfer', route('local-transfer', '#local', '#localview'))]: shot(lang, n, f)
    def s_formatted():
        home(); p.click('#tilememo'); p.click('#newpaste'); p.wait_for_timeout(900); save(p, lang, 'formatted-memo')
    shot(lang, 'formatted-memo', s_formatted)
    def s_receive():
        p.goto(BASE + '#local'); p.wait_for_selector('#localview'); p.click('.lt-choose .btn.ghost'); p.wait_for_timeout(1500); save(p, lang, 'nearby-receive')
    def s_camera():
        p.goto(BASE + '#local'); p.wait_for_selector('#localview'); p.click('.lt-choose .btn.primary'); p.fill('#lt-text', 'Gate code 4471')
        p.click('.lt-body .btn.ghost'); p.wait_for_selector('.lt-qr svg', timeout=20000); save(p, lang, 'camera-codes')
    for n, f in [('nearby-receive', s_receive), ('camera-codes', s_camera)]: shot(lang, n, f)
    c.close()
    # The recipient, in a fresh browser
    c = ctx(); p = c.new_page()
    def s_open(): p.goto(st['link']); p.wait_for_timeout(800); save(p, lang, 'recipient-open')
    def s_opened(): p.locator('.btn.primary').first.click(); p.wait_for_selector('main >> text=north entrance', timeout=30000); save(p, lang, 'recipient-memo')
    def s_ppask(): p.goto('about:blank'); p.goto(st['plink']); p.wait_for_timeout(800); p.locator('.btn.primary').first.click() if p.locator('#lock-pass-in, input[type=password]').count() == 0 else None; p.wait_for_timeout(800); save(p, lang, 'recipient-passphrase')
    def s_photo_open(): p.goto('about:blank'); p.goto(st['photo']); p.wait_for_timeout(800); p.locator('.btn.primary').first.click(); p.wait_for_selector('.image-viewer img, main img', timeout=30000); p.wait_for_timeout(800); save(p, lang, 'recipient-photo')
    def s_exe_open(): p.goto('about:blank'); p.goto(st['exe']); p.wait_for_timeout(800); p.locator('.btn.primary').first.click(); p.wait_for_selector('.file-warning', timeout=30000); save(p, lang, 'recipient-warning')
    def s_gone(): p.emulate_media(reduced_motion='reduce'); p.goto(BASE + '#' + GONE_LINK); p.wait_for_timeout(800); (p.locator('.btn.primary:visible').first.click() if p.locator('.btn.primary:visible').count() else None); p.wait_for_timeout(1500); save(p, lang, 'cant-open')
    for n, f in [('recipient-open', s_open), ('recipient-memo', s_opened), ('recipient-passphrase', s_ppask), ('recipient-photo', s_photo_open), ('recipient-warning', s_exe_open), ('cant-open', s_gone)]: shot(lang, n, f)
    c.close()
    # Access and Plans, on a Locker that requires access
    if GBASE and GCONF:
        c = ctx(); p = c.new_page()
        revoke_code = ['']
        def s_access(): p.goto(GBASE); p.wait_for_selector('#locker-grant-ref', timeout=20000); p.wait_for_timeout(500); save(p, lang, 'access-sign-in')
        def s_invite():
            p.goto(GBASE); p.wait_for_selector('#locker-grant-ref', timeout=20000); p.wait_for_timeout(400)   # standalone: works without the sign-in shot
            out = subprocess.check_output(['node', os.path.join(ROOT, 'server', 'locker-admin.js'), GCONF, 'invite', '--tier', 'Plus']).decode()
            v = re.search(r'[A-Z2-7]{4}(?:-[A-Z2-7]{4}){4}', out).group(0)
            p.locator('#locker-access-overlay .btn.link.small').first.click(); p.fill('#locker-grant-invite', v); p.click('.access-form .btn.primary')
            p.wait_for_selector('input[name=grant-primary]'); p.check('#grant-primary-emojis'); p.wait_for_timeout(300); save(p, lang, 'access-setup')
            p.locator('#locker-access-overlay .btn.primary.block').last.click(); p.wait_for_selector('.grant-ref', timeout=20000)
            p.wait_for_selector('.rv-slot .grant-secret', timeout=20000); p.wait_for_timeout(400); save(p, lang, 'access-saved')
            p.locator('.rv-slot .grant-secret button').first.click(); revoke_code[0] = p.locator('.rv-slot .grant-secret-value').inner_text().strip()
            # The recovery phrase (a throwaway test-server phrase, tied to no real access).
            p.locator('#locker-access-overlay .btn.primary.block').last.click(); p.wait_for_selector('.rc-show', timeout=20000)
            p.click('.rc-show'); words = p.locator('.rc-words li').all_inner_texts(); p.check('#locker-rc-written'); p.wait_for_timeout(300); save(p, lang, 'recovery-phrase', full=True)
            p.locator('#locker-access-overlay .btn.primary.block').last.click(); p.wait_for_selector('.rc-confirm')
            labels = p.locator('.rc-confirm label').all_inner_texts(); ins = p.locator('.rc-confirm input')
            for k, l in enumerate(labels): ins.nth(k).fill(words[int(re.search(r'\d+', l).group(0)) - 1])
            p.wait_for_timeout(200); save(p, lang, 'recovery-confirm')
            p.click('.rc-confirm .btn.primary'); p.wait_for_selector('#locker-access-overlay .btn.primary.block', timeout=20000); p.wait_for_timeout(400); save(p, lang, 'recovery-set')
        def s_recover():
            p.goto(GBASE); p.wait_for_selector('#locker-grant-ref', timeout=20000); p.wait_for_timeout(400)
            p.locator('#locker-access-overlay .btn.link.small').nth(1).click(); p.wait_for_selector('#locker-rc-phrase'); p.wait_for_timeout(300); save(p, lang, 'recovery-enter')
        def s_revoke():   # revokes the throwaway access made above (tied to nothing real)
            p.goto(GBASE); p.wait_for_selector('#locker-grant-ref', timeout=20000); p.wait_for_timeout(400)
            p.locator('#locker-access-overlay .btn.link.small').nth(2).click(); p.wait_for_selector('#locker-rv-code'); p.wait_for_timeout(300); save(p, lang, 'revoke-enter')
            p.fill('#locker-rv-code', revoke_code[0]); p.locator('#locker-access-overlay .btn.primary').first.click(); p.wait_for_selector('.rv-do'); p.mouse.move(1, 1); p.wait_for_timeout(300); save(p, lang, 'revoke-confirm')
            p.click('.rv-do'); p.wait_for_selector('#locker-access-overlay h2', timeout=20000); p.mouse.move(1, 1); p.wait_for_timeout(1200); save(p, lang, 'revoke-done')
        def s_plans(): p.goto(GBASE + '#plans'); p.wait_for_timeout(1500); save(p, lang, 'plans')
        for n, f in [('access-sign-in', s_access), ('access-setup', s_invite), ('recovery-enter', s_recover), ('revoke-enter', s_revoke), ('plans', s_plans)]: shot(lang, n, f)
        c.close()
    b.close()

def run_extension(pw, lang):
    # The browser extension (a separate repository beside this one, or LOCKER_EXTENSION_DIR), in
    # the browser's language, connected to the HTTPS example server. Only the host permission is
    # granted ahead in a temporary copy, since a test browser cannot click the permission prompt.
    tmp = tempfile.mkdtemp(); ext = os.path.join(tmp, 'extension'); shutil.copytree(EXT, ext)
    m = json.load(open(os.path.join(ext, 'manifest.json'))); m['host_permissions'] = [BASE.rstrip('/') + '/*']
    json.dump(m, open(os.path.join(ext, 'manifest.json'), 'w'))
    c = pw.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=EXE, headless=True, locale=lang, color_scheme='dark', ignore_https_errors=True,
        args=['--disable-extensions-except=' + ext, '--load-extension=' + ext, '--lang=' + lang] + ARGS, viewport={'width': 390, 'height': 640}, device_scale_factor=2)
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
    p = c.new_page(); url = 'chrome-extension://%s/popup.html' % sw.url.split('/')[2]
    def f_popup(): p.goto(url); p.wait_for_timeout(700); p.fill('#origin', BASE.rstrip('/')); save(p, lang, 'extension-popup')
    def f_connected(): p.click('#connect-form button[type=submit]'); p.wait_for_selector('#sharing:not(.hidden)', timeout=15000); p.fill('#memo', MEMO.get(lang, MEMO['en'])); save(p, lang, 'extension-connected')
    def f_shared():
        p.click('#upload-btn')
        for _ in range(120):
            if '#' in p.input_value('#share-link'): break
            p.wait_for_timeout(250)
        save(p, lang, 'extension-shared')
    def f_open(): p.click('.task-tab[data-task=open]'); p.wait_for_timeout(400); save(p, lang, 'extension-open')
    for n, f in [('extension-popup', f_popup), ('extension-connected', f_connected), ('extension-shared', f_shared), ('extension-open', f_open)]: shot(lang, n, f)
    c.close(); shutil.rmtree(tmp, ignore_errors=True)

with sync_playwright() as pw:
    for lang in LANGS:
        if not os.environ.get('EXT_ONLY'): run(pw, lang)
        run_extension(pw, lang)
bad = [l for l in log if l[2] != 'ok']
for l in log: print('%-6s %-22s %s' % l)
print('%d screenshots, %d failed' % (sum(1 for l in log if l[2] == 'ok' and not l[1].startswith('(')), len(bad)))
