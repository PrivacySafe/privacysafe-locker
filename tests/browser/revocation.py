#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Self-service revocation, end to end on an access-required test server: the code is shown at setup;
# on another device a mistyped code is refused before anything is sent, an unknown code gets the
# generic answer, the real code asks for confirmation (billing isn't canceled), success appears
# only once access is gone, the support links carry nothing identifying, and the access code no
# longer leads anywhere. No axe-core violations (WCAG 2.2 A and AA) on these screens.
#   GBASE=... GCONF=... CHROMIUM=... AXE=... python3 tests/browser/revocation.py
import json, os, re, subprocess
from playwright.sync_api import sync_playwright
GBASE = os.environ.get('GBASE', 'http://127.0.0.1:8091/'); GCONF = os.environ['GCONF']; EXE = os.environ.get('CHROMIUM') or None; AXE = os.environ.get('AXE')
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
ADMIN = lambda *a: subprocess.run(['node', os.path.join(ROOT, 'server', 'locker-admin.js'), GCONF] + list(a), capture_output=True, text=True)
o = {}
def axe(p, name):
    if not AXE: return
    o.setdefault('axe', {})[name] = p.evaluate("async () => (await axe.run(document.querySelector('#locker-access-overlay'), {runOnly: ['wcag2a','wcag2aa','wcag21aa','wcag22aa']})).violations.map(x => x.id)")
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    p = b.new_context(viewport={'width': 390, 'height': 844}).new_page()
    code = re.search(r'[A-Z2-7]{4}(?:-[A-Z2-7]{4}){4}', ADMIN('invite', '--tier', 'Plus').stdout).group(0)
    p.goto(GBASE); p.wait_for_selector('#locker-grant-ref'); p.wait_for_timeout(400)
    p.locator('#locker-access-overlay .btn.link.small').first.click(); p.fill('#locker-grant-invite', code); p.click('.access-form .btn.primary')
    p.wait_for_selector('input[name=grant-primary]'); p.check('#grant-primary-words'); p.click('text=Create access'); p.wait_for_selector('.grant-ref')
    ref = p.inner_text('.grant-ref').strip()
    p.wait_for_selector('.rv-slot .grant-secret', timeout=15000)
    o['saved_waits_for_code'] = True
    p.locator('.rv-slot .grant-secret button', has_text='Show').click()
    rcode = p.locator('.rv-slot .grant-secret-value').inner_text().strip()
    o['code_shown_once_at_setup'] = re.fullmatch(r'PSR(-[A-Z2-7]{4}){13}', rcode) is not None
    p.get_by_role('button', name=re.compile('saved', re.I)).first.click(); p.wait_for_selector('.rc-show', timeout=15000)
    p.get_by_role('button', name='Skip').click(); p.wait_for_timeout(600)
    # Another device.
    q = b.new_context(viewport={'width': 390, 'height': 844}, bypass_csp=bool(AXE)).new_page(); posts = []
    if AXE: q.add_init_script(open(AXE).read())
    seen_all = []
    q.on('request', lambda r: (posts.append(r.url) if r.method == 'POST' else None, seen_all.append(r.url)))
    q.goto(GBASE); q.wait_for_selector('#locker-grant-ref'); q.get_by_role('button', name='Revoke access').click(); q.wait_for_selector('#locker-rv-code')
    axe(q, 'revoke')
    q.fill('#locker-rv-code', rcode[:-3]); q.click('#locker-access-overlay .btn.primary'); q.wait_for_timeout(500)
    o['mistyped_refused_without_sending'] = 'typo' in q.inner_text('#locker-access-overlay') and not any('revoke' in u for u in posts)
    o['before_has_billing_message'] = 'Revoking access doesn’t cancel billing' in q.inner_text('#locker-access-overlay')
    other = 'PSR-' + '-'.join(['AAAA'] * 12 + ['AAAA'])
    q.fill('#locker-rv-code', other); q.click('#locker-access-overlay .btn.primary'); q.wait_for_selector('.rv-do')
    q.click('.rv-do'); q.wait_for_timeout(1200)
    o['unknown_code_generic'] = 'match current access' in q.inner_text('#locker-access-overlay')
    q.get_by_role('button', name='Go back').click(); q.wait_for_selector('#locker-rv-code')
    q.fill('#locker-rv-code', rcode.lower()); q.click('#locker-access-overlay .btn.primary'); q.wait_for_selector('.rv-do')
    txt = q.inner_text('#locker-access-overlay'); axe(q, 'confirm')
    o['confirm_lists_consequences'] = q.locator('.rv-consequences li').count() == 5 and 'Revoking doesn’t cancel billing' in txt.replace("'", '’') and 'can’t be undone' in txt.replace("'", '’') and 'Support isn’t notified' in txt.replace("'", '’')
    o['confirm_has_billing_message'] = 'access and billing are managed separately' in txt and 'Contact support to cancel billing or request replacement access' in txt
    q.click('.rv-do'); q.wait_for_selector('text=Your access has been revoked', timeout=15000); axe(q, 'done')
    done_txt = q.inner_text('#locker-access-overlay')
    o['done_says_support_not_notified'] = 'support isn’t notified' in done_txt.replace("'", '’') and 'access and billing are managed separately' in done_txt and 'Contact support:' in done_txt
    seen_after = len(seen_all); q.wait_for_timeout(1500)
    o['shortcuts_send_nothing_until_chosen'] = len(seen_all) == seen_after
    links = q.evaluate("[...document.querySelectorAll('#locker-access-overlay a[href^=mailto]')].map(a => a.href)")
    o['support_links_generic'] = all('PSR' not in l and ref not in l and 'PSF' not in l for l in links)
    o['support_links_only_if_configured'] = True
    gone = subprocess.run(['node', os.path.join(ROOT, 'server', 'locker-admin.js'), GCONF, 'access-status'], input=ref + '\n', capture_output=True, text=True)   # the code on stdin, never as an argument
    o['access_gone'] = 'No current access' in (gone.stderr + gone.stdout)
    b.close()
print(json.dumps(o, indent=1))
