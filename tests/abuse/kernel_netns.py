# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""The nftables backend with the real kernel, in network namespaces (needs root and nft): a server
namespace running the enforcement helper, the guard and listeners; a client namespace that floods
it; and a third namespace the server routes to, as a host forwarding unrelated traffic.
Synthetic private addresses only (10.77.8.0/24, 10.77.9.0/24, 10.78.0.0/16); nothing leaves this
machine.

Checks: the privilege split (the guard has no capabilities; only the helper touches nftables);
connection floods and forged-source SYN floods are throttled but never blocked; blocks only from
verified events; the kernel's own expiry; removal confirmed in every set; administrator network
blocks and trusted networks; scope (other ports, another local address on the same port, and
forwarded traffic are untouched); the decision pipeline under thousands of sources (batched,
at most one nft process at a time, a service-wide ceiling); connection-count entries cleared by
the kernel; and that no address reaches disk, the host's firewall configuration or any output."""
import json, os, re, shutil, socket, struct, subprocess, sys, tempfile, threading, time
HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.dirname(os.path.dirname(HERE))
NODE = os.environ.get('NODE', shutil.which('node') or '/opt/node26/bin/node')
if os.geteuid() != 0 or not shutil.which('nft'):
    print('SKIP: needs root and nft'); sys.exit(0)
S, C, F = 'pslsrv', 'pslcli', 'pslfwd'
def sh(*a, check=True, ns=None, **k):
    cmd = (['ip', 'netns', 'exec', ns] if ns else []) + list(a)
    return subprocess.run(cmd, check=check, capture_output=True, text=True, **k)
def cleanup():
    for n in (S, C, F): sh('ip', 'netns', 'del', n, check=False)
cleanup()
for n in (S, C, F): sh('ip', 'netns', 'add', n)
sh('ip', 'link', 'add', 'pslvs', 'type', 'veth', 'peer', 'name', 'pslvc')
sh('ip', 'link', 'set', 'pslvs', 'netns', S); sh('ip', 'link', 'set', 'pslvc', 'netns', C)
sh('ip', 'link', 'add', 'pslfs', 'type', 'veth', 'peer', 'name', 'pslff')
sh('ip', 'link', 'set', 'pslfs', 'netns', S); sh('ip', 'link', 'set', 'pslff', 'netns', F)
sh('ip', 'addr', 'add', '10.77.9.1/24', 'dev', 'pslvs', ns=S); sh('ip', 'addr', 'add', '10.77.9.4/24', 'dev', 'pslvs', ns=S)
sh('ip', 'addr', 'add', '10.77.9.2/24', 'dev', 'pslvc', ns=C); sh('ip', 'addr', 'add', '10.77.9.3/24', 'dev', 'pslvc', ns=C)
sh('ip', 'addr', 'add', '10.77.8.1/24', 'dev', 'pslfs', ns=S); sh('ip', 'addr', 'add', '10.77.8.2/24', 'dev', 'pslff', ns=F)
for n, d in ((S, 'pslvs'), (S, 'pslfs'), (C, 'pslvc'), (F, 'pslff')): sh('ip', 'link', 'set', d, 'up', ns=n)
for n in (S, C, F): sh('ip', 'link', 'set', 'lo', 'up', ns=n)
sh('sysctl', '-qw', 'net.ipv4.ip_forward=1', ns=S)
sh('ip', 'route', 'add', '10.77.8.0/24', 'via', '10.77.9.1', ns=C); sh('ip', 'route', 'add', 'default', 'via', '10.77.8.1', ns=F)
tmp = tempfile.mkdtemp(prefix='psl-kguard-'); os.chmod(tmp, 0o700)
runtime = tempfile.mkdtemp(prefix='psl-enf-', dir='/dev/shm'); os.chmod(runtime, 0o750)
state = os.path.join(tmp, 'state'); os.makedirs(state + '/asn', mode=0o700)
conf = {'backend': 'nftables', 'state_dir': state, 'policy_dir': tmp + '/policy', 'events_socket': tmp + '/events.sock', 'admin_socket': tmp + '/admin.sock',
        'enforcer_socket': runtime + '/enforce.sock', 'destination_addresses': ['10.77.9.1'], 'maximum_active_automatic_blocks': 2000,
        'levels_seconds': [60, 61, 62, 63, 64], 'kernel': {'new_connections_per_second': 5, 'burst': 10, 'max_connections_per_address': 64},
        'thresholds': {'request-flood': {'events': 20, 'severe_events': 40}, 'protocol-abuse': {'events': 3, 'severe_events': 3}}, 'asn_min_entries': 1}
