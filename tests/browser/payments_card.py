# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Crypto & Payments end to end: the sender adds payment methods (with checks and
# warnings), locks the card; the recipient opens it, picks an amount in dollars,
# confirms it, and scans the QR code. Also checks: every request stays on the Locker
# origin, the price file is fetched by every page at start (with no cookies), the
# CIA disclaimer is exact, x402 never pays, concealment closes the QR code, and the
# layout fits a 320-pixel phone with 44-pixel touch targets.
# Needs a disposable local Locker with access off and market_data.file set to
# $PRICES (see README.md). Writes that file itself.
import json, os, sys, time, base64
from decimal import Decimal, ROUND_HALF_UP
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
PRICES = os.environ.get('PRICES', '/tmp/nlk/public-data/market-prices.json'); OUT = os.environ.get('OUT', '/tmp/locker-payments'); os.makedirs(OUT, exist_ok=True)
JSQR = os.path.join(os.path.dirname(__file__), '..', '..', 'client', 'payments', 'node_modules', 'jsqr', 'dist', 'jsQR.js')
CIA = '2tkoGDwxfhGhHQrFFMJeVKwif75yGwgoyE9WM7UDpump'
SAFETY = ('Important: Cryptocurrency payments are generally irreversible. Before sending, verify the asset, network, receiving address, amount, invoice, and any required memo or destination tag. Sending unsupported tokens, using the wrong network, or providing incorrect or outdated payment information may result in permanent loss of funds. '
  'PrivacySafe Locker does not process, authorize, monitor, or reverse cryptocurrency payments. Always verify payment details independently and review the transaction in your wallet before approving it.')
DISCLAIMER = '⚠️ Disclaimer: This coin was named after John Kiriakou by fans and is not administered or controlled by him, Ivy Cyber LLC, or PrivacySafe Foundation, Inc. All investments carry risk. This is not financial or investment advice.'
CHECK_FULL = 'Check the full address, network and amount in your wallet, not just the first and last characters.'
TAPROOT = 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0'
SOLW = 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN'
XMR = '44AFFq5kSiGBoZ4NMDwYtN18obc8AemS33DBLWs3H7otXft3XjrpDtQGv7SqSsaBYBb98uNbr2VBBEt7f2wfn3RVGQBEP3A'
BTC_USD = '98765.4321'
CANARIES = [TAPROOT, SOLW, XMR, 'rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh', 'Thanks for lunch', 'Sam Example', 'api.example.com/report']
now = int(time.time())
SOURCE = os.environ.get('PRICE_SOURCE', 'CoinGecko')  # or PriceDB (the alternative source)
json.dump({'v': 1, 'source': SOURCE, 'generated': now, 'interval': 60, 'batch': 60 if SOURCE == 'CoinGecko' else 600, 'fiats': ['usd', 'eur', 'gbp', 'aud', 'cad'], 'assets': {
    'usdc-eth': {'p': {'usd': '0.9998'}, 't': now - 30},
    'sol': {'p': {'usd': '56.32', 'aud': '89.47'}, 't': now - 30, 'c24': 1.6, 'mc': 34500000000},
    'btc': {'p': {'usd': BTC_USD, 'eur': '90000.5', 'aud': '150000.12'}, 't': now - 30, 'c1': 0.5, 'c6': 1.25, 'c6s': 'local', 'c24': -1.23, 'mc': 1900000000000},
    'cia-sol': {'p': {'usd': '0.000003731'}, 't': now - 30, 'c1': 6.1, 'c1s': 'pool', 'c6': 3.95, 'c6s': 'pool', 'c24': 4, 'mc': 11705, 'liq': 12787, 'info': {'mintAuth': False, 'freezeAuth': False, 'top10': 31.5}}}},
    open(PRICES, 'w'))
X402 = base64.b64encode(json.dumps({'x402Version': 2, 'resource': {'url': 'https://api.example.com/report', 'description': 'Weekly report', 'mimeType': 'application/json'},
    'accepts': [{'scheme': 'exact', 'network': 'eip155:8453', 'amount': '250000', 'asset': '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', 'payTo': '0x209693Bc6afc0C5328bA36FaF03C514EF312287C', 'maxTimeoutSeconds': 60}]}).encode()).decode()

