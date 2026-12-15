#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Short silent videos for the documentation, recorded from the real app (English, phone size,
# dark theme), paced so each step can be followed. Pages show them with a poster image; nothing
# plays or downloads until the reader presses play. Needs ffmpeg (H.264) and the same test
# servers as tools/docs-screenshots.py (an HTTPS name mapped to this machine):
#
#   BASE=https://locker.example.org/ CHROMIUM=... python3 tools/docs-videos.py [name ...]
#
# Writes docs-site/assets/videos/<name>.mp4 and <name>.webp (poster).
import json, os, shutil, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'docs-site', 'assets', 'videos')
BASE = os.environ.get('BASE', 'https://locker.example.org/'); EXE = os.environ.get('CHROMIUM') or None
RESOLVE = os.environ.get('RESOLVE', 'MAP locker.example.org 127.0.0.1')
ARGS = ['--host-resolver-rules=' + RESOLVE, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']
EXT = os.environ.get('LOCKER_EXTENSION_DIR') or os.path.join(ROOT, '..', 'privacysafe-locker-extension')
MEMO = 'Meet at the north entrance at 6:30. Bring the signed lease and the spare keys.'
SIZE = {'width': 390, 'height': 844}

def pause(p, ms=900): p.wait_for_timeout(ms)
def lock_memo(p, setup=None):
    p.goto(BASE); p.wait_for_selector('#hometiles'); pause(p, 1200)
    p.click('#tilememo'); pause(p, 600); p.locator('#quickmemo').press_sequentially(MEMO, delay=18); pause(p)
    p.click('#quicklock'); p.wait_for_selector('#lock-options', state='attached'); pause(p, 1200)
    if setup: setup(p)
    p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=30000); pause(p, 1800)
    return p.eval_on_selector('.share-link-row .field', 'e => e.dataset.link || e.value')

def v_send(b, rec):
    c = b.new_context(**rec); p = c.new_page(); lock_memo(p)
    p.locator('.share-link-row .btn.primary').first.click(); pause(p, 1600); c.close()
def v_open(b, rec):
    c0 = b.new_context(ignore_https_errors=True, viewport=SIZE); link = lock_memo(c0.new_page()); c0.close()
    c = b.new_context(**rec); p = c.new_page(); p.goto(link); pause(p, 1800)
    p.get_by_role('button', name='Open Locker').click(); p.wait_for_selector('main >> text=north entrance', timeout=30000); pause(p, 2600); c.close()
def v_passphrase(b, rec):
    words = {}
    def setup(p):
        if p.get_attribute('#lock-options', 'hidden') is not None: p.click('.lock-summary-row .btn'); pause(p, 700)
        p.check('#lock-pass'); pause(p, 1400); words['w'] = p.input_value('#lock-pass-value')
    c = b.new_context(**rec); p = c.new_page(); link = lock_memo(p, setup); c.close()
    c = b.new_context(**rec); r = c.new_page(); r.goto(link); pause(r, 1200); r.get_by_role('button', name='Open Locker').click()
    r.wait_for_selector('#unlock-pass', timeout=20000); pause(r, 900); r.locator('#unlock-pass').press_sequentially(words['w'], delay=40); pause(r, 600)
    r.click('.pass-form .btn.primary'); r.wait_for_selector('main >> text=north entrance', timeout=30000); pause(r, 2400); c.close()
def v_voice(b, rec):
    c = b.new_context(permissions=['microphone'], **rec); p = c.new_page(); p.goto(BASE); p.wait_for_selector('#hometiles'); pause(p, 1000)
    p.click('#hometoolsbtn'); pause(p, 700); p.click('#takevoice'); p.wait_for_selector('.rec-voices:not([hidden])', timeout=10000); pause(p, 1500)
    for v in ('lower', 'robot', 'radio'): p.select_option('.rec-voices select', v); pause(p, 1300)
    p.click('.rec-stop'); p.wait_for_selector('.rec-preview:not([hidden])', timeout=10000); pause(p, 2200); c.close()
