# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Simulates Tor Browser's canvas-reading block (reads come back blank white) and checks
# that Locker adapts instead of producing blank files: no photo editing, no desktop
# viewfinder, contact photos explained, exports limited to Markdown and web page, and
# Read a code explained. Memos, files, voice and video keep working.
import json, os
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
BLOCK = """(() => {
  const white = function (w, h) { const d = new ImageData(Math.max(1, w), Math.max(1, h)); d.data.fill(255); return d; };
  CanvasRenderingContext2D.prototype.getImageData = function (x, y, w, h) { return white(w, h); };
  const blank = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  HTMLCanvasElement.prototype.toDataURL = function () { return blank; };
  HTMLCanvasElement.prototype.toBlob = function (cb) { fetch(blank).then(r => r.blob()).then(cb); };
})();"""
o = {'errors': []}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE, args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, permissions=['camera', 'microphone']); ctx.add_init_script(BLOCK)
    p = ctx.new_page()
    p.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
    p.goto(BASE); p.wait_for_selector('#hometiles'); p.wait_for_timeout(600)
    o['canvas_block_detected'] = p.evaluate('window.lockerCanReadCanvas()') is False   # reads come back blank, as in Tor Browser
    o['capture'] = p.evaluate('[...document.querySelectorAll(".capture-btn")].filter(b=>!b.hidden).map(b=>b.textContent)')
    p.evaluate('''()=>{const b=new Blob([new Uint8Array([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A])],{type:'image/png'});b.name='Photo.png';lockerApp.home.doupload(b)}''')
    p.wait_for_selector('text=Ready to encrypt'); o['photo_editing_hidden'] = not p.is_visible('.lock-photo')   # editing would save blank images
    p.goto(BASE + '#contact'); p.wait_for_selector('#contactview'); p.click('.contact-photo-edit'); p.wait_for_timeout(300)
    o['contact_photo'] = {'sheet': p.is_visible('.action-list'), 'status': p.inner_text('.contact-form-status')[:60]}
    p.fill('#contact-name', 'Alex Rivera'); p.click('.contact-form-actions >> text=Preview'); p.wait_for_selector('#contact-preview .contact-card')
    p.click('#contact-preview .contact-tools >> text=Export'); p.wait_for_selector('.export-option')
    o['export_formats'] = p.evaluate('[...document.querySelectorAll("input[name=export-format]")].map(i=>i.value)')
    p.keyboard.press('Escape')
    p.goto(BASE + '#secret'); p.wait_for_timeout(500)
    p.click('text=Read a code'); p.wait_for_timeout(300)
    o['read_code'] = {'explained': 'Tor Browser' in p.inner_text('main'), 'file_button': p.is_visible('text=Choose an image')}
    p.goto(BASE); p.wait_for_selector('#tilememo'); p.click('#tilememo'); p.fill('#quickmemo', 'still works'); p.click('#quicklock')
    p.wait_for_selector('text=Ready to encrypt'); p.get_by_role('button', name='Lock it').last.click(); p.wait_for_selector('.share-link-row .field', timeout=20000)
    o['memo_still_locks'] = True
    b.close()
print(json.dumps(o, indent=1, ensure_ascii=False))