o = {'errors': [], 'offorigin': [], 'cookies': [], 'layout': [], 'wcag': [], 'checks': {}}
# Optional: AXE=<axe.min.js> runs WCAG 2.0/2.1/2.2 A and AA rules at each payments state,
# in SCHEME=light or dark (the checker's script needs CSP bypassed; CSP is tested elsewhere).
AXE = open(os.environ['AXE']).read() if os.environ.get('AXE') else None
SCHEME = os.environ.get('SCHEME', 'light')
CTX = {'bypass_csp': True} if AXE else {}
def audit(page, name):
    if not AXE: return
    if not page.evaluate("typeof axe !== 'undefined'"): page.add_script_tag(content=AXE)
    v = page.evaluate("""async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}, resultTypes: ['violations']}))
      .violations.map(v => ({id: v.id, n: v.nodes.length, at: v.nodes.slice(0, 3).map(x => x.target.join(' ')), why: v.nodes[0] && v.nodes[0].failureSummary.slice(0, 200)}))""")
    if v: o['wcag'].append({name: v})
origin = BASE.rstrip('/')
MEASURE = '''(()=>{const w=document.documentElement.clientWidth,wide=[],small=[];
 for(const el of document.querySelectorAll('main *, .sheet-card *')){const r=el.getBoundingClientRect();if(r.width&&r.right>w+1&&!el.closest('pre,.share-link-row'))wide.push(el.tagName+'.'+String(el.className).slice(0,30))}
 for(const el of document.querySelectorAll('.pay-edit button, .pay-view button, .pay-view a[href], .sheet-card button, .pay-view summary, .pay-edit summary')){if(el.offsetParent===null||el.closest('.sr-only'))continue;const r=el.getBoundingClientRect();if(!el.matches('p a')&&(r.height<44||r.width<44))small.push((el.className||el.tagName).toString().slice(0,30)+' '+Math.round(r.width)+'x'+Math.round(r.height))}
 return {overflow:document.documentElement.scrollWidth-w,wide:[...new Set(wide)].slice(0,6),small:[...new Set(small)].slice(0,8)}})()'''
def watch(p, tag):
    p.on('console', lambda m: (m.type == 'error') and o['errors'].append(tag + ': ' + m.text[:200]))
    p.on('pageerror', lambda e: o['errors'].append(tag + ' pageerror: ' + str(e)[:200]))
    def req(r):
        if not (r.url.startswith(origin) or r.url.startswith('data:') or r.url.startswith('blob:')): o['offorigin'].append(tag + ' ' + r.url[:120])
        if 'market-prices' in r.url and r.headers.get('cookie'): o['cookies'].append(tag)
        if 'market-prices' in r.url: o['checks'].setdefault('price_fetches', []).append(tag)
        # Canary disclosure: no request (URL, headers or body, to any origin) carries the
        # card's plaintext payment details, note or name. The card travels encrypted.
        try: body = (r.post_data_buffer or b'').decode('latin-1')
        except Exception: body = ''
        seen = r.url.split('#')[0] + json.dumps(r.headers) + body
        for c in CANARIES:
            if c in seen: o.setdefault('canary', []).append(tag + ' ' + c[:12] + ' in ' + r.method + ' ' + r.url.split('#')[0][:80])
        o.setdefault('requests', 0); o['requests'] += 1
    p.on('request', req)
def shot(page, loc, path):
    # A tall viewport for screenshots, so the sticky header doesn't cover the element.
    v = page.viewport_size; page.set_viewport_size({'width': v['width'], 'height': 2600}); page.wait_for_timeout(150)
    loc.screenshot(path=path); page.set_viewport_size(v)
def check(p, name):
    m = p.evaluate(MEASURE)
    if m['overflow'] > 0 or m['wide'] or m['small']: o['layout'].append({name: m})
def ok(name, cond, detail=''):
    o['checks'][name] = bool(cond) if not detail else [bool(cond), detail]
