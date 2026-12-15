# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""A recipient opens a memo, leaves the page, then presses Back: the decrypted memo must not
come back from the browser's back/forward cache, and the page raises no console errors.
BASE: an open (no access) Locker. Synthetic memo only."""
import json, os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
MEMO = 'back forward memo ' + os.urandom(5).hex(); o = {'errors': []}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE); c = b.new_context()
    s = c.new_page(); s.goto(BASE); s.wait_for_selector('#hometiles'); s.click('#tilememo'); s.fill('#quickmemo', MEMO); s.click('#quicklock')
    s.wait_for_selector('#lock-options', state='attached'); s.locator('.view-lock .btn.primary').last.click()
    s.wait_for_selector('.share-link-row .field', timeout=30000); link = s.locator('.share-link-row .field').first.get_attribute('data-link')
    r = b.new_context().new_page(); r.on('console', lambda m: m.type == 'error' and o['errors'].append(m.text[:160])); r.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
    r.goto(link)
    if r.is_visible('text=Open Locker'): r.get_by_role('button', name='Open Locker').click()
    r.wait_for_selector('main >> text=' + MEMO, state='attached', timeout=30000); r.wait_for_timeout(500); o['memo_opened'] = MEMO in r.inner_text('body')
    r.goto(BASE + 'weblabels.html'); r.wait_for_load_state('load')
    r.go_back(); r.wait_for_timeout(1500); r.wait_for_load_state('load')
    o['memo_not_shown_after_back'] = MEMO not in r.inner_text('body')
    o['page_html_not_stored'] = r.evaluate("fetch(location.pathname, {cache: 'no-store'}).then(x => x.headers.get('cache-control'))") == 'no-store'
    o['no_console_errors'] = not o['errors']
    b.close()
print(json.dumps(o, indent=1))
bad = [k for k, v in o.items() if v is False]
sys.exit(1 if bad else 0)   # tools/judge-browser.py reads the JSON
