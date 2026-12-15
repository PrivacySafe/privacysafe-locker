# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Per-Locker passphrase, end to end at phone size: the sender adds one (four words, or
# emoji), sees it on its own card, and opens their own Locker without being asked; a
# recipient is asked, a wrong guess is refused without using up the single open, the
# right one opens it however it's typed; Secrets can hand a passphrase to the next
# Locker; too-short passphrases are refused; no accessibility violations (axe).
import json, os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
AXE = open(os.environ['AXE']).read() if os.environ.get('AXE') else None
o = {'errors': [], 'axe': {}}
def watch(p, tag):
    p.on('pageerror', lambda e: o['errors'].append(tag + ': ' + str(e)[:160]))
    p.on('console', lambda m: (m.type == 'error') and o['errors'].append(tag + ' console: ' + m.text[:160]))
def axe(p, name):
    if not AXE: return
    if not p.evaluate('!!window.axe'): p.evaluate(AXE)
    o['axe'][name] = p.evaluate("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v => v.id + ': ' + v.nodes[0].target.join(' '))")
def memo(p, text):
    p.goto(BASE); p.wait_for_selector('#hometiles'); p.click('#tilememo'); p.fill('#quickmemo', text); p.click('#quicklock')
    p.wait_for_selector('#lock-options', state='attached')
    if p.get_attribute('#lock-options', 'hidden') is not None: p.click('.lock-summary-row .btn')