def add(p, name):
    p.click('.pay-edit .contact-plus')
    try: p.wait_for_selector('.pay-grid', timeout=5000)
    except Exception:
        p.screenshot(path=OUT + '/add-failed.png'); print(json.dumps(o['errors'])); raise
    p.locator('.pay-grid .svc-pick').filter(has=p.get_by_text(name, exact=True)).first.click()
    return p.locator('.pay-edit-row').last
DEC = {}
def decode(page, img_locator):
    # Decoded in a separate blank page: Locker's CSP (rightly) blocks injected scripts.
    src = img_locator.get_attribute('src')
    d = DEC.get('page')
    if d is None:
        d = DEC['page'] = DEC['browser'].new_page(); d.goto('about:blank'); d.add_script_tag(path=JSQR)
    return d.evaluate("""src => new Promise(ok => { const img = new Image(); img.onload = () => { const n = img.naturalWidth * 2, c = document.createElement('canvas'); c.width = c.height = n;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.drawImage(img, 0, 0, n, n);
      const r = jsQR(g.getImageData(0, 0, n, n).data, n, n); ok(r ? r.data : null) }; img.src = src })""", src)

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE); DEC['browser'] = b
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, color_scheme=SCHEME, **CTX)
    p = ctx.new_page(); watch(p, 'sender')
    p.goto(BASE + '#contact'); p.wait_for_selector('#contactview')
    p.fill('#contact-name', 'Sam Example')
    ok('section_collapsed_by_default', not p.locator('.pay-details').get_attribute('open') is not None)
    p.click('.pay-summary')
    row = add(p, 'Bitcoin'); f = row.locator('input').first
    f.fill('bc1qnotvalid'); f.blur(); p.wait_for_timeout(100)
    ok('invalid_btc_message', 'valid Bitcoin address' in row.locator('.contact-err').inner_text())
    f.fill('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'); f.blur(); p.wait_for_timeout(100)
    ok('looks_like_ethereum', 'looks like a Ethereum' in row.locator('.contact-err').inner_text() or 'Ethereum' in row.locator('.contact-err').inner_text())
    f.fill(TAPROOT); f.blur(); p.wait_for_timeout(100)
    ok('taproot_checked_format_only', row.locator('.pay-ok').inner_text().strip() == '✓ Taproot: address format checked locally. Ownership not verified.' and row.locator('.contact-err').is_hidden(), row.locator('.pay-ok').inner_text())
    # The label, the requested amount (in a currency) and a private note sit under one folded "more" control.
    ok('more_folded_by_default', row.locator('.pay-more').get_attribute('open') is None)
    row.locator('.pay-more summary').click()
    row.locator('.pay-more input').nth(0).fill('Tips')
    row.locator('.pay-more input').nth(1).fill('25'); row.locator('.pay-more select').select_option('aud')
    row.locator('.pay-more textarea').fill('Thanks for lunch')
    row = add(p, 'CIA (John Kiriakou Fan Community)')
    d = row.locator('.pay-disclaimer')
    ok('cia_disclaimer_exact', d.inner_text().strip() == DISCLAIMER, d.inner_text()[:80])
    ok('cia_profile_link', d.locator('a').get_attribute('href') == 'https://privacysafe.social/@JohnKiriakou' and 'noreferrer' in d.locator('a').get_attribute('rel'))
    f = row.locator('input').first
    f.fill('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'); f.blur(); p.wait_for_timeout(100)
    ok('program_id_refused', 'program or token address' in row.locator('.contact-err').inner_text(), row.locator('.contact-err').inner_text())
    f.fill(CIA); f.blur(); p.wait_for_timeout(100)
    ok('token_mint_refused_as_recipient', 'program or token address' in row.locator('.contact-err').inner_text())
    f.fill(SOLW); f.blur(); p.wait_for_timeout(100)
    ok('solana_format_only', row.locator('.pay-ok').inner_text().strip() == '✓ Solana: address format checked locally. Ownership not verified.', row.locator('.pay-ok').inner_text())
    # A known token's mint entered as "Other Solana token" becomes that token.
    spl = add(p, 'Other Solana token'); ins = spl.locator('input')
    ins.nth(2).fill('FREE'); ins.nth(0).fill(SOLW); ins.nth(1).fill(CIA); ins.nth(1).blur(); p.wait_for_timeout(200)
    ok('known_mint_becomes_canonical', p.locator('.pay-edit-row').last.get_attribute('data-asset') == 'cia-sol' and p.locator('.pay-edit-row').last.locator('.pay-disclaimer').count() == 1)
    p.locator('.pay-edit-row').last.locator('.contact-remove').click()
    row = add(p, 'XRP'); row.locator('input').nth(0).fill('rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh'); row.locator('input').nth(1).fill('12345')
    row = add(p, 'Monero'); row.locator('input').first.fill(XMR)
    row = add(p, 'x402'); row.locator('textarea').fill('PAYMENT-REQUIRED: ' + X402); row.locator('textarea').blur(); p.wait_for_timeout(100)
    ok('x402_parsed', 'api.example.com/report' in row.locator('.pay-ok').inner_text())
    signed = add(p, 'x402'); signed.locator('textarea').fill(json.dumps({'x402Version': 2, 'accepted': {}, 'payload': {'signature': '0xdead'}})); signed.locator('textarea').blur(); p.wait_for_timeout(100)
    ok('x402_signed_refused', 'signed payment' in signed.locator('.contact-err').inner_text())
    signed.locator('.contact-remove').click()
    check(p, 'editor-390'); audit(p, 'editor'); shot(p, p.locator('.pay-edit'), OUT + '/editor.png')
    ok('count_badge', p.locator('.pay-count').inner_text() == '5', p.locator('.pay-count').inner_text())
    p.click('.contact-form-actions .btn.primary'); p.wait_for_selector('text=Ready to encrypt'); p.get_by_role('button', name='Lock it').last.click()
    p.wait_for_selector('.share-link-row .field', timeout=20000); link = p.eval_on_selector('.share-link-row .field', 'e=>e.dataset.link||e.value')

    rc = b.new_context(viewport={'width': 320, 'height': 640}, locale='en-AU', color_scheme=SCHEME, **CTX); r = rc.new_page(); watch(r, 'recipient')
    r.goto(link); r.get_by_role('button', name='Open Locker').click(); r.wait_for_selector('.pay-view'); r.wait_for_timeout(300)
    ok('five_methods_shown', r.locator('.pay-item').count() == 5)
    ok('address_shortened', r.locator('.pay-item').first.locator('.contact-handle').inner_text() == TAPROOT[:8] + '…' + TAPROOT[-6:])
    check(r, 'recipient-320'); shot(r, r.locator('.pay-view'), OUT + '/recipient.png')
    # Exports leave payment information out unless the person opts in (AUD-079).
    def vcf():
        # The real path: click Save contact and read the downloaded file (unfolding vCard lines).
        with r.expect_download() as dl: r.locator('.contact-save').click()
        return open(dl.value.path(), encoding='utf-8', newline='').read().replace('\r\n ', '')
    po = r.locator('.contact-payopt input')
    ok('export_pay_off_by_default', po.count() == 1 and not po.is_checked() and TAPROOT not in vcf() and 'PAYMENT' not in vcf())
    po.check(); r.wait_for_timeout(100)
    v2 = vcf(); ok('export_pay_opt_in', TAPROOT in v2 and 'X-PRIVACYSAFE-PAYMENT' in v2, [po.is_checked(), r.locator('.contact-save').count(), v2[-400:]])
    po.uncheck(); r.wait_for_timeout(100)
    ok('export_pay_off_again', TAPROOT not in vcf())
    btc = r.locator('.pay-item').first; btc.get_by_role('button', name='Pay').click(); r.wait_for_selector('.pay-qr img')
    ok('qr_plain_address', decode(r, btc.locator('.pay-qr img')) == 'bitcoin:' + TAPROOT)
    panel = btc.locator('.pay-panel').inner_text()
    ok('owner_note_and_request_shown', 'Note from the card owner: Thanks for lunch' in panel and 'Requested: A$25' in panel, panel[:300])
    ok('request_prefilled_not_applied', btc.locator('.pay-amount input').input_value() == '25' and btc.locator('.pay-unit').input_value() == 'aud' and btc.locator('.pay-fixed').count() == 0)
    # The fixed warning is folded behind a one-line summary; opening it shows the exact text.
    ok('safety_folded_with_summary', btc.locator('.pay-safety').get_attribute('open') is None and 'generally irreversible' in btc.locator('.pay-safety summary').inner_text())
    btc.locator('.pay-safety summary').click(); r.wait_for_timeout(100)
    safety = ' '.join(' '.join(btc.locator('.pay-safety p').all_inner_texts()).split())
    # The address advice is folded into the same disclosure, condensed, before the exact fixed warning.
    ok('safety_warning_exact', safety == CHECK_FULL + ' ' + ' '.join(SAFETY.split()), safety[:160])
    ok('no_first_last_advice', CHECK_FULL not in btc.locator('.pay-qr').inner_text() and "Checking only the first and last characters isn't enough." not in panel and 'check that the first and last' not in panel)
    ok('qr_line_scan_with_wallet', 'Scan with your wallet.' in btc.locator('.pay-panel').inner_text() and 'Locker does not send or hold funds.' in btc.locator('.pay-panel').inner_text())
    # Freshness, worked through the shared snapshot (AUD-082 keeps the page from fetching itself).
    snap = "(f => { const m = window.lockerApp.market; window.__orig = window.__orig || m.snapshot; const t = JSON.parse(window.__orig()); f(t); m.snapshot = () => JSON.stringify(t) })"
    def conv_with(js, amount):
        r.evaluate(snap + "(t => {" + js + "})"); btc.locator('.pay-amount input').fill('1'); btc.locator('.pay-amount input').fill(amount); r.wait_for_timeout(300)
        return btc.locator('.pay-conv').inner_text()
    btc.locator('.pay-unit').select_option('usd')
    c = conv_with("t.assets.btc.t = Math.floor(Date.now()/1000) - 200", '10')
    # A price a few minutes old is still used, with no extra note under the amount
    # (the credit line already says prices are retrieved privately in batches).
    ok('stale_price_used_without_note', 'BTC' in c and 'fetched privately' not in c and btc.locator('.pay-conv .pay-note').count() == 0 and not btc.locator('.pay-amount .btn.primary').is_disabled(), c)
    shot(r, btc.locator('.pay-amount'), OUT + '/stale-price.png')
    if SOURCE == 'CoinGecko':
        c = conv_with("t.assets.btc.t = Math.floor(Date.now()/1000) - 400", '10')
        ok('refused_after_5_minutes', 'out of date' in c and btc.locator('.pay-amount .btn.primary').is_disabled(), c)
    else:
        # The alternative source publishes about every 10 minutes: used up to 12.
        c = conv_with("t.assets.btc.t = Math.floor(Date.now()/1000) - 600", '10')
        ok('other_source_used_at_10_minutes', 'out of date' not in c and 'fetched privately' not in c and not btc.locator('.pay-amount .btn.primary').is_disabled(), c)
        c = conv_with("t.assets.btc.t = Math.floor(Date.now()/1000) - 760", '10')
        ok('other_source_refused_after_12_minutes', 'out of date' in c and btc.locator('.pay-amount .btn.primary').is_disabled(), c)
    c = conv_with("t.assets.btc.t = Math.floor(Date.now()/1000) + 600; t.generated = t.assets.btc.t", '10')
    ok('future_time_refused', 'Market prices unavailable.' in c and btc.locator('.pay-amount .btn.primary').is_disabled(), c)
    conv_with("", '10')
    r.evaluate(snap + "(t => { t.assets.btc.p.usd = '50000' })")
    btc.locator('.pay-amount .btn.primary').click(); r.wait_for_timeout(300)
    ok('quote_revalidated_at_confirmation', btc.locator('.pay-fixed').count() == 0 and 'The price changed' in btc.locator('.pay-conv').inner_text(), btc.locator('.pay-conv').inner_text())
    r.evaluate("window.lockerApp.market.snapshot = window.__orig")
    btc.locator('.pay-amount input').fill('1'); btc.locator('.pay-amount input').fill('10'); r.wait_for_timeout(600)
    want = str((Decimal('10') / Decimal(BTC_USD)).quantize(Decimal('0.00000001'), rounding=ROUND_HALF_UP)).rstrip('0')
    conv = btc.locator('.pay-conv').inner_text()
    ok('conversion_shown_with_price_and_time', want in conv and '98,765' in conv, conv)
    cr = btc.locator('.pay-amount .pay-credit')
    if SOURCE == 'CoinGecko':
        ok('disclosure_line', cr.locator('p').first.inner_text() == 'Data by CoinGecko API · Retrieved privately in batches' and cr.locator('a').get_attribute('href') == 'https://www.coingecko.com/en/api' and cr.is_visible())
    else:
        ok('disclosure_line_other_source', cr.locator('p').first.inner_text() == 'Prices are retrieved in shared batches, independently of your activity.' and cr.locator('a').count() == 0 and 'CoinGecko' not in cr.inner_text() and cr.is_visible(), cr.inner_text())
    btc.locator('.pay-amount .btn.primary').click(); r.wait_for_timeout(300)
    ok('amount_fixed', ('Amount: ' + want + ' BTC') in btc.locator('.pay-fixed').inner_text(), btc.locator('.pay-fixed').inner_text())
    got = decode(r, btc.locator('.pay-qr img'))
    ok('qr_with_fixed_amount', got == 'bitcoin:%s?amount=%s' % (TAPROOT, want), got)
    # Prices change after confirming: the request must not.
    data = json.load(open(PRICES)); data['assets']['btc']['p']['usd'] = '50000'; json.dump(data, open(PRICES, 'w'))
    r.wait_for_timeout(300)
    ok('amount_unchanged_after_price_change', decode(r, btc.locator('.pay-qr img')) == got)
    btc.locator('.pay-market summary').click(); r.wait_for_timeout(300)
    mb = btc.locator('.pay-market').inner_text()
    ok('market_info_btc_local_currency', '6-hour change' in mb and 'calculated from saved prices' in mb and 'A$150,000.12' in mb and 'A$' in mb.split('Market capitalization')[1][:20], mb[:300])
    ok('market_info_credit_matches_source', (('How prices stay private' in mb and 'CoinGecko' in mb) if SOURCE == 'CoinGecko' else ('How prices stay private' in mb and 'CoinGecko' not in mb and 'Prices are retrieved in shared batches, independently of your activity.' in mb)), mb[-300:])
    if SOURCE != 'CoinGecko':
        btc.locator('.pay-market .pay-credit summary').click(); r.wait_for_timeout(200)
        how = btc.locator('.pay-market .pay-credit details').inner_text()
        ok('other_source_explains_its_update_frequency', 'publishes new prices about every 10 minutes' in how and 'does not contact the price source from your device' in how and 'CoinGecko' not in how, how)
        btc.locator('.pay-market .pay-credit summary').click()
    btc.locator('.pay-market-cur').select_option('usd'); r.wait_for_timeout(200)
    ok('market_currency_switch', '98,765.43' in btc.locator('.pay-market').inner_text())
    check(r, 'recipient-pay-open'); audit(r, 'pay-panel-and-market'); shot(r, btc, OUT + '/btc-pay.png')
    # Concealment: hiding the page closes the full address and QR code.
    r.evaluate("Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
    r.wait_for_timeout(100)
    ok('concealed_on_hide', btc.locator('.pay-panel').is_hidden() and btc.locator('.pay-qr').count() == 0)
    r.evaluate("Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'))")
    r.wait_for_timeout(300)
    cia = r.locator('.pay-item').nth(1)
    if not cia.get_by_role('button', name='Pay').count(): r.screenshot(path=OUT + '/cia-missing.png', full_page=True); print('pay items', r.locator('.pay-item').count(), r.locator('.pay-view').inner_text()[:300])
    cia.get_by_role('button', name='Pay').click(); r.wait_for_selector('.pay-item:nth-child(2) .pay-qr img')
    ok('cia_disclaimer_recipient', cia.locator('.pay-disclaimer').inner_text().strip() == DISCLAIMER)
    ok('cia_qr_no_amount_until_verified', decode(r, cia.locator('.pay-qr img')) == 'solana:%s?spl-token=%s' % (SOLW, CIA))
    ok('cia_amount_off', cia.locator('.pay-amount input').count() == 0)
    cia.locator('.pay-market summary').click(); r.wait_for_timeout(300)
    mi = cia.locator('.pay-market').inner_text()
    ok('cia_market_info', all(s in mi for s in ['CIA (John Kiriakou Fan Community)', '$0.0₅3731', 'Price in SOL', '0.0₇6625 SOL', '+6.10% (top pool)', '+3.95% (top pool)', '+4.00%', '$11.7K', '$12.8K', CIA, 'Mint authority', 'None', '31.5%']), mi[:400])
    audit(r, 'cia'); shot(r, cia, OUT + '/cia-pay.png')
    xrp = r.locator('.pay-item').nth(2); xrp.get_by_role('button', name='Details').click(); r.wait_for_timeout(200)
    ok('xrp_tag_warning', 'Use destination tag 12345' in xrp.locator('.pay-panel').inner_text())
    x4 = r.locator('.pay-item').nth(4); x4.get_by_role('button', name='Details').click(); r.wait_for_timeout(500)
    t = x4.locator('.pay-panel').inner_text()
    ok('x402_recipient', '0.25 USDC on Base' in t and '≈ $0.25' in t and 'never signs or pays' in t, t[:300])
    ok('x402_resource_qr', decode(r, x4.locator('.pay-qr img')) == 'https://api.example.com/report')
    ok('x402_open_explicit', x4.get_by_role('link', name='Open resource').get_attribute('href') == 'https://api.example.com/report' and 'noreferrer' in x4.get_by_role('link', name='Open resource').get_attribute('rel'))
    check(r, 'recipient-all-open'); audit(r, 'all-open'); r.screenshot(path=OUT + '/recipient-full.png', full_page=True)
    # AUD-081: where the browser can decode QR codes, a decorated code that doesn't read
    # back exactly is replaced by the plain one (stubbed decoder: no real one on GNU/Linux).
    res = r.evaluate('''() => new Promise(ok => {
      const v = 'lightning:LNURL1DP68GURN8GHJ7', svg = lockerQRCodeSVG(v, {mark: '<svg xmlns="http://www.w3.org/2000/svg"/>'}), out = {decorated: /<image/.test(svg)};
      window.BarcodeDetector = class { detect() { return Promise.resolve([{rawValue: 'something else'}]) } };
      lockerQRVerify(svg, v, () => { out.mismatch = true });
      setTimeout(() => { window.BarcodeDetector = class { detect() { return Promise.resolve([{rawValue: v}]) } };
        lockerQRVerify(svg, v, () => { out.falseAlarm = true }); setTimeout(() => { delete window.BarcodeDetector; ok(out) }, 300) }, 300) })''')
    ok('qr_runtime_decode_check', res == {'decorated': True, 'mismatch': True}, res)
    # A page that never touches payments still fetches the same price file (no tell).
    h = ctx.new_page(); watch(h, 'home'); h.goto(BASE); h.wait_for_timeout(800)
    b.close()

ok('canaries_never_sent', not o.get('canary') and o.get('requests', 0) > 20, [o.get('canary'), o.get('requests')])
o.pop('canary', None); o.pop('requests', None)
ok('price_file_fetched_by_every_page', all(t in o['checks'].get('price_fetches', []) for t in ('sender', 'recipient', 'home')))
o['checks'].pop('price_fetches', None)
failed = [k for k, v in o['checks'].items() if v is not True and not (isinstance(v, list) and v[0])]
print(json.dumps(o, indent=1, ensure_ascii=False))
bad = failed or o['errors'] or o['offorigin'] or o['cookies'] or o['layout'] or o['wcag']
print('FAILED: ' + ', '.join(failed) if failed else ('PROBLEMS (errors, off-origin requests, cookies or layout)' if bad else 'ALL OK'))
sys.exit(1 if bad else 0)
