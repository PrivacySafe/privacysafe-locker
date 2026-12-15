#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# The setup link from the welcome email (#invite=...): opening it pre-fills the invitation, clears it
# from the address bar, and sends nothing until the person presses Continue (link previews and
# scanners can't consume it: fragments never reach servers). Continue then redeems it.
#   GBASE=... GCONF=... CHROMIUM=... python3 tests/browser/setup_link.py
import json, os, re, subprocess
from playwright.sync_api import sync_playwright
GBASE = os.environ.get('GBASE', 'http://127.0.0.1:8091/'); GCONF = os.environ['GCONF']; EXE = os.environ.get('CHROMIUM') or None
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
code = re.search(r'[A-Z2-7]{4}(?:-[A-Z2-7]{4}){4}', subprocess.run(['node', os.path.join(ROOT, 'server', 'locker-admin.js'), GCONF, 'invite', '--tier', 'Plus'], capture_output=True, text=True).stdout).group(0)
o = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE); p = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); seen = []
    p.on('request', lambda r: seen.append(r.url))
    p.goto(GBASE + '#invite=' + code); p.wait_for_selector('#locker-grant-invite', timeout=15000); p.wait_for_timeout(800)
    o['prefilled'] = p.input_value('#locker-grant-invite') == code
    o['cleared_from_address_bar'] = '#' not in p.url and code not in p.url
    o['nothing_sent_before_continue'] = not any('/api/access/redeem' in u for u in seen) and not any(code in u for u in seen)
    p.locator('#locker-access-overlay .btn.primary').first.click(); p.wait_for_selector('input[name=grant-primary]', timeout=15000)
    o['continue_redeems'] = True
    b.close()
print(json.dumps(o, indent=1))
