# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Privacy Pass and Crypto & Payments together, on a real split deployment.

A contact card with payment methods is locked with a genuine Privacy Pass token
(issuer and upload roles separate), opened by a recipient, and paid with a currency
amount converted from the shared price file that the upload role serves. Checks:
- one token issued with the access credential; the upload carries only the token;
- the price file request carries no cookie, credential, token or referrer, and every
  page asks for it whether or not payments are used;
- nothing goes to any other origin (no CoinGecko, no wallet or address services);
- the card's addresses, note and name never appear in any request (canaries);
- the conversion uses the deployment's price file, and the payment link is exact.

Needs the environment of private_token_e2e.py (PTBASE, PTCONF, PTDIR, PTSERVER,
PTUSER), and PTPRICES: the deployment's market_data.file (written here with
synthetic prices, then removed). Synthetic data only.
"""
import json, os, pwd, subprocess, sys, time
from decimal import Decimal, ROUND_HALF_UP
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
BASE = os.environ.get('PTBASE', 'https://locker-wp.test/'); HOST = urlparse(BASE).hostname; ORIGIN = BASE.rstrip('/')
CONF = os.environ['PTCONF']; DIR = os.environ.get('PTDIR', os.path.dirname(CONF))
SERVER = os.environ.get('PTSERVER') or os.path.join(os.path.dirname(__file__), '..', '..', 'server'); EXE = os.environ.get('CHROMIUM') or None
PRICES = os.environ.get('PTPRICES', '/opt/locker-test/public-data/market-prices.json')
AS = ['runuser', '-u', os.environ['PTUSER'], '--'] if os.environ.get('PTUSER') else []
TAPROOT = 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0'
SOLW = 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN'
NAME, NOTE = 'Canary Person ' + os.urandom(3).hex(), 'canary note ' + os.urandom(3).hex()
CANARIES = [TAPROOT, SOLW, NAME, NOTE]
BTC_USD = '87654.321'

def node(js):
    return json.loads(subprocess.check_output(AS + ['node', '-e', js], cwd=DIR).decode())
grant = node("""const fs=require('fs'),c=require('crypto'),A=require(%r),G=require(%r);const cfg=JSON.parse(fs.readFileSync(%r));A.validate(cfg);
const t=G.redeem(cfg,G.createInvite(cfg,'Plus',7)),o=G.setup(cfg,t,'words','none');G.setRevocation(cfg,o.enroll,c.randomBytes(32).toString('base64url'));
console.log(JSON.stringify({session:G.confirm(cfg,t).token,gid:o.gid}));""" % (os.path.join(SERVER, 'access.js'), os.path.join(SERVER, 'grants.js'), CONF))

# Synthetic prices in the deployment's file, owned like the market-data service's own.
now = int(time.time())
os.makedirs(os.path.dirname(PRICES), exist_ok=True)
with open(PRICES + '.tmp', 'w') as f:
    json.dump({'v': 1, 'source': 'CoinGecko', 'generated': now, 'interval': 60, 'fiats': ['usd', 'eur', 'gbp', 'aud', 'cad'],
               'assets': {'btc': {'p': {'usd': BTC_USD}, 't': now - 20}, 'sol': {'p': {'usd': '50.5'}, 't': now - 20}}}, f)
try:
    u = pwd.getpwnam('locker-market'); os.chown(PRICES + '.tmp', u.pw_uid, u.pw_gid)
except KeyError: pass
os.chmod(PRICES + '.tmp', 0o644); os.replace(PRICES + '.tmp', PRICES)

o = {}; seen = []; errors = []
def rec(tag):
    def f(r):
        try: body = (r.post_data_buffer or b'').decode('latin-1')
        except Exception: body = ''
        seen.append({'tag': tag, 'url': r.url.split('#')[0], 'method': r.method, 'headers': r.headers, 'body': body})
    return f
def poll(p, js, timeout=20):
    end = time.time() + timeout
    while time.time() < end:
        if p.evaluate(js): return True
        time.sleep(0.25)
    return False
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=EXE, args=['--host-resolver-rules=MAP %s 127.0.0.1' % HOST])
        ctx = b.new_context(ignore_https_errors=True, viewport={'width': 390, 'height': 844}); ctx.on('request', rec('sender'))
        p = ctx.new_page(); p.on('pageerror', lambda e: errors.append('sender: ' + str(e)[:160]))
        p.goto(BASE); p.evaluate("t => sessionStorage.setItem('locker-access-token', t)", grant['session'])
        with p.expect_response(lambda r: '/api/access/status' in r.url, timeout=20000): p.reload()
        OPEN = "(() => { const e = document.getElementById('locker-access-overlay'); return !e || e.hidden || getComputedStyle(e).display === 'none'; })()"
        o['access_session_accepted'] = poll(p, OPEN, 20)
        if not o['access_session_accepted']: print(json.dumps(o)); raise SystemExit('access overlay did not clear')
        p.goto(BASE + '#contact'); p.wait_for_selector('#contactview')
        p.fill('#contact-name', NAME); p.click('.pay-summary')
        def add(name):
            p.click('.pay-edit .contact-plus'); p.wait_for_selector('.pay-grid')
            p.locator('.pay-grid .svc-pick').filter(has=p.get_by_text(name, exact=True)).first.click()
            return p.locator('.pay-edit-row').last
        row = add('Bitcoin'); row.locator('input').first.fill(TAPROOT); row.locator('input').first.blur(); p.wait_for_timeout(150)
        row.locator('.pay-more summary').click(); row.locator('.pay-more textarea').fill(NOTE)
        row = add('Solana'); row.locator('input').first.fill(SOLW); row.locator('input').first.blur(); p.wait_for_timeout(150)
        o['format_only_wording'] = 'ownership not verified' in row.locator('.pay-ok').inner_text().lower()
        p.click('.contact-form-actions .btn.primary'); p.wait_for_selector('text=Ready to encrypt'); p.get_by_role('button', name='Lock it').last.click()
        p.wait_for_selector('.share-link-row .field', timeout=60000); link = p.eval_on_selector('.share-link-row .field', 'e=>e.dataset.link||e.value')
        issue = [r for r in seen if r['method'] == 'POST' and r['url'].endswith('/api/access/upload-token')]
        up = [r for r in seen if r['method'] == 'POST' and urlparse(r['url']).path == '/up']
        o['one_token_issued_with_access_credential'] = len(issue) == 1 and issue[0]['headers'].get('x-locker-access') == grant['session']
        o['upload_carries_token_not_credential'] = len(up) == 1 and up[0]['headers'].get('authorization', '').startswith('PrivateToken token="') \
            and 'x-locker-access' not in up[0]['headers'] and 'cookie' not in up[0]['headers']

        rc = b.new_context(ignore_https_errors=True, viewport={'width': 360, 'height': 780}, locale='en-US'); rc.on('request', rec('recipient'))
        r = rc.new_page(); r.on('pageerror', lambda e: errors.append('recipient: ' + str(e)[:160]))
        r.goto(link); r.get_by_role('button', name='Open Locker').click(); r.wait_for_selector('.pay-view', timeout=30000)
        btc = r.locator('.pay-item').first; btc.get_by_role('button', name='Pay').click(); r.wait_for_selector('.pay-qr img')
        o['owner_note_shown'] = NOTE in btc.locator('.pay-panel').inner_text()
        o['safety_warning_shown'] = 'Cryptocurrency payments are generally irreversible.' in btc.locator('.pay-safety').evaluate('e => e.textContent')
        btc.locator('.pay-unit').select_option('usd'); btc.locator('.pay-amount input').fill('20'); r.wait_for_timeout(800)
        want = str((Decimal('20') / Decimal(BTC_USD)).quantize(Decimal('0.00000001'), rounding=ROUND_HALF_UP)).rstrip('0')
        conv = btc.locator('.pay-conv').inner_text()
        o['conversion_from_deployment_prices'] = [want in conv and '87,654' in conv, conv]
        btc.locator('.pay-amount .btn.primary').click(); r.wait_for_timeout(300)
        o['amount_fixed'] = [('Amount: ' + want + ' BTC') in btc.locator('.pay-fixed').inner_text(), btc.locator('.pay-fixed').inner_text()]
        o['wallet_link_exact'] = btc.get_by_role('link', name='Open in wallet').get_attribute('href') == 'bitcoin:%s?amount=%s' % (TAPROOT, want)
        # A page that never touches payments asks for the same price file.
        h = rc.new_page(); h.goto(BASE); h.wait_for_timeout(1500)
        b.close()

    prices = [x for x in seen if urlparse(x['url']).path == '/public-data/market-prices.json']
    o['price_file_requested_by_every_page'] = [len({x['tag'] for x in prices}) == 2 and len(prices) >= 3, len(prices)]
    # The browser-side view lists an omitted Referer as an empty value; only a non-empty one is sent.
    o['price_requests_carry_nothing'] = all(not any(x['headers'].get(k) for k in ('cookie', 'authorization', 'x-locker-access', 'referer')) and x['method'] == 'GET' and not urlparse(x['url']).query for x in prices)
    # What the server actually received, when the test router logs requests (ROUTE_LOG).
    if os.environ.get('ROUTE_LOG') and os.path.exists(os.environ['ROUTE_LOG']):
        got = [json.loads(l) for l in open(os.environ['ROUTE_LOG']) if '/public-data/market-prices.json' in l]
        got = got[-len(prices):] if prices else []
        o['server_received_nothing_identifying'] = [bool(got) and all(not g.get('access') and not g.get('cookie') and not g.get('scheme') and not g.get('referer') for g in got), len(got)]
    off = sorted({urlparse(x['url']).netloc for x in seen if not (x['url'].startswith(ORIGIN) or x['url'].startswith('data:') or x['url'].startswith('blob:'))})
    o['no_other_origins'] = [not off, off]
    leaks = [(x['tag'], c[:10], x['method'], urlparse(x['url']).path) for x in seen for c in CANARIES if c in x['url'] + json.dumps(x['headers']) + x['body']]
    o['canaries_never_sent'] = [not leaks and len(seen) > 20, leaks[:5], len(seen)]
    o['no_page_errors'] = [not errors, errors[:3]]
finally:
    subprocess.call(AS + ['node', '-e', "const fs=require('fs'),A=require(%r),G=require(%r);const cfg=JSON.parse(fs.readFileSync(%r));A.validate(cfg);G.terminate(cfg,%r)"
        % (os.path.join(SERVER, 'access.js'), os.path.join(SERVER, 'grants.js'), CONF, grant['gid'])], cwd=DIR)
    try: os.remove(PRICES)
    except FileNotFoundError: pass

bad = [k for k, v in o.items() if v is not True and not (isinstance(v, list) and v[0] is True)]
print(json.dumps(o, indent=1, ensure_ascii=False))
print('FAILED: ' + ', '.join(bad) if bad else 'ALL OK')
sys.exit(1 if bad else 0)
