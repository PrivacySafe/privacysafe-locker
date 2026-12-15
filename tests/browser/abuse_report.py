#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Reporting abuse: the recipient's Report this Locker and the footer's Report Abuse open the
# operator's abuse page (links.abuse; https://ivycyber.com/abuse for Ivy Cyber), or the support
# address without one, in a new tab with no referrer. The Locker's code shown to include is its
# stored identifier, never the key. Nothing is sent to the server; there is no report endpoint.
#   BASE=... CHROMIUM=... python3 tests/browser/abuse_report.py
import json, os, urllib.request
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
settings = json.load(urllib.request.urlopen(BASE + 'settings.json'))
want = (settings.get('operator_links') or {}).get('abuse') or ('mailto:' + settings['support_email'] if settings.get('support_email') else None)
o = {'expected_target': want}
try: urllib.request.urlopen(urllib.request.Request(BASE + 'api/report', data=b'{"ident":"x"}', headers={'Content-Type': 'application/json'}, method='POST')); o['no_report_endpoint'] = False
except urllib.error.HTTPError as e: o['no_report_endpoint'] = e.code == 404
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE); s = b.new_context(viewport={'width': 390, 'height': 844}).new_page()
    s.goto(BASE); s.wait_for_selector('#hometiles'); s.wait_for_timeout(300); s.click('#tilememo'); s.fill('#quickmemo', 'abuse report test'); s.click('#quicklock')
    s.wait_for_selector('#lock-options', state='attached'); s.locator('.view-lock .btn.primary').last.click(); s.wait_for_selector('.share-link-row .field', timeout=30000)
    link = s.eval_on_selector('.share-link-row .field', 'e => e.dataset.link || e.value'); frag = link.split('#')[1]; key = frag.split('.')[-1]
    r = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); posts = []
    r.on('request', lambda q: posts.append(q.url) if q.method == 'POST' else None)
    r.goto(link); r.get_by_role('button', name='Open Locker').click(); r.wait_for_selector('#dl-more-btn', timeout=30000); r.click('#dl-more-btn'); r.wait_for_timeout(300)
    a = r.locator('a.report-btn')
    if want:
        o['report_link_goes_to_abuse_page'] = a.count() == 1 and a.get_attribute('href') == want and a.get_attribute('target') == '_blank' and 'noreferrer' in (a.get_attribute('rel') or '')
        code = r.inner_text('.report-code')
        o['code_is_identifier_not_key'] = frag.startswith(code.split('.')[0]) and key not in code and len(code) < 70
        o['footer_report_abuse_same_page'] = r.get_attribute('#foot-abuse', 'href') == want
    else:
        o['no_report_control_without_a_page'] = a.count() == 0
    o['nothing_sent_by_reporting'] = not any('report' in u for u in posts)
    b.close()
print(json.dumps(o, indent=1))
