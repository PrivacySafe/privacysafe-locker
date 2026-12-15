# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# The photo editor's Signal-style tools (draw anywhere to blur, draw, text, flip) change
# the actual pixels of a new copy; View once on the Lock it step gives a Locker that opens
# once and is then gone. Phone size, axe on the new panels, no page overflow at 320 px.
import json, os
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
AXE = open(os.environ['AXE']).read() if os.environ.get('AXE') else None
o = {'errors': [], 'axe': {}}
PIX = "([x, y]) => { const c = document.querySelector('.editor-img'); const d = c.getContext('2d').getImageData(Math.round(x * c.width), Math.round(y * c.height), 1, 1).data; return [d[0], d[1], d[2]]; }"
SPREAD = "([x, y, w, h]) => { const c = document.querySelector('.editor-img'), d = c.getContext('2d').getImageData(Math.round(x*c.width), Math.round(y*c.height), Math.round(w*c.width), Math.round(h*c.height)).data; let s = 0, s2 = 0, n = d.length / 4; for (let i = 0; i < d.length; i += 4) { s += d[i]; s2 += d[i]*d[i]; } return Math.sqrt(s2 / n - (s / n) ** 2); }"
def axe(p, name):
    if not AXE: return
    if not p.evaluate('!!window.axe'): p.evaluate(AXE)
    o['axe'][name] = p.evaluate("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v => v.id + ': ' + v.nodes[0].target.join(' '))")
def drag(p, x0, y0, x1, y1):
    box = p.locator('.editor-ov').bounding_box()
    p.mouse.move(box['x'] + x0 * box['width'], box['y'] + y0 * box['height']); p.mouse.down()
    for i in range(1, 9): p.mouse.move(box['x'] + (x0 + (x1 - x0) * i / 8) * box['width'], box['y'] + (y0 + (y1 - y0) * i / 8) * box['height'])
    p.mouse.up()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    for width in (320, 390):
        p = b.new_context(viewport={'width': width, 'height': 800}).new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
        p.goto(BASE); p.wait_for_selector('#hometiles')
        # A busy test photo: left half red, right half blue, with a fine checkerboard
        p.evaluate('''()=>{const c=document.createElement('canvas');c.width=600;c.height=400;const g=c.getContext('2d');
          for(let y=0;y<400;y+=4)for(let x=0;x<600;x+=4){g.fillStyle=((x+y)/4)%2?(x<300?'#c00':'#00c'):'#fff';g.fillRect(x,y,4,4)}
          c.toBlob(b=>{b.name='Photo.png';lockerApp.home.doupload(b)},'image/png')}''')
        p.wait_for_selector('.lock-photo-actions .btn'); p.click('.lock-photo-actions .btn'); p.wait_for_selector('.editor-img')
        o['tools_%d' % width] = p.evaluate("[...document.querySelectorAll('.editor-tab')].map(t=>t.textContent.trim())")
        o['overflow_%d' % width] = p.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
        if width == 320: p.close(); continue
        before = p.evaluate(SPREAD, [0.1, 0.1, 0.15, 0.15])
        drag(p, 0.1, 0.17, 0.25, 0.17)                                   # default: draw anywhere to blur
        o['blur_brush_default'] = p.evaluate(SPREAD, [0.12, 0.15, 0.1, 0.04]) < before / 3
        p.click('.editor-tab >> text=Draw'); axe(p, 'draw panel')
        p.locator('.editor-swatch[aria-label=Green]').click(); drag(p, 0.6, 0.6, 0.9, 0.6)
        g = p.evaluate(PIX, [0.75, 0.6]); o['draw_green'] = g[1] > 150 and g[0] < 100
        p.click('.editor-tab >> text=Text'); p.fill('#pe-text-input', 'HI'); axe(p, 'text panel')
        snap = "() => document.querySelector('.editor-img').toDataURL()"
        before_t = p.evaluate(snap); box = p.locator('.editor-ov').bounding_box(); p.mouse.click(box['x'] + 0.5 * box['width'], box['y'] + 0.85 * box['height'])
        o['text_drawn'] = p.evaluate(snap) != before_t
        left = p.evaluate(PIX, [0.02, 0.5]); p.click('.editor-tab >> text=Flip'); right = p.evaluate(PIX, [0.98, 0.5])
        o['flip'] = left == right or (left[0] > 150) == (right[0] > 150)
        p.click('.editor-top .btn.primary'); p.wait_for_selector('.lock-edit-note:not(:empty)')
        # View once
        p.select_option('#lock-quick-views', '1'); o['view_once_pressed'] = p.input_value('#lock-quick-views') == '1' and p.is_visible('#lock-one-open-top')
        o['view_once_summary'] = p.inner_text('#lock-summary'); o['view_once_warning'] = p.is_visible('#lock-one-open-top')
        axe(p, 'lock step with view once')
        p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=30000)
        link = p.locator('.share-link-row .field').first.get_attribute('data-link')
        r = b.new_context().new_page(); r.goto(link); r.get_by_role('button', name='Open Locker').click(); r.wait_for_selector('#downloaded_filename:visible', timeout=20000)
        r.wait_for_selector('.view-once-note', timeout=10000); o['recipient_told_last_open'] = r.is_visible('.view-once-note')
        x = b.new_context().new_page(); x.goto(link); x.wait_for_timeout(600)
        if x.is_visible('text=Open Locker'): x.get_by_role('button', name='Open Locker').click(); x.wait_for_timeout(1500)
        o['gone_after_one_view'] = 'unavailable' in x.inner_text('main').lower()
    b.close()
print(json.dumps(o, indent=1, ensure_ascii=False))
