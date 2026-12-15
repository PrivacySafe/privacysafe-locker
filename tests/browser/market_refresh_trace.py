# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# First-party trace invariance (AUD-082): the shared price file is requested on one
# common schedule whatever the visitor does. Two sessions run on the same controlled
# clock: one idle on the home page, one using Crypto & Payments heavily (payment panel,
# currency conversion after 61 seconds, Market information, currency switches). Their
# price-file requests (count per interval, URL, method, headers) must be identical;
# nothing while the page is hidden; exactly one request on return, no catch-up.
# Needs a disposable local Locker with access off and market_data.file set to $PRICES.
import json, os, sys, time
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
PRICES = os.environ.get('PRICES', '/tmp/nlk/public-data/market-prices.json')
SOLW = 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN'
now = int(time.time())
json.dump({'v': 1, 'source': 'CoinGecko', 'generated': now, 'interval': 60, 'fiats': ['usd', 'aud'],
           'assets': {'sol': {'p': {'usd': '56.32', 'aud': '89.47'}, 't': now - 20, 'c24': 1.6}}}, open(PRICES, 'w'))
o = {'checks': {}, 'errors': []}
def ok(k, v, d=None): o['checks'][k] = bool(v) if d is None else [bool(v), d]

def session(b, use_payments):
    ctx = b.new_context(viewport={'width': 390, 'height': 844})
    p = ctx.new_page(); reqs = []
    p.on('pageerror', lambda e: o['errors'].append(str(e)[:200]))
    def on_req(r):
        if 'market-prices' in r.url:
            reqs.append({'url': r.url.replace(BASE, '/'), 'method': r.method, 'headers': sorted(k for k in r.headers.keys() if k.lower() not in ('referer', 'user-agent', 'sec-ch-ua', 'sec-ch-ua-mobile', 'sec-ch-ua-platform')), 'cookie': 'cookie' in r.headers, 'auth': 'authorization' in r.headers})
    p.on('request', on_req)
    p.clock.install(time=now)   # seconds in this Playwright API
    p.goto(BASE + ('#contact' if use_payments else '')); p.wait_for_timeout(800)
    marks = [len(reqs)]
    if use_payments:
        p.fill('#contact-name', 'Trace'); p.click('.pay-summary'); p.click('.pay-edit .contact-plus'); p.wait_for_selector('.pay-grid')
        p.locator('.pay-grid .svc-pick').filter(has=p.get_by_text('Solana', exact=True)).first.click()
        p.locator('.pay-edit-row input').first.fill(SOLW)
        p.click('.contact-form-actions >> text=Preview'); p.wait_for_selector('#contact-preview .pay-item')
        it = p.locator('#contact-preview .pay-item').first; it.get_by_role('button', name='Pay').click()
        it.locator('.pay-unit').select_option('usd'); it.locator('.pay-amount input').fill('20'); p.wait_for_timeout(300)
    p.clock.run_for(30000); p.wait_for_timeout(300); marks.append(len(reqs))
    p.clock.run_for(31000); p.wait_for_timeout(500); marks.append(len(reqs))   # past 61 s
    if use_payments:
        it = p.locator('#contact-preview .pay-item').first
        it.locator('.pay-unit').select_option('aud'); it.locator('.pay-amount input').fill('35'); p.wait_for_timeout(300)
        it.locator('.pay-market summary').click(); p.wait_for_timeout(300)
        o['conversion_after_61s'] = it.locator('.pay-conv').inner_text()
    p.clock.run_for(60000); p.wait_for_timeout(500); marks.append(len(reqs))
    p.evaluate("Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
    p.clock.run_for(300000); p.wait_for_timeout(300); marks.append(len(reqs))
    p.evaluate("Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
    p.wait_for_timeout(500); marks.append(len(reqs))
    p.clock.run_for(60000); p.wait_for_timeout(500); marks.append(len(reqs))
    ctx.close()
    return marks, reqs

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    idle, idle_reqs = session(b, False)
    used, used_reqs = session(b, True)
    b.close()
o['idle_counts'] = idle; o['payments_counts'] = used
ok('same_request_schedule_with_and_without_payments', idle == used, {'idle': idle, 'payments': used})
ok('one_request_at_start', idle[0] == 1)
ok('nothing_while_hidden', idle[4] == idle[3] and used[4] == used[3])
ok('one_request_on_return_no_catch_up', idle[5] - idle[4] == 1 and used[5] - used[4] == 1)
strip = lambda rs: [(r['url'], r['method'], tuple(r['headers'])) for r in rs]
ok('identical_requests', strip(idle_reqs) == strip(used_reqs))
ok('no_cookies_or_authorization', not any(r['cookie'] or r['auth'] for r in idle_reqs + used_reqs))
ok('fixed_url_no_query', all(r['url'] == '/public-data/market-prices.json' for r in idle_reqs + used_reqs))
ok('conversion_used_the_shared_snapshot', 'Estimated value:' in o.get('conversion_after_61s', '') and 'SOL' in o.get('conversion_after_61s', ''), o.get('conversion_after_61s'))
failed = [k for k, v in o['checks'].items() if v is not True and not (isinstance(v, list) and v[0])]
print(json.dumps(o, indent=1, ensure_ascii=False))
print('FAILED: ' + ', '.join(failed) if failed or o['errors'] else 'ALL OK')
sys.exit(1 if failed or o['errors'] else 0)
