# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Your plan, usage and Plans & FAQ on free servers, all from the server's configured plans:
the home-screen line ("Free · 6 of 6 uploads remaining"), the "Your plan" panel with two
progress bars, the warnings at two and one uploads left, the notices for a used-up allowance and
a temporary restriction (the memo being written stays), Plans & FAQ over the home screen (table on
wide screens, cards on phones, the current plan marked, Coming soon, FAQ), the expiry choices up
to the plan's longest retention, and the announcement only where the operator configured one.
A renamed, smaller plan shows as configured. Nothing is requested from the signup site, and no
history is kept (the session holds one small balance). Uses ports PLANS_PORT (8106) and the next two.
Needs node and Chromium (CHROMIUM, optional)."""
import json, os, re, shutil, subprocess, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
EXE = os.environ.get('CHROMIUM') or None; PORT0 = int(os.environ.get('PLANS_PORT', '8106'))
SIGNUP = 'https://updates.example.test/locker-updates/'
tmp = tempfile.mkdtemp(prefix='psl-plans-'); procs = []; o = {'errors': []}
recommended = json.loads(subprocess.check_output(['node', '-e', "process.stdout.write(JSON.stringify(require(process.argv[1]).recommended('test')))", os.path.join(ROOT, 'server', 'service-plans.js')]))
def server(port, extra):
    d = os.path.join(tmp, str(port)); run = os.path.join(d, 'run'); os.makedirs(run)
    paths = {k: os.path.join(d, k) for k in ('store', 'temp', 'res', 'short')}
    for p in paths.values(): os.makedirs(p)
    conf = {'delete_key': os.urandom(32).hex(), 'maximum_file_size': 27267528, 'maximum_plaintext_file_size': 26214400, 'deployment': 'test', 'display_file_size': {'value': 25, 'unit': 'MB', 'exact': True},
            'lifecycle': {'retention_seconds': 86400, 'max_retention_seconds': 864000},
            'path': {'store': paths['store'], 'client': os.path.join(ROOT, 'client'), 'temp': paths['temp'], 'reservations': paths['res'], 'short_links': paths['short']},
            'http': {'enabled': True, 'listen': '127.0.0.1:%d' % port}, 'https': {'enabled': False}, 'access': {'enabled': False},
            'public_origin': 'http://127.0.0.1:%d' % port, 'onion_service': {'hostname': ''}, 'short_links': {'enabled': True, 'domain': '127.0.0.1'}}
    conf.update(extra); json.dump(conf, open(os.path.join(run, 'server.conf'), 'w'))
    procs.append(subprocess.Popen(['node', os.path.join(ROOT, 'server', 'server.js')], cwd=run, env=dict(os.environ, LOCKER_DEVELOPMENT='1'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
    base = 'http://127.0.0.1:%d/' % port
    for _ in range(100):
        try: urllib.request.urlopen(base + 'settings.json', timeout=1); break
        except Exception: time.sleep(0.2)
    return base
def ok(k, v, detail=None): o[k] = v if detail is None or v else [v, detail]
announce = json.loads(json.dumps(recommended)); announce['paid_plans_announcement'] = True
custom = json.loads(json.dumps(recommended)); custom['plans']['free'].update(name='Community', uploads=2, max_retention_seconds=10 * 86400)
custom['free_abuse']['uploads'] = 4; custom['plans']['starter']['availability'] = 'disabled'; custom['paid_plans_announcement'] = True
try:
    A = server(PORT0, {'mailing_list': {'enabled': True, 'url': SIGNUP}, 'service_plans': announce})
    B = server(PORT0 + 1, {})
    C = server(PORT0 + 2, {'service_plans': custom, 'lifecycle': {'retention_seconds': 86400, 'max_retention_seconds': 864000}})
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=EXE)
        external = []
        def ctx(**k):
            c = b.new_context(viewport=k.pop('viewport', {'width': 1280, 'height': 860}), **k)
            c.on('request', lambda r: external.append(r.url) if not r.url.startswith(('http://127.0.0.1', 'data:', 'blob:')) else None)
            return c
        def page(c):
            p = c.new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:160])); return p
        # A: the official kind of free server (announcement and signup page).
        c = ctx(); p = page(c); p.goto(A); p.wait_for_selector('#hometiles')
        p.wait_for_selector('.plan-promo', timeout=8000)
        ok('promo_wording', p.inner_text('.plan-promo h2') == 'Paid plans coming soon' and 'More uploads. Larger files. Longer retention.' in p.inner_text('.plan-promo'), p.inner_text('.plan-promo'))
        a = p.locator('.plan-promo a').first
        ok('promo_notify_link', a.get_attribute('href') == SIGNUP and a.get_attribute('target') == '_blank' and 'noopener' in a.get_attribute('rel') and 'noreferrer' in a.get_attribute('rel'))
        ok('promo_continue_for_free', p.locator('.plan-promo button', has_text='Continue for free').count() == 1)
        p.locator('.plan-promo button', has_text='Continue for free').click(); p.wait_for_timeout(200)
        p.reload(); p.wait_for_selector('#hometiles'); p.wait_for_timeout(1200)
        ok('promo_once_per_session', p.locator('.plan-promo').count() == 0)
        ok('home_line', p.inner_text('#usage-chip') == 'Free · 6 of 6 uploads remaining', p.inner_text('#usage-chip'))
        ok('home_line_level_normal', 'level-ok' in p.get_attribute('#usage-chip', 'class'))
        ok('file_limit_near_selection', p.is_visible('#locker-upload-limit-hint') and '25 MB' in p.inner_text('#locker-upload-limit-hint').replace('\u00a0', ' '), p.inner_text('#locker-upload-limit-hint'))
        ok('plans_link_on_home', p.is_visible('#usage-plans') and p.inner_text('#usage-plans') == 'Plans & FAQ')
        # "Your plan"
        p.click('#usage-chip'); p.wait_for_selector('.plan-usage')
        ok('usage_title', p.inner_text('#plan-dialog-title') == 'Your plan')
        bars = p.locator('.plan-usage [role=progressbar]')
        ok('usage_two_bars', bars.count() == 2 and bars.nth(0).get_attribute('aria-valuenow') == '100' and bars.nth(1).get_attribute('aria-valuetext').replace('\u00a0', ' ').startswith('150 MB of 150 MB'))
        facts = p.inner_text('.plan-usage').replace('\u00a0', ' ')
        ok('usage_facts', all(x in facts for x in ('Free', 'Uploads remaining', '6 of 6', 'Upload allowance remaining', '150 MB of 150 MB', '25 MB', '3 days')), facts)
        ok('usage_session_note', 'An estimate for this browser session.' in p.inner_text('.plan-usage'))
        ok('usage_refill_gradual', 'Your allowances refill throughout the day.' in p.inner_text('.plan-usage') and 'midnight' not in p.inner_text('.plan-usage').lower())
        ok('usage_claims', 'More uploads. Larger files. Longer retention.' in p.inner_text('.plan-usage .plan-announce') and 'Paid plans coming soon' in p.inner_text('.plan-usage .plan-announce'))
        ok('usage_no_thresholds', not re.search(r'\b12\b|300 MB|address', p.inner_text('.plan-usage')))
        ok('usage_announcement', p.locator('.plan-usage .plan-announce a', has_text='Notify me').count() == 1)
        p.keyboard.press('Escape'); p.wait_for_timeout(200)
        ok('usage_closes_on_escape', p.locator('.plan-usage').count() == 0)
        # Plans & FAQ with something in progress: the About page opens in a new tab and the draft stays.
        p.click('#tilememo'); p.fill('#quickmemo', 'Draft that must survive')
        with c.expect_page() as np: p.click('#usage-plans')
        q = np.value; q.wait_for_selector('#plans .plan-table')
        ok('plans_new_tab_when_busy', q.url.endswith('/about/#plans'), q.url)
        ok('about_no_referrer', q.evaluate('document.referrer') == '')
        heads = q.locator('.plan-table thead th .plan-col-name').all_inner_texts()
        ok('plans_table', heads == ['Free', 'Starter', 'Plus', 'Max', 'Pro'], heads)
        cells = q.locator('.plan-table tbody tr').nth(3).locator('td').all_inner_texts()
        ok('plans_retention_row', cells == ['3 days', '7 days', '14 days', '21 days', '30 days'], cells)
        ok('plans_uploads_row', q.locator('.plan-table tbody tr').nth(0).locator('td').all_inner_texts() == ['6', '24', '64', '128', 'Unlimited'])
        ok('plans_current_marked', q.locator('.plan-table thead th.is-current').inner_text().startswith('Free') and 'This service' in q.locator('.plan-table thead th.is-current').inner_text())
        ok('plans_coming_soon', q.locator('.plan-table .plan-badge.soon').count() == 4)
        ok('plans_no_purchase_buttons', q.locator('#plans a', has_text=re.compile('^Get ')).count() == 0)
        ok('plans_notes', 'Upload allowances count encrypted data' in q.inner_text('.plan-notes'))
        q.locator('.faq-item summary', has_text='Does Locker keep my upload history?').click()
        ok('faq_track', 'Temporary network counters help protect the service from abuse and expire automatically.' in q.inner_text('#faq'))
        ok('faq_launch', q.locator('.faq-item summary', has_text='When will paid plans be available?').count() == 1)
        q.close()
        ok('draft_kept', p.input_value('#quickmemo') == 'Draft that must survive')
        # Lock it: the plan's expiry choices, its longest retention, what is left.
        p.click('#quicklock'); p.wait_for_selector('#lock-expiry')
        opts = p.locator('#lock-expiry option').all_inner_texts()
        ok('expiry_up_to_plan', opts == ['1 hour', '6 hours', '1 day', '3 days', 'Choose a date and time…'], opts)
        ok('expiry_default_24h', p.input_value('#lock-expiry') == '86400')
        ok('expiry_limit_shown', p.inner_text('#lock-expiry-limit') == 'Up to 3 days')
        ok('uploads_left_beside_lock', p.inner_text('#lock-left') == '6 uploads remaining')
        p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=30000)
        p.goto(A); p.wait_for_selector('#usage-chip')
        ok('after_one_upload', p.inner_text('#usage-chip') == 'Free · 5 of 6 uploads remaining', p.inner_text('#usage-chip'))
        stored = p.evaluate("Object.keys(sessionStorage)")
        ok('session_only_balance', set(stored) <= {'locker-free-allowance', 'locker-updates-seen'} and p.evaluate("Object.keys(localStorage).filter(k => /allow|usage|plan/.test(k)).length") == 0, stored)
        # Warnings: two left (amber), one left (stronger), none (exhausted, with a notice that keeps the draft).
        def left(n):
            p.evaluate("n => { const s = JSON.parse(sessionStorage.getItem('locker-free-allowance')); s.n = n * s.e; sessionStorage.setItem('locker-free-allowance', JSON.stringify(s)); }", n)
            p.reload(); p.wait_for_selector('#usage-chip'); return p.get_attribute('#usage-chip', 'class'), p.inner_text('#usage-chip')
        # Screen readers hear a warning when the allowance crosses into one (not on every page load).
        p.evaluate("n => { const s = JSON.parse(sessionStorage.getItem('locker-free-allowance')); s.n = n * s.e; sessionStorage.setItem('locker-free-allowance', JSON.stringify(s)); }", 3)
        p.reload(); p.wait_for_selector('#usage-chip'); p.wait_for_timeout(300)
        p.evaluate("window.lockerPlan.uploaded(1000)"); p.wait_for_timeout(300)
        ok('announced_two_left', p.evaluate("(document.getElementById('usage-live') || {}).textContent") == '2 uploads remaining')
        ok('no_modal_after_upload', p.locator('.plan-reached, .plan-promo, .plan-usage').count() == 0)
        cls, txt = left(2); ok('two_left_amber', 'level-amber' in cls and txt == 'Free · 2 of 6 uploads remaining', [cls, txt])
        cls, txt = left(1); ok('one_left_warning', 'level-low' in cls and txt == 'Free · 1 of 6 uploads remaining', [cls, txt])
        cls, txt = left(0); ok('none_left', 'level-out' in cls and txt == 'Free · Upload allowance reached', [cls, txt])
        p.click('#tilememo'); p.fill('#quickmemo', 'Keep me'); p.click('#quicklock'); p.wait_for_selector('.plan-reached')
        ok('reached_notice', p.inner_text('#plan-dialog-title') == 'Free allowance reached' and 'You’ve reached your free upload allowance.' in p.inner_text('.plan-reached') and 'You can still open Lockers and use local tools.' in p.inner_text('.plan-reached'))
        ok('reached_never_says_subscribing_restores', 'restore' not in p.inner_text('.plan-reached').lower())
        p.keyboard.press('Escape'); ok('reached_keeps_draft', p.input_value('#quickmemo') == 'Keep me')
        # A temporary restriction (as the server reports it): the notice, with the time left.
        p.evaluate("sessionStorage.setItem('locker-upload-restricted', String(Date.now() + 5 * 3600000))"); left(4)
        ok('restricted_line', 'level-restricted' in p.get_attribute('#usage-chip', 'class') and p.inner_text('#usage-chip') == 'Free · Uploads temporarily restricted')
        p.click('#tilememo'); p.fill('#quickmemo', 'x'); p.click('#quicklock'); p.wait_for_selector('.plan-restricted')
        ok('restricted_notice', p.inner_text('#plan-dialog-title') == 'Uploads temporarily restricted' and 'Too many uploads. Try again in 5 hours.' in p.inner_text('.plan-restricted'), p.inner_text('.plan-restricted'))
        c.close()
        # Phones: cards instead of the wide table.
        c = ctx(viewport={'width': 390, 'height': 844}, is_mobile=True); p = page(c); p.goto(A); p.wait_for_selector('#hometiles')
        p.evaluate("sessionStorage.setItem('locker-updates-seen','1')"); p.reload(); p.wait_for_selector('#usage-plans'); p.click('#usage-plans'); p.wait_for_selector('#plans .plan-cards')
        ok('plans_same_tab_when_idle', p.url.endswith('/about/#plans'), p.url)
        ok('phone_cards_not_table', p.is_visible('.plan-cards') and not p.is_visible('.plan-table-wrap') and p.locator('.plan-cards .plan-card').count() == 5)
        ok('phone_no_horizontal_scroll', p.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
        p.click('.menu-toggle'); p.click('.menu-try a'); p.wait_for_selector('#hometiles'); ok('phone_open_locker_returns', p.url.rstrip('/').endswith(':%d' % PORT0), p.url)
        c.close()
        # axe (WCAG 2.2 A and AA) on the indicator, Your plan and Plans & FAQ, light and dark, when AXE is given.
        if os.environ.get('AXE'):
            AXE = open(os.environ['AXE']).read()
            def axe(p, name):
                if not p.evaluate('!!window.axe'): p.evaluate(AXE)
                v = p.evaluate("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v => v.id + ': ' + v.nodes[0].target.join(' '))")
                ok('axe_' + name, not v, v)
            for scheme in ('light', 'dark'):
                c = ctx(color_scheme=scheme); p = page(c); p.goto(A); p.wait_for_selector('#hometiles')
                p.evaluate("sessionStorage.setItem('locker-updates-seen','1')"); p.reload(); p.wait_for_selector('#usage-chip'); p.wait_for_timeout(400)
                axe(p, scheme + '_home')
                p.click('#usage-chip'); p.wait_for_selector('.plan-usage'); axe(p, scheme + '_your_plan')
                ok(scheme + '_focus_in_dialog', p.evaluate("document.activeElement && !!document.activeElement.closest('.plan-usage')"))
                p.keyboard.press('Escape'); p.wait_for_timeout(200)
                ok(scheme + '_focus_returns', p.evaluate("document.activeElement && document.activeElement.id === 'usage-chip'"))
                p.click('#usage-plans'); p.wait_for_selector('#plans .plan-table'); axe(p, scheme + '_about_page')
                c.close()
        # B: an independent free server: its own Free plan only, no announcement, no promotion.
        c = ctx(); p = page(c); p.goto(B); p.wait_for_selector('#usage-chip'); p.wait_for_timeout(1200)
        ok('independent_no_promo', p.locator('.plan-promo, .updates-overlay').count() == 0)
        p.click('#usage-plans'); p.wait_for_selector('#plans')
        ok('independent_free_only', p.locator('.plan-table thead th .plan-col-name').all_inner_texts() == ['Free'] and p.locator('#paid-plans').count() == 0 and p.locator('#team, #ecosystem').count() == 0)
        ok('independent_no_launch_faq', p.locator('.faq-item summary', has_text='paid plans').count() == 0)
        c.close()
        # C: renamed and smaller Free plan, a disabled paid plan, a longer retention: all as configured.
        c = ctx(); p = page(c); p.goto(C); p.wait_for_selector('#usage-chip'); p.evaluate("sessionStorage.setItem('locker-updates-seen','1')")
        ok('custom_name_line', p.inner_text('#usage-chip') == 'Community · 2 of 2 uploads remaining', p.inner_text('#usage-chip'))
        p.click('#usage-plans'); p.wait_for_selector('#plans .plan-table')
        ok('custom_table', p.locator('.plan-table thead th .plan-col-name').all_inner_texts() == ['Community', 'Plus', 'Max', 'Pro'])
        ok('custom_about_retention', '10 days' in p.inner_text('#plans'))
        p.click('.top-try'); p.wait_for_selector('#hometiles'); p.click('#tilememo'); p.fill('#quickmemo', 'x'); p.click('#quicklock'); p.wait_for_selector('#lock-expiry')
        opts = p.locator('#lock-expiry option').all_inner_texts()
        ok('custom_expiry_choices', opts[-2] == '10 days' and '14 days' not in opts and p.inner_text('#lock-expiry-limit') == 'Up to 10 days', opts)
        c.close(); b.close()
    ok('nothing_requested_from_signup_site', not any('updates.example.test' in u for u in external), external[:3])
finally:
    for pr in procs: pr.terminate()
    for pr in procs:
        try: pr.wait(timeout=5)
        except Exception: pr.kill()
    shutil.rmtree(tmp, ignore_errors=True)
bad = [k for k, v in o.items() if k != 'errors' and v is not True] + (['page errors'] if o['errors'] else [])
print(json.dumps(o, indent=1, ensure_ascii=False))
print('FAIL ' + ', '.join(bad) if bad else 'all plan and usage checks passed')
raise SystemExit(1 if bad else 0)
