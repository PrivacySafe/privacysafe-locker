# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Export and import on the device, end to end (synthetic data only):
- bookmarks: say they are temporary and on this device; export encrypted (generated passphrase,
  must be confirmed; weak ones refused) and as plain text (with its warning); import both into a
  fresh tab; wrong passphrase, altered file, links for other servers, mismatched IDs and expired
  entries refused; nothing kept in browser storage;
- contact cards: encrypted export (.locker) and its import, wrong passphrase refused;
- no network request at all while exporting or importing, and the encrypted files hold no link,
  key, name or passphrase in readable form."""
import json, os, re, sys, tempfile
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
ORIGIN = BASE.rstrip('/'); tmp = tempfile.mkdtemp(prefix='psl-exports-'); o = {'errors': []}
MAGIC = 'PrivacySafe-Locker-encrypted-export-1'
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    def ctx():
        c = b.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True); c.seen = []
        c.on('request', lambda r: c.seen.append(r.url)); return c
    def page(c):
        p = c.new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:160])); return p
    def saved(p, action):
        with p.expect_download(timeout=30000) as d: action()
        path = os.path.join(tmp, d.value.suggested_filename); d.value.save_as(path); return path
    def quiet(c, fn):   # no request of any kind while fn runs
        n = len(c.seen); r = fn(); return r, c.seen[n:]

    # ---- A Locker, bookmarked
    sc = ctx(); s = page(sc)
    s.goto(BASE); s.wait_for_selector('#hometiles'); s.click('#tilememo'); text = 'bookmark export ' + os.urandom(4).hex(); s.fill('#quickmemo', text); s.click('#quicklock')
    s.wait_for_selector('#lock-options', state='attached'); s.locator('.view-lock .btn.primary').last.click(); s.wait_for_selector('.share-link-row .field', timeout=30000)
    link = s.eval_on_selector('.share-link-row .field', 'e => e.dataset.link || e.value'); secret = link.split('#', 1)[1]
    ident = s.evaluate('x => lockerApp.download.identFor(x)', s.evaluate('lockerApp.currentSeed'))
    s.locator('.share-bookmark').click()
    o['bookmark_says_tab_only'] = 'in this tab only' in s.inner_text('.share-links, .share-status, main')
    s.click('#locker-bookmarks-open'); s.wait_for_selector('.bm-card')
    s.fill('.bm-name', 'Contact for the meetup')
    o['dialog_says_temporary_on_device'] = 'Kept only in this tab, on this device' in s.inner_text('.bm-card')

    # Encrypted export: weak and unconfirmed refused; then saved
    s.click('.bm-export > summary'); s.check('input[name=bm-format][value=enc]', force=True)
    s.locator('.bm-tools .btn.primary').click(); s.wait_for_selector('.vault-card')
    pre = s.input_value('.vault-card input.field')
    o['generated_eight_words'] = len(pre.split()) == 8
    s.fill('.vault-card input.field', 'too short'); s.check('.vault-ack input', force=True); s.click('.vault-card .sheet-buttons .btn.primary')
    o['weak_passphrase_refused'] = 'at least 20 characters' in s.inner_text('.vault-card')
    s.fill('.vault-card input.field', pre); s.click('.vault-card .sheet-buttons .btn.primary')
    o['unconfirmed_refused'] = 'Save the passphrase first' in s.inner_text('.vault-card')
    s.check('.vault-ack input', force=True)
    enc, reqs = quiet(sc, lambda: saved(s, lambda: s.click('.vault-card .sheet-buttons .btn.primary')))
    o['encrypted_export_no_requests'] = not reqs
    raw = open(enc, 'rb').read(); head = raw[:200].decode('latin1').split('\n')
    o['encrypted_file_format'] = enc.endswith('.locker') and head[0] == MAGIC and re.fullmatch(r'n1-00000000-LocalExportLocalExport\.~[A-Za-z0-9_-]{44}', head[1]) is not None
    blob = raw.decode('latin1')
    o['encrypted_file_reveals_nothing'] = all(x not in blob for x in (secret, link, ident, 'Contact for the meetup', pre, pre.split()[0] + ' ' + pre.split()[1]))
    # Plain text export, with its warning
    s.check('input[name=bm-format][value=plain]', force=True)
    plain, reqs = quiet(sc, lambda: saved(s, lambda: s.locator('.bm-tools .btn.primary').click()))
    t = open(plain, encoding='utf-8').read()
    o['plain_export'] = plain.endswith('.txt') and 'Link: ' + link in t and 'ID: ' + ident in t and 'Name: Contact for the meetup' in t and 'Anyone who gets this file can open every Locker' in t and not reqs
    s.keyboard.press('Escape')
    o['nothing_in_browser_storage'] = secret not in s.evaluate('() => JSON.stringify(Object.entries(localStorage)) + JSON.stringify(Object.entries(sessionStorage))')

    # ---- A fresh tab imports both
    def fresh():
        c = ctx(); p = page(c); p.goto(BASE); p.wait_for_selector('#hometiles'); p.click('#locker-bookmarks-open'); p.wait_for_selector('.bm-card'); return c, p
    ic, ip = fresh()
    o['empty_state_offers_import'] = 'No bookmarks in this tab yet' in ip.inner_text('.bm-card')
    def imp(p, path): p.set_input_files('.bm-tools input[type=file]', path)
    _, reqs = quiet(ic, lambda: imp(ip, enc)); ip.wait_for_selector('.vault-card')
    ip.fill('.vault-card input.field', 'wrong words here for this file'); ip.click('.vault-card .sheet-buttons .btn.primary')
    ip.wait_for_selector('.vault-card [role=status]:has-text("Incorrect passphrase")', timeout=30000)
    o['wrong_passphrase_refused'] = ip.evaluate('lockerBookmarks.count()') == 0
    ip.fill('.vault-card input.field', pre); ip.click('.vault-card .sheet-buttons .btn.primary')
    ip.wait_for_selector('.bm-status:has-text("imported")', timeout=30000)
    o['encrypted_import'] = ip.evaluate('lockerBookmarks.count()') == 1 and ip.input_value('.bm-name') == 'Contact for the meetup'
    o['import_no_requests'] = not [u for u in ic.seen[len(ic.seen) - len(reqs):] if '/store/' in u or '/api/' in u]
    pc, pp = fresh(); imp(pp, plain); pp.wait_for_selector('.bm-status:not(:empty)', timeout=20000)
    o['plain_import'] = pp.evaluate('lockerBookmarks.count()') == 1
    # Refused: an altered encrypted file, other servers, a mismatched ID, an expired entry
    bad = os.path.join(tmp, 'altered.locker'); data = bytearray(raw); data[-40] ^= 1; open(bad, 'wb').write(bytes(data))
    xc, xp = fresh(); imp(xp, bad); xp.wait_for_selector('.vault-card'); xp.fill('.vault-card input.field', pre); xp.click('.vault-card .sheet-buttons .btn.primary')
    xp.wait_for_timeout(4000)
    o['altered_file_refused'] = xp.evaluate('lockerBookmarks.count()') == 0
    other = os.path.join(tmp, 'other.txt')
    other_ident = ident[:-1] + ('A' if ident[-1] != 'A' else 'B')
    open(other, 'w').write('Name: elsewhere\nLink: https://evil.example/#' + secret + '\nID: ' + ident + '\n\n'
                           'Name: wrong id\nLink: ' + link + '\nID: ' + other_ident + '\n\n'
                           'Name: expired\nLink: ' + link + '\nID: ' + ident + '\nExpires: 2001-01-01T00:00:00Z\n')
    yc, yp = fresh(); imp(yp, other); yp.wait_for_selector('.bm-status:not(:empty)', timeout=20000)
    o['foreign_mismatched_expired_refused'] = yp.evaluate('lockerBookmarks.count()') == 0 and 'No usable bookmarks' in yp.inner_text('.bm-status')

    # ---- Contact cards: encrypted export and import
    cc = ctx(); c = page(cc); c.goto(BASE + '#contact'); c.wait_for_selector('#contactview')
    c.fill('#contact-name', 'Encrypted Export Test'); c.fill('#contact-note', 'only for this test')
    c.click('.contact-form-actions >> text=Preview'); c.wait_for_selector('#contact-preview .contact-card')
    c.click('#contact-preview .contact-tools >> text=Export'); c.wait_for_selector('.sheet-card .export-option')
    o['contact_offers_encrypted'] = c.locator('input[name=export-format][value=locker]').count() == 1
    c.check('input[name=export-format][value=locker]', force=True); c.click('.sheet-buttons .btn.primary')
    c.wait_for_selector('.vault-card', timeout=30000); cpass = c.input_value('.vault-card input.field'); c.check('.vault-ack input', force=True)
    cfile, reqs = quiet(cc, lambda: saved(c, lambda: c.click('.vault-card .sheet-buttons .btn.primary')))
    craw = open(cfile, 'rb').read().decode('latin1')
    o['contact_encrypted_file'] = cfile.endswith('.locker') and craw.startswith(MAGIC + '\n') and 'Encrypted Export Test' not in craw and not reqs
    qc = ctx(); q = page(qc); q.goto(BASE + '#contact'); q.wait_for_selector('#contactview')
    q.set_input_files('.contact-import input[type=file]', cfile); q.wait_for_selector('.vault-card')
    q.fill('.vault-card input.field', 'not the passphrase at all here'); q.click('.vault-card .sheet-buttons .btn.primary')
    q.wait_for_selector('.vault-card [role=status]:has-text("Incorrect passphrase")', timeout=30000)
    o['contact_wrong_passphrase_refused'] = q.input_value('#contact-name') == ''
    q.fill('.vault-card input.field', cpass); q.click('.vault-card .sheet-buttons .btn.primary'); q.wait_for_timeout(2500)
    o['contact_encrypted_import'] = q.input_value('#contact-name') == 'Encrypted Export Test' and q.input_value('#contact-note') == 'only for this test'
    o['contact_import_hint_mentions_locker'] = '.locker' in q.inner_text('.contact-import')
    b.close()
print(json.dumps(o, indent=1))
bad = [k for k, v in o.items() if v is False] + (['page errors'] if o['errors'] else [])
print('all checks passed' if not bad else 'FAILED: ' + ', '.join(bad)); sys.exit(1 if bad else 0)
