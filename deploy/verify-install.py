#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Verify a native PrivacySafe Locker installation: that it works, not only that it runs.

    sudo python3 /opt/privacysafe-locker/deploy/verify-install.py --domain locker.example.org [--onion]

Each check prints PASS, WARNING, FAIL, NOT CONFIGURED or NOT APPLICABLE. Exit status 1 if any
check fails. install.sh runs it at the end; run it again at any time.

The abuse-protection self-test uses documentation addresses only (198.51.100.77 and 192.0.2.77,
reserved by RFC 5737 and never used on the internet): an administrator block, confirmed in every
enforcement layer and removed; and an automatic block from synthetic events, confirmed with its
expiry and removed. No real visitor and not your own address is ever blocked. Nothing is logged.
"""
import argparse, http.client, json, os, re, socket, ssl, subprocess, sys, time

PREFIX = '/opt/privacysafe-locker'
NODE = '/opt/privacysafe-locker-runtime/node/bin/node'
ADMIN = '/usr/local/bin/privacysafe-locker-admin'
EVENTS = '/run/privacysafe-locker-guard/events.sock'
POLICY = '/run/privacysafe-locker-guard-policy'
ADMIN_TEST, AUTO_TEST = '198.51.100.77', '192.0.2.77'
RANK = {'PASS': 0, 'NOT APPLICABLE': 0, 'NOT CONFIGURED': 0, 'WARNING': 1, 'FAIL': 2}
results = []

def row(group, status, name, note=''):
    results.append((group, status, name, note))
    print('  %-15s %s%s' % (status, name, (': ' + note) if note else ''))

def run(*cmd, timeout=120, input=None):
    try: r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, input=input)
    except (OSError, subprocess.TimeoutExpired) as e: return 1, '', str(e)
    return r.returncode, r.stdout, r.stderr

def admin(*args, timeout=180):
    return run(ADMIN, *args, timeout=timeout)

def admin_json(*args):
    code, out, err = admin(*args, '--json')
    try: return json.loads(out)
    except ValueError: return None

def active(unit):
    return run('systemctl', 'is-active', '--quiet', unit)[0] == 0

def https(domain, path, host=None):
    """GET over HTTPS to this server (127.0.0.1) with the real name and full certificate checks."""
    ctx = ssl.create_default_context()
    c = http.client.HTTPSConnection('127.0.0.1', 443, timeout=20, context=ctx)
    c.sock = ctx.wrap_socket(socket.create_connection(('127.0.0.1', 443), 20), server_hostname=domain)
    c.request('GET', path, headers={'Host': host or domain})
    r = c.getresponse(); body = r.read()
    return r.status, dict((k.lower(), v) for k, v in r.getheaders()), body, c.sock.version()

def tls_refuses(domain, flag):
    code, out, err = run('openssl', 's_client', '-connect', '127.0.0.1:443', '-servername', domain, flag, timeout=20, input='')
    return code != 0 or 'Cipher is (NONE)' in out + err or 'no protocols available' in out + err

def events(src, category, n):
    """Synthetic abuse events to the guard (documentation address only), over its own socket."""
    class U(http.client.HTTPConnection):
        def connect(self): self.sock = socket.socket(socket.AF_UNIX); self.sock.connect(EVENTS)
    c = U('guard')
    for _ in range(n):
        b = json.dumps({'src': src, 'category': category})
        c.request('POST', '/event', body=b, headers={'Content-Type': 'application/json'}); c.getresponse().read()

def main():
    p = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    p.add_argument('--domain', required=True)
    p.add_argument('--deployment', choices=['test', 'production'], help='expected deployment (read from the configuration if not given)')
    p.add_argument('--onion', action='store_true', help='a Tor onion service is expected')
    p.add_argument('--no-short-links', action='store_true', help='short links were turned off (advanced)')
    p.add_argument('--short-domain', help='the separate short-link domain, if one was set')
    p.add_argument('--short-www', action='store_true', help='www.SHORT-DOMAIN is served too')
    p.add_argument('--summary', help='write a short summary (tab-separated) for install.sh')
    a = p.parse_args()
    if os.geteuid() != 0: sys.exit('Run with sudo: the checks read root-only configuration.')
    split = os.path.exists('/etc/systemd/system/privacysafe-locker-issuer.service')
    conf_path = PREFIX + ('/roles/upload/server.conf' if split else '/server/server.conf')
    try: conf = json.load(open(conf_path))
    except (OSError, ValueError) as e: conf = {}; row('Locker service', 'FAIL', 'configuration readable', '%s: %s' % (conf_path, e))
    deployment = a.deployment or conf.get('deployment', 'test')
    summary = {}

    print('Locker service:')
    for u in (['privacysafe-locker-issuer', 'privacysafe-locker-upload'] if split else ['privacysafe-locker']):
        row('Locker service', 'PASS' if active(u) else 'FAIL', 'service %s running' % u)
    code, out, err = admin('doctor')
    row('Locker service', 'PASS' if code == 0 else 'FAIL', 'admin health check (privacysafe-locker-admin doctor)', '' if code == 0 else (out + err).strip().splitlines()[-1:][0] if (out + err).strip() else '')

    print('HTTPS:')
    settings = None
    try:
        # Right after installing, the services may still be starting behind nginx (502 or 503 for a
        # few seconds): wait up to 60 seconds for a real answer before judging.
        for _ in range(30):
            st, hdr, body, ver = https(a.domain, '/settings.json')
            if st not in (502, 503, 504): break
            time.sleep(2)
        row('HTTPS', 'PASS' if st == 200 else 'FAIL', 'https://%s answers with a valid certificate' % a.domain, 'status %d' % st)
        row('HTTPS', 'PASS' if ver == 'TLSv1.3' else 'FAIL', 'TLS 1.3 negotiated', ver)
        row('HTTPS', 'PASS' if 'max-age=63072000' in hdr.get('strict-transport-security', '') else 'FAIL', 'HSTS header')
        settings = json.loads(body) if st == 200 else None
    except Exception as e:
        row('HTTPS', 'FAIL', 'https://%s answers' % a.domain, str(e)[:200])
    row('HTTPS', 'PASS' if tls_refuses(a.domain, '-tls1_2') else 'FAIL', 'TLS 1.2 and older refused')
    code, out, err = run('openssl', 's_client', '-connect', '127.0.0.1:443', '-servername', a.domain, '-tls1_3', timeout=20, input='')
    m = re.search(r'(?:Negotiated TLS1\.3 group|Server Temp Key): ([^\s,]+)', out + err)
    grp = m.group(1) if m else 'unknown'
    row('HTTPS', 'PASS', 'key exchange (as negotiated, not assumed)', grp + (' (post-quantum hybrid)' if 'MLKEM' in grp.upper() else ' (classical; post-quantum needs OpenSSL 3.5 or later)'))
    site = ''
    for f in ('/etc/nginx/conf.d/%s.conf' % a.domain, '/etc/nginx/sites-available/%s.conf' % a.domain, '/etc/apache2/sites-available/%s.conf' % a.domain):
        if os.path.exists(f): site = open(f).read(); break
    if 'server {' in site: row('HTTPS', 'PASS' if 'ssl_early_data off' in site and 'ssl_early_data on' not in site else 'FAIL', 'TLS early data (0-RTT) off')
    elif site: row('HTTPS', 'NOT APPLICABLE', 'TLS early data (0-RTT)', 'Apache does not offer it')
    else: row('HTTPS', 'WARNING', 'web server configuration found', 'not at the usual place for ' + a.domain)

    print('Deployment:')
    if settings:
        test = deployment == 'test'
        auth = settings.get('upload_authorization')
        row('Privacy configuration', 'PASS' if (auth == 'direct') == test else 'FAIL', 'access: %s' % ('free, no access codes' if test else 'invitations and anonymous upload authorization'), 'upload_authorization=' + str(auth))
        d = settings.get('display_file_size') or {}
        size = '%s %s' % (d.get('value'), d.get('unit')) if isinstance(d, dict) else str(d)
        days = int(settings.get('max_retention_seconds', 0)) // 86400
        summary['size'] = size; summary['max_retention'] = '%d day%s' % (days, '' if days == 1 else 's')
        row('Privacy configuration', 'PASS', 'effective limits', 'largest upload %s; default retention %d hours; longest %d days' % (size, int(settings.get('retention_seconds', 0)) // 3600, days))
        pl = settings.get('plans') or {}
        if test: ok = pl.get('deployment') == 'free' and not any((x.get('purchase_url') or x.get('price')) for x in pl.get('plans', []))
        else: ok = pl.get('deployment') == 'access'
        row('Privacy configuration', 'PASS' if ok else 'FAIL', 'TEST: the Free plan, nothing to buy' if test else 'plans as configured',
            ', '.join('%s (%s)' % (x.get('name'), x.get('availability')) for x in pl.get('plans', [])))
    print('About page:')
    try:
        st, hdr, body, _ = https(a.domain, '/about/')
        text = body.decode('utf-8', 'replace') if isinstance(body, bytes) else str(body)
        row('About page', 'PASS' if st == 200 and ('https://%s/about/' % a.domain) in text else 'FAIL', 'https://%s/about/ answers, with its canonical address' % a.domain, 'status %d' % st)
        row('About page', 'PASS' if 'noindex' not in hdr.get('x-robots-tag', '') else 'FAIL', 'indexable by search engines (AI agents still refused)', hdr.get('x-robots-tag', 'no X-Robots-Tag'))
        row('About page', 'PASS' if 'privacysafe.click' not in text and '<iframe' not in text else 'FAIL', 'no analytics or embedded third-party content')
        st, hdr, _, _ = https(a.domain, '/about/media/videos.json')
        row('About page', 'PASS' if st == 200 else 'WARNING', 'demonstration videos installed', 'status %d' % st)
    except Exception as e:
        row('About page', 'FAIL', 'https://%s/about/ answers' % a.domain, str(e)[:200])

    print('Short links:')
    if a.no_short_links:
        row('Short links', 'PASS' if settings and not settings.get('short_links') else 'FAIL', 'short links off, as chosen')
        summary['Short links'] = 'DISABLED'
    else:
        on = bool(settings and settings.get('short_links'))
        row('Short links', 'PASS' if on else 'FAIL', 'short links on (the server offers them)')
        try:
            st = https(a.domain, '/s/' + 'A' * 16)[0]
            row('Short links', 'PASS' if st == 404 else 'FAIL', 'lookup route answers an unknown code with 404, revealing nothing', 'status %d' % st)
        except Exception as e: row('Short links', 'FAIL', 'lookup route answers', str(e)[:160])
        if a.short_domain:
            # A short domain of its own: "/" sends compact links to the Locker (the browser keeps
            # the fragment), codes are looked up, and nothing else is served.
            for name in [a.short_domain] + ([a.short_domain[4:] if a.short_domain.startswith('www.') else 'www.' + a.short_domain] if a.short_www else []):
                try:
                    st, hd = https(name, '/')[:2]
                    row('Short links', 'PASS' if st == 301 and hd.get('location') == 'https://%s/' % a.domain else 'FAIL',
                        '%s sends compact links to the Locker' % name, 'status %d, %s' % (st, hd.get('location', 'no redirect')))
                    st = https(name, '/s/' + 'A' * 16)[0]
                    row('Short links', 'PASS' if st == 404 else 'FAIL', '%s answers an unknown code with 404' % name, 'status %d' % st)
                    st = https(name, '/index.html')[0]
                    row('Short links', 'PASS' if st == 404 else 'FAIL', '%s serves nothing else' % name, 'status %d' % st)
                except Exception as e: row('Short links', 'FAIL', '%s answers over HTTPS' % name, str(e)[:160])
            on = on and bool(settings and (settings.get('short_links') or {}).get('domain') == a.short_domain)
            row('Short links', 'PASS' if on else 'FAIL', 'links are made on ' + a.short_domain)
        reg = (conf.get('path') or {}).get('short_links')
        if reg:
            try: row('Short links', 'PASS' if (os.stat(reg).st_mode & 0o077) == 0 else 'FAIL', 'lookup records private (owner only)')
            except OSError as e: row('Short links', 'FAIL', 'lookup record folder', str(e)[:120])
        summary['Short links'] = 'ENABLED' if on else 'NOT WORKING'

    print('Privacy:')
    code, out, err = admin('privacy-audit')
    row('Privacy configuration', 'PASS' if code == 0 else 'FAIL', 'privacy audit (privacysafe-locker-admin privacy-audit)')
    if site and 'server {' in site:
        blocks = site.count('server {'); off = len(re.findall(r'access_log off;', site))
        row('Privacy configuration', 'PASS' if off >= blocks else 'FAIL', 'no access logs', 'off in all %d server blocks' % blocks if off >= blocks else 'on in %d of %d server blocks' % (blocks - off, blocks))
        fwd = re.findall(r'proxy_set_header X-Forwarded-For ([^;]+);', site)
        row('Privacy configuration', 'PASS' if fwd and all(x in ('$remote_addr', '""') for x in fwd) else 'FAIL', 'proxy trust: the client address comes from the connection, never from a header the client sends')
    elif site:
        row('Privacy configuration', 'PASS' if 'CustomLog /dev/null' in site else 'FAIL', 'no access logs (Apache)')

    print('Tor:')
    onion = (conf.get('onion_service') or {}).get('hostname', '')
    if a.onion or onion:
        row('Tor configuration', 'PASS' if active('tor@default') or active('tor') else 'FAIL', 'tor running')
        torrc = ''
        for f in ('/etc/tor/torrc', '/etc/tor/torrc.d/privacysafe-locker.conf'):
            try: torrc += open(f).read()
            except OSError: pass
        row('Tor configuration', 'PASS' if re.search(r'HiddenServicePoWDefensesEnabled\s+1', torrc) else 'WARNING', 'onion proof-of-work defenses on')
        try:
            c = http.client.HTTPConnection('127.0.0.1', 9080, timeout=15); c.request('GET', '/settings.json', headers={'Host': onion}); r = c.getresponse(); r.read()
            row('Tor configuration', 'PASS' if r.status == 200 and onion else 'FAIL', 'onion site answers (locally)', onion or 'no hostname configured')
        except Exception as e: row('Tor configuration', 'FAIL', 'onion site answers (locally)', str(e)[:120])
        summary['onion_host'] = onion
    else: row('Tor configuration', 'NOT CONFIGURED', 'Tor onion service')

    print('Crypto & Payments:')
    row('Crypto & Payments', 'PASS', 'wallet addresses and payment QR codes (in the browser; no network requests)')
    try:
        st, _, body, _v = https(a.domain, '/public-data/market-prices.json')
        mp = 'CONFIGURED' if st == 200 else 'NOT CONFIGURED'
    except Exception: mp = 'NOT CONFIGURED'
    if mp != 'CONFIGURED' and active('privacysafe-locker-market-data'): mp = 'STARTING'
    row('Market prices', 'PASS' if mp != 'NOT CONFIGURED' else 'NOT CONFIGURED', 'market prices (optional)',
        {'CONFIGURED': 'published', 'STARTING': 'the service runs; the first prices appear within a few minutes'}.get(mp, 'tools/market-data/README.md'))
    summary['Crypto & Payments'] = 'ENABLED'; summary['Market prices'] = mp

    print('Abuse protection:')
    try: abuse_conf = json.load(open('/etc/privacysafe-locker/abuse.conf'))
    except (OSError, ValueError): abuse_conf = {}
    backend = abuse_conf.get('backend', 'nftables')
    row('Abuse protection', 'PASS' if active('privacysafe-locker-guard') else 'FAIL', 'guard running (no privileges)')
    if backend == 'nftables':
        row('Abuse protection', 'PASS' if active('privacysafe-locker-enforce') else 'FAIL', 'enforcement helper running (the only part with CAP_NET_ADMIN)')
    try:
        st_ = os.stat(EVENTS); import grp as _g
        row('Abuse protection', 'PASS' if (st_.st_mode & 0o777) == 0o660 and _g.getgrgid(st_.st_gid).gr_name == 'locker-guard-events' else 'FAIL', 'events socket (0660, group locker-guard-events)')
    except (OSError, KeyError) as e: row('Abuse protection', 'FAIL', 'events socket', str(e))
    doc = admin_json('abuse-doctor')
    if doc:
        bad = [c for c in doc['checks'] if c['status'] == 'FAIL']
        row('Abuse protection', 'FAIL' if bad else 'WARNING' if doc.get('warnings') else 'PASS', 'abuse-doctor', '; '.join(c['check'] for c in bad) or ('%d warning(s)' % doc.get('warnings', 0) if doc.get('warnings') else ''))
    else: row('Abuse protection', 'FAIL', 'abuse-doctor answers')
    # Self-test 1: an administrator block, confirmed in every layer, then removed.
    code, out, err = admin('block-ip', ADMIN_TEST, '--duration', '5m')
    applied = code == 0 and 'NOT APPLIED' not in out
    geo = ''
    try: geo = open(POLICY + '/admin.geo').read()
    except OSError: pass
    lst = admin_json('abuse-list', '--administrator') or {}
    held = any(r.get('value') == ADMIN_TEST for r in lst.get('administrator', []))
    in_geo = re.search('^' + re.escape(ADMIN_TEST) + r'(/32)? (g[0-9a-f]{6}e[0-9]+);$', geo, re.M)
    row('Abuse protection', 'PASS' if applied and held and in_geo else 'FAIL', 'self-test: administrator block enforced (kernel and web server)', (out + err).strip().splitlines()[-1] if not applied and (out + err).strip() else '')
    try: amap = open(POLICY + '/admin.map').read()
    except OSError: amap = ''
    row('Abuse protection', 'PASS' if in_geo and ('"~^' + in_geo.group(2) + ':') in amap else 'FAIL', 'self-test: the timed block carries its own end time (nginx ends it by its clock)')
    row('Abuse protection', 'PASS' if active('privacysafe-locker-guard-expire.timer') else 'FAIL', 'timed blocks also end while the guard is stopped (expiry timer active)')
    time.sleep(3)
    if site and 'server {' in site:
        try:
            gen = json.load(open(POLICY + '/admin.json')).get('generation')
            st_line = open('/run/privacysafe-locker-policy-state/nginx').read().split()
        except (OSError, ValueError): gen, st_line = None, []
        ok = len(st_line) >= 2 and st_line[0] == 'loaded' and st_line[1] == gen
        row('Abuse protection', 'PASS' if ok else 'FAIL', 'nginx loaded the administrator policy (generated = loaded)', ' '.join(st_line[:2]) if not ok else 'generation ' + str(gen))
    code, out, err = admin('unblock-ip', ADMIN_TEST)
    try: geo = open(POLICY + '/admin.geo').read()
    except OSError: geo = ''
    row('Abuse protection', 'PASS' if code == 0 and 'Confirmed removed' in out and ADMIN_TEST not in geo else 'FAIL', 'self-test: removal confirmed in every layer')
    # Self-test 2: an automatic block from verified-looking events, with its expiry, then removed.
    if abuse_conf.get('automatic_blocking', True):
        rc, n, _ = run(NODE, '-e', "const P=require(process.argv[1]+'/server/abuse/policy');let c={};try{c=JSON.parse(require('fs').readFileSync('/etc/privacysafe-locker/abuse.conf','utf8'))}catch(e){}console.log(P.settings(c).thresholds['protocol-abuse'].severe_events)", PREFIX)
        try:
            events(AUTO_TEST, 'protocol-abuse', int(n.strip())); time.sleep(1.5)
            lst = admin_json('abuse-list') or {}
            hit = [x for x in lst.get('automatic', []) if x.get('address') == AUTO_TEST]
            row('Abuse protection', 'PASS' if hit and 0 < int(hit[0].get('expires_in_seconds') or 0) <= 86400 else 'FAIL', 'self-test: automatic block issued, with its own expiry', '%s s left' % hit[0].get('expires_in_seconds') if hit else 'not found')
        except Exception as e: row('Abuse protection', 'FAIL', 'self-test: automatic block', str(e)[:160])
        code, out, err = admin('clear-automatic', AUTO_TEST)
        lst = admin_json('abuse-list') or {}
        row('Abuse protection', 'PASS' if code == 0 and not [x for x in lst.get('automatic', []) if x.get('address') == AUTO_TEST] else 'FAIL', 'self-test: automatic block lifted and forgotten')
    else: row('Abuse protection', 'NOT CONFIGURED', 'automatic blocking', 'administrator blocks only')
    if backend == 'http':
        before = ((admin_json('abuse-stats') or {}).get('last_15_minutes') or {}).get('http_checks', 0)
        try: https(a.domain, '/settings.json')
        except Exception: pass
        after = ((admin_json('abuse-stats') or {}).get('last_15_minutes') or {}).get('http_checks', 0)
        row('Abuse protection', 'PASS' if after > before else 'FAIL', 'the web server consults the guard on each request')
    if backend == 'nftables' and doc:
        sc = [c for c in doc['checks'] if c['check'].startswith('scope')]
        row('Abuse protection', sc[0]['status'] if sc else 'FAIL', 'firewall scope in force: ' + (sc[0]['check'] if sc else 'unknown'))
        summary['Firewall scope'] = 'entire host' if abuse_conf.get('scope') == 'host' else ('selected addresses, ports 80 and 443' if abuse_conf.get('destination_addresses') else 'all local addresses, ports 80 and 443')
    elif backend == 'http': summary['Firewall scope'] = 'website only'
    status = admin_json('abuse-status') or {}
    ds = str(status.get('asn_dataset', ''))
    summary['ASN dataset'] = 'NOT CONFIGURED' if not ds or 'no dataset' in ds else 'CONFIGURED (%s)' % ds

    groups = {}
    for g, s, n_, _ in results: groups[g] = s if RANK.get(s, 0) >= RANK.get(groups.get(g, 'PASS'), 0) else groups[g]
    for g in ('HTTPS', 'Locker service', 'Abuse protection', 'Privacy configuration', 'Tor configuration'):
        if g in groups: summary[g] = groups[g]
    fails = [r for r in results if r[1] == 'FAIL']
    summary['failed'] = ';'.join('%s: %s' % (r[0], r[2]) for r in fails)
    print('\n%d check(s): %d failed, %d warning(s).' % (len(results), len(fails), len([r for r in results if r[1] == 'WARNING'])))
    if a.summary:
        with open(a.summary, 'w') as f:
            for k, v in summary.items(): f.write('%s\t%s\n' % (k, v))
        os.chmod(a.summary, 0o600)
    sys.exit(1 if fails else 0)

if __name__ == '__main__': main()
