# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Genuine browser Privacy Pass test against a real Locker (AUD-070 / requirement 4).

Needs: a Locker started with upload_authorization "private-token" and the locally built
bundle, reachable over HTTPS as PTBASE (default https://locker-wp.test/), its config file
as PTCONF and its working folder as PTDIR. Synthetic access only; no customer data.
Polls from Python: the app's Content Security Policy forbids eval in the page.
"""
import json, os, subprocess, time
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
BASE = os.environ.get('PTBASE', 'https://locker-wp.test/'); HOST = urlparse(BASE).hostname
CONF = os.environ['PTCONF']; DIR = os.environ.get('PTDIR', os.path.dirname(CONF))
SERVER = os.environ.get('PTSERVER') or os.path.join(os.path.dirname(__file__), '..', '..', 'server'); EXE = os.environ.get('CHROMIUM') or None
# In a split deployment, grant setup runs as the issuer service's user (PTUSER) so its files stay that user's.
AS = ['runuser', '-u', os.environ['PTUSER'], '--'] if os.environ.get('PTUSER') else []
def node(js):
    return json.loads(subprocess.check_output(AS + ['node', '-e', js], cwd=DIR).decode())
grant = node("""const fs=require('fs'),c=require('crypto'),A=require(%r),G=require(%r);const cfg=JSON.parse(fs.readFileSync(%r));A.validate(cfg);
const t=G.redeem(cfg,G.createInvite(cfg,'Plus',7)),o=G.setup(cfg,t,'words','none');G.setRevocation(cfg,o.enroll,c.randomBytes(32).toString('base64url'));
console.log(JSON.stringify({session:G.confirm(cfg,t).token,gid:o.gid}));""" % (os.path.join(SERVER, 'access.js'), os.path.join(SERVER, 'grants.js'), CONF))
o = {}; seen = []; MEMO = 'private token e2e ' + os.urandom(4).hex()
def poll(p, js, timeout=20):
    end = time.time() + timeout
    while time.time() < end:
        if p.evaluate(js): return True
        time.sleep(0.25)
    return False
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE, args=['--host-resolver-rules=MAP %s 127.0.0.1' % HOST])
    ctx = b.new_context(ignore_https_errors=True)
    ctx.on('request', lambda r: seen.append({'url': r.url, 'method': r.method, 'headers': r.headers}))
    p = ctx.new_page()
    # Network-level observation only (recorded, not judged): which connection carried token issuance
    # and which carried the upload. On one origin, a browser may reuse one connection for both; the
    # technical privacy documentation describes this. Nothing here depends on it.
    conns = {}; cdp = ctx.new_cdp_session(p); cdp.send('Network.enable')
    cdp.on('Network.responseReceived', lambda e: conns.__setitem__(e['requestId'], (e['response']['url'], e['response'].get('protocol', ''), str(e['response'].get('connectionId', '')))))
    p.goto(BASE); p.evaluate("t => sessionStorage.setItem('locker-access-token', t)", grant['session'])
    with p.expect_response(lambda r: '/api/access/status' in r.url, timeout=20000): p.reload()
    time.sleep(0.5)
    OPEN = "(() => { const e = document.getElementById('locker-access-overlay'); return !e || e.hidden || getComputedStyle(e).display === 'none'; })()"
    o['access_session_accepted'] = poll(p, OPEN, 20)
    if not o['access_session_accepted']: print(json.dumps(o)); raise SystemExit('access overlay did not clear: ' + p.evaluate("(document.querySelector('.access-status')||{}).textContent || ''"))
    p.wait_for_selector('#hometiles'); p.click('#tilememo'); p.fill('#quickmemo', MEMO); p.click('#quicklock')
    p.wait_for_selector('#lock-options', state='attached'); p.locator('.view-lock .btn.primary').last.click()
    p.wait_for_selector('.share-link-row .field', timeout=60000)
    link = p.locator('.share-link-row .field').first.get_attribute('data-link')  # the on-screen link is masked
    issue = [r for r in seen if r['method'] == 'POST' and r['url'].endswith('/api/access/upload-token')]
    up = [r for r in seen if r['method'] == 'POST' and urlparse(r['url']).path == '/up']
    o['genuine_issuance_with_access_credential'] = len(issue) == 1 and issue[0]['headers'].get('x-locker-access') == grant['session']
    o['upload_carries_token_not_credential'] = len(up) == 1 and up[0]['headers'].get('authorization', '').startswith('PrivateToken token="') \
        and 'x-locker-access' not in up[0]['headers'] and 'cookie' not in up[0]['headers']
    o['link_has_secret_after_hash'] = '#' in link and HOST in link
    ci = [v for v in conns.values() if v[0].endswith('/api/access/upload-token')]; cu = [v for v in conns.values() if urlparse(v[0]).path == '/up']
    if ci and cu: o['observed_connections'] = 'issuance %s connection %s, upload %s connection %s: %s' % (ci[-1][1], ci[-1][2], cu[-1][1], cu[-1][2], 'same connection' if ci[-1][2] == cu[-1][2] else 'different connections')
    # A spent token cannot be reused, even from the same browser context.
    h = {k: v for k, v in up[0]['headers'].items() if k in ('authorization', 'x-locker-ciphertext-bytes')}
    o['spent_token_refused'] = ctx.request.post(BASE + 'up', headers=h, multipart={'x': 'y'}).status in (401, 403)
    # Terminating access stops issuance but never touches what was shared.
    subprocess.check_call(AS + ['node', '-e', "const fs=require('fs'),A=require(%r),G=require(%r);const cfg=JSON.parse(fs.readFileSync(%r));A.validate(cfg);if(!G.terminate(cfg,%r).complete)process.exit(1)"
        % (os.path.join(SERVER, 'access.js'), os.path.join(SERVER, 'grants.js'), CONF, grant['gid'])], cwd=DIR)
    rc = b.new_context(ignore_https_errors=True); rc.on('request', lambda q: seen.append({'url': q.url, 'method': q.method, 'headers': q.headers}))
    r = rc.new_page(); r.goto(link); r.get_by_role('button', name='Open Locker').click()
    o['recipient_decrypts_after_termination'] = poll(r, "document.body.innerText.includes(%s) || [...document.querySelectorAll('textarea,input')].some(e => (e.value || '').includes(%s))" % (json.dumps(MEMO), json.dumps(MEMO)), 30)
    before = len(seen)
    with p.expect_response(lambda r: '/api/access/status' in r.url, timeout=20000): p.goto(BASE)
    time.sleep(1.5)
    if not p.evaluate("!!document.getElementById('locker-access-overlay')"):
        try: p.click('#tilememo', timeout=3000)
        except Exception: pass
        time.sleep(2)
    o['access_refused_after_termination'] = p.evaluate("!!document.getElementById('locker-access-overlay')")
    o['issuance_refused_after_termination'] = p.evaluate("""async t => (await fetch('/api/access/upload-token', {method: 'POST', credentials: 'omit',
      headers: {'Content-Type': 'application/private-token-request', 'X-Locker-Access': t, 'X-Locker-Capacity': '266296', 'X-Locker-Challenge': 'x'},
      body: new Uint8Array(259)})).status""", grant['session']) in (403, 422)
    later = seen[before:]
    o['no_upload_after_termination'] = not any(urlparse(x['url']).path == '/up' for x in later)
    # Runtime network verification: nothing leaves the Locker origin.
    hosts = sorted({urlparse(x['url']).hostname for x in seen if urlparse(x['url']).scheme in ('http', 'https', 'ws', 'wss')})
    o['only_locker_origin_contacted'] = hosts == [HOST]; o['hosts'] = hosts
    b.close()
print(json.dumps(o, indent=1))
bad = [k for k, v in o.items() if v is False]
print('all checks passed' if not bad else 'FAILED: ' + ', '.join(bad))
raise SystemExit(1 if bad else 0)
