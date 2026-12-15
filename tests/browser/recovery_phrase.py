#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# The 24-word account recovery phrase, end to end on an access-required test server:
# - after setup: the phrase screen (hidden until Show, 24 numbered words, Continue only after
#   "written down"), confirmation of four words (a wrong one refused), then set
# - shown once: no trace of the phrase on the page afterwards, nothing in Settings
# - recovery from another browser: a mistyped phrase refused before anything is sent; an unknown
#   phrase gets the generic answer; the real phrase leads to new choices and ends the old session
# - enrollment is optional (Skip) and only at setup: no offer after sign-in
# - no axe-core violations (WCAG 2.2 A and AA) on the phrase screens
#   GBASE=... GCONF=... CHROMIUM=... AXE=... python3 tests/browser/recovery_phrase.py
import json, os, re, subprocess, sys
from playwright.sync_api import sync_playwright
GBASE = os.environ.get('GBASE', 'http://127.0.0.1:8091/'); GCONF = os.environ['GCONF']; EXE = os.environ.get('CHROMIUM') or None; AXE = os.environ.get('AXE')
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def invite():
    out = subprocess.run(['node', os.path.join(ROOT, 'server', 'locker-admin.js'), GCONF, 'invite', '--tier', 'Plus', '--days', '30'], capture_output=True, text=True).stdout
    return re.search(r'[A-Z2-7]{4}(?:-[A-Z2-7]{4}){4}', out).group(0)
o = {}
def axe(p, name):
    if not AXE: return
    v = p.evaluate("async () => (await axe.run(document.querySelector('#locker-access-overlay'), {runOnly: ['wcag2a','wcag2aa','wcag21aa','wcag22aa']})).violations.map(x => x.id)")
    o.setdefault('axe', {})[name] = v