def v_extension(pw, video_dir):
    tmp = tempfile.mkdtemp(); ext = os.path.join(tmp, 'extension'); shutil.copytree(EXT, ext)
    m = json.load(open(os.path.join(ext, 'manifest.json'))); m['host_permissions'] = [BASE.rstrip('/') + '/*']
    json.dump(m, open(os.path.join(ext, 'manifest.json'), 'w'))
    c = pw.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=EXE, headless=True, color_scheme='dark', ignore_https_errors=True,
        args=['--disable-extensions-except=' + ext, '--load-extension=' + ext] + ARGS, viewport={'width': 390, 'height': 640},
        record_video_dir=video_dir, record_video_size={'width': 390, 'height': 640})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
    p = c.new_page(); p.goto('chrome-extension://%s/popup.html' % sw.url.split('/')[2]); pause(p, 1200)
    p.fill('#origin', ''); p.locator('#origin').press_sequentially(BASE.rstrip('/'), delay=25); pause(p, 600); p.click('#connect-form button[type=submit]')
    p.wait_for_selector('#sharing:not(.hidden)', timeout=15000); pause(p, 1000); p.locator('#memo').press_sequentially(MEMO, delay=18); pause(p, 700)
    p.click('#upload-btn')
    for _ in range(120):
        if '#' in p.input_value('#share-link'): break
        p.wait_for_timeout(250)
    pause(p, 2400); c.close(); shutil.rmtree(tmp, ignore_errors=True)

def v_hide(b, rec):
    import tempfile as _t
    from PIL import Image
    d = _t.mkdtemp(); src = os.path.join(d, 'Harbor.jpg'); im = Image.new('RGB', (900, 600)); px = im.load()
    for y in range(600):
        for x in range(900): px[x, y] = (min(255, 120 + x // 6), min(255, 60 + y // 4), 160 - y // 6)
    im.save(src, 'JPEG', quality=88)
    c = b.new_context(accept_downloads=True, **rec); p = c.new_page(); p.goto(BASE + '#secret'); p.wait_for_selector('.secret-list-item'); pause(p, 900)
    p.click('.secret-list-item[data-mode=hide]'); p.wait_for_selector('.hr-panel'); pause(p, 1200)
    p.set_input_files('#hr-photo', src); pause(p, 600); p.locator('#hr-message').press_sequentially('https://locker.example.org/#n1-hidden-link', delay=22); pause(p, 600)
    words = p.input_value('#hr-hp-pass'); p.locator('#hr-hp-pass').scroll_into_view_if_needed(); pause(p, 1400)
    p.click('.hr-panel .btn.primary'); p.wait_for_selector('.hr-result:not([hidden])', timeout=60000); pause(p, 1800)
    with p.expect_download() as dl: p.click('.hr-result a.btn')
    carrier = os.path.join(d, 'Harbor.png'); dl.value.save_as(carrier); pause(p, 800)
    p.locator('.hr-seg-main').scroll_into_view_if_needed(); p.check('input[name="hr-mode"][value="reveal"]'); pause(p, 900)
    p.set_input_files('#hr-rphoto', carrier); pause(p, 500); p.locator('#hr-rv-pass').press_sequentially(words, delay=35); pause(p, 500)
    p.click('.hr-panel .btn.primary'); p.wait_for_selector('#hr-revealed', timeout=60000); p.locator('#hr-revealed').scroll_into_view_if_needed(); pause(p, 2600); c.close()

CLIPS = {'send-memo': v_send, 'open-locker': v_open, 'passphrase': v_passphrase, 'voice-changer': v_voice, 'hide-or-reveal': v_hide, 'extension-share': None}

def encode(webm, name):
    os.makedirs(OUT, exist_ok=True); mp4 = os.path.join(OUT, name + '.mp4'); poster = os.path.join(OUT, name + '.webp')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', webm, '-an', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=24', '-c:v', 'libx264', '-preset', 'slow',
                    '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-map_metadata', '-1', mp4], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', '1.0', '-i', mp4, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '70', poster], check=True)
    return mp4

if __name__ == '__main__':
    want = sys.argv[1:] or list(CLIPS)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=EXE, args=ARGS)
        for name in want:
            d = tempfile.mkdtemp()
            if name == 'extension-share': v_extension(pw, d)
            else: CLIPS[name](b, {'viewport': SIZE, 'color_scheme': 'dark', 'reduced_motion': 'reduce', 'ignore_https_errors': True, 'record_video_dir': d, 'record_video_size': SIZE})
            webms = sorted((os.path.join(d, f) for f in os.listdir(d)), key=os.path.getmtime)
            # A clip with two parties (sender, then recipient) records two files: join them in order.
            if len(webms) > 1:
                lst = os.path.join(d, 'list.txt'); open(lst, 'w').write(''.join("file '%s'\n" % w for w in webms))
                joined = os.path.join(d, 'joined.webm'); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', joined], check=True); webms = [joined]
            mp4 = encode(webms[0], name); print(name, os.path.getsize(mp4) // 1024, 'KB'); shutil.rmtree(d, ignore_errors=True)
        b.close()
