# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Apple Human Interface Guidelines checks on an emulated iPhone (touch, 390 points wide),
# within PrivacySafe's own style: every tap target at least 44 x 44 points, text fields at
# 16 px or more (smaller makes iOS Safari zoom in on focus), no text under 11 points, and
# buttons as rounded pills (the PrivacySafe button style).
import json, os
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
CHECK = """(() => {
  const out = {small: [], zoom: [], tiny: [], square: []}, seen = new Set();
  const name = (e) => (e.id || e.getAttribute('aria-label') || e.textContent || e.className || e.tagName).toString().trim().replace(/\\s+/g, ' ').slice(0, 28);
  for (const e of document.querySelectorAll('button, a[href], input, select, textarea, summary, [role=tab]')) {
    if (e.offsetParent === null || e.closest('.sr-only,[hidden],footer,.foot')) continue;
    let r = e.getBoundingClientRect(); if (!r.width) continue;
    // A control inside its label (checkbox, radio) is tapped through the label.
    const lab = e.closest('label'); if (lab && e.matches('input[type=checkbox],input[type=radio]')) r = lab.getBoundingClientRect();
    if (e.matches('p a, li a, .muted a, small a')) continue;   // links in running text (WCAG inline exception)
    if ((r.width < 43.5 || r.height < 43.5) && !seen.has(e)) { seen.add(e); out.small.push(name(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
    if (e.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), select, textarea') && parseFloat(getComputedStyle(e).fontSize) < 16) out.zoom.push(name(e) + ' ' + getComputedStyle(e).fontSize);
    if (e.matches('button.btn, a.btn') && parseFloat(getComputedStyle(e).borderTopLeftRadius) < r.height / 2 - 1) out.square.push(name(e));
  }
  for (const e of document.querySelectorAll('main *, header *')) {
    if (!e.childNodes.length || e.offsetParent === null) continue;
    const t = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (!t) continue;
    if (parseFloat(getComputedStyle(e).fontSize) < 11) out.tiny.push(name(e) + ' ' + getComputedStyle(e).fontSize);
  }
  for (const k in out) out[k] = [...new Set(out[k])].slice(0, 12);
  return out; })()"""
o = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=3)
    p = ctx.new_page()
    def check(n): p.wait_for_timeout(300); o[n] = p.evaluate(CHECK)
    p.goto(BASE); p.wait_for_selector('#hometiles'); check('home')
    p.click('#tilememo'); check('memo')
    p.fill('#quickmemo', 'hig'); p.click('#quicklock'); p.wait_for_selector('#lock-options', state='attached'); p.click('.lock-summary-row .btn'); p.check('#lock-pass'); check('lock step')
    p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=30000); (p.is_visible('.share-split > summary') or p.click('.share-ways > summary')); p.click('.share-split > summary'); check('done screen')
    link = p.locator('.share-link-row .field').first.get_attribute('data-link')
    r = ctx.new_page(); r.goto(link); r.wait_for_timeout(600)
    if r.is_visible('#unlock-pass'): p2 = p; p = r; check('unlock prompt'); p = p2
    p.goto(BASE + '#contact'); p.wait_for_selector('#contactview'); check('contact editor')
    p.goto(BASE + '#secret'); p.wait_for_timeout(500); check('secrets')
    b.close()
print(json.dumps(o, indent=1, ensure_ascii=False))