def lock(p):
    p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=30000)
    return p.eval_on_selector('.share-link-row .field', 'e => e.dataset.link || e.value')
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    s = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); watch(s, 'sender')
    memo(s, 'meet at noon'); s.check('#lock-pass')
    words = s.input_value('#lock-pass-value'); o['generated_words'] = len(words.split())
    o['summary'] = s.inner_text('#lock-summary')
    s.select_option('#lock-quick-views', '1'); axe(s, 'lock step with passphrase')
    link = lock(s)
    o['done_card'] = s.is_visible('.share-pass') and words in s.eval_on_selector('.share-pass .field', 'e => e.dataset.link || e.value')
    o['done_card_masked'] = s.eval_on_selector('.share-pass .field', 'e => e.type') == 'password'
    o['share_text_has_pass'] = words in s.inner_text('.share-links')
    # The sender's content is folded under Preview on the Done screen.
    s.wait_for_selector('button.dl-more', timeout=20000); (s.is_visible('.dl-preview > summary') or s.click('button.dl-more')); s.click('.dl-preview > summary')
    s.wait_for_selector('main >> text=meet at noon', timeout=20000)
    o['sender_opens_own'] = 'meet at noon' in s.inner_text('main') and not s.is_visible('#unlock-pass')
    r = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); watch(r, 'recipient')
    r.goto(link); r.get_by_role('button', name='Open Locker').click(); r.wait_for_selector('#unlock-pass', timeout=20000)
    o['prompt'] = r.inner_text('#downloadprogress'); axe(r, 'unlock prompt'); o['unlock_masked'] = r.get_attribute('#unlock-pass', 'type') == 'password'
    r.fill('#unlock-pass', 'wrong words entirely here now ok'); r.click('.pass-form .btn.primary')
    r.wait_for_selector('.pass-form [role=status]:has-text("Incorrect passphrase")', timeout=20000); o['wrong'] = r.inner_text('.pass-form [role=status]')
    r.fill('#unlock-pass', words.upper().replace(' ', '-')); r.click('.pass-form .btn.primary')
    r.wait_for_selector('main >> text=meet at noon', timeout=20000); o['recipient_opened'] = 'meet at noon' in r.inner_text('main')
    x = b.new_context().new_page(); x.goto(link); x.wait_for_timeout(800)
    if x.is_visible('text=Open Locker'): x.get_by_role('button', name='Open Locker').click(); x.wait_for_timeout(1500)
    o['second_visitor_after_single_open'] = x.inner_text('main')[:70]
    # One open, link and passphrase: someone without the passphrase is asked first and
    # downloads nothing, so the recipient's single open is still there.
    memo(s, 'one open kept'); s.check('#lock-pass'); w1 = s.input_value('#lock-pass-value'); s.select_option('#lock-quick-views', '1')
    o['one_open_warning'] = s.is_visible('#lock-one-open-top') or s.is_visible('#lock-one-open')
    link5 = lock(s); o['link_marked'] = bool(re.search(r'#n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.\+[A-Za-z0-9_-]{43}$', link5))   # namespace prefix, then the '+' passphrase marker
    v = b.new_context().new_page(); v.goto(link5); v.get_by_role('button', name='Open Locker').click(); v.wait_for_selector('#unlock-pass', timeout=20000); v.close()
    z = b.new_context().new_page(); z.goto(link5); z.get_by_role('button', name='Open Locker').click(); z.wait_for_selector('#unlock-pass', timeout=20000)
    z.fill('#unlock-pass', w1); z.click('.pass-form .btn.primary'); z.wait_for_selector('main >> text=one open kept', timeout=30000)
    o['open_not_wasted_by_visitor_without_passphrase'] = True
    # Keyless link: the link holds no key; a strong generated passphrase (8 words) by default, so no
    # acknowledgment is asked; a shorter or hand-typed one needs the offline-guessing acknowledgment.
    memo(s, 'posted link'); s.check('#lock-pass'); s.check('#lock-pass-only'); only = s.input_value('#lock-pass-value')
    o['only_words'] = len(only.split()); o['only_summary'] = s.inner_text('#lock-summary')
    o['only_strong_default'] = len(only.split()) == 8 and not s.is_visible('#lock-pass-risk')
    link3 = lock(s); frag = link3.split('#', 1)[1]
    o['only_link_has_no_key'] = bool(re.fullmatch(r'n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.~[A-Za-z0-9_-]{44}',frag))
    o['only_note'] = 'Share the passphrase separately. Weak passphrases can be guessed offline.' in s.inner_text('.share-links')
    t = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); watch(t, 'only-recipient')
    t.goto(link3); t.get_by_role('button', name='Open Locker').click(); t.wait_for_selector('#unlock-pass', timeout=20000)
    t.fill('#unlock-pass', only); import time as _t; t0 = _t.time(); t.click('.pass-form .btn.primary')
    t.wait_for_selector('main >> text=posted link', timeout=30000); o['only_unlock_seconds'] = round(_t.time() - t0, 1); o['only_opened'] = True
    memo(s, 'too short only'); s.check('#lock-pass'); s.check('#lock-pass-only'); s.fill('#lock-pass-value', 'six short words here ok now'); s.locator('.view-lock .btn.primary').last.click(); s.wait_for_timeout(300)
    o['only_too_short'] = s.inner_text('.access-status.bad')
    o['only_typed_needs_ack'] = s.is_visible('#lock-pass-risk') and not s.is_visible('.share-link-row .field')
    # Send the key separately (as privacysafe.link did): a link that only names the Locker, and the key
    memo(s, 'split channels'); keyed = lock(s)
    (s.is_visible('.share-split > summary') or s.click('.share-ways > summary')); s.click('.share-split > summary')
    rows = s.locator('.share-split .share-link')
    nokey = rows.nth(0).locator('.field').input_value(); keyfield = rows.nth(1).locator('.field')
    o['split_key_masked'] = keyfield.get_attribute('type') == 'password'
    rows.nth(1).locator('button', has_text='Show').click(); o['split_show_works'] = keyfield.get_attribute('type') == 'text'
    key = keyfield.input_value()
    # The key is the 43-character link secret alone; the no-key link names the Locker (its public
    # namespace and ID), and the full link is that namespace plus the same secret.
    secret = key
    o['split_link_has_no_key'] = '#@' in nokey and secret not in nokey and len(key) == 43 and re.fullmatch(r'[A-Za-z0-9_-]{43}', key) is not None and keyed.endswith('.' + key) and nokey.split('#@', 1)[1][:35] == keyed.split('#', 1)[1][:35]
    k = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); watch(k, 'split-recipient')
    k.goto(nokey); k.wait_for_selector('#locker-key', timeout=20000); o['split_prompt'] = k.inner_text('#downloadprogress'); axe(k, 'key prompt')
    k.fill('#locker-key', 'A' * 43); k.click('.pass-form .btn.primary'); k.wait_for_selector('.pass-form [role=status]:not(:empty)')
    o['split_wrong_key'] = k.inner_text('.pass-form [role=status]')
    # Entering the key opens it straight away (the key never goes into the address bar).
    k.fill('#locker-key', keyed); k.click('.pass-form .btn.primary')
    k.wait_for_selector('main >> text=split channels', timeout=20000); o['split_opened_with_full_link'] = True; o['split_key_not_in_address_bar'] = key not in k.url
    k2 = b.new_context().new_page(); k2.goto(nokey); k2.wait_for_selector('#locker-key', timeout=20000); k2.fill('#locker-key', key); k2.click('.pass-form .btn.primary')
    k2.wait_for_selector('main >> text=split channels', timeout=20000); o['split_opened_with_key'] = True
    # Emoji, too short, Secrets hand-off
    memo(s, 'emoji one'); s.check('#lock-pass'); s.click('.lock-pass-actions >> text=Emoji'); emo = s.input_value('#lock-pass-value'); o['emoji_count'] = len(emo.split())
    link2 = lock(s)
    q = b.new_context().new_page(); q.goto(link2); q.get_by_role('button', name='Open Locker').click(); q.wait_for_selector('#unlock-pass', timeout=20000)
    q.fill('#unlock-pass', emo.replace(' ', '')); q.click('.pass-form .btn.primary'); q.wait_for_selector('main >> text=emoji one', timeout=20000); o['emoji_opened'] = 'emoji one' in q.inner_text('main')
    memo(s, 'short'); s.check('#lock-pass'); s.fill('#lock-pass-value', 'abc 12'); s.locator('.view-lock .btn.primary').last.click(); s.wait_for_timeout(300)
    o['too_short'] = s.inner_text('.access-status.bad')
    # Moving between screens inside the app (no reload), as people do; a reload forgets it on purpose.
    s.goto(BASE + '#secret'); s.wait_for_timeout(500); (s.is_visible('.secret-list-item') or s.click('.secret-back')); s.click('.secret-list-item[data-mode=passphrase]'); s.wait_for_timeout(300)
    s.locator('.secret-more > summary').first.click(); s.locator('text=Use for my next Locker').first.click(); secret = s.evaluate('window.lockerNextPassphrase')
    s.evaluate("location.hash = ''"); s.wait_for_selector('#hometiles'); s.click('#tilememo'); s.fill('#quickmemo', 'from secrets'); s.click('#quicklock')
    s.wait_for_selector('#lock-options', state='attached'); s.click('.lock-summary-row .btn')
    o['prefilled_from_secrets'] = s.is_checked('#lock-pass') and s.input_value('#lock-pass-value') == secret
    o['secrets_cleared_after'] = s.evaluate('window.lockerNextPassphrase') == ''
    b.close()
print(json.dumps(o, indent=1, ensure_ascii=False))