open(tmp + '/abuse.conf', 'w').write(json.dumps(conf))
nftconf_before = open('/etc/nftables.conf').read() if os.path.exists('/etc/nftables.conf') else None
LISTEN = '''
import socket, threading, sys
def serve(host, port):
    s = socket.socket(); s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); s.bind((host, port)); s.listen(1024)
    while True:
        c, _ = s.accept(); c.sendall(b"ok"); c.close()
for p in (443, 2222): threading.Thread(target=serve, args=(sys.argv[1], p), daemon=True).start()
threading.Event().wait()
'''
listener = subprocess.Popen(['ip', 'netns', 'exec', S, sys.executable, '-I', '-c', LISTEN, '0.0.0.0'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
flistener = subprocess.Popen(['ip', 'netns', 'exec', F, sys.executable, '-I', '-c', LISTEN, '10.77.8.2'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
helper = subprocess.Popen(['ip', 'netns', 'exec', S, NODE, os.path.join(APP, 'server/abuse/enforcer.js'), tmp + '/abuse.conf', runtime], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
for _ in range(50):
    if os.path.exists(runtime + '/enforce.sock'): break
    time.sleep(0.2)
# The guard runs as an unprivileged user without any capability (as under systemd), in the same
# namespace; group 0 here stands in for the locker-enforce group that may open the helper's socket.
for dp, dn, fn in os.walk(tmp):
    for x in [dp] + [os.path.join(dp, f) for f in dn + fn]: os.chown(x, 65534, 0)
guard = subprocess.Popen(['ip', 'netns', 'exec', S, 'setpriv', '--reuid=65534', '--regid=0', '--clear-groups', '--inh-caps=-all', '--bounding-set=-all', NODE, os.path.join(APP, 'server/abuse/guard.js'), tmp + '/abuse.conf'], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
res = {}; fails = []
def check(name, ok, detail=''):
    res[name] = bool(ok); print(('ok    ' if ok else 'FAIL  ') + name + ('' if ok else '  [' + str(detail)[:300] + ']')); ok or fails.append(name)
def connect(n, port=443, src='10.77.9.2', dst='10.77.9.1'):
    code = 'import socket,sys\nok=0\nfor i in range(%d):\n  try:\n    s=socket.socket(); s.settimeout(0.4); s.bind(("%s",0)); s.connect(("%s",%d)); s.recv(2); s.close(); ok+=1\n  except Exception: pass\nprint(ok)' % (n, src, dst, port)
    return int(sh(sys.executable, '-I', '-c', code, ns=C).stdout.strip() or 0)
def admin(cmd, **args):
    s = socket.socket(socket.AF_UNIX); s.connect(tmp + '/admin.sock'); s.sendall((json.dumps({'cmd': cmd, 'args': args}) + '\n').encode())
    buf = b''
    while not buf.endswith(b'\n'):
        d = s.recv(65536)
        if not d: break
        buf += d
    return json.loads(buf)
def event(peer, cat, n):
    code = ('import http.client,socket\nclass U(http.client.HTTPConnection):\n  def connect(self):\n    self.sock=socket.socket(socket.AF_UNIX); self.sock.connect(%r)\n' % (tmp + '/events.sock')) + \
           'c=U("x")\nfor i in range(%d):\n  c.request("POST","/nginx/%s",headers={"X-Locker-Peer":"%s"}); r=c.getresponse(); r.read()\nprint(r.status)' % (n, cat, peer)
    return sh(sys.executable, '-I', '-c', code).stdout.strip()
def kset(name):
    out = sh('nft', '-j', 'list', 'set', 'inet', 'privacysafe_locker', name, ns=S, check=False).stdout
    els = []
    try:
        for it in json.loads(out)['nftables']:
            for e in (it.get('set') or {}).get('elem', []) or []: els.append(e['elem'] if isinstance(e, dict) and 'elem' in e else {'val': e})
    except Exception: pass
    return els
def vals(name): return [e['val'] if isinstance(e['val'], str) else json.dumps(e['val']) for e in kset(name)]
def wait_for(fn, secs=3):
    t = time.time()
    while time.time() - t < secs:
        if fn(): return True
        time.sleep(0.1)
    return fn()
SYN = r'''
import socket, struct, sys, random
src, dst, n = sys.argv[1], sys.argv[2], int(sys.argv[3])
def csum(b):
    if len(b) % 2: b += b"\0"
    s = sum(struct.unpack("!%dH" % (len(b) // 2), b)); s = (s >> 16) + (s & 0xffff); s += s >> 16
    return ~s & 0xffff
r = socket.socket(socket.AF_INET, socket.SOCK_RAW, socket.IPPROTO_RAW)
for i in range(n):
    sport = random.randint(20000, 60000)
    tcp = struct.pack("!HHLLBBHHH", sport, 443, random.getrandbits(32), 0, 5 << 4, 0x02, 64240, 0, 0)
    ph = socket.inet_aton(src) + socket.inet_aton(dst) + struct.pack("!BBH", 0, 6, len(tcp))
    tcp = tcp[:16] + struct.pack("!H", csum(ph + tcp)) + tcp[18:]
    ip = struct.pack("!BBHHHBBH4s4s", 0x45, 0, 20 + len(tcp), random.getrandbits(16), 0, 64, 6, 0, socket.inet_aton(src), socket.inet_aton(dst))
    r.sendto(ip + tcp, (dst, 0))
'''
try:
    for _ in range(50):
        if os.path.exists(tmp + '/admin.sock'): break
        time.sleep(0.2)
    st = admin('status')['result']
    check('guard up; helper connected; nftables scoped to this host', st['network_firewall_backend'].startswith('nftables (scope: traffic to this host on ports 80, 443 at 1 listed') and st['enforcement_helper'] == 'connected', st)
    gpid = guard.pid
    caps = [l for l in open('/proc/%d/status' % int(sh('pgrep', '-P', str(gpid)).stdout.split()[0] if sh('pgrep', '-P', str(gpid), check=False).stdout.strip() else gpid)).read().splitlines() if l.startswith(('CapEff', 'CapBnd'))]
    check('the guard runs with no capabilities at all', all(re.match(r'Cap\w+:\s+0+$', l) for l in caps), caps)
    check('ordinary use is unaffected', connect(5) == 5)
    # 1. A connection flood from a real address: throttled by the kernel, never blocked.
    time.sleep(2); got = connect(80)
    check('a connection flood is throttled (excess dropped)', got < 80, got)
    check('but never blocked: connection attempts are not verified evidence', not vals('auto4'), vals('auto4'))
    time.sleep(2.5); check('the throttle lets it through again at once', connect(3) == 3)
    # 2. A forged-source SYN flood: the forged address is never blocked.
    sh(sys.executable, '-I', '-c', SYN, '10.77.9.50', '10.77.9.1', '3000', ns=C)
    time.sleep(0.3)
    check('a forged-source SYN flood blocks no one', not vals('auto4'), vals('auto4'))
    check('(its one-minute throttle meter saw the forged address, as a meter only)', '10.77.9.50' in vals('rate4'), vals('rate4'))
    # 3. Verified evidence: refusal events about completed requests (what nginx sends).
    event('10.77.9.2', 'request-flood', 19)
    check('below the evidence threshold: no block', not vals('auto4'))
    event('10.77.9.2', 'request-flood', 21)
    check('a full severe count of refusals blocks in the kernel, with a fixed reason', wait_for(lambda: vals('auto4') == ['10.77.9.2']), kset('auto4'))
    e = kset('auto4')[0]
    check('the block has its own timeout (no escalation set exists)', e.get('timeout') == 62 and e.get('comment') == 'request-flood' and not kset('l1_4'), e)
    check('blocked: no connections to Locker\'s address and port', connect(3) == 0)
    check('scope: another port on the host still answers', connect(3, port=2222) == 3)
    check('scope: another local address on the same port still answers', connect(3, dst='10.77.9.4') == 3)
    check('scope: traffic the host forwards elsewhere is untouched', connect(3, dst='10.77.8.2') == 3)
    check('a different source is not affected', connect(3, src='10.77.9.3') == 3)
    # Traffic while blocked is never evidence: hammering does not extend or raise the block.
    sh(sys.executable, '-I', '-c', SYN, '10.77.9.2', '10.77.9.1', '2000', ns=C); event('10.77.9.2', 'request-flood', 200)
    e2 = [x for x in kset('auto4') if x['val'] == '10.77.9.2']
    check('flooding while blocked neither extends nor raises the block', e2 and e2[0].get('timeout') == 62 and 0 < e2[0].get('expires', 0) <= 62, e2)
    r = admin('unblock', type='ip', value='10.77.9.2')['result']
    check('unblock: removed from the kernel and confirmed', r['automatic_removed'] == 1 and r['automatic_remaining'] == 0 and r['verified'] and '10.77.9.2' not in vals('auto4') and '10.77.9.2' not in vals('rate4'), (r, vals('auto4')))
    check('and connections work at once', connect(3) == 3)
    check('a malformed peer is ignored', event('10.77.9.1, 10.77.9.2', 'request-flood', 50) == '429' and not vals('auto4'))
    check('loopback (Tor) is never blocked', (event('127.0.0.1', 'request-flood', 100), not vals('auto4'))[1])
    event('10.77.9.3', 'request-flood', 40)
    check('a second block', wait_for(lambda: vals('auto4') == ['10.77.9.3']))
    print('waiting for the kernel to expire the block (63 seconds)...'); time.sleep(63)
    check('the kernel deletes the block when its time is up', '10.77.9.3' not in vals('auto4'), kset('auto4'))
    check('and the source can connect again', connect(3, src='10.77.9.3') == 3)
    st = admin('status')['result']
    check('nothing about it remains (counts)', st['active_automatic_ipv4_blocks'] == 0 and st['tracked_sources'] == 0, st)
    # 4. Administrator blocks and trusted networks.
    r = admin('block', type='network', value='10.77.9.0/24', seconds=600)
    check("a range holding the server's own address is refused", not r['ok'] and 'own address' in r['error'], r)
    r = admin('block', type='network', value='10.77.9.2/31', seconds=600)
    check('administrator network block, confirmed in the kernel', r['ok'] and r['result']['applied'] and connect(3) == 0 and connect(3, src='10.77.9.3') == 0, r)
    a4 = kset('admin4')
    check('kernel element carries the remaining time', a4 and 590 <= a4[0].get('timeout', 0) <= 600, a4)
    geo = open(tmp + '/policy/admin.geo').read(); amap = open(tmp + '/policy/admin.map').read()
    gid = re.search(r'^10\.77\.9\.2/31 (g[0-9a-f]{6}e[0-9]+);$', geo, re.M)
    check('the web server copy holds it too, with its end time', bool(gid) and ('"~^' + gid.group(1) + ':') in amap, (geo[-200:], amap[-300:]))
    admin('trust', value='10.77.9.3/32')
    check('a trusted address is never blocked', connect(3, src='10.77.9.3') == 3 and connect(3) == 0)
    admin('untrust', value='10.77.9.3/32'); r = admin('unblock', type='network', value='10.77.9.2/31')['result']
    check('removing the rule unblocks at once, confirmed', r['verified'] and connect(3) == 3 and not kset('admin4'), r)
    # 5. The decision pipeline under load: thousands of sources at once.
    peak = [0]; stop = threading.Event()
    def sample():
        while not stop.is_set():
            n = len([l for l in sh('pgrep', '-x', 'nft', check=False).stdout.split() if l]); peak[0] = max(peak[0], n); time.sleep(0.005)
    th = threading.Thread(target=sample); th.start()
    code = ('import http.client,socket,json\nclass U(http.client.HTTPConnection):\n  def connect(self):\n    self.sock=socket.socket(socket.AF_UNIX); self.sock.connect(%r)\n' % (tmp + '/events.sock')) + \
           'c=U("x")\nfor i in range(3000):\n  a="10.78.%d.%d" % (i // 250, i % 250 + 1)\n  for k in range(3):\n    b=json.dumps({"src":a,"category":"protocol-abuse"}); c.request("POST","/event",body=b,headers={"Content-Type":"application/json"}); r=c.getresponse(); r.read()\n'
    t0 = time.time(); sh(sys.executable, '-I', '-c', code); took = time.time() - t0
    time.sleep(1.5); stop.set(); th.join()
    n = len(kset('auto4')); stt = admin('stats')['result']['last_15_minutes']
    check('3000 sources in %.1f s: blocks stop at the service-wide ceiling (2000)' % took, n == 2000, (n, stt))
    check('the overflow is counted, not stored', stt.get('block_capacity', 0) == 1000, stt)
    check('at most one nft process at a time (batched, never one per event)', peak[0] <= 1, peak[0])
    check('the guard still answers', admin('status')['ok'])
    r = admin('clear-automatic', value='10.78.0.0/16')['result']
    check('clear-automatic for a network: confirmed empty', r['cleared'] == 2000 and r['remaining'] == 0 and not kset('auto4'), r)
    # 6. Connection-count entries: the kernel drops them once an address has no connections.
    connect(5); time.sleep(1)
    check('connection-count entries are cleared by the kernel', wait_for(lambda: not kset('conn4'), 30), kset('conn4'))
    # 7. What reaches disk and output.
    r = admin('block', type='ip', value='10.77.9.2', permanent=True)
    saved = open(state + '/rules.json').read()
    check('a permanent rule is saved (only that)', '10.77.9.2' in saved and '10.77.9.3' not in saved, saved)
    admin('unblock', type='ip', value='10.77.9.2')
    files = [os.path.join(dp, f) for dp, _, fs in os.walk(state) for f in fs]
    leak = [f for f in files if re.search(r'10\.7[78]\.', open(f, 'rb').read().decode('latin1'))]
    check('no address on disk after removal (state folder)', not leak, leak)
    now_conf = open('/etc/nftables.conf').read() if os.path.exists('/etc/nftables.conf') else None
    check("the host's firewall configuration is untouched", now_conf == nftconf_before)
    check('nft input files are gone from the staging folder', not os.listdir(runtime + '/stage'))
    rs = sh('nft', 'list', 'table', 'inet', 'privacysafe_locker', ns=S, check=False).stdout
    check('the table has no log statements', not re.search(r'\blog\b', rs))
    doc = admin('doctor')['result']
    bad = [c for c in doc['checks'] if c['status'] == 'FAIL']
    check('abuse-doctor: no failures', not bad, bad)
    check('abuse-doctor sees the guard without capabilities', any(c['status'] == 'PASS' and 'without capabilities' in c['check'] for c in doc['checks']), doc['checks'][-1])
finally:
    guard.terminate(); helper.terminate(); listener.terminate(); flistener.terminate()
    for p in (guard, helper):
        try: p.wait(5)
        except Exception: p.kill()
    out = ''.join((p.stdout.read() if p.stdout else '') + (p.stderr.read() if p.stderr else '') for p in (guard, helper))
    if re.search(r'10\.7[78]\.', out): fails.append('a process printed an address'); print('FAIL  a process printed an address')
    else: print('ok    neither the guard nor the helper printed an address')
    cleanup(); shutil.rmtree(tmp, ignore_errors=True); shutil.rmtree(runtime, ignore_errors=True)
print(json.dumps({'passed': sum(res.values()), 'failed': len(fails)}))
sys.exit(1 if fails else 0)
