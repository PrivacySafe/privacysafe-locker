# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""End to end through the generated nginx configuration (needs root, nginx and nft): install.py
generates a TEST deployment; nginx (its site and onion files), the guard and the Locker server
run in one network namespace, a client in another. For each backend (http, then nftables):
  - normal requests work; per-source refusals reach the guard and sustained ones block the source;
  - spoofed X-Forwarded-For, X-Real-IP and Forwarded headers can't get someone else blocked;
  - application-seen abuse (upload refusals) reaches the guard;
  - onion traffic (loopback) never produces a block;
  - administrator blocks are enforced by nginx itself (compiled geo file), also with the guard down;
  - with the guard down, nginx's own limits still answer and the site stays up;
  - no client address reaches any file (the administrator's own rule is the one exception, in the
    memory-backed policy folder).
With the nftables backend, the enforcement helper runs too.
Synthetic private addresses only (10.77.8.0/24); nothing leaves this machine."""
import json, os, re, shutil, socket, ssl, subprocess, sys, tempfile, time
HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.dirname(os.path.dirname(HERE))
NODE = os.environ.get('NODE', shutil.which('node') or '/opt/node26/bin/node')
if os.geteuid() != 0 or not shutil.which('nft') or not shutil.which('nginx'):
    print('SKIP: needs root, nft and nginx'); sys.exit(0)
S, C = 'pslnsrv', 'pslncli'
def sh(*a, check=True, ns=None, **k):
    return subprocess.run((['ip', 'netns', 'exec', ns] if ns else []) + list(a), check=check, capture_output=True, text=True, **k)
fails = []; count = [0]
def check(name, ok, detail=''):
    count[0] += 1; print(('ok    ' if ok else 'FAIL  ') + name + ('' if ok else '  [' + str(detail)[:400] + ']')); ok or fails.append(name)
def netns():
    for n in (S, C): sh('ip', 'netns', 'del', n, check=False)
    sh('ip', 'netns', 'add', S); sh('ip', 'netns', 'add', C)
    os.makedirs('/etc/netns/' + C, exist_ok=True)   # the client resolves the test name (ip netns exec uses this hosts file)
    open('/etc/netns/' + C + '/hosts', 'w').write('10.77.8.1 locker-ab.test\n')
    sh('ip', 'link', 'add', 'pslnvs', 'type', 'veth', 'peer', 'name', 'pslnvc')
    sh('ip', 'link', 'set', 'pslnvs', 'netns', S); sh('ip', 'link', 'set', 'pslnvc', 'netns', C)
    sh('ip', 'addr', 'add', '10.77.8.1/24', 'dev', 'pslnvs', ns=S)
    for i in range(2, 9): sh('ip', 'addr', 'add', '10.77.8.%d/24' % i, 'dev', 'pslnvc', ns=C)
    for n, d in ((S, 'pslnvs'), (C, 'pslnvc')): sh('ip', 'link', 'set', d, 'up', ns=n); sh('ip', 'link', 'set', 'lo', 'up', ns=n)

CLIENT = r'''
import http.client, json, socket, ssl, sys, time
src, n, path, extra, delay = sys.argv[1], int(sys.argv[2]), sys.argv[3], json.loads(sys.argv[4]), float(sys.argv[5])
ctx = ssl.create_default_context(cafile=sys.argv[6])
codes = {}
conn = None
for i in range(n):
    try:
        if conn is None:
            conn = http.client.HTTPSConnection("locker-ab.test", 443, timeout=2, context=ctx, source_address=(src, 0))
            conn._context = ctx
        hdr = {"Host": "locker-ab.test"}; hdr.update(extra)
        body = None
        if path.startswith("POST "):
            body = b"x" * 64; hdr["Content-Type"] = "multipart/form-data; boundary=zz"; hdr["Content-Length"] = str(len(body))
            conn.request("POST", path[5:], body=body, headers=hdr)
        else: conn.request("GET", path, headers=hdr)
        r = conn.getresponse(); r.read(); codes[r.status] = codes.get(r.status, 0) + 1
        if r.getheader("Connection", "").lower() == "close": conn.close(); conn = None
    except Exception as e:
        codes[type(e).__name__] = codes.get(type(e).__name__, 0) + 1; conn = None
    if delay: time.sleep(delay)
print(json.dumps({str(k): v for k, v in codes.items()}))
'''
def client(src, n, path='/', extra=None, delay=0.0):
    out = sh(sys.executable, '-I', '-c', CLIENT, src, str(n), path, json.dumps(extra or {}), str(delay), T + '/ca/ca.pem', ns=C, check=False)
    try: return {(int(k) if k.isdigit() else k): v for k, v in json.loads(out.stdout.strip().splitlines()[-1]).items()}
    except Exception: return {'error': out.stderr[-300:]}
def admin(cmd, **args):
    s = socket.socket(socket.AF_UNIX); s.settimeout(30); s.connect(T + '/run/admin.sock'); s.sendall((json.dumps({'cmd': cmd, 'args': args}) + '\n').encode())
    buf = b''
    while not buf.endswith(b'\n'):
        d = s.recv(65536)
        if not d: break
        buf += d
    return json.loads(buf)
def automatic():
    r = admin('list')
    return {x['address']: x['reason'] for x in r['result']['automatic']} if r.get('ok') else {}

def run(backend):
    global T
    T = tempfile.mkdtemp(prefix='psl-nginx-' + backend + '-'); os.chmod(T, 0o711)
    for d in ('run', 'state/asn', 'data/store', 'data/temporary', 'data/reservations', 'data/short-links', 'ca', 'ngx'): os.makedirs(T + '/' + d, exist_ok=True)
    onion = ('abcdefghijklmnopqrstuvwxyz234567' * 2)[:56] + '.onion'
    gen = T + '/gen'
    r = sh(sys.executable, os.path.join(APP, 'install.py'), '--non-interactive', '--mode', 'native', '--webserver', 'nginx', '--domain', 'locker-ab.test', '--www', 'no',
           '--tor', '--onion-host', onion, '--abuse-backend', backend, '--edge-rate', '30', '--edge-burst', '30', '--prefix', T + '/app', '--data-dir', T + '/vardata', '--node-bin', NODE, '--output', gen, check=False)
    check(backend + ': install.py generates a TEST deployment', r.returncode == 0 and 'Deployment: TEST' in r.stdout, r.stderr[-300:])
    cfg = json.load(open(gen + '/config/server.conf'))
    cfg['path'] = {'store': T + '/data/store', 'temp': T + '/data/temporary', 'reservations': T + '/data/reservations', 'short_links': T + '/data/short-links', 'client': os.path.join(APP, 'client')}
    cfg['abuse_protection'] = {'events_socket': T + '/run/events.sock'}
    cfg.pop('market_data', None)
    open(T + '/server.conf', 'w').write(json.dumps(cfg))
    ab = json.load(open(gen + '/abuse.conf'))
    check(backend + ': generated abuse.conf', ab == {'backend': backend, 'scope': 'locker', 'automatic_blocking': True}, ab)
    RT = tempfile.mkdtemp(prefix='psl-nenf-', dir='/dev/shm'); os.chmod(RT, 0o750)
    ab.update({'state_dir': T + '/state', 'events_socket': T + '/run/events.sock', 'admin_socket': T + '/run/admin.sock', 'policy_dir': T + '/policy', 'enforcer_socket': RT + '/enforce.sock',
               'kernel': {'new_connections_per_second': 500, 'burst': 1000, 'max_connections_per_address': 4096},
               'thresholds': {'request-flood': {'events': 30, 'severe_events': 60}, 'upload-flood': {'events': 10, 'severe_events': 20}}})
    open(T + '/abuse.conf', 'w').write(json.dumps(ab))
    # TLS for the test name, from a throwaway CA.
    for args in (['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-256', '-nodes', '-days', '2', '-subj', '/CN=psl-test-ca', '-addext', 'basicConstraints=critical,CA:TRUE', '-addext', 'keyUsage=critical,keyCertSign', '-keyout', 'ca.key', '-out', 'ca.pem'],
                 ['req', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-256', '-nodes', '-subj', '/CN=locker-ab.test', '-keyout', 'key.pem', '-out', 'req.csr']):
        subprocess.run(['openssl'] + args, cwd=T + '/ca', check=True, capture_output=True)
    open(T + '/ca/ext', 'w').write('subjectAltName=DNS:locker-ab.test\nbasicConstraints=CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\n')
    subprocess.run(['openssl', 'x509', '-req', '-in', 'req.csr', '-CA', 'ca.pem', '-CAkey', 'ca.key', '-CAcreateserial', '-days', '2', '-extfile', 'ext', '-out', 'cert.pem'], cwd=T + '/ca', check=True, capture_output=True)
    open(T + '/ca/full.pem', 'w').write(open(T + '/ca/cert.pem').read() + open(T + '/ca/ca.pem').read())
    site = open(gen + '/nginx-locker.conf').read()
    site = site.replace('/etc/letsencrypt/live/locker-ab.test/fullchain.pem', T + '/ca/full.pem').replace('/etc/letsencrypt/live/locker-ab.test/privkey.pem', T + '/ca/key.pem')
    site = site.replace('unix:/run/privacysafe-locker-guard/events.sock', 'unix:' + T + '/run/events.sock')
    os.makedirs(T + '/policy', exist_ok=True); open(T + '/policy/admin.geo', 'w').close(); open(T + '/policy/admin.map', 'w').close()   # systemd-tmpfiles creates it at boot
    site = site.replace('/run/privacysafe-locker-guard-policy/admin.geo', T + '/policy/admin.geo').replace('/run/privacysafe-locker-guard-policy/admin.map', T + '/policy/admin.map')
    site = '\n'.join(l for l in site.split('\n') if 'listen [::]' not in l)
    tor = open(gen + '/nginx-tor.conf').read()
    open(T + '/ngx/site.conf', 'w').write(site); open(T + '/ngx/tor.conf', 'w').write(tor)
    open(T + '/ngx/nginx.conf', 'w').write('user root; pid %s/ngx/nginx.pid; error_log /dev/null crit; events {}\nhttp { include /etc/nginx/mime.types; access_log off; client_body_temp_path %s/ngx/b; proxy_temp_path %s/ngx/p;\n include %s/ngx/site.conf; include %s/ngx/tor.conf; }\n' % (T, T, T, T, T))
    t = sh('nginx', '-t', '-c', T + '/ngx/nginx.conf', ns=S, check=False)
    check(backend + ': nginx accepts the generated site and onion files', t.returncode == 0, t.stderr)
    procs = []
    def start(*cmd, cwd=None):
        p = subprocess.Popen(['ip', 'netns', 'exec', S] + list(cmd), cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True); procs.append(p); return p
    if backend == 'nftables':
        start(NODE, os.path.join(APP, 'server/abuse/enforcer.js'), T + '/abuse.conf', RT)
        for _ in range(50):
            if os.path.exists(RT + '/enforce.sock'): break
            time.sleep(0.2)
    guard = start(NODE, os.path.join(APP, 'server/abuse/guard.js'), T + '/abuse.conf')
    server = start(NODE, os.path.join(APP, 'server/server.js'), cwd=T)
    sh('nginx', '-c', T + '/ngx/nginx.conf', ns=S)
    try:
        for _ in range(60):
            if os.path.exists(T + '/run/admin.sock') and sh(sys.executable, '-c', 'import socket;s=socket.create_connection(("127.0.0.1",8080),1)', ns=S, check=False).returncode == 0: break
            time.sleep(0.25)
        c = client('10.77.8.2', 5, '/settings.json', delay=0.1)
        check(backend + ': normal requests are answered', c.get(200) == 5, c)
        # The service-wide edge budget (a small one here): it answers 503 with Retry-After, and a
        # visitor within its own limits is never reported or blocked for it.
        c = client('10.77.8.8', 70, '/settings.json')
        time.sleep(1)
        check(backend + ': the edge budget answers 503 when the service is busy', c.get(503, 0) > 0 and not c.get(429), c)
        check(backend + ': edge refusals never block a visitor', '10.77.8.8' not in automatic(), automatic())
        time.sleep(2)
        # Flood with forged forwarding headers naming an innocent address: the real peer is blocked.
        forged = {'X-Forwarded-For': '10.77.8.99', 'X-Real-IP': '10.77.8.99', 'Forwarded': 'for=10.77.8.99'}
        c = client('10.77.8.2', 400, '/settings.json', forged)
        time.sleep(1)
        a = automatic()
        check(backend + ': sustained refusals block the real source, with its reason', a.get('10.77.8.2') == 'request-flood', (c, a))
        check(backend + ': forged forwarding headers name no one', '10.77.8.99' not in a, a)
        c = client('10.77.8.2', 3, '/settings.json', delay=0.2)
        if backend == 'http': check('http: a blocked source gets 403', c.get(403) == 3, c)
        else: check('nftables: a blocked source cannot connect', not c.get(200) and not c.get(429), c)
        c = client('10.77.8.3', 3, '/settings.json', delay=0.2)
        check(backend + ': other visitors are unaffected', c.get(200) == 3, c)
        # Application-seen abuse: malformed uploads (the app refuses them; nginx lets a few through).
        c = client('10.77.8.5', 40, 'POST /up', delay=0.0)
        time.sleep(1)
        a = automatic()
        check(backend + ': upload floods are seen (nginx or the application) and blocked', a.get('10.77.8.5') in ('upload-flood', 'protocol-abuse'), (c, a))
        # Onion: everything arrives from loopback; service-wide limits only, never an address block.
        sh(sys.executable, '-I', '-c', 'import http.client\nfor i in range(500):\n  c=http.client.HTTPConnection("127.0.0.1",9080,timeout=2); c.request("GET","/settings.json",headers={"Host":"%s"}); c.getresponse().read(); c.close()' % onion, ns=S, check=False)
        a = automatic()
        check(backend + ': onion floods never block loopback', not [k for k in a if k.startswith('127.') or k == '::1'], a)
        # Removal: lifted everywhere at once.
        admin('unblock', type='ip', value='10.77.8.2')
        c = client('10.77.8.2', 3, '/settings.json', delay=0.2)
        check(backend + ': unblock restores access at once', c.get(200) == 3, c)
        # An administrator block: compiled into the geo file, which nginx enforces itself (the path
        # unit reloads nginx on a real host; here the test reloads it).
        r = admin('block', type='ip', value='10.77.8.3', seconds=3600)
        check(backend + ': an administrator block is confirmed', r.get('ok') and r['result']['applied'], r)
        sh('nginx', '-c', T + '/ngx/nginx.conf', '-s', 'reload', ns=S); time.sleep(0.5)
        c = client('10.77.8.3', 3, '/settings.json', delay=0.2)
        check(backend + ': the administrator block holds', not c.get(200), c)
        # A timed administrator block (the shortest, one minute) ends on its own, without the guard and without a reload.
        r = admin('block', type='ip', value='10.77.8.7', seconds=60); t_end = time.time() + 60
        check(backend + ': a timed administrator block is confirmed', r.get('ok') and r['result']['applied'], r)
        sh('nginx', '-c', T + '/ngx/nginx.conf', '-s', 'reload', ns=S); time.sleep(0.5)
        c = client('10.77.8.7', 2, '/settings.json', delay=0.2)
        check(backend + ': the timed administrator block holds', not c.get(200), c)
        # Guard down: nginx's own limits still answer, the site stays up.
        guard.terminate(); guard.wait(5)
        c = client('10.77.8.6', 300, '/settings.json')
        check(backend + ': with the guard down, floods still get 429 from nginx', c.get(429, 0) > 100, c)
        time.sleep(6)
        c = client('10.77.8.4', 3, '/settings.json', delay=0.4)
        check(backend + ': with the guard down, the site stays up', c.get(200) == 3, c)
        c = client('10.77.8.3', 3, '/settings.json', delay=0.2)
        check(backend + ': with the guard down, the administrator block still holds', not c.get(200) and (backend != 'http' or c.get(403) == 3), c)
        pol = ''.join(open(os.path.join(T + '/policy', f)).read() for f in os.listdir(T + '/policy'))
        check(backend + ': the policy folder holds the administrator rules only', '10.77.8.3' in pol and not re.search(r'10\.77\.8\.[24568]\b', pol), pol[:300])
        time.sleep(max(0, t_end - time.time() + 3))
        c = client('10.77.8.7', 3, '/settings.json', delay=0.2)
        check(backend + ': with the guard down, the timed block ends on time (no reload)', c.get(200) == 3, c)
        c = client('10.77.8.3', 2, '/settings.json', delay=0.2)
        check(backend + ': the permanent-length block still holds after it', not c.get(200), c)
        x = sh(NODE, os.path.join(APP, 'server/abuse/policy-expire.js'), T + '/abuse.conf', '--verbose', check=False)
        pol = ''.join(open(os.path.join(T + '/policy', f)).read() for f in os.listdir(T + '/policy'))
        check(backend + ': with the guard down, the expiry timer removes the ended rule', x.returncode == 0 and '10.77.8.7' not in pol and '10.77.8.3' in pol, (x.stdout[-300:], x.stderr[-300:], pol[:300]))
        st = ''.join(open(os.path.join(dp, f), 'rb').read().decode('latin1') for dp, _, fs in os.walk(T + '/state') for f in fs if not f.endswith('.sock'))
        check(backend + ': the ended rule leaves no record', '10.77.8.7' not in st)
        # Nothing about any client reaches a file.
        leaks = []
        for dp, _, fs in os.walk(T):
            for f in fs:
                p = os.path.join(dp, f)
                if p.endswith('.sock') or '/ca/' in p or '/policy/' in p: continue
                try: txt = open(p, 'rb').read().decode('latin1')
                except Exception: continue
                if re.search(r'10\.77\.8\.[2-8]\b', txt): leaks.append(p)
        check(backend + ': no client address in any file', not leaks, leaks)
        outs = ''.join((p.stdout.read() if p.poll() is not None else '') for p in procs)
        check(backend + ': no client address printed', not re.search(r'10\.77\.8\.[2-8]\b', outs))
    finally:
        sh('nginx', '-c', T + '/ngx/nginx.conf', '-s', 'stop', ns=S, check=False)
        for p in procs:
            if p.poll() is None: p.terminate()
        time.sleep(0.5)
        sh('nft', 'delete', 'table', 'inet', 'privacysafe_locker', ns=S, check=False)
        shutil.rmtree(T, ignore_errors=True); shutil.rmtree(RT, ignore_errors=True)

T = None
netns()
try:
    for b in (sys.argv[1:] or ['http', 'nftables']): run(b)
finally:
    for n in (S, C): sh('ip', 'netns', 'del', n, check=False)
    shutil.rmtree('/etc/netns/' + C, ignore_errors=True)
print(json.dumps({'passed': count[0] - len(fails), 'failed': len(fails)}))
sys.exit(1 if fails else 0)
