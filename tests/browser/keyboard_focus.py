# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Keyboard-only checks axe can't make: every Tab stop shows a visible focus indicator
# (WCAG 2.4.7) and is on screen, not hidden under something (2.4.11), and focus stays
# inside open dialogs and sheets. Phone size. Run against a disposable local Locker.
import json, os
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
PROBE = """(dialog) => { const e = document.activeElement; if (!e || e === document.body) return {none: true};
  // Headings focused by the app when a view opens (tabindex -1) are announcements, not Tab stops.
  if (e.getAttribute('tabindex') === '-1' && /^H[1-6]$/.test(e.tagName)) return {none: true};
  const cs = getComputedStyle(e), r = e.getBoundingClientRect();
  const drawn = (n) => { if (!n) return false; const c = getComputedStyle(n); return (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 1) || (c.boxShadow && c.boxShadow !== 'none'); };
  // A ring may be drawn on the control or on the label wrapping it (for example a styled select).
  const ring = drawn(e) || drawn(e.closest('label'));
  const x = Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1), y = Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1);
  const top = document.elementFromPoint(x, y);
  const onScreen = r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  const covered = onScreen && top && !(e === top || e.contains(top) || top.contains(e) || (e.labels && [...e.labels].some(l => l.contains(top))));
  const inDialog = dialog ? !!e.closest(dialog) : true;
  return {name: (e.id || e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 30), ring, onScreen, covered, inDialog} }"""
o = {'problems': [], 'stops': {}}
def walk(p, name, n=40, dialog=None):
    seen = 0
    p.wait_for_timeout(500)  # let the view open and place its own focus first
    for i in range(n):
        p.keyboard.press('Tab'); p.wait_for_timeout(60)
        f = p.evaluate(PROBE, dialog)
        if f.get('none'): continue
        seen += 1
        bad = [k for k, ok in [('no visible focus', f['ring']), ('off screen', f['onScreen']), ('covered', not f['covered']), ('escaped dialog', f['inDialog'])] if not ok]
        if bad: o['problems'].append([name, f['name'], bad])
    o['stops'][name] = seen
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE, args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
    p = b.new_context(viewport={'width': 390, 'height': 844}, permissions=['camera', 'microphone']).new_page()
    p.goto(BASE); p.wait_for_selector('#hometiles'); walk(p, 'home', 30)
    p.goto(BASE + '#contact'); p.wait_for_selector('#contactview'); walk(p, 'contact editor', 30)
    p.click('.contact-plus'); p.wait_for_selector('.svc-grid'); walk(p, 'service picker', 30, '.sheet-card'); p.keyboard.press('Escape')
    p.fill('#contact-name', 'Alex Rivera'); p.click('.contact-form-actions >> text=Preview'); p.wait_for_selector('#contact-preview .contact-card')
    p.click('#contact-preview .contact-tools >> text=Export'); p.wait_for_selector('.export-option'); walk(p, 'export sheet', 14, '.sheet-card'); p.keyboard.press('Escape')
    p.goto(BASE); p.click('#hometoolsbtn'); p.wait_for_selector('#takevoice:visible'); (p.is_visible('#takevoice') or p.click('#hometoolsbtn')); p.click('#takevoice'); p.wait_for_selector('.rec-stop:visible'); walk(p, 'voice recorder', 10, '.camera-card'); p.keyboard.press('Escape')
    p.goto(BASE + '#secret'); p.wait_for_timeout(500); walk(p, 'secrets', 30)
    # Passphrase screens: Lock it with the passphrase options open, and the Done screen with Show buttons
    p.goto(BASE); p.wait_for_selector('#hometiles'); p.click('#tilememo'); p.fill('#quickmemo', 'keys'); p.click('#quicklock')
    p.wait_for_selector('#lock-options', state='attached'); p.click('.lock-summary-row .btn'); p.check('#lock-pass'); walk(p, 'lock step: passphrase', 40)
    p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=30000); (p.is_visible('.share-split > summary') or p.click('.share-ways > summary')); p.click('.share-split > summary'); walk(p, 'done screen: passphrase', 40)
    b.close()
print(json.dumps(o, indent=1))
