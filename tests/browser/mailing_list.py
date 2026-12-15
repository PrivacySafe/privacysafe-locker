# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""The optional mailing-list invitation on free deployments: shown once per session on the home
screen, dismissed by Continue for free, Close or Escape, never for recipients or in the middle of
work, Notify me is a plain new-tab link with no opener or referrer, nothing is requested from the
signup site before that, and no state beyond one session flag. Also: not shown without an address,
when turned off, or where access is needed (the access screen stays). Synthetic test destination.
Needs node, CHROMIUM (optional). Uses its own ports (MAILING_PORT, default 8096, and the next two)."""
import json, os, re, shutil, subprocess, sys, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
EXE = os.environ.get('CHROMIUM') or None; PORT0 = int(os.environ.get('MAILING_PORT', '8096'))
SIGNUP = 'https://updates.example.test/locker-updates/'
tmp = tempfile.mkdtemp(prefix='psl-mailing-'); procs = []; o = {'errors': []}
def server(port, extra):
    d = os.path.join(tmp, str(port)); run = os.path.join(d, 'run'); os.makedirs(run)
    paths = {k: os.path.join(d, k) for k in ('store', 'temp', 'res', 'short')}
    for p in paths.values(): os.makedirs(p)
    conf = {'delete_key': os.urandom(32).hex(), 'maximum_file_size': 27262976, 'deployment': 'test',
            'path': {'store': paths['store'], 'client': os.path.join(ROOT, 'client'), 'temp': paths['temp'], 'reservations': paths['res'], 'short_links': paths['short']},
            'http': {'enabled': True, 'listen': '127.0.0.1:%d' % port}, 'https': {'enabled': False}, 'access': {'enabled': False},
            'public_origin': 'http://127.0.0.1:%d' % port, 'onion_service': {'hostname': ''}, 'short_links': {'enabled': True, 'domain': '127.0.0.1'}}
    conf.update(extra); json.dump(conf, open(os.path.join(run, 'server.conf'), 'w'))
    procs.append(subprocess.Popen(['node', os.path.join(ROOT, 'server', 'server.js')], cwd=run, env=dict(os.environ, LOCKER_DEVELOPMENT='1'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
    base = 'http://127.0.0.1:%d/' % port
    for _ in range(100):
        try: urllib.request.urlopen(base + 'settings.json', timeout=1); break
        except Exception: time.sleep(0.2)
    return base, d
def ok(k, v, detail=None): o[k] = v if detail is None or v else [v, detail]
try:
    ON, ond = server(PORT0, {'mailing_list': {'enabled': True, 'url': SIGNUP}})
    NOURL, _ = server(PORT0 + 1, {'mailing_list': {'enabled': True, 'url': ''}})
    OFF, _ = server(PORT0 + 2, {'mailing_list': {'enabled': False, 'url': SIGNUP}})
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=EXE)
        external = []
        def ctx(**k):
            c = b.new_context(viewport=k.pop('viewport', {'width': 390, 'height': 844}), **k)
            c.on('request', lambda r: external.append(r.url) if not r.url.startswith(('http://127.0.0.1', 'data:', 'blob:')) else None)
            return c
        c = ctx(); p = c.new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
        p.goto(ON); p.wait_for_selector('#locker-access-modal', timeout=10000)
        m = p.locator('#locker-access-modal')
        ok('shown_on_free_deployment', m.get_attribute('role') == 'dialog' and m.get_attribute('aria-modal') == 'true')
        ok('exact_wording', m.locator('h2').inner_text() == 'Get PrivacySafe updates' and 'Be notified when paid plans launch.' in m.inner_text()
           and m.get_by_role('link', name='Notify me').count() == 1 and m.get_by_role('button', name='Continue for free').count() == 1 and m.get_by_role('button', name='Close').count() == 1, m.inner_text())
        ok('no_email_field', m.locator('input').count() == 0)
        ok('title_focused', p.evaluate("document.activeElement && document.activeElement.id === 'locker-access-title'"))
        a = m.get_by_role('link', name='Notify me')
        ok('plain_new_tab_link', a.get_attribute('href') == SIGNUP and a.get_attribute('target') == '_blank' and set((a.get_attribute('rel') or '').split()) >= {'noopener', 'noreferrer'} and a.get_attribute('referrerpolicy') == 'no-referrer', [a.get_attribute(x) for x in ('href', 'target', 'rel', 'referrerpolicy')])
        ok('nothing_fetched_from_signup_site_before_choice', not external, external)
        ok('no_cookies_and_only_a_session_flag', c.cookies() == [] and p.evaluate("Object.keys(localStorage).every(k => !/update|mail|subscri/i.test(k)) && sessionStorage.getItem('locker-updates-seen') === '1'"))
        # Escape dismisses, focus comes back, and Locker works.
        p.keyboard.press('Escape'); p.wait_for_timeout(200)
        ok('escape_dismisses', p.locator('#locker-access-modal').count() == 0)
        p.click('#tilememo'); p.fill('#quickmemo', 'still works after the invitation'); p.click('#quicklock'); p.wait_for_selector('#lock-options', state='attached')
        p.locator('.view-lock .btn.primary').last.click(); p.wait_for_selector('.share-link-row .field', timeout=30000)
        link = p.locator('.share-link-row .field').first.get_attribute('data-link')
        ok('locker_creation_after_dismissal', bool(link))
        p.goto(ON); p.wait_for_selector('#hometiles'); p.wait_for_timeout(800)
        ok('not_again_in_the_same_session', p.locator('#locker-access-modal').count() == 0)
        # Settings keeps a Get updates link.
        p.click('#locker-settings-open'); p.wait_for_selector('#locker-settings-panel:not([hidden])')
        s = p.locator('#locker-setting-updates')
        ok('settings_link', s.is_visible() and s.inner_text() == 'Get updates' and s.get_attribute('href') == SIGNUP and 'noopener' in (s.get_attribute('rel') or ''))
        # A recipient opening a Locker is never interrupted, even in a new session.
        r = ctx().new_page(); r.goto(link); r.wait_for_timeout(1200)
        ok('recipient_not_interrupted', r.locator('#locker-access-modal').count() == 0 and r.get_by_role('button', name='Open Locker').count() == 1)
        # Close and Continue for free dismiss it too; Notify me opens the page and closes the invitation.
        for how in ('Close', 'Continue for free'):
            q = ctx().new_page(); q.goto(ON); q.wait_for_selector('#locker-access-modal')
            q.locator('#locker-access-modal').get_by_role('button', name=how).click(); q.wait_for_timeout(200)
            ok('dismissed_by_' + how.lower().replace(' ', '_'), q.locator('#locker-access-modal').count() == 0)
        q = ctx().new_page(); q.goto(ON); q.wait_for_selector('#locker-access-modal')
        q.context.route('https://updates.example.test/**', lambda route: route.fulfill(status=200, body='<!doctype html><p>signup</p>', headers={'content-type': 'text/html'}))
        seen = {}
        q.context.on('request', lambda req: seen.update(url=req.url, referer=req.headers.get('referer')) if 'updates.example.test' in req.url else None)
        with q.context.expect_page() as pg: q.locator('#locker-access-modal').get_by_role('link', name='Notify me').click()
        n = pg.value; n.wait_for_load_state()
        ok('notify_opens_destination_unchanged', seen.get('url') == SIGNUP and not seen.get('referer'), seen)
        ok('no_opener', n.evaluate('window.opener === null'))
        q.wait_for_timeout(300); ok('notify_dismisses', q.locator('#locker-access-modal').count() == 0)
        # Work in progress is never interrupted: a session that starts on another screen gets no invitation.
        w = ctx().new_page(); w.goto(ON + '#secret'); w.wait_for_timeout(1200)
        ok('not_shown_away_from_home', w.locator('#locker-access-modal').count() == 0)
        # Suppressed without an address, or when turned off.
        for name, base in (('no_url', NOURL), ('disabled', OFF)):
            x = ctx().new_page(); x.goto(base); x.wait_for_selector('#hometiles'); x.wait_for_timeout(1200)
            ok('suppressed_' + name, x.locator('#locker-access-modal').count() == 0 and json.loads(urllib.request.urlopen(base + 'settings.json').read())['mailing_list'] is None)
        # Dark theme, 320 px, German: readable and nothing clipped.
        d = ctx(viewport={'width': 320, 'height': 640}, color_scheme='dark', locale='de').new_page()
        d.add_init_script("try{localStorage.setItem('locker-lang','de')}catch(e){}"); d.goto(ON); d.wait_for_selector('#locker-access-modal')
        ok('fits_320_dark_de', d.evaluate("""() => { const c = document.getElementById('locker-access-modal').getBoundingClientRect(); return c.left >= 0 && c.right <= innerWidth &&
           [...document.querySelectorAll('#locker-access-modal a, #locker-access-modal button')].every(e => { const r = e.getBoundingClientRect(); return r.height >= 44 && r.right <= c.right + 1 }); }"""))
        d.screenshot(path=os.path.join(tmp, 'invite-320-dark-de.png'))
        ok('no_external_requests_at_all_except_the_chosen_page', all('updates.example.test' in u for u in external), external)
        b.close()
    # Nothing about the invitation reaches the server's files.
    blob = ''
    for dp, _, fs in os.walk(ond):
        for f in fs:
            try: blob += open(os.path.join(dp, f), 'rb').read().decode('latin1')
            except Exception: pass
    # The only mention of the signup site is the administrator's own setting; no email address anywhere.
    ok('no_email_or_signup_record_on_server', blob.count('updates.example.test') == 1 and not re.search(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}', blob))
finally:
    for p in procs: p.terminate()
    shutil.rmtree(tmp, ignore_errors=True)
print(json.dumps(o, indent=1))
bad = [k for k, v in o.items() if k != 'errors' and v is not True]
print('FAILED: ' + ', '.join(bad) if bad or o['errors'] else 'all checks passed')
sys.exit(1 if bad or o['errors'] else 0)
