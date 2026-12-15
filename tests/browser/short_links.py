# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Zero-knowledge short links, end to end in a real browser against a real server (started here
with short links on, synthetic files only):
- compact links (the link secret alone) and keyless links (/s/CODE, key sent separately) open
  the right file, and are genuinely shorter than full links (complete URLs measured);
- no request ever carries a link secret (URL, headers or body), and nothing is asked of the
  server before Open (compact) or before the key is given (keyless);
- resolving never uses up an open; the last open, deletion and an interrupted upload leave no
  short-link records;
- an altered server answer stops before anything is downloaded;
- the QR code holds the compact link; full links made before still open;
- bookmarks live in memory only and hold no secret in browser storage.
Needs: node, CHROMIUM (optional). Uses its own port (SHORT_PORT, default 8093)."""
import json, os, shutil, subprocess, sys, tempfile, time, urllib.request
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
EXE = os.environ.get('CHROMIUM') or None; PORT = int(os.environ.get('SHORT_PORT', '8093'))
BASE = 'http://127.0.0.1:%d/' % PORT; ORIGIN = BASE.rstrip('/')
tmp = tempfile.mkdtemp(prefix='psl-short-e2e-'); run = os.path.join(tmp, 'run'); os.makedirs(run)
paths = {k: os.path.join(tmp, k) for k in ('store', 'temp', 'res', 'short', 'reports')}
for p in paths.values(): os.makedirs(p)
conf = {'delete_key': os.urandom(32).hex(), 'maximum_file_size': 109057704,
        'lifecycle': {'retention_seconds': 86400, 'max_retention_seconds': 1209600, 'cleanup_interval_seconds': 60},
        'upload_rate_limit': {'enabled': True, 'max_requests': 200, 'window_seconds': 60},
        'path': {'store': paths['store'], 'client': os.path.join(ROOT, 'client'), 'temp': paths['temp'], 'reservations': paths['res'], 'short_links': paths['short'], 'reports': paths['reports']},
        'http': {'enabled': True, 'listen': '127.0.0.1:%d' % PORT}, 'https': {'enabled': False},
        'access': {'enabled': False}, 'public_origin': ORIGIN, 'onion_service': {'hostname': ''},
        'short_links': {'enabled': True, 'domain': '127.0.0.1'}}
json.dump(conf, open(os.path.join(run, 'server.conf'), 'w'))
env = dict(os.environ, LOCKER_DEVELOPMENT='1')
srv = subprocess.Popen(['node', os.path.join(ROOT, 'server', 'server.js')], cwd=run, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
o = {}
def records(): return sorted(n for n in os.listdir(paths['short']) if not n.startswith('.'))   # not the storage lock
def api(id_):
    try: return urllib.request.urlopen(urllib.request.Request(BASE + 'api/short/' + id_), timeout=5).status
    except urllib.error.HTTPError as e: return e.code
def opened(ident):
    t = open(os.path.join(paths['res'], ident)).read().strip()
    return json.loads(t)['opened'] if t else None
try:
    for _ in range(100):
        try: urllib.request.urlopen(BASE + 'settings.json', timeout=1); break
        except Exception: time.sleep(0.2)
    files = {}
    def make(name, text):
        p = os.path.join(tmp, name); open(p, 'w').write(text); files[name] = text; return p
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=EXE)
        def context():
            c = b.new_context(accept_downloads=True); seen = []
            def rec(r):
                try: body = r.post_data_buffer or b''
                except Exception: body = b''
                seen.append({'url': r.url, 'headers': json.dumps(r.headers), 'body': body})
            c.on('request', rec); return c, seen
        def lock(page, path, views=None, short=True):
            page.goto(BASE); page.wait_for_selector('#hometiles'); page.set_input_files('#filepicker', path)
            page.wait_for_selector('.view-lock', state='visible', timeout=60000)
            page.evaluate('''([s, v]) => { const sh = document.querySelector('#lock-short'); if (sh) { sh.checked = s; sh.dispatchEvent(new Event('change')); }
              if (v) { const q = document.querySelector('#lock-quick-views'); q.value = String(v); q.dispatchEvent(new Event('change')); } }''', [short, views])
            page.locator('.view-lock .btn.primary').last.click()
            page.wait_for_selector('.share-link-row .field', timeout=60000)
            seed = page.evaluate('lockerApp.currentSeed'); ident = page.evaluate('s => lockerApp.download.identFor(s)', seed)
            rows = page.locator('.share-links .share-link-row .field')
            fullrow = page.evaluate('''() => { const f = document.querySelector('.share-full .field'); return f && {link: f.dataset.link || f.value, inMain: !!f.closest('.share-links')} }''')
            return {'seed': seed, 'ident': ident, 'part': seed[seed.index('.') + 1:], 'links': [rows.nth(i).get_attribute('data-link') for i in range(rows.count())], 'full': fullrow}
        def download_text(page):
            page.wait_for_selector('a[download]', state='attached', timeout=60000)
            with page.expect_download(timeout=60000) as d: page.locator('#dlbtn').dispatch_event('click')
            out = os.path.join(tmp, 'got-%f' % time.time()); d.value.save_as(out); return open(out).read()
        def secret_free(seen, secrets):
            for r in seen:
                blob = r['url'] + r['headers'] + r['body'].decode('latin1')
                if any(s in blob for s in secrets): return False
            return True

        # ---- Sender: one Locker with short links, opened twice later.
        sc, sseen = context(); s = sc.new_page()
        A = lock(s, make('a.txt', 'compact link test ' + os.urandom(8).hex()))
        full, compact = ORIGIN + '/#' + A['seed'], ORIGIN + '/#' + A['part']
        # One link to share (the compact link); the full link stays available under the share options.
        o['share_panel_shows_one_compact_link'] = A['links'] == [compact]
        o['full_link_under_share_options'] = bool(A['full']) and A['full']['link'] == full and not A['full']['inMain']
        split = s.evaluate('''() => { const d = document.querySelector('.share-split'); if (!d) return null;
            const f = [...d.querySelectorAll('input')]; return {link: f[0] && (f[0].dataset.link || f[0].value), key: f[f.length - 1] && f[f.length - 1].value} }''')
        keyless, key = split['link'], split['key']
        o['keyless_link_has_no_secret'] = keyless.startswith(ORIGIN + '/s/') and A['part'] not in keyless and len(keyless) == len(ORIGIN) + 19
        o['separate_key_is_the_link_secret'] = key == A['part']
        o['lengths'] = {'full': len(full), 'compact': len(compact), 'keyless': len(keyless), 'separate_key': len(key)}
        o['compact_shorter_than_full'] = len(compact) < len(full) and len(full) - len(compact) == 35
        o['keyless_shorter_than_full'] = len(keyless) < len(full)
        names = records(); o['records_only_ids'] = len(names) == 3 and all(open(os.path.join(paths['short'], n)).read().strip() in (A['ident'],) or n == A['ident'] for n in names)
        o['records_hold_no_secret'] = not any(A['part'] in open(os.path.join(paths['short'], n)).read() or A['part'] in n for n in names)
        # QR: the compact link, and a smaller code than the full link would need.
        # Compared by the drawing itself (the modules' path data), whichever variant was drawn.
        qr = s.evaluate('''([c, f]) => { const h = document.querySelector('.share-qr-code svg'); const d = x => (x.match(/ d="([^"]+)"/g) || []).join('|');
            const n = x => Number((x.match(/viewBox="0 0 (\\d+)/) || [])[1]);
            const got = h ? d(h.outerHTML) : '', a = window.lockerQRCodeSVG(c), b = window.lockerQRCodeSVG(c, {logo: false});
            return {same: !!got && (got === d(a) || got === d(b)), compact: n(a), full: n(window.lockerQRCodeSVG(f))} }''', [compact, full])
        o['qr_holds_compact_link'] = qr['same']; o['qr_smaller_than_full'] = qr['compact'] < qr['full']; o['qr_sizes'] = qr
        # Resolving (as a link preview or scanner might, or many times) uses up nothing.
        code = keyless.rsplit('/', 1)[1]
        o['resolution_uses_no_open'] = all(api(code) == 200 for _ in range(3)) and opened(A['ident']) == 0

        # ---- Bookmarks: memory only.
        s.locator('.share-bookmark').click()
        o['bookmark_added'] = s.evaluate('lockerBookmarks.count()') == 1 and s.locator('#locker-bookmarks-open').is_visible()
        s.locator('#locker-bookmarks-open').click(); s.wait_for_selector('.bm-card')
        card_text = s.locator('.bm-card').inner_text()
        o['bookmark_menu_actions'] = s.locator('.bm-card .bm-item .bm-actions button').count() >= 3 and s.locator('.bm-card .bm-tools button').count() == 2
        o['bookmark_menu_says_temporary_on_this_device'] = 'Kept only in this tab, on this device' in card_text and 'export them to keep them' in card_text
        if os.environ.get('AXE'):   # the dialog, light and dark: WCAG 2.2 AA
            s.evaluate(open(os.environ['AXE']).read())
            for scheme in ('dark', 'light'):
                s.emulate_media(color_scheme=scheme); s.wait_for_timeout(200)
                v = s.evaluate("async () => (await axe.run('.bm-card', {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v => v.id)")
                o['bookmark_dialog_accessible_' + scheme] = not v
                if v: o['bookmark_dialog_violations_' + scheme] = v
            s.screenshot(path=os.path.join(os.environ.get('OUT', tempfile.gettempdir()), 'bookmarks-dialog.png'))
        s.keyboard.press('Escape')
        stored = s.evaluate('() => JSON.stringify(Object.entries(localStorage)) + JSON.stringify(Object.entries(sessionStorage))')
        o['no_secret_in_browser_storage'] = A['part'] not in stored and A['seed'] not in stored
        s.reload(); s.wait_for_timeout(500)
        o['bookmarks_gone_after_reload'] = s.evaluate('window.lockerBookmarks ? lockerBookmarks.count() : -1') == 0

        # ---- Recipient 1: compact link. Nothing asked before Open; then the right file.
        rc, rseen = context(); r = rc.new_page(); r.goto(compact)
        r.get_by_role('button', name='Open Locker').wait_for(timeout=20000)
        o['compact_nothing_asked_before_open'] = not any('/api/short/' in x['url'] or '/store/' in x['url'] for x in rseen)
        r.get_by_role('button', name='Open Locker').click()
        o['compact_opens_right_file'] = download_text(r) == files['a.txt']
        o['compact_address_bar_cleared'] = A['part'] not in r.url
        o['compact_resolution_used_lookup_not_secret'] = any('/api/short/' in x['url'] for x in rseen)

        # ---- Recipient 2: keyless link. Nothing asked before the key; wrong key refused; then the file.
        kc, kseen = context(); k = kc.new_page(); k.goto(keyless)
        k.wait_for_selector('#locker-key', timeout=20000)
        o['keyless_asks_for_key'] = '/s/' not in k.url and '#@' + code in k.url
        o['keyless_nothing_asked_before_key'] = not any('/api/short/' in x['url'] or '/store/' in x['url'] for x in kseen)
        wrong = ('B' if A['part'][0] != 'B' else 'C') + A['part'][1:]
        k.fill('#locker-key', wrong); k.locator('.pass-form button[type=submit]').click(); k.wait_for_timeout(800)
        o['keyless_wrong_key_refused'] = 'Incorrect or incomplete key' in k.locator('.pass-form').inner_text() and not any('/store/' in x['url'] for x in kseen)
        k.fill('#locker-key', key); k.locator('.pass-form button[type=submit]').click()
        o['keyless_opens_right_file'] = download_text(k) == files['a.txt']
        o['keyless_key_never_in_address_bar'] = A['part'] not in k.url
        o['opens_counted_only_for_downloads'] = opened(A['ident']) == 0   # no view limit: counted only when limited

        # ---- Full links made before still open.
        fc, fseen = context(); f = fc.new_page(); f.goto(full); f.get_by_role('button', name='Open Locker').click()
        o['full_link_still_opens'] = download_text(f) == files['a.txt']

        # ---- View once: the last open deletes the Locker and its short-link records at once.
        B = lock(s, make('b.txt', 'once ' + os.urandom(8).hex()), views=1)
        before = len(records())
        oc, oseen = context(); op = oc.new_page(); op.goto(ORIGIN + '/#' + B['part']); op.get_by_role('button', name='Open Locker').click()
        o['once_opens'] = download_text(op) == files['b.txt']
        o['once_records_gone_after_last_open'] = before - len(records()) == 3 and not any(B['ident'] in open(os.path.join(paths['short'], n)).read() for n in records())
        o2 = oc.new_page(); o2.goto(ORIGIN + '/#' + B['part']); o2.get_by_role('button', name='Open Locker').click(); o2.wait_for_timeout(1500)
        o['once_then_unavailable'] = 'unavailable' in o2.locator('#downloaddetails').inner_text()

        # ---- Tampering: a server answer naming another Locker stops before any download.
        C = lock(s, make('c.txt', 'tamper ' + os.urandom(8).hex()))
        tc, tseen = context(); t = tc.new_page()
        t.route('**/api/short/*', lambda route: route.fulfill(status=200, content_type='application/json', body=json.dumps({'ident': A['ident']})))
        t.goto(ORIGIN + '/#' + C['part']); t.get_by_role('button', name='Open Locker').click(); t.wait_for_timeout(1500)
        o['tampered_answer_refused'] = "doesn't match" in t.locator('#downloaddetails').inner_text() and not any('/store/' in x['url'] for x in tseen)

        # ---- Deletion: the owner deletes; records go at once; the compact link stops working.
        delkey = s.evaluate('i => localStorage.getItem("delete-" + i)', C['ident'])
        st = s.evaluate('''([i, d]) => fetch('/del', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ident: i, delkey: d})}).then(r => r.status)''', [C['ident'], delkey])
        o['deleted_records_gone'] = st == 200 and not any(C['ident'] in open(os.path.join(paths['short'], n)).read() or n == C['ident'] for n in records())

        # ---- Interrupted upload: no records for a Locker that never finished.
        ic, iseen = context(); ip = ic.new_page()
        ip.route('**/up', lambda route: route.abort()); n0 = len(records())
        ip.goto(BASE); ip.wait_for_selector('#hometiles'); ip.set_input_files('#filepicker', make('d.txt', 'interrupted'))
        ip.wait_for_selector('.view-lock', state='visible', timeout=60000)
        ip.evaluate("() => { const sh = document.querySelector('#lock-short'); sh.checked = true; sh.dispatchEvent(new Event('change')); }")
        ip.locator('.view-lock .btn.primary').last.click(); ip.wait_for_timeout(3000)
        o['interrupted_upload_no_records'] = len(records()) == n0 and [n for n in os.listdir(paths['store']) if not n.startswith('.')] == [A['ident']]   # only Locker A remains

        # ---- No request anywhere carried a link secret or a full link.
        secrets = [A['part'], B['part'], C['part'], A['seed'], B['seed'], C['seed']]
        o['no_secret_in_any_request'] = all(secret_free(x, secrets) for x in (sseen, rseen, kseen, fseen, oseen, tseen, iseen))
        b.close()
finally:
    srv.terminate(); srv.wait(timeout=10); shutil.rmtree(tmp, ignore_errors=True)
print(json.dumps(o, indent=1))
bad = [k for k, v in o.items() if v is False]
print('all checks passed' if not bad else 'FAILED: ' + ', '.join(bad)); sys.exit(1 if bad else 0)
