# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# The extension's right-click "Send to Locker": what was right-clicked (selected text, or a
# link's address) opens the Locker window with it in the memo box, and the text held in
# session memory is cleared once taken. Runs the real extension; the click handler is the
# one the browser calls (native menus can't be clicked by automation).
import json, os, shutil, tempfile
from playwright.sync_api import sync_playwright
EXE = os.environ.get('CHROMIUM') or None
SRC = os.environ.get('LOCKER_EXTENSION_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'privacysafe-locker-extension')   # the extension repository (sibling or LOCKER_EXTENSION_DIR)
o = {'errors': []}
tmp = tempfile.mkdtemp(); ext = os.path.join(tmp, 'extension'); shutil.copytree(SRC, ext)
with sync_playwright() as pw:
    ctx = pw.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=EXE, channel=None if EXE else 'chromium', headless=True, args=['--disable-extensions-except=' + ext, '--load-extension=' + ext])
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker', timeout=15000)
    o['menu_api_available'] = sw.evaluate("typeof chrome.contextMenus === 'object' && typeof globalThis.lockerMenuClicked === 'function'")
    for case, info, want in [('selection', {'menuItemId': 'locker-send', 'selectionText': 'Meet at the north entrance at 6:30.'}, 'Meet at the north entrance at 6:30.'),
                             ('link', {'menuItemId': 'locker-send', 'linkUrl': 'https://example.org/report.pdf', 'pageUrl': 'https://example.org/'}, 'https://example.org/report.pdf')]:
        with ctx.expect_page(timeout=15000) as ev:
            sw.evaluate("info => globalThis.lockerMenuClicked(info)", info)
        p = ev.value; p.on('pageerror', lambda e: o['errors'].append(str(e)[:120]))
        p.wait_for_selector('#memo', state='attached'); p.wait_for_timeout(800)   # filled even before a server is connected
        o[case + '_in_memo_box'] = p.input_value('#memo') == want
        o[case + '_create_task_shown'] = p.evaluate("document.body.dataset.task") == 'send'
        o[case + '_server_prefilled'] = p.input_value('#origin') == 'https://privacysafe.locker'
        o[case + '_cleared_after_taken'] = p.evaluate("chrome.storage.session.get('locker-pending-memo').then(r => !r['locker-pending-memo'])")
        p.close()
    o['other_menu_ids_ignored'] = sw.evaluate("globalThis.lockerMenuClicked({menuItemId: 'something-else', selectionText: 'x'}).then(() => chrome.storage.session.get('locker-pending-memo')).then(r => !r['locker-pending-memo'])")
    ctx.close()
print(json.dumps(o, indent=1))
