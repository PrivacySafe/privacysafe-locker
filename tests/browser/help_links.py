# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Help links lead to the documentation in the app's language: in English, Japanese and
# Arabic, every help link (footer, Settings, Local Transfer) points into that language's
# folder of https://privacysafe.app/docs/locker/, opens in a new tab and sends
# no referrer.
import json, os
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
DOCS = 'https://privacysafe.app/docs/locker/'
o = {'errors': []}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    for lang in ['en', 'ja', 'ar']:
        p = b.new_context(viewport={'width': 390, 'height': 844}, locale=lang).new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:120]))
        p.add_init_script("try{localStorage.setItem('locker-lang','%s')}catch(e){}" % lang)
        links = []
        for route in ['', '#local']:
            p.goto(BASE + route); p.wait_for_timeout(600)
            links += p.evaluate("[...document.querySelectorAll('a[href^=\"%s\"]')].map(a=>[a.getAttribute('href'),a.target,a.rel])" % DOCS)
        want = DOCS + ('' if lang == 'en' else lang + '/')
        o[lang + '_links_found'] = len(links) >= 3
        o[lang + '_right_language'] = all(h.startswith(want) and (lang != 'en' or not h[len(DOCS):].split('/')[0] in ('ja', 'ar')) for h, _, _ in links)
        o[lang + '_new_tab_no_referrer'] = all(t == '_blank' and 'noreferrer' in r for _, t, r in links)
    b.close()
print(json.dumps(o, indent=1))
