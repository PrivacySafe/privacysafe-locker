# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# "Remember my access code": a code is remembered only after it opens access (the access
# test checks that part); a mistyped code isn't; anything stored that isn't a valid code is
# ignored and cleared; unchecking forgets at once; where storage is blocked, it's hidden.
import json, os
from playwright.sync_api import sync_playwright
GBASE = os.environ.get('GBASE', 'http://127.0.0.1:8091/'); EXE = os.environ.get('CHROMIUM') or None
o = {'errors': []}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    c = b.new_context(); p = c.new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:120]))
    p.goto(GBASE); p.wait_for_selector('#locker-grant-ref')
    p.click('#locker-grant-ref'); p.keyboard.press('End'); p.keyboard.insert_text('ABCDEFGHJKLM'); p.check('#locker-grant-keep')
    p.click('.access-form .btn.primary'); p.wait_for_timeout(1500)
    o['mistyped_code_not_remembered'] = p.evaluate("localStorage.getItem('locker-grant-ref')") is None
    p.evaluate("localStorage.setItem('locker-grant-ref', 'not a code <script>')"); p.reload(); p.wait_for_selector('#locker-grant-ref')
    o['invalid_stored_value_ignored'] = p.input_value('#locker-grant-ref') == 'PSF-' and not p.is_checked('#locker-grant-keep')
    o['invalid_stored_value_cleared'] = p.evaluate("localStorage.getItem('locker-grant-ref')") is None
    p.evaluate("localStorage.setItem('locker-grant-ref', 'PSF-ABCD-EFGH-JKLM')"); p.reload(); p.wait_for_selector('#locker-grant-ref')
    o['valid_code_prefilled'] = p.input_value('#locker-grant-ref') == 'PSF-ABCD-EFGH-JKLM' and p.is_checked('#locker-grant-keep')
    p.uncheck('#locker-grant-keep'); p.wait_for_timeout(100)
    o['unchecking_forgets_at_once'] = p.evaluate("localStorage.getItem('locker-grant-ref')") is None
    q = b.new_page(); q.add_init_script("Storage.prototype.setItem = function () { throw new Error('blocked') }")
    q.goto(GBASE); q.wait_for_selector('#locker-grant-ref')
    o['hidden_when_storage_blocked'] = not q.is_visible('#locker-grant-keep')
    b.close()
print(json.dumps(o, indent=1))
