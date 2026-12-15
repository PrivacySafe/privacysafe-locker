# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Upload failures: a dropped connection, a server error, a rejected size, too many uploads.
# Each must show a message (in the page's language), leave Locker usable, and a retry must
# succeed once the network is back. Failures are injected into the real upload request.
import json, os
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
o = {'errors': []}
CASES = [('dropped', None), ('server_error', 500), ('too_large', 413), ('too_many', 429)]
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    for lang in ['en', 'de']:
        for name, status in CASES:
            p = b.new_page(viewport={'width': 390, 'height': 844}); p.on('pageerror', lambda e: o['errors'].append(str(e)[:120]))
            p.add_init_script("try{localStorage.setItem('locker-lang','%s')}catch(e){}" % lang)
            def fail(route):
                if route.request.method == 'POST' and '/up' in route.request.url:
                    if status is None: route.abort('connectionreset')
                    else: route.fulfill(status=status, content_type='application/json', body=json.dumps({'error': 'x'}))
                else: route.continue_()
            p.route('**/*', fail)
            p.goto(BASE); p.wait_for_selector('#hometiles'); p.click('#tilememo'); p.fill('#quickmemo', 'retry me'); p.click('#quicklock')
            p.wait_for_selector('#lock-options', state='attached'); p.locator('.view-lock .btn.primary').last.click(); p.wait_for_timeout(2500)
            shown = p.evaluate("""() => { const t = [...document.querySelectorAll('[role=alert], [role=status], .error, .lock-error, .up-error, .toast')].map(e => e.textContent.trim()).filter(Boolean).join(' | '); return t }""")
            k = '%s_%s' % (lang, name)
            o[k + '_message'] = shown[:160]
            o[k + '_message_shown'] = bool(shown)
            o[k + '_no_link_shown'] = not p.is_visible('.share-link-row .field')
            o[k + '_no_broken_progress'] = 'NaN' not in p.inner_text('body')
            o[k + '_back_on_lock_it'] = p.is_visible('.view-lock .btn.primary')
            # Network back: unroute and retry from wherever the person is left.
            p.unroute('**/*', fail)
            retry = p.locator('.view-lock .btn.primary').last
            if retry.count() and retry.is_visible() and retry.is_enabled():
                retry.click(); p.wait_for_timeout(300)
                if p.locator('[role=alertdialog]').count(): p.click('[role=alertdialog] button:not(.cancel)')
                try: p.wait_for_selector('.share-link-row .field', timeout=20000); o[k + '_retry_works'] = True
                except Exception: o[k + '_retry_works'] = False
            else:
                o[k + '_retry_works'] = False; o[k + '_left_at'] = p.evaluate("location.hash + ' ' + (document.querySelector('main h1, main h2')||{}).textContent")
            p.close()
    b.close()
print(json.dumps(o, indent=1, ensure_ascii=False))
