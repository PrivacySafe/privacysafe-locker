# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Abuse protection measurements on this machine (needs root and nft; synthetic private addresses
in network namespaces; nothing leaves the machine). Prints JSON results. These are local
measurements of the software, not a claim about any attack volume a real host survives: upstream
link saturation is outside anything a server can do.
  1. guard event intake: events per second over its socket, and its memory with 65,536 tracked sources
  2. HTTP-level backend: check() latency with 65,536 active blocks
  3. nftables: loading 20,000 administrator ranges; connection setup with and without the table
  4. distributed flood: 200 source addresses, each under the per-source threshold: the anonymous
     service-wide ceiling engages, no address is blocked, and a normal client still gets through."""
import json, os, re, shutil, socket, subprocess, sys, tempfile, time
HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.dirname(os.path.dirname(HERE))
NODE = os.environ.get('NODE', shutil.which('node') or '/opt/node26/bin/node')
if os.geteuid() != 0 or not shutil.which('nft'): print(json.dumps({'skipped': 'needs root and nft'})); sys.exit(0)
out = {'environment': {'kernel': os.uname().release, 'cpus': os.cpu_count(), 'nft': subprocess.run(['nft', '--version'], capture_output=True, text=True).stdout.strip(), 'node': subprocess.run([NODE, '-v'], capture_output=True, text=True).stdout.strip()}}
S, C = 'pslbsrv', 'pslbcli'
def sh(*a, ns=None, check=True, **k): return subprocess.run((['ip', 'netns', 'exec', ns] if ns else []) + list(a), capture_output=True, text=True, check=check, **k)
# ---- 1 and 2: the guard by itself (HTTP-level backend, in this process's namespace) ----
code = r'''
const G=require(process.argv[1]+'/server/abuse/guard'),P=require(process.argv[1]+'/server/abuse/policy');
const fs=require('fs'),os=require('os'),path=require('path');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'psl-bench-'));fs.mkdirSync(dir+'/asn');
const c=P.settings({backend:'http',state_dir:dir,policy_dir:dir+'/policy'});
const g=G.createGuard({config:c});g.loadRules();g.loadAsn();
const rss=()=>Math.round(process.memoryUsage().rss/1048576);
(async()=>{
 const r={};const base=rss();
 let t=process.hrtime.bigint();
 for(let i=0;i<65536;i++)await g.event('10.'+((i>>16)&255)+'.'+((i>>8)&255)+'.'+(i&255),'protocol-abuse');
 r.evidence_events_per_second=Math.round(65536/(Number(process.hrtime.bigint()-t)/1e9));
 r.tracked_sources=g._seen.size;r.rss_mb_with_65536_tracked=rss();r.rss_mb_before=base;
 for(let i=0;i<65536;i++)g._blocks.set('10.200.'+((i>>8)&255)+'.'+(i&255),{fam:4,level:1,until:performance.now()+3e5,cat:'request-flood'});
 t=process.hrtime.bigint();let n=0;for(let i=0;i<200000;i++)if(g.check('10.200.'+((i>>8)&255)+'.'+(i&255)))n++;
 r.check_microseconds_with_65536_blocks=+(Number(process.hrtime.bigint()-t)/1e3/200000).toFixed(2);r.rss_mb_with_65536_blocks=rss();
 fs.rmSync(dir,{recursive:true,force:true});console.log(JSON.stringify(r));process.exit(0);
})();'''
r = subprocess.run([NODE, '-e', code, APP], capture_output=True, text=True, timeout=600)
out['guard_in_process'] = json.loads(r.stdout.strip().splitlines()[-1]) if r.returncode == 0 else {'error': r.stderr[-300:]}
# Event intake over the real socket (one keep-alive connection, as nginx uses a small pool).
tmp = tempfile.mkdtemp(prefix='psl-bench-'); os.makedirs(tmp + '/state/asn')
open(tmp + '/abuse.conf', 'w').write(json.dumps({'backend': 'http', 'state_dir': tmp + '/state', 'policy_dir': tmp + '/policy', 'events_socket': tmp + '/ev.sock', 'admin_socket': tmp + '/ad.sock'}))
g = subprocess.Popen([NODE, os.path.join(APP, 'server/abuse/guard.js'), tmp + '/abuse.conf'], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True); g.stdout.readline()
import http.client
class U(http.client.HTTPConnection):
    def connect(self): self.sock = socket.socket(socket.AF_UNIX); self.sock.connect(tmp + '/ev.sock')
c = U('x'); t = time.time(); n = 20000
for i in range(n): c.request('POST', '/nginx/request-flood', headers={'X-Locker-Peer': '10.%d.%d.%d' % (100 + i % 50, (i >> 8) & 255, i & 255)}); c.getresponse().read()
out['guard_socket'] = {'nginx_events_per_second_one_connection': round(n / (time.time() - t))}
rss = [l for l in open('/proc/%d/status' % g.pid) if l.startswith('VmRSS')]
out['guard_socket']['guard_rss_mb'] = round(int(rss[0].split()[1]) / 1024) if rss else None
g.terminate(); shutil.rmtree(tmp, ignore_errors=True)
# ---- 3 and 4: kernel, in namespaces ----
for n in (S, C): sh('ip', 'netns', 'del', n, check=False)
sh('ip', 'netns', 'add', S); sh('ip', 'netns', 'add', C)
sh('ip', 'link', 'add', 'pslbvs', 'type', 'veth', 'peer', 'name', 'pslbvc'); sh('ip', 'link', 'set', 'pslbvs', 'netns', S); sh('ip', 'link', 'set', 'pslbvc', 'netns', C)
sh('ip', 'addr', 'add', '10.79.0.1/16', 'dev', 'pslbvs', ns=S); sh('ip', 'addr', 'add', '10.79.0.2/16', 'dev', 'pslbvc', ns=C)
for i in range(200): sh('ip', 'addr', 'add', '10.79.%d.%d/16' % (1 + i // 250, 10 + i % 240), 'dev', 'pslbvc', ns=C)
for n, d in ((S, 'pslbvs'), (C, 'pslbvc')): sh('ip', 'link', 'set', d, 'up', ns=n); sh('ip', 'link', 'set', 'lo', 'up', ns=n)
lst = subprocess.Popen(['ip', 'netns', 'exec', S, sys.executable, '-I', '-c', 'import socket\ns=socket.socket();s.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1);s.bind(("10.79.0.1",443));s.listen(4096)\nwhile True:\n  c,_=s.accept();c.close()'])
time.sleep(0.5)
CONN = 'import socket,sys,time\nsrc=sys.argv[1];n=int(sys.argv[2]);ok=0;t=time.time()\nfor i in range(n):\n  try:\n    s=socket.socket();s.settimeout(1);s.bind((src,0));s.connect(("10.79.0.1",443));s.close();ok+=1\n  except Exception: pass\nprint(ok, time.time()-t)'
def conns(src, n):
    a = sh(sys.executable, '-I', '-c', CONN, src, str(n), ns=C).stdout.split(); return int(a[0]), float(a[1])
ok, t0 = conns('10.79.0.2', 1500); base_us = t0 / 1500 * 1e6
tmp = tempfile.mkdtemp(prefix='psl-bench-'); os.makedirs(tmp + '/state/asn')
runtime = tempfile.mkdtemp(prefix='psl-benf-', dir='/dev/shm'); os.chmod(runtime, 0o750)
BASE = {'backend': 'nftables', 'state_dir': tmp + '/state', 'policy_dir': tmp + '/policy', 'events_socket': tmp + '/ev.sock', 'admin_socket': tmp + '/ad.sock', 'enforcer_socket': runtime + '/enforce.sock'}
class Stack:
    # The enforcement helper and the guard, in the server namespace; .terminate() stops both.
    def __init__(self):
        self.h = subprocess.Popen(['ip', 'netns', 'exec', S, NODE, os.path.join(APP, 'server/abuse/enforcer.js'), tmp + '/abuse.conf', runtime], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True); self.h.stdout.readline()
        self.g = subprocess.Popen(['ip', 'netns', 'exec', S, NODE, os.path.join(APP, 'server/abuse/guard.js'), tmp + '/abuse.conf'], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True); self.g.stdout.readline()
    def terminate(self): self.g.terminate(); self.h.terminate()
    def wait(self, t): self.g.wait(t); self.h.wait(t)
def guard_admin(cmd, **args):
    so = socket.socket(socket.AF_UNIX); so.connect(tmp + '/ad.sock'); so.sendall((json.dumps({'cmd': cmd, 'args': args}) + '\n').encode()); b = b''
    while not b.endswith(b'\n'):
        d = so.recv(65536)
        if not d: break
        b += d
    return json.loads(b)
open(tmp + '/abuse.conf', 'w').write(json.dumps(dict(BASE, kernel={'new_connections_per_second': 100000, 'burst': 100000, 'max_connections_per_address': 100000, 'global_new_connections_per_second': 0, 'global_burst': 1})))
g = Stack()
# 20,000 administrator ranges in one go (rules.json written by hand, then the guard reloads them).
rules = [{'type': 'network', 'value': '100.%d.%d.0/24' % (64 + i // 128, (i % 128) * 2), 'expires': None} for i in range(20000)]   # not adjacent: 20,000 kernel elements
open(tmp + '/state/rules.json', 'w').write(json.dumps({'v': 1, 'rules': rules, 'trusted': []})); os.chmod(tmp + '/state/rules.json', 0o600)
g.g.terminate(); g.g.wait(5)
t = time.time()
g.g = subprocess.Popen(['ip', 'netns', 'exec', S, NODE, os.path.join(APP, 'server/abuse/guard.js'), tmp + '/abuse.conf'], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True); g.g.stdout.readline()
for _ in range(600):
    if guard_admin('status')['result']['administrator_rules_in_kernel'].startswith('applied'): break
    time.sleep(0.1)
load = time.time() - t
els = len(json.loads(sh('nft', '-j', 'list', 'set', 'inet', 'privacysafe_locker', 'admin4', ns=S).stdout)['nftables'][1]['set'].get('elem', []))
ok2, t1 = conns('10.79.0.2', 1500)
out['nftables'] = {'start_with_20000_admin_ranges_seconds': round(load, 2), 'admin_elements_in_kernel': els,
    'connect_microseconds_without_table': round(base_us), 'connect_microseconds_with_table_and_20000_ranges': round(t1 / 1500 * 1e6), 'connections_ok': [ok, ok2]}
g.terminate(); g.wait(5); sh('nft', 'delete', 'table', 'inet', 'privacysafe_locker', ns=S, check=False)
# Distributed flood: 200 sources, each well under the per-source threshold (30/s), together far
# above a deliberately low service-wide ceiling (300/s for this run).
open(tmp + '/abuse.conf', 'w').write(json.dumps(dict(BASE, kernel={'new_connections_per_second': 30, 'burst': 90, 'max_connections_per_address': 256, 'global_new_connections_per_second': 300, 'global_burst': 300})))
os.remove(tmp + '/state/rules.json')
g = Stack()
DIST = ('import socket,threading,time\nsrcs=["10.79.%d.%d"%(1+i//250,10+i%240) for i in range(200)]\nstop=time.time()+8\n'
        'def run(src):\n  while time.time()<stop:\n    try:\n      s=socket.socket();s.setblocking(False);s.bind((src,0))\n      try: s.connect(("10.79.0.1",443))\n      except BlockingIOError: pass\n      time.sleep(0.12);s.close()\n    except Exception: time.sleep(0.05)\n'
        'ts=[threading.Thread(target=run,args=(x,)) for x in srcs]\n[t.start() for t in ts]\n[t.join() for t in ts]')
flood = subprocess.Popen(['ip', 'netns', 'exec', C, sys.executable, '-I', '-c', DIST]); time.sleep(3)
okn, tn = conns('10.79.0.2', 50)
flood.wait(30)
cnt = sh('nft', 'list', 'counter', 'inet', 'privacysafe_locker', 'global_drops', ns=S).stdout
blocked = len(re.findall(r'\d+\.\d+\.\d+\.\d+', sh('nft', 'list', 'set', 'inet', 'privacysafe_locker', 'auto4', ns=S).stdout))
out['distributed_flood'] = {'sources': 200, 'per_source_rate_per_second': 'about 8', 'service_wide_ceiling_per_second': 300,
    'ceiling_dropped_packets': int((re.search(r'packets (\d+)', cnt) or [0, 0])[1]), 'sources_blocked': blocked,
    'normal_client_connections_during_flood': '%d of 50 (with retries inside the 1 s timeout)' % okn}
g.terminate(); lst.terminate(); sh('nft', 'delete', 'table', 'inet', 'privacysafe_locker', ns=S, check=False)
for n in (S, C): sh('ip', 'netns', 'del', n, check=False)
shutil.rmtree(tmp, ignore_errors=True); shutil.rmtree(runtime, ignore_errors=True)
print(json.dumps(out, indent=1))
