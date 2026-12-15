# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# What a browser keeps after sending and opening a Locker: lock a memo with a passphrase,
# open it as the recipient, then search every browser store on both sides (localStorage,
# sessionStorage, IndexedDB, the Cache API, service workers) for the file key, the
# passphrase and the plaintext. None may be there. (The sender's device keeps only each
# Locker's delete key, expiry and short code, so "Forget on this device" has something
# to forget; a delete key can remove a Locker early but can't decrypt it.)
import json, os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
SECRET_TEXT = 'retention marker ' + os.urandom(6).hex()
STORES = """async () => {
  const out = {local: Object.entries(localStorage), session: Object.entries(sessionStorage)};
  out.idb = indexedDB.databases ? (await indexedDB.databases()).map(d => d.name) : [];
  out.caches = window.caches ? await caches.keys() : [];
  out.sw = navigator.serviceWorker ? (await navigator.serviceWorker.getRegistrations()).length : 0;
  return out; }"""
o = {'errors': []}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    s = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); s.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
    s.goto(BASE); s.wait_for_selector('#hometiles'); s.click('#tilememo'); s.fill('#quickmemo', SECRET_TEXT); s.click('#quicklock')
    s.wait_for_selector('#lock-options', state='attached'); s.click('.lock-summary-row .btn'); s.check('#lock-pass')
    phrase = s.input_value('#lock-pass-value')
    s.locator('.view-lock .btn.primary').last.click(); s.wait_for_selector('.share-link-row .field', timeout=30000)
    link = s.locator('.share-link-row .field').first.get_attribute('data-link'); key = link.split('#', 1)[1].lstrip('+~@')
    r = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); r.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
    r.goto(link); r.get_by_role('button', name='Open Locker').click(); r.wait_for_selector('#unlock-pass', timeout=20000)
    r.fill('#unlock-pass', phrase); r.click('.pass-form .btn.primary'); r.wait_for_selector('main >> text=' + SECRET_TEXT[:20], timeout=30000)
    norm = re.sub(r'[\s-]+', '', phrase.lower())
    for side, page in (('sender', s), ('recipient', r)):
        st = page.evaluate(STORES); blob = json.dumps(st, ensure_ascii=False)
        o[side + '_keys'] = sorted(re.sub(r'[A-Za-z0-9_-]{22}$', '<id>', k) for k, _ in st['local'] + st['session'])
        o[side + '_no_key'] = key not in blob
        o[side + '_no_passphrase'] = phrase not in blob and norm not in re.sub(r'[\s-]+', '', blob.lower())
        o[side + '_no_plaintext'] = SECRET_TEXT not in blob
        o[side + '_no_idb_caches_sw'] = not st['idb'] and not st['caches'] and not st['sw']
    o['address_bar_has_no_key'] = key not in s.url and key not in r.url
    # Local entries are cleaned while the page stays open (every minute), not only when it
    # loads, and only from this browser's own storage: no request asks the server about them.
    c = b.new_context(viewport={'width': 390, 'height': 844}); p = c.new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
    p.clock.install(); asked = []
    p.on('request', lambda q: asked.append(q.url) if ('/store/' in q.url or '/del' in q.url) else None)
    p.goto(BASE); p.wait_for_selector('#hometiles')
    entries = p.evaluate('''() => {
      const day = Math.floor(Date.now() / 86400000), hex = d => d.toString(16).padStart(8, '0'), id = (d, c) => 'n1-' + hex(d) + '-' + 'A'.repeat(22) + '.' + c.repeat(22);
      const live = id(day, 'a'), soon = id(day, 'b'), old = id(day - 20, 'c'), k = '0'.repeat(64);
      for (const x of [live, soon, old]) { localStorage.setItem('delete-' + x, k); localStorage.setItem('short-' + x, 'abc'); }
      localStorage.setItem('expires-' + live, String(Date.now() + 3600000));
      localStorage.setItem('expires-' + soon, String(Date.now() + 30000));   // expires half a minute from now
      return {live, soon, old}; }''')
    p.clock.run_for(61000)
    left = p.evaluate('() => Object.keys(localStorage)')
    has = lambda i: any(k.endswith(i) for k in left)
    o['expired_entry_cleaned_while_open'] = not has(entries['soon'])
    o['entry_without_expiry_cleaned_after_longest_retention'] = not has(entries['old'])
    o['live_entry_kept'] = all(('%s-%s' % (pre, entries['live'])) in left for pre in ('delete', 'short', 'expires'))
    o['cleaning_asks_the_server_nothing'] = not asked
    c.close()
    b.close()
print(json.dumps(o, indent=1))