def setup_access(p):
    p.goto(GBASE); p.wait_for_selector('#locker-grant-ref'); p.wait_for_timeout(400)
    p.locator('#locker-access-overlay .btn.link.small').first.click(); p.fill('#locker-grant-invite', invite()); p.click('.access-form .btn.primary')
    p.wait_for_selector('input[name=grant-primary]'); p.check('#grant-primary-words'); p.click('text=Create access'); p.wait_for_selector('.grant-ref')
    ref = p.inner_text('.grant-ref').strip()
    p.get_by_role('button', name=re.compile('saved', re.I)).first.click()
    return ref
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    c = b.new_context(viewport={'width': 390, 'height': 844}, bypass_csp=bool(AXE)); p = c.new_page()
    if AXE: p.add_init_script(open(AXE).read())
    ref = setup_access(p)
    p.wait_for_selector('.rc-words', state='attached', timeout=15000)
    o['phrase_hidden_until_show'] = p.locator('.rc-words').is_hidden()
    o['continue_needs_written_down'] = p.locator('button', has_text='Continue').last.is_disabled()
    p.locator('.rc-show').click(); words = p.locator('.rc-words li').all_inner_texts()
    o['twenty_four_words'] = len(words) == 24 and all(re.fullmatch(r'[a-z]+', w) for w in words)
    axe(p, 'phrase')
    p.check('#locker-rc-written'); p.locator('button', has_text='Continue').last.click(); p.wait_for_selector('.rc-confirm')
    labels = p.locator('.rc-confirm label').all_inner_texts(); pos = [int(re.search(r'\d+', l).group(0)) - 1 for l in labels]
    o['four_positions'] = len(pos) == 4 and len(set(pos)) == 4
    ins = p.locator('.rc-confirm input')
    for k in range(4): ins.nth(k).fill('wrong')
    p.click('.rc-confirm .btn.primary'); p.wait_for_timeout(300)
    o['wrong_confirmation_refused'] = 'match' in p.inner_text('#locker-access-overlay') and p.locator('.rc-confirm').count() == 1
    axe(p, 'confirm')
    for k, n in enumerate(pos): ins.nth(k).fill(words[n].upper())
    p.click('.rc-confirm .btn.primary'); p.wait_for_selector('text=Recovery phrase set', timeout=15000)
    p.get_by_role('button', name='Done').click(); p.wait_for_timeout(800)
    html = p.content()
    # Phrase words are ordinary words that may also appear in the interface, so look for any run of
    # three consecutive phrase words (in any spacing), and for the phrase list itself.
    flat = re.sub(r'<[^>]+>', ' ', html); flat = ' '.join(flat.split())
    o['phrase_gone_from_page'] = p.locator('.rc-words').count() == 0 and not any(' '.join(words[i:i + 3]) in flat for i in range(22))
    p.click('#locker-settings-open'); p.wait_for_timeout(400)
    body = ' '.join(p.inner_text('body').split())
    o['nothing_in_settings'] = not any(' '.join(words[i:i + 3]) in body for i in range(22)) and 'recovery phrase' not in p.inner_text('#locker-settings-panel').lower()
    # Recovery from another browser.
    r = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); posts = []
    r.on('request', lambda q: posts.append(q.url) if q.method == 'POST' else None)
    r.goto(GBASE); r.wait_for_selector('#locker-grant-ref'); r.get_by_role('button', name='Use your recovery phrase').click(); r.wait_for_selector('#locker-rc-phrase')
    typo = words.copy(); typo[3] = typo[3][:-1] + ('a' if typo[3][-1] != 'a' else 'b')
    r.fill('#locker-rc-phrase', ' '.join(typo)); r.click('#locker-access-overlay .btn.primary'); r.wait_for_timeout(800)
    o['typo_refused_without_sending'] = 'misspelled' in r.inner_text('#locker-access-overlay') and not any('recover' in u for u in posts)
    r.fill('#locker-rc-phrase', ' '.join(words[:23] + [words[23]]))  # the real phrase, numbered and spaced below
    r.fill('#locker-rc-phrase', '\n'.join('%d. %s' % (i + 1, w) for i, w in enumerate(words)))
    r.click('#locker-access-overlay .btn.primary'); r.wait_for_selector('input[name=grant-primary]', timeout=15000)
    o['real_phrase_accepted'] = 'matched' in r.inner_text('#locker-access-overlay')
    r.check('#grant-primary-emojis'); r.locator('#locker-access-overlay .btn.primary').first.click(); r.wait_for_selector('.grant-ref', timeout=15000)
    o['same_access_code_new_choices'] = r.inner_text('.grant-ref').strip() == ref
    p.reload(); p.wait_for_timeout(1500)
    o['old_session_signed_out'] = p.locator('#locker-grant-ref').count() == 1
    # AUD-055: the phrase step comes before confirming. A setup left at the phrase screen was never confirmed:
    # it cannot sign in (and is deleted after 30 minutes).
    def new_access(page):
        page.goto(GBASE); page.wait_for_selector('#locker-grant-ref'); page.wait_for_timeout(400)
        page.locator('#locker-access-overlay .btn.link.small').first.click(); page.fill('#locker-grant-invite', invite()); page.click('.access-form .btn.primary')
        page.wait_for_selector('input[name=grant-primary]'); page.check('#grant-primary-words'); page.click('text=Create access'); page.wait_for_selector('.grant-ref')
        ref = page.inner_text('.grant-ref').strip(); page.locator('.grant-secret button', has_text='Show').first.click()
        words = page.locator('.grant-secret-value').first.inner_text().split()
        page.get_by_role('button', name=re.compile('saved', re.I)).first.click(); page.wait_for_selector('.rc-show', timeout=15000)
        return ref, words
    def sign_in(page, ref, words):
        page.goto(GBASE); page.wait_for_selector('#locker-grant-ref'); page.fill('#locker-grant-ref', ref); page.click('.access-form .btn.primary')
        try: page.wait_for_selector('.grant-item', timeout=30000)   # a Words or an Emojis grid (decoys may be either kind)
        except Exception:   # no grid at all: report what the page said, and fail as an error (never as "cannot sign in")
            sys.stderr.write('sign-in grid did not appear; page said: ' + ' '.join(page.inner_text('#locker-access-overlay').split())[:300] + '\n'); return None
        found = all(page.locator('.grant-item', has_text=re.compile('^' + re.escape(w) + '$')).count() > 0 for w in words)
        if not found: return False   # its words are not even on the grid (unusable references get the same decoy grid)
        for w in words:
            item = page.locator('.grant-item', has_text=re.compile('^' + re.escape(w) + '$'))
            if item.count(): item.first.click()
        page.locator('#locker-access-overlay .btn.primary').last.click(); page.wait_for_timeout(1500)
        return found and page.locator('#locker-access-overlay').count() == 0
    q = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); ref_a, words_a = new_access(q); q.context.close()
    v = b.new_context(viewport={'width': 390, 'height': 844}).new_page()
    o['abandoned_setup_cannot_sign_in'] = sign_in(v, ref_a, words_a) is False; v.context.close()   # the grid appears, without its words
    # Skipping the phrase completes setup; signing in later makes no enrollment offer (AUD-026, AUD-055).
    q2 = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); ref2, access_words = new_access(q2)
    q2.get_by_role('button', name='Skip').click(); q2.wait_for_selector('#locker-access-overlay', state='detached', timeout=30000); q2.context.close()   # setup confirmed, not just clicked
    t = b.new_context(viewport={'width': 390, 'height': 844}).new_page()
    o['skipped_setup_signs_in'] = sign_in(t, ref2, access_words) is True
    o['no_offer_at_sign_in'] = t.locator('text=Protect your access').count() == 0 and t.locator('#locker-access-overlay').count() == 0
    # Optional at setup: Skip signs in without a phrase.
    u = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); setup_access(u)
    u.wait_for_selector('.rc-show', timeout=15000); u.get_by_role('button', name='Skip').click(); u.wait_for_selector('#locker-access-overlay', state='detached', timeout=30000)
    o['skip_signs_in_without_phrase'] = u.locator('#locker-access-overlay').count() == 0
    b.close()
print(json.dumps(o, indent=1))
