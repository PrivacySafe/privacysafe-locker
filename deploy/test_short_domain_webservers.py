#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
# A short-link domain of the operator's own (here example.net and www.example.net), served by real nginx and
# real Apache from the configuration install.py generates, beside the Locker site and its onion
# service. Loopback only, a throwaway certificate, a mock application that records every request.
# Checks: "/" on the short names sends compact links to the Locker (and, in Chromium when it is
# available, the fragment arrives intact while no request ever carries it); /s/CODE reaches the
# application with the short name as Host; nothing else is served; http goes to https on the
# same short name; the Locker site and the onion service are unchanged (no redirect to the short
# domain, ever). Requires nginx, apache2 and openssl.
import http.client, http.server, json, os, pathlib, re, shutil, socket, ssl, subprocess, sys, tempfile, threading, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
MAIN = 'locker.example.org'
SHORT = os.environ.get('LOCKER_TEST_SHORT_DOMAIN', 'example.net'); WWWSHORT = 'www.' + SHORT   # another test domain may be given
ONION = 'a' * 56 + '.onion'
SECRET = 'B' * 43
seen = []   # every request the application received: (host, path, all headers)

class App(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        seen.append((self.headers.get('Host', ''), self.path, '\n'.join('%s: %s' % kv for kv in self.headers.items())))
        body = json.dumps({'host': self.headers.get('Host', ''), 'path': self.path}).encode()
        self.send_response(200); self.send_header('Content-Type', 'text/html'); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass

def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0)); return s.getsockname()[1]

def req(host, port, path, tls=True, extra=None):
    if tls:
        ctx = ssl._create_unverified_context(); c = http.client.HTTPSConnection(host, port, context=ctx, timeout=5)
        c.sock = ctx.wrap_socket(socket.create_connection(('127.0.0.1', port), timeout=5), server_hostname=host)
    else:
        c = http.client.HTTPConnection('127.0.0.1', port, timeout=5)
    c.request('GET', path, headers=dict({'Host': host, 'User-Agent': 'Mozilla/5.0 Firefox/140.0'}, **(extra or {})))
    r = c.getresponse(); body = r.read(); h = dict((k.lower(), v) for k, v in r.getheaders()); c.close()
    return r.status, h, body

def generate(webserver, out):
    subprocess.run([sys.executable, '-I', str(ROOT / 'install.py'), '--non-interactive', '--mode', 'native', '--webserver', webserver,
                    '--domain', MAIN, '--www', 'yes', '--tor', '--onion-host', ONION, '--short-domain', SHORT, '--output', str(out)],
                   check=True, stdout=subprocess.DEVNULL)
    conf = json.loads((out / 'config' / 'server.conf').read_text())
    assert conf['short_links'] == {'enabled': True, 'domain': SHORT, 'www': True}, conf['short_links']

def localize(text, d, ports, app_port):
    p80, p443, ponion = ports
    for a, b in ((':8080', ':%d' % app_port), ('127.0.0.1:9080', '127.0.0.1:%d' % ponion), ('REPLACE_WITH_YOUR_V3_ONION_HOST', ONION),
                 ('/run/privacysafe-locker-guard-policy/', str(d) + '/'), ('/opt/privacysafe-locker/client/about/media/', str(d) + '/about-media/')):
        text = text.replace(a, b)
    text = re.sub(r'/etc/letsencrypt/live/[^/\s;]+/fullchain\.pem', str(d / 'cert.pem'), text)
    text = re.sub(r'/etc/letsencrypt/live/[^/\s;]+/privkey\.pem', str(d / 'key.pem'), text)
    # The browser check needs the Locker on this test's port; the redirect target is otherwise unchanged.
    text = text.replace('https://%s/' % MAIN, 'https://%s:%d/' % (MAIN, p443))
    return text

