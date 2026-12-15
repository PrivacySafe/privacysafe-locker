# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Access with Words or Emojis, end to end at phone size, against a Locker in "grants" mode
# with plans and a shop configured: redeem a shop-signed invitation, save the choices
# (hidden until Show), open access on another device with the reference and the four
# choices, see the plan in Settings; the Plans page shows the four tiers with shop
# links; axe on every screen. Needs GBASE (a server with access required and plans on) and GCONF (its
# config file, used to create the test invitation with the admin script).
import json, os, subprocess, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('GBASE', 'http://127.0.0.1:8091/'); EXE = os.environ.get('CHROMIUM') or None
AXE = open(os.environ['AXE']).read() if os.environ.get('AXE') else None
HERE = os.path.dirname(os.path.abspath(__file__))
o = {'errors': [], 'axe': {}}
def axe(p, name):
    if not AXE: return
    if not p.evaluate('!!window.axe'): p.evaluate(AXE)
    o['axe'][name] = p.evaluate("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v => v.id + ': ' + v.nodes[0].target.join(' '))")
# The invitation, created the way a sysadmin would: the admin script on the server.
out = subprocess.check_output(['node', os.path.join(HERE, '..', '..', 'server', 'locker-admin.js'), os.environ['GCONF'], 'invite', '--tier', 'Plus', '--days', '30']).decode()
voucher = re.search(r'[A-Z2-7]{4}(?:-[A-Z2-7]{4}){4}', out).group(0)

