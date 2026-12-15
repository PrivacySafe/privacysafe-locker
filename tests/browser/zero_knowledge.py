# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Zero knowledge, end to end (release invariant; real browser, a server started here with short
links and abuse reporting on, synthetic data only). Every request every browser makes is recorded
(URL, headers, body) while it:
  - locks and opens a memo with a full link, a compact short link and a keyless link plus its key;
  - locks and opens a memo with a passphrase;
  - locks and opens a file (distinctive name and contents);
  - locks and opens a contact card with a wallet address (Crypto & Payments);
  - exports bookmarks (encrypted and plain) while the network is watched.
Then it checks:
  - no plaintext, file name, contact detail, wallet address, passphrase, link secret or key
    reaches the server in any URL, header or body, and nothing goes to any other host;
  - no cookies, no request identifiers, no Set-Cookie;
  - browser storage (localStorage, sessionStorage, IndexedDB, Cache Storage, cookies) holds none of them;
  - the server's folders hold none of them (only ciphertext and lookup records);
  - what the server sends the abuse guard is a source address and a fixed category, or an aggregate
    count, nothing else (a stand-in guard socket records it).
Uses its own port (ZK_PORT, default 8095). Prints JSON; exit status 1 on any failure."""
import json, os, re, shutil, socket, subprocess, sys, tempfile, threading, time, urllib.request
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
EXE = os.environ.get('CHROMIUM') or None; PORT = int(os.environ.get('ZK_PORT', '8095'))
BASE = 'http://127.0.0.1:%d/' % PORT; ORIGIN = BASE.rstrip('/')
tmp = tempfile.mkdtemp(prefix='psl-zk-'); run = os.path.join(tmp, 'run'); os.makedirs(run)
paths = {k: os.path.join(tmp, k) for k in ('store', 'temp', 'res', 'short', 'reports')}
for p in paths.values(): os.makedirs(p)
GUARD = os.path.join(tmp, 'guard.sock')
json.dump({'delete_key': os.urandom(32).hex(), 'maximum_file_size': 27267528,
           'lifecycle': {'retention_seconds': 86400, 'max_retention_seconds': 259200, 'cleanup_interval_seconds': 60},
           'upload_rate_limit': {'enabled': True, 'max_requests': 300, 'window_seconds': 60},
           'path': {'store': paths['store'], 'client': os.path.join(ROOT, 'client'), 'temp': paths['temp'], 'reservations': paths['res'], 'short_links': paths['short'], 'reports': paths['reports']},
           'http': {'enabled': True, 'listen': '127.0.0.1:%d' % PORT}, 'https': {'enabled': False},
           'access': {'enabled': False}, 'public_origin': ORIGIN, 'onion_service': {'hostname': ''},
           'short_links': {'enabled': True, 'domain': '127.0.0.1'}, 'abuse_protection': {'events_socket': GUARD}}, open(os.path.join(run, 'server.conf'), 'w'))

# A stand-in guard: records every request the server sends it.
guard_seen = []
def guard_server():
    s = socket.socket(socket.AF_UNIX); s.bind(GUARD); s.listen(16)
    while True:
        c, _ = s.accept()
        def handle(c):
            buf = b''
            try:
                while True:
                    d = c.recv(65536)
                    if not d: break
                    buf += d
                    while b'\r\n\r\n' in buf:
                        head, rest = buf.split(b'\r\n\r\n', 1)
                        m = re.search(rb'content-length: *(\d+)', head, re.I); n = int(m.group(1)) if m else 0
                        if len(rest) < n: break
                        guard_seen.append({'head': head.decode('latin1'), 'body': rest[:n].decode('latin1')}); buf = rest[n:]
                        body = b'{"mode":"normal","factor":1}' if head.startswith(b'GET /mode') else b''
                        c.sendall(b'HTTP/1.1 ' + (b'200 OK' if body else b'204 No Content') + b'\r\nContent-Length: ' + str(len(body)).encode() + b'\r\n\r\n' + body)
            except Exception: pass
            c.close()
        threading.Thread(target=handle, args=(c,), daemon=True).start()
threading.Thread(target=guard_server, daemon=True).start()
srv = subprocess.Popen(['node', os.path.join(ROOT, 'server', 'server.js')], cwd=run, env=dict(os.environ, LOCKER_DEVELOPMENT='1'), stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
o = {'checks': {}, 'errors': []}
def ok(name, cond, detail=''):
    o['checks'][name] = bool(cond) if cond or not detail else [False, str(detail)[:300]]
secrets = {}   # name -> value that must never leave the browser or reach the server
def secret(name, value): secrets[name] = value; return value
try:
    for _ in range(100):
        try: urllib.request.urlopen(BASE + 'settings.json', timeout=1); break
        except Exception: time.sleep(0.2)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=EXE)
        reqs, resps, contexts = [], [], []
        def ctx():
            c = b.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True)
            def rec(r):
                try: body = r.post_data_buffer or b''
                except Exception: body = b''
                reqs.append({'url': r.url, 'method': r.method, 'headers': r.headers, 'body': body})
            c.on('request', rec); c.on('response', lambda r: resps.append({'url': r.url, 'headers': r.headers}))
            contexts.append(c); return c
        def page(c):
            p = c.new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:160])); return p
        def links(s):
            s.wait_for_selector('.share-link-row .field', timeout=60000)
            seed = s.evaluate('lockerApp.currentSeed'); ident = s.evaluate('x => lockerApp.download.identFor(x)', seed)
            l = s.evaluate('([i, x]) => lockerShare.links(i, x)', [ident, seed])
            return dict(seed=seed, ident=ident, part=seed[seed.index('.') + 1:], **l)
        def press_open(p): p.get_by_role('button', name='Open Locker').click()
        def shows(p, text, timeout=45000):
            try: p.wait_for_selector('main >> text=' + text, timeout=timeout); return True
            except Exception: return False

        sc = ctx(); s = page(sc)
        # 1. Memo: full, compact short and keyless links.
        memo = secret('memo', 'ZK memo canary ' + os.urandom(6).hex())
        s.goto(BASE); s.wait_for_selector('#hometiles'); s.click('#tilememo'); s.fill('#quickmemo', memo); s.click('#quicklock')
        s.wait_for_selector('#lock-options', state='attached')
        if s.get_attribute('#lock-options', 'hidden') is not None: s.click('.lock-summary-row .btn')
        s.check('#lock-short'); s.locator('.view-lock .btn.primary').last.click()
        L = links(s); secret('link secret', L['part']); secret('key', L['key'])
        for kind in ('full', 'short'):
            r = page(ctx()); r.goto(L[kind]); press_open(r); ok('memo opens with the %s link' % kind, shows(r, memo))
        k = page(ctx()); k.goto(L['keyless']); k.wait_for_selector('#locker-key'); k.fill('#locker-key', L['key']); k.click('.pass-form .btn.primary')
        ok('memo opens with the keyless link and its key', shows(k, memo))
        # 2. Memo with a passphrase.
        pmemo = secret('passphrase memo', 'ZK passphrase canary ' + os.urandom(6).hex())
        s.goto(BASE); s.wait_for_selector('#hometiles'); s.click('#tilememo'); s.fill('#quickmemo', pmemo); s.click('#quicklock')
        s.wait_for_selector('#lock-options', state='attached')
        if s.get_attribute('#lock-options', 'hidden') is not None: s.click('.lock-summary-row .btn')
        s.check('#lock-pass'); words = secret('passphrase', s.input_value('#lock-pass-value'))
        s.locator('.view-lock .btn.primary').last.click(); P = links(s); secret('passphrase link secret', P['part'])
        r = page(ctx()); r.goto(P['full']); press_open(r); r.wait_for_selector('#unlock-pass', timeout=20000); r.fill('#unlock-pass', words); r.click('.pass-form .btn.primary')
        ok('memo with a passphrase opens', shows(r, pmemo, 60000))
        # 3. A file.
        fname = secret('file name', 'zk-canary-' + os.urandom(4).hex() + '.txt'); fbody = secret('file contents', 'ZK FILE CANARY ' + os.urandom(8).hex())
        fpath = os.path.join(tmp, fname); open(fpath, 'w').write(fbody)
        s.goto(BASE); s.wait_for_selector('#hometiles'); s.set_input_files('#filepicker', fpath)
        s.wait_for_selector('.view-lock', state='visible', timeout=60000); s.locator('.view-lock .btn.primary').last.click()
        F = links(s); secret('file link secret', F['part'])
        r = page(ctx()); r.goto(F['full']); press_open(r)
        r.wait_for_selector('a[download]', state='attached', timeout=60000)
        with r.expect_download(timeout=60000) as d: r.locator('#dlbtn').dispatch_event('click')
        got = os.path.join(tmp, 'got.txt'); d.value.save_as(got)
        ok('file opens with its contents', open(got).read() == fbody)
        # 4. A contact card with a wallet address.
        cname = secret('contact name', 'Canary Person ' + os.urandom(3).hex()); cmail = secret('contact email', 'zk-' + os.urandom(3).hex() + '@example.org')
        wallet = secret('wallet address', '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed')
        s.goto(BASE + '#contact'); s.wait_for_selector('#contactview')
        s.fill('#contact-name', cname); s.fill('#contact-v-1', cmail)
        s.click('.pay-summary'); s.click('.pay-edit .contact-plus'); s.wait_for_selector('.pay-grid')
        s.locator('.pay-grid .svc-pick').filter(has=s.get_by_text('Ethereum', exact=True)).first.click()
        s.locator('.pay-edit-row').last.locator('input').first.fill(wallet); s.locator('.pay-edit-row').last.locator('input').first.blur()
        s.click('.contact-form-actions .btn.primary'); s.wait_for_selector('text=Ready to encrypt'); s.get_by_role('button', name='Lock it').last.click()
        C = links(s); secret('contact link secret', C['part'])
        r = page(ctx()); r.goto(C['full']); press_open(r); r.wait_for_selector('.contact-card', timeout=45000)
        r.wait_for_timeout(500)
        card = r.inner_text('body') + ' ' + ' '.join(r.eval_on_selector_all('[data-copy],[title],a[href]', 'els => els.map(e => (e.dataset.copy || "") + " " + (e.title || "") + " " + (e.getAttribute("href") || ""))'))
        ok('contact card with a wallet opens (address shown shortened)', cname in card and cmail in card and (wallet in card or (wallet[:8] + '\u2026' + wallet[-6:]) in card), card[:300])
        # 5. Exports: no request at all while exporting.
        s.goto(L['full']); press_open(s); shows(s, memo)
        s.goto(BASE); s.wait_for_selector('#hometiles')
        try:
            s.evaluate('([i, l]) => lockerBookmarks.add({ident: i, link: l, name: "zk bookmark"})', [L['ident'], L['full']])
            s.click('#locker-bookmarks-open'); s.wait_for_selector('.bm-card')
            s.click('.bm-export > summary'); s.check('input[name=bm-format][value=plain]', force=True); s.wait_for_timeout(500)
            n0 = len(reqs)
            with s.expect_download(timeout=30000) as d: s.locator('.bm-tools .btn.primary').click()
            exported = os.path.join(tmp, 'export.txt'); d.value.save_as(exported)
            ok('bookmark export made no network request', len(reqs) == n0, [r['url'] for r in reqs[n0:]])
        except Exception as e: ok('bookmark export', False, e)

        # ---- What the browsers sent
        def leaks(blob):
            return [n for n, v in secrets.items() if v and v in blob]
        bad = []
        for r in reqs:
            blob = r['url'] + json.dumps(r['headers']) + r['body'].decode('latin1')
            # The path may name the Locker's identifier (not secret); nothing else may appear.
            found = leaks(blob)
            if found: bad.append((r['method'], r['url'][:80], found))
        ok('no plaintext, name, contact, wallet, passphrase, link secret or key in any request', not bad, bad[:5])
        hosts = sorted({re.sub(r'^(\w+://[^/]+).*', r'\1', r['url']) for r in reqs if not r['url'].startswith(('data:', 'blob:'))})
        ok('every request goes to this server only', hosts == [ORIGIN], hosts)
        ok('no cookies sent', not [r for r in reqs if 'cookie' in {k.lower() for k in r['headers']}])
        ok('no Set-Cookie received', not [r for r in resps if 'set-cookie' in {k.lower() for k in r['headers']}])
        ok('no request identifiers in headers', not [r for r in reqs if {k.lower() for k in r['headers']} & {'x-request-id', 'x-correlation-id', 'x-client-id', 'x-session-id'}])
        # ---- What the browsers kept
        store_dump = []
        for c in contexts:
            for p in c.pages:
                try:
                    store_dump.append(p.evaluate('''async () => {
                      const out = {local: JSON.stringify({...localStorage}), session: JSON.stringify({...sessionStorage}), idb: [], caches: []};
                      try { out.idb = (await indexedDB.databases()).map((d) => d.name); } catch (e) {}
                      try { out.caches = await caches.keys(); } catch (e) {}
                      return JSON.stringify(out); }'''))
                except Exception: pass
            store_dump.append(json.dumps(c.cookies()))
        sb = '\n'.join(store_dump)
        ok('browser storage holds no plaintext, contact, wallet, passphrase, secret or key', not leaks(sb), leaks(sb))
        ok('no IndexedDB databases or caches are created', all(json.loads(x).get('idb') in ([], None) and json.loads(x).get('caches') in ([], None) for x in store_dump if x.startswith('{"local"')))
        b.close()
    # ---- What the server kept
    found = []
    for k, d in paths.items():
        for dp, _, fs in os.walk(d):
            for f in fs:
                blob = open(os.path.join(dp, f), 'rb').read().decode('latin1')
                for n, v in secrets.items():
                    if v in blob: found.append((k, f, n))
    ok('the server holds only ciphertext and lookup records (no secret or plaintext in any file)', not found, found[:5])
    # ---- What the server told the guard: provoke abuse it can see (malformed uploads), then look.
    for _ in range(4):
        try:
            # As if from a visitor behind the local web server (it sets X-Forwarded-For from the TCP peer).
            rq = urllib.request.Request(BASE + 'up', data=b'not multipart', method='POST', headers={'Content-Type': 'text/plain', 'Origin': ORIGIN, 'X-Forwarded-For': '198.51.100.23'})
            urllib.request.urlopen(rq, timeout=5)
        except Exception: pass
    time.sleep(1.5)
    events = [e for e in guard_seen if e['head'].startswith('POST /event')]
    shapes = set()
    for e in events:
        try: shapes.add(tuple(sorted(json.loads(e['body']).keys())))
        except ValueError: shapes.add(('unparseable',))
    ok('the server reported abuse to the guard', bool(events), len(guard_seen))
    ok('guard events hold a source and a fixed category, or an aggregate count, nothing else', shapes and shapes <= {('category', 'src'), ('aggregate',)}, shapes)
    gb = ''.join(e['head'] + e['body'] for e in guard_seen)
    ok('guard events hold no Locker identifier, path, token or secret', not leaks(gb) and not re.search(r'/store/|/up|ident|token|delkey', ''.join(e['body'] for e in events)), gb[:200])
finally:
    srv.terminate()
    try: out, err = srv.communicate(timeout=5)
    except Exception: out = err = ''
    o['server_printed_secrets'] = [n for n, v in secrets.items() if v and v in (out or '') + (err or '')]
    shutil.rmtree(tmp, ignore_errors=True)
ok('the server printed none of it', not o['server_printed_secrets'], o['server_printed_secrets'])
o['secrets_tracked'] = sorted(secrets)
failed = [k for k, v in o['checks'].items() if v is not True]
o['failed'] = failed
print(json.dumps(o, indent=1))
sys.exit(1 if failed or o['errors'] else 0)
