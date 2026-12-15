# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Small phones (320 CSS pixels wide, as the mobile UI guidelines require): on every main
# screen, in English, German and Russian (long words), nothing scrolls sideways, nothing
# sits off-screen and no button's text is clipped. (The photo editor's tool tabs scroll
# sideways by design.)
import os
import json, re, subprocess
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
CHK = """() => { const W = document.documentElement.clientWidth, bad = [];
  if (document.documentElement.scrollWidth > W + 1) bad.push('page scrolls sideways: ' + document.documentElement.scrollWidth);
  for (const e of document.querySelectorAll('button, a.btn, select, input, textarea, .card, h1, h2, p, li, label, summary')) {
    if (!e.offsetParent) continue; const r = e.getBoundingClientRect();
    if ((r.right > W + 1 || r.left < -1) && !e.closest('.editor-tabs')) bad.push('off-screen: ' + (e.id || e.className || e.tagName).toString().slice(0, 40) + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
    if ((e.tagName === 'BUTTON' || e.classList.contains('btn')) && e.scrollWidth > e.clientWidth + 2) bad.push('text clipped in: ' + (e.textContent || '').trim().slice(0, 30));
  }
  return [...new Set(bad)].slice(0, 6); }"""
PHOTO = "() => { const c=document.createElement('canvas');c.width=800;c.height=600;const g=c.getContext('2d');g.fillStyle='#48a';g.fillRect(0,0,800,600);c.toBlob(b=>{b.name='p.png';lockerApp.home.doupload(b)},'image/png') }"
res = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    for lang in ['en', 'de', 'ru']:
        p = b.new_page(viewport={'width': 320, 'height': 640}, color_scheme='dark', is_mobile=True, has_touch=True)
        p.add_init_script("try{localStorage.setItem('locker-lang','%s')}catch(e){}" % lang)
        def go(u, w): p.goto('about:blank'); p.goto(BASE + u); p.wait_for_selector(w); p.wait_for_timeout(500)
        def chk(n): r = p.evaluate(CHK); res[lang + ' ' + n] = r
        go('', '#hometiles'); chk('home')
        p.click('#tilememo'); p.fill('#quickmemo', 'hi'); p.click('#quicklock'); p.wait_for_selector('#lock-options', state='attached'); p.wait_for_timeout(300); chk('lock')
        p.click('.lock-summary-row .btn'); p.wait_for_timeout(300); chk('lock-options')
        p.click('.lock-summary-row .btn'); p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=30000); p.wait_for_timeout(300); chk('done')
        p.click('button.dl-more'); p.wait_for_timeout(200); chk('done-more')
        for n, u, w in [('secrets', '#secret', 'main'), ('contact', '#contact', '#contactview'), ('local', '#local', '#localview')]: go(u, w); chk(n)
        go('', '#hometiles'); p.click('#locker-settings-open'); p.wait_for_timeout(300); chk('settings')
        go('', '#hometiles'); p.evaluate(PHOTO); p.wait_for_selector('.lock-photo-actions .btn', timeout=15000); p.click('.lock-photo-actions .btn'); p.wait_for_selector('.editor-img'); p.wait_for_timeout(500); chk('editor')
        p.close()
    b.close()
o = {'errors': []}
for k, v in res.items(): o[k.replace(' ', '_') + '_fits'] = not v
for k, v in res.items():
    if v: o[k.replace(' ', '_') + '_problems'] = v
print(json.dumps(o, indent=1))