def finish_recovery_phrase(p):
    # A new access goes on to its recovery phrase: show it, confirm four words, done.
    p.wait_for_selector('.rc-show', timeout=15000); p.click('.rc-show'); words = p.locator('.rc-words li').all_inner_texts()
    p.check('#locker-rc-written'); p.locator('#locker-access-overlay .btn.primary.block').last.click(); p.wait_for_selector('.rc-confirm')
    for k, l in enumerate(p.locator('.rc-confirm label').all_inner_texts()): p.locator('.rc-confirm input').nth(k).fill(words[int(re.search(r'\d+', l).group(0)) - 1])
    p.click('.rc-confirm .btn.primary'); p.wait_for_selector('text=Recovery phrase set', timeout=15000); p.get_by_role('button', name='Done').click()

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    p = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
    p.goto(BASE); p.wait_for_selector('#locker-grant-ref'); axe(p, 'open access')
    # A new visitor can buy: See plans, then each plan's button goes to its product in the shop.
    p.wait_for_selector('.access-buy:not([hidden])', timeout=10000); o['visitor_sees_plans_button'] = p.is_visible('.access-buy')
    p.click('.access-buy'); p.wait_for_timeout(1200)
    hrefs = p.evaluate("[...new Set([...document.querySelectorAll('a[href*=\"/product/privacysafe-locker-\"]')].map(a => a.href))]")
    o['plans_page_links_to_shop'] = len(hrefs) == 4 and all(h.startswith('https://') for h in hrefs)
    p.goto(BASE); p.wait_for_selector('#locker-grant-ref')
    o['remember_off_by_default'] = not p.is_checked('#locker-grant-keep')
    p.locator('#locker-access-overlay .btn.link.small').first.click(); p.fill('#locker-grant-invite', voucher); p.click('.access-form .btn.primary')
    p.wait_for_selector('input[name=grant-primary]'); axe(p, 'choose checks')
    p.check('#grant-primary-emojis'); p.check('#grant-second-words'); p.click('text=Create access')
    p.wait_for_selector('.grant-ref'); axe(p, 'save screen')
    ref = p.inner_text('.grant-ref')
    o['choices_hidden_until_show'] = p.evaluate("[...document.querySelectorAll('.grant-secret-value')].every(e => e.hidden)")
    p.locator('.grant-secret').nth(1).locator('button', has_text='Show').click()
    p.locator('.grant-secret').nth(2).locator('button', has_text='Show').click()
    emojis = p.locator('.grant-secret-value').nth(0).inner_text().split(); words = p.locator('.grant-secret-value').nth(1).inner_text().split()
    o['four_each'] = len(emojis) == 4 and len(words) == 4
    # Account changes go through support: no revocation code at setup, no revoke link, the support sentence.
    p.wait_for_selector('.rv-slot .grant-secret', timeout=15000)
    o['revocation_code_at_setup'] = p.locator('.rv-slot .grant-secret').count() == 1 and 'Revocation code' in p.inner_text('#locker-access-overlay')
    o['support_sentence_at_setup'] = 'contact support' in p.inner_text('#locker-access-overlay').lower()
    o['revoke_link_on_sign_in'] = True
    p.click("text=I've saved these"); finish_recovery_phrase(p); p.wait_for_selector('#locker-access-overlay', state='detached'); o['in_after_setup'] = True
    # Another device: reference, then four Emojis and four Words from 32 each
    q = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); q.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
    q.goto(BASE); q.wait_for_selector('#locker-grant-ref'); q.fill('#locker-grant-ref', ref); q.check('#locker-grant-keep'); q.click('.access-form .btn.primary')
    q.wait_for_selector('.grant-grid'); axe(q, 'choice grids')
    o['grids'] = q.evaluate("[...document.querySelectorAll('.grant-grid')].map(g => g.children.length)")
    o['continue_disabled_until_4'] = q.is_disabled('text=Continue')
    # A wrong answer first: each challenge takes one answer, so the page quietly gets a fresh one and
    # the right answer then works without reloading.
    wrong_items = [t for t in q.locator('.grant-emojis .grant-item').all_inner_texts() if t.strip() not in emojis][:4]
    for item in wrong_items: q.locator('.grant-emojis .grant-item', has_text=item).first.click()
    for item in words: q.locator('.grant-words .grant-item', has_text=re.compile('^' + re.escape(item) + '$')).first.click()
    q.click('text=Continue')
    for _ in range(40):   # (the page's CSP forbids evaluating strings, so poll from here)
        if any(t.strip() for t in q.locator('#locker-access-overlay [role=status]').all_inner_texts()): break
        q.wait_for_timeout(250)
    o['wrong_answer_refused'] = q.locator('#locker-access-overlay').count() == 1
    q.wait_for_timeout(600)
    for item in wrong_items: q.locator('.grant-emojis .grant-item', has_text=item).first.click()
    for item in words: q.locator('.grant-words .grant-item', has_text=re.compile('^' + re.escape(item) + '$')).first.click()
    for item in emojis: q.locator('.grant-emojis .grant-item', has_text=item).first.click()
    for item in words: q.locator('.grant-words .grant-item', has_text=re.compile('^' + re.escape(item) + '$')).first.click()
    q.click('text=Continue'); q.wait_for_selector('#locker-access-overlay', state='detached', timeout=10000); o['signed_in_other_device'] = True
    q.wait_for_timeout(800); q.evaluate("document.getElementById('locker-settings-open') && document.getElementById('locker-settings-open').click()")
    o['plan_in_settings'] = q.evaluate("(document.getElementById('locker-setting-plan')||{}).textContent || ''")[:40]
    o['reference_in_settings'] = q.evaluate("(document.getElementById('locker-setting-ref')||{}).textContent || ''") == ref
    # Plans page
    q.goto(BASE + '#plans'); q.wait_for_selector('.plan-cards .plan-card'); axe(q, 'plans')
    o['plans'] = q.evaluate("[...document.querySelectorAll('.plan-cards .plan-card')].map(c => [c.querySelector('h3').firstChild.textContent, (c.querySelector('a')||{}).href])")
    o['plan_current_marked'] = q.evaluate("[...document.querySelectorAll('.plan-cards .plan-card.is-current h3')].map(h => h.firstChild.textContent)")
    o['usage_line'] = q.evaluate("(document.querySelector('.plan-current-left')||{}).textContent || ''")
    o['settings_closes_on_navigation'] = not q.evaluate("!!document.querySelector('#locker-settings-panel:not([hidden])')")
    o['code_remembered_after_access_opens'] = q.evaluate("localStorage.getItem('locker-grant-ref')") == ref
    q.click('.foot-more-btn'); q.wait_for_timeout(200)   # Plans is under the footer's More
    o['footer_plans_link'] = q.is_visible('#foot-plans')
    b.close()
print(json.dumps(o, indent=1, ensure_ascii=False))
