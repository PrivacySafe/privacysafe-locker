# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Unsent drafts: Locker asks the browser to confirm leaving when a memo has text, and not
# when it's empty or the Locker has been made. Tested by sending the page a cancelable
# "beforeunload" event (whether a browser then shows its prompt is up to the browser).
# Nothing is stored: the draft never reaches localStorage or sessionStorage.
import json, os
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
ASKS = "(() => { const e = new Event('beforeunload', {cancelable: true}); window.dispatchEvent(e); return e.defaultPrevented })()"
o = {'errors': []}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    p = b.new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:120]))
    p.goto(BASE); p.wait_for_selector('#hometiles'); p.click('#tilememo'); p.wait_for_timeout(200)
    o['empty_memo_leaves_quietly'] = not p.evaluate(ASKS)
    p.fill('#quickmemo', 'unsent draft'); p.wait_for_timeout(100)
    o['draft_asks_before_leaving'] = p.evaluate(ASKS)
    o['nothing_stored'] = not p.evaluate("JSON.stringify(Object.assign({}, localStorage)).includes('unsent draft') || JSON.stringify(Object.assign({}, sessionStorage)).includes('unsent draft')")
    p.click('#quicklock'); p.wait_for_selector('#lock-options', state='attached'); p.locator('.view-lock .btn.primary').last.click()
    p.wait_for_selector('.share-link-row .field', timeout=30000)
    o['after_sending_leaves_quietly'] = not p.evaluate(ASKS)
    p.goto(BASE + '#contact'); p.wait_for_selector('#contactview'); p.fill('#contact-name', 'Ada'); p.wait_for_timeout(100)
    o['contact_draft_asks'] = p.evaluate(ASKS)
    b.close()
print(json.dumps(o, indent=1))
