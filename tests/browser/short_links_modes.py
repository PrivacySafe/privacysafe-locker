# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Short links in every encryption mode, end to end (real browser, real server started here with
short links on, synthetic memos only):
- link secret, link secret plus passphrase, passphrase only: compact, keyless and full links;
- wrong secrets, wrong passphrases, altered markers, noncanonical encoding, malformed answers:
  never plaintext through a weaker path;
- link previews, QR codes, bookmarking, resolution and wrong-key checks use up no opens;
- short-link facts stay with their own Locker (two Lockers in one tab), and work with browser
  storage switched off;
- a late answer after navigating away is dropped (nothing reopened, nothing downloaded).
Uses its own port (SHORT_MODES_PORT, default 8094)."""
import json, os, shutil, subprocess, sys, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
EXE = os.environ.get('CHROMIUM') or None; PORT = int(os.environ.get('SHORT_MODES_PORT', '8094'))
BASE = 'http://127.0.0.1:%d/' % PORT; ORIGIN = BASE.rstrip('/')
tmp = tempfile.mkdtemp(prefix='psl-short-modes-'); run = os.path.join(tmp, 'run'); os.makedirs(run)
paths = {k: os.path.join(tmp, k) for k in ('store', 'temp', 'res', 'short', 'reports')}
for p in paths.values(): os.makedirs(p)
json.dump({'delete_key': os.urandom(32).hex(), 'maximum_file_size': 109057704,
           'lifecycle': {'retention_seconds': 86400, 'max_retention_seconds': 1209600, 'cleanup_interval_seconds': 60},
           'upload_rate_limit': {'enabled': True, 'max_requests': 300, 'window_seconds': 60},
           'path': {'store': paths['store'], 'client': os.path.join(ROOT, 'client'), 'temp': paths['temp'], 'reservations': paths['res'], 'short_links': paths['short'], 'reports': paths['reports']},
           'http': {'enabled': True, 'listen': '127.0.0.1:%d' % PORT}, 'https': {'enabled': False},
           'access': {'enabled': False}, 'public_origin': ORIGIN, 'onion_service': {'hostname': ''},
           'short_links': {'enabled': True, 'domain': '127.0.0.1'}}, open(os.path.join(run, 'server.conf'), 'w'))
srv = subprocess.Popen(['node', os.path.join(ROOT, 'server', 'server.js')], cwd=run, env=dict(os.environ, LOCKER_DEVELOPMENT='1'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
o = {'errors': []}
def opened(ident):
    t = open(os.path.join(paths['res'], ident)).read().strip()
    return json.loads(t)['opened'] if t else None
def fetch(url):
    try: return urllib.request.urlopen(url, timeout=5).status
    except urllib.error.HTTPError as e: return e.code
NO_STORAGE = '''(() => { const deny = () => { throw new DOMException('denied', 'SecurityError'); };
  for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, {configurable: true, get: deny}); })();'''
try:
    for _ in range(100):
        try: urllib.request.urlopen(BASE + 'settings.json', timeout=1); break
        except Exception: time.sleep(0.2)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=EXE)
        def ctx(storage=True):
            c = b.new_context(viewport={'width': 390, 'height': 844})
            if not storage: c.add_init_script(NO_STORAGE)
            seen = []; c.on('request', lambda r: seen.append(r.url)); c.seen = seen; return c
        def page(c):
            p = c.new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:160])); return p
        def make(s, text, mode=None, views=None):
            s.goto(BASE); s.wait_for_selector('#hometiles'); s.click('#tilememo'); s.fill('#quickmemo', text); s.click('#quicklock')
            s.wait_for_selector('#lock-options', state='attached')
            if s.get_attribute('#lock-options', 'hidden') is not None: s.click('.lock-summary-row .btn')
            words = None
            if mode:
                s.check('#lock-pass')
                if mode == 'only':
                    s.check('#lock-pass-only')
                    # The generated keyless passphrase is strong (8 words), so no risk acknowledgment is asked.
                    o.setdefault('keyless_default_needs_no_risk_ack', not s.is_visible('#lock-pass-risk'))
                    if s.is_visible('#lock-pass-risk'): s.check('#lock-pass-risk')
                words = s.input_value('#lock-pass-value')
            s.check('#lock-short')
            if views: s.select_option('#lock-quick-views', str(views))
            s.locator('.view-lock .btn.primary').last.click(); s.wait_for_selector('.share-link-row .field', timeout=30000)
            seed = s.evaluate('lockerApp.currentSeed'); ident = s.evaluate('x => lockerApp.download.identFor(x)', seed)
            l = s.evaluate('([i, x]) => lockerShare.links(i, x)', [ident, seed])
            return dict(seed=seed, ident=ident, part=seed[seed.index('.') + 1:], words=words, text=text, **l)
        def unlock(p, words):
            p.wait_for_selector('#unlock-pass', timeout=20000); p.fill('#unlock-pass', words); p.click('.pass-form .btn.primary')
        def opens_with(p, text, timeout=30000):
            try: p.wait_for_selector('main >> text=' + text, timeout=timeout); return True
            except Exception: return False
        def press_open(p): p.get_by_role('button', name='Open Locker').click()

        sc = ctx(); s = page(sc)
        # ---- Link secret plus passphrase
        P = make(s, 'plus passphrase ' + os.urandom(4).hex(), 'pass', views=5)
        o['pass_compact_has_marker'] = P['short'] == ORIGIN + '/#' + P['part'] and P['part'].startswith('+')
        r = page(ctx()); r.goto(P['short']); press_open(r); unlock(r, 'entirely wrong words here now')
        r.wait_for_selector('.pass-form [role=status]:not(:empty)', timeout=20000)
        o['pass_compact_wrong_passphrase_no_plaintext'] = P['text'] not in r.inner_text('main')
        r.fill('#unlock-pass', P['words']); r.click('.pass-form .btn.primary')
        o['pass_compact_opens'] = opens_with(r, P['text'])
        o['pass_guesses_used_one_open'] = opened(P['ident']) == 1
        k = page(ctx()); k.goto(P['keyless']); k.wait_for_selector('#locker-key'); k.fill('#locker-key', P['key']); k.click('.pass-form .btn.primary'); unlock(k, P['words'])
        o['pass_keyless_opens'] = opens_with(k, P['text'])
        f = page(ctx()); f.goto(P['full']); press_open(f); unlock(f, P['words'])
        o['pass_full_opens'] = opens_with(f, P['text'])
        # Marker removed: the passphrase is still required (the key derivation needs it); no plaintext without it.
        m = page(ctx()); m.goto(ORIGIN + '/#' + P['part'][1:]); press_open(m); m.wait_for_timeout(2500)
        o['pass_marker_removed_no_plaintext'] = P['text'] not in m.inner_text('main')
        if m.is_visible('#unlock-pass'):
            m.fill('#unlock-pass', 'wrong words again for this'); m.click('.pass-form .btn.primary'); m.wait_for_timeout(1500)
            o['pass_marker_removed_wrong_passphrase_no_plaintext'] = P['text'] not in m.inner_text('main')

        # ---- Passphrase only: the compact link holds no key
        Q = make(s, 'passphrase only ' + os.urandom(4).hex(), 'only')
        o['only_compact_is_locator_and_salt'] = Q['short'] == ORIGIN + '/#' + Q['part'] and Q['part'].startswith('~') and len(Q['part']) == 45
        r = page(ctx()); r.goto(Q['short']); press_open(r); unlock(r, 'not the right words at all')
        r.wait_for_selector('.pass-form [role=status]:not(:empty)', timeout=30000)
        o['only_wrong_passphrase_no_plaintext'] = Q['text'] not in r.inner_text('main')
        r.fill('#unlock-pass', Q['words']); r.click('.pass-form .btn.primary')
        o['only_compact_opens'] = opens_with(r, Q['text'], 60000)
        f = page(ctx()); f.goto(Q['full']); press_open(f); unlock(f, Q['words'])
        o['only_full_opens'] = opens_with(f, Q['text'], 60000)
        x = page(ctx()); x.goto(ORIGIN + '/#+' + Q['part'][1:44]); x.wait_for_timeout(1000)
        o['only_marker_changed_refused'] = Q['text'] not in x.inner_text('main')

        # ---- Link secret only: wrong secret, noncanonical spelling, malformed answers
        R = make(s, 'link secret ' + os.urandom(4).hex(), views=1)
        abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
        wrong = R['part'][:10] + abc[(abc.index(R['part'][10]) + 1) % 64] + R['part'][11:]
        nonc = R['part'][:42] + abc[abc.index(R['part'][42]) ^ 1]
        for name, url in (('wrong_secret', ORIGIN + '/#' + wrong), ('noncanonical', ORIGIN + '/#' + nonc)):
            c = ctx(); p = page(c); p.goto(url); press_open(p); p.wait_for_timeout(2000)
            o[name + '_refused_without_download'] = R['text'] not in p.inner_text('main') and not any('/store/' in u for u in c.seen)
        c = ctx(); p = page(c)
        p.route('**/api/short/*', lambda route: route.fulfill(status=200, content_type='application/json', body=json.dumps({'ident': '../../etc/passwd'})))
        p.goto(R['short']); press_open(p); p.wait_for_timeout(1500)
        o['malformed_answer_refused'] = not any('/store/' in u for u in c.seen) and R['text'] not in p.inner_text('main')

        # ---- Nothing short of a real open uses one up
        before = opened(R['ident'])
        o['previews_fetch_only_the_page'] = fetch(R['short']) == 200 and fetch(R['keyless']) == 200
        o['resolution_requests'] = [fetch(BASE + 'api/short/' + R['keyless'].rsplit('/', 1)[1]) for _ in range(3)] == [200] * 3
        s.evaluate('([i, l]) => lockerBookmarks.add({ident: i, link: l})', [R['ident'], R['short']])
        s.evaluate('l => window.lockerQRCodeSVG(l)', R['short'])
        k = page(ctx()); k.goto(R['keyless']); k.wait_for_selector('#locker-key'); k.fill('#locker-key', wrong); k.click('.pass-form .btn.primary'); k.wait_for_timeout(1500)
        o['wrong_key_refused'] = 'Incorrect' in k.inner_text('.pass-form')
        o['previews_qr_bookmarks_resolution_wrong_keys_used_no_open'] = before == 0 and opened(R['ident']) == 0
        k.fill('#locker-key', R['key']); k.click('.pass-form .btn.primary')
        o['view_once_then_opens'] = opens_with(k, R['text'])

        # ---- Two Lockers in one tab: each keeps its own short-link facts
        A = make(s, 'locker A ' + os.urandom(4).hex()); B = make(s, 'locker B ' + os.urandom(4).hex())
        tc = ctx(); t = page(tc); t.goto(A['keyless']); t.wait_for_selector('#locker-key'); t.fill('#locker-key', A['key']); t.click('.pass-form .btn.primary')
        o['ab_a_opens'] = opens_with(t, A['text'])
        # Away to the home screen and on to B in the same page (no reload: memory is kept).
        t.evaluate('window.__samePage = 1'); t.evaluate("location.hash = '#home'"); t.wait_for_timeout(300)
        t.goto(B['short']); press_open(t)
        o['ab_b_opens'] = opens_with(t, B['text'])
        o['ab_same_page'] = t.evaluate('window.__samePage === 1')
        lb = t.evaluate('([i, x]) => lockerShare.links(i, x)', [B['ident'], B['seed']]); la = t.evaluate('([i, x]) => lockerShare.links(i, x)', [A['ident'], A['seed']])
        code_a = A['keyless'].rsplit('/', 1)[1]
        o['ab_b_never_gets_a_code'] = code_a not in json.dumps(lb) and lb['keyless'] == ORIGIN + '/#@' + B['ident'] and lb['short'] == B['short']
        o['ab_a_keeps_its_own'] = la['keyless'] == A['keyless'] and la['short'] == ''   # A came through its code: no compact link claimed
        o['ab_recipient_storage_untouched'] = t.evaluate("() => Object.keys(localStorage).filter(k => k.startsWith('short-')).length") == 0

        # ---- Browser storage switched off: the creator's short links still work (memory)
        nc = ctx(storage=False); n = page(nc)
        N = make(n, 'no storage ' + os.urandom(4).hex())
        o['no_storage_compact_and_keyless'] = N['short'] == ORIGIN + '/#' + N['part'] and N['keyless'].startswith(ORIGIN + '/s/')
        r = page(ctx(storage=False)); r.goto(N['short']); press_open(r)
        o['no_storage_recipient_opens'] = opens_with(r, N['text'])

        # ---- A late answer after navigating away is dropped
        L = make(s, 'late answer ' + os.urandom(4).hex())
        lc = ctx(); lp = page(lc); held = []
        lp.route('**/api/short/*', lambda route: held.append(route))
        lp.goto(L['short']); press_open(lp)
        for _ in range(50):
            if held: break
            lp.wait_for_timeout(100)
        lp.goto(BASE); lp.wait_for_selector('#hometiles')
        if held: held[0].continue_()
        lp.wait_for_timeout(2500)
        o['late_answer_dropped'] = bool(held) and lp.is_visible('#hometiles') and L['text'] not in lp.inner_text('main') and not any('/store/' in u for u in lc.seen)
        b.close()
finally:
    srv.terminate(); srv.wait(timeout=10); shutil.rmtree(tmp, ignore_errors=True)
print(json.dumps(o, indent=1))
bad = [k for k, v in o.items() if v is False] + (['page errors'] if o['errors'] else [])
print('all checks passed' if not bad else 'FAILED: ' + ', '.join(bad)); sys.exit(1 if bad else 0)