def nginx(d, gen, ports, app_port):
    p80, p443, ponion = ports
    for f in gen.glob('nginx-*.conf'):
        if 'example' in f.name: continue
        t = localize(f.read_text(), d, ports, app_port)
        t = re.sub(r'listen \[::\][^;]*;', '', t)
        t = t.replace('listen 80 default_server;', 'listen 127.0.0.1:%d default_server;' % p80).replace('listen 80;', 'listen 127.0.0.1:%d;' % p80)
        t = t.replace('listen 443 ssl default_server;', 'listen 127.0.0.1:%d ssl default_server;' % p443).replace('listen 443 ssl;', 'listen 127.0.0.1:%d ssl;' % p443)
        (d / f.name).write_text(t)
    conf = d / 'nginx.conf'
    conf.write_text('pid %s/nginx.pid; error_log %s/error.log; events { worker_connections 64; } http { client_body_temp_path %s/b; proxy_temp_path %s/p; include %s/nginx-*.conf; }' % ((d,) * 5))
    r = subprocess.run(['nginx', '-t', '-p', str(d), '-c', str(conf)], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    print('nginx -t: the Locker site, the short domain and the onion service configuration are accepted')
    return subprocess.Popen(['nginx', '-p', str(d), '-c', str(conf), '-g', 'daemon off;'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def apache(d, gen, ports, app_port):
    p80, p443, ponion = ports
    mods = ['mpm_event', 'authz_core', 'authz_host', 'ssl', 'socache_shmcb', 'headers', 'proxy', 'proxy_http', 'rewrite', 'reqtimeout', 'setenvif', 'alias', 'env', 'mime', 'log_config', 'unixd', 'filter', 'deflate']
    lines = ['ServerRoot %s' % d, 'PidFile %s/httpd.pid' % d, 'ErrorLog %s/error.log' % d, 'LogLevel warn', 'ServerName localhost', 'Mutex file:%s' % d,
             'DefaultRuntimeDir %s' % d, 'TypesConfig /etc/mime.types', 'Listen 127.0.0.1:%d' % p80, 'Listen 127.0.0.1:%d' % p443,
             'SSLSessionCache shmcb:%s/ssl_cache(512000)' % d]
    lines = ['LoadModule %s_module /usr/lib/apache2/modules/mod_%s.so' % (m, m) for m in mods if pathlib.Path('/usr/lib/apache2/modules/mod_%s.so' % m).exists()] + lines
    if os.geteuid() == 0: lines += ['User www-data', 'Group www-data']
    for name in ('apache-locker.conf', 'apache-short.conf', 'apache-tor.conf'):
        t = localize((gen / name).read_text(), d, ports, app_port)
        t = t.replace('<VirtualHost *:80>', '<VirtualHost 127.0.0.1:%d>' % p80).replace('<VirtualHost *:443>', '<VirtualHost 127.0.0.1:%d>' % p443)
        t = t.replace('<VirtualHost 127.0.0.1:9080>', '<VirtualHost 127.0.0.1:%d>' % ponion)
        (d / name).write_text(t); lines.append('Include %s/%s' % (d, name))
    conf = d / 'httpd.conf'; conf.write_text('\n'.join(lines) + '\n')
    env = dict(os.environ, APACHE_RUN_DIR=str(d), APACHE_LOCK_DIR=str(d), APACHE_LOG_DIR=str(d))
    r = subprocess.run(['apache2', '-t', '-f', str(conf)], capture_output=True, text=True, env=env)
    assert r.returncode == 0, r.stderr
    print('apache2 -t: the Locker site, the short domain and the onion service configuration are accepted')
    return subprocess.Popen(['apache2', '-f', str(conf), '-DFOREGROUND'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env)

def browser_check(p443):
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print('Chromium check skipped: Playwright is not installed'); return
    exe = next((str(x) for x in pathlib.Path('/opt/pw-browsers').glob('chromium-*/chrome-linux*/chrome')), None) if pathlib.Path('/opt/pw-browsers').is_dir() else None
    rules = 'MAP %s 127.0.0.1, MAP %s 127.0.0.1, MAP %s 127.0.0.1' % (SHORT, WWWSHORT, MAIN)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=exe, args=['--host-resolver-rules=' + rules, '--ignore-certificate-errors', '--no-proxy-server'])
        try:
            for host in (SHORT, WWWSHORT):
                page = b.new_page(ignore_https_errors=True)
                page.goto('https://%s:%d/#%s' % (host, p443, SECRET)); page.wait_for_load_state()
                assert page.url == 'https://%s:%d/#%s' % (MAIN, p443, SECRET), page.url
                page.close()
            print('Chromium: https://%s/#SECRET and https://%s/#SECRET open https://%s/#SECRET (the fragment arrives intact)' % (SHORT, WWWSHORT, MAIN))
        finally:
            b.close()

MEDIA = bytes(range(256)) * 64
def about_check(name, p443, ponion):
    # The About page: indexable (no noindex), proxied to the application. Its videos: from disk
    # with nginx (never reaching the application), with range requests and caching.
    st, h, body = req(MAIN, p443, '/about/')
    assert st == 200 and json.loads(body)['path'] == '/about/', (name, st, body)
    assert h.get('x-robots-tag') == 'noai, noimageai', (name, 'about robots', h.get('x-robots-tag'))
    assert 'strict-transport-security' in h, (name, 'HSTS kept on /about/')
    st, h, _ = req(MAIN, p443, '/')
    assert 'noindex' in (h.get('x-robots-tag') or 'noindex'), (name, 'the app stays noindex', h.get('x-robots-tag'))
    if name != 'nginx':
        print('%s: /about/ is indexable (X-Robots-Tag: noai, noimageai); its videos are served by the Locker service' % name); return
    before = len(seen)
    st, h, body = req(MAIN, p443, '/about/media/test.mp4')
    assert st == 200 and body == MEDIA and h.get('content-type') == 'video/mp4', (name, st, len(body), h.get('content-type'))
    assert h.get('cache-control') == 'public, max-age=604800' and h.get('x-robots-tag') == 'noai, noimageai', (name, h)
    st, h, body = req(MAIN, p443, '/about/media/test.mp4', extra={'Range': 'bytes=10-19'})
    assert st == 206 and body == MEDIA[10:20], (name, 'range', st)
    st, h, body = req(ONION, ponion, '/about/media/test.mp4', tls=False)
    assert st == 200 and body == MEDIA and 'noindex' in h.get('x-robots-tag', ''), (name, 'onion media', st)
    assert len(seen) == before, (name, 'video requests reached the application', seen[before:])
    for path in ('/about/media/../../key.pem', '/about/media/..%2F..%2Fkey.pem', '/about/media/%2e%2e/%2e%2e/key.pem', '/about/media/test.mp4/../../key.pem'):
        assert b'PRIVATE KEY' not in req(MAIN, p443, path)[2], (name, 'path escape', path)
    print('%s: /about/ is indexable and proxied; its videos come from disk (range requests, caching, onion too) and never reach the Locker service' % name)

def check(name, p80, p443, ponion):
    seen.clear()
    for host in (SHORT, WWWSHORT):
        st, h, _ = req(host, p443, '/')
        assert st == 301 and h.get('location') == 'https://%s:%d/' % (MAIN, p443), (name, host, st, h.get('location'))
        st, h, _ = req(host, p443, '/?q=1')
        assert st == 301 and h.get('location') == 'https://%s:%d/' % (MAIN, p443), (name, host, 'query dropped', st, h.get('location'))
        st, _, body = req(host, p443, '/s/0123456789ABCDEF')
        assert st == 200 and json.loads(body) == {'host': host, 'path': '/s/0123456789ABCDEF'}, (name, host, st, body)
        for path in ('/index.html', '/store/x', '/api/settings.json', '/settings.json', '/s/short', '/s/0123456789ABCDEF/x', '/%2e%2e/'):
            st = req(host, p443, path)[0]
            assert st in (400, 403, 404), (name, host, path, st)
        st, h, _ = req(host, p80, '/s/0123456789ABCDEF', tls=False)
        assert st == 301 and h.get('location', '').startswith('https://'), (name, host, 'http', st, h.get('location'))
        assert '/s/0123456789ABCDEF' in h.get('location', ''), (name, 'http keeps the path', h.get('location'))
    print('%s: %s and %s send "/" to the Locker, pass only /s/CODE to it (with their own Host), serve nothing else, and redirect http to https' % (name, SHORT, WWWSHORT))
    # The Locker site and the onion service are unchanged: they serve the application, never redirect to the short domain.
    for host, port, tls in ((MAIN, p443, True), (ONION, ponion, False)):
        for path in ('/', '/s/0123456789ABCDEF'):
            st, h, body = req(host, port, path, tls)
            assert st == 200 and json.loads(body)['host'] == host, (name, host, path, st, body)
            assert SHORT not in json.dumps(h), (name, host, 'no header names the short domain', h)
    print('%s: the Locker site and the onion service answer as before; neither ever points to the short domain' % name)
    about_check(name, p443, ponion)
    browser_check(p443)
    assert not any(SECRET in ''.join(x) for x in seen), 'a request carried the link secret'
    print('%s: %d requests reached the application; none carried the link secret' % (name, len(seen)))

def main():
    for tool in ('nginx', 'apache2', 'openssl'):
        if not shutil.which(tool): print('skipped: %s is not installed' % tool); return 0
    app = http.server.ThreadingHTTPServer(('127.0.0.1', 0), App); threading.Thread(target=app.serve_forever, daemon=True).start()
    try:
        for name, run in (('nginx', nginx), ('Apache', apache)):
            with tempfile.TemporaryDirectory() as tmp:
                d = pathlib.Path(tmp); os.chmod(d, 0o755)
                (d / 'admin.geo').write_text(''); (d / 'admin.map').write_text('')
                subprocess.run(['openssl', 'req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-384', '-nodes', '-days', '1', '-subj', '/CN=' + MAIN,
                                '-addext', 'subjectAltName=DNS:%s,DNS:www.%s,DNS:%s,DNS:%s' % (MAIN, MAIN, SHORT, WWWSHORT),
                                '-keyout', str(d / 'key.pem'), '-out', str(d / 'cert.pem')], check=True, capture_output=True)
                os.chmod(d / 'key.pem', 0o644)
                (d / 'about-media').mkdir(); (d / 'about-media' / 'test.mp4').write_bytes(MEDIA)
                gen = d / 'gen'; generate('nginx' if name == 'nginx' else 'apache', gen)
                ports = (free_port(), free_port(), free_port())
                proc = run(d, gen, ports, app.server_port)
                try:
                    for _ in range(50):
                        try: socket.create_connection(('127.0.0.1', ports[1]), timeout=1).close(); break
                        except OSError: time.sleep(0.1)
                    check(name, *ports)
                finally:
                    proc.terminate(); proc.wait(timeout=10)
    finally:
        app.shutdown()
    print('Short-link domain: nginx and Apache passed')
    return 0

if __name__ == '__main__':
    sys.exit(main())
