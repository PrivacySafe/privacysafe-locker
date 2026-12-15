#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
# Loopback nginx integration test; requires nginx and openssl. Mock upstream only.
import tempfile, subprocess, pathlib, socket, threading, http.server, http.client, ssl, json, time
root=pathlib.Path(__file__).resolve().parent.parent
class Handler(http.server.BaseHTTPRequestHandler):
 def do_GET(self):
  self.send_response(200); self.send_header('Content-Type','text/plain'); self.end_headers(); self.wfile.write(b'upstream')
 def log_message(self,*a): pass
with tempfile.TemporaryDirectory() as d:
 p=pathlib.Path(d); generated=p/'generated'
 subprocess.run(['python3',str(root/'install.py'),'--mode','docker','--webserver','nginx','--domain','locker.example.org','--tor','--short-domain','short.example.org','--non-interactive','--output',str(generated)],check=True,stdout=subprocess.DEVNULL)
 mock=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler); threading.Thread(target=mock.serve_forever,daemon=True).start()
 def port():
  with socket.socket() as s: s.bind(('127.0.0.1',0)); return s.getsockname()[1]
 plain,tls,onion=port(),port(),port()
 subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=locker.example.org','-keyout',str(p/'key.pem'),'-out',str(p/'cert.pem')],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 import re
 for f in generated.glob('nginx-*.conf'):
  if f.name=='nginx-upload-limit.example.conf':continue
  text=f.read_text().replace('listen 80 default_server;',f'listen 127.0.0.1:{plain} default_server;').replace('listen [::]:80 default_server;','').replace('listen 443 ssl default_server;',f'listen 127.0.0.1:{tls} ssl default_server;').replace('listen [::]:443 ssl default_server;','').replace('listen 80;',f'listen 127.0.0.1:{plain};').replace('listen [::]:80;','').replace('listen 443 ssl;',f'listen 127.0.0.1:{tls} ssl;').replace('listen [::]:443 ssl;','').replace('127.0.0.1:9080',f'127.0.0.1:{onion}').replace('127.0.0.1:8080',f'127.0.0.1:{mock.server_port}').replace('REPLACE_WITH_YOUR_V3_ONION_HOST','locker.onion')
  (p/'admin.geo').write_text(''); (p/'admin.map').write_text(''); text=text.replace('/run/privacysafe-locker-guard-policy/admin.geo',str(p/'admin.geo')).replace('/run/privacysafe-locker-guard-policy/admin.map',str(p/'admin.map'))
  text=re.sub(r'/etc/letsencrypt/live/[^;]+/fullchain.pem',str(p/'cert.pem'),text); text=re.sub(r'/etc/letsencrypt/live/[^;]+/privkey.pem',str(p/'key.pem'),text)
  (p/f.name).write_text(text)
 conf=p/'nginx.conf'; conf.write_text(f'pid {p}/nginx.pid; error_log stderr; events {{ worker_connections 128; }} http {{ include {p}/nginx-*.conf; }}')
 subprocess.run(['nginx','-t','-p',d,'-c',str(conf)],check=True)
 proc=subprocess.Popen(['nginx','-p',d,'-c',str(conf),'-g','daemon off;'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  time.sleep(.4)
  def req(host,port,path,ua,https):
   if https:   # present the site's name in TLS, as browsers do (the catch-all refuses handshakes without a known name)
    ctx=ssl._create_unverified_context(); c=http.client.HTTPSConnection(host,port,context=ctx,timeout=3)
    c.sock=ctx.wrap_socket(socket.create_connection(('127.0.0.1',port),timeout=3),server_hostname=host)
   else: c=http.client.HTTPConnection('127.0.0.1',port,timeout=3)
   c.request('GET',path,headers={'Host':host,'User-Agent':ua}); r=c.getresponse(); status=r.status; headers=dict(r.getheaders()); r.read(); c.close(); return status,headers
  # Check default group selection without constraining the client to one group.
  for host in ['locker.example.org','short.example.org']:
   r=subprocess.run(['openssl','s_client','-connect',f'127.0.0.1:{tls}','-servername',host,'-tls1_3','-brief'],input='',text=True,capture_output=True,timeout=10)
   assert r.returncode==0,r.stderr
   if 'X25519MLKEM768' not in r.stderr+r.stdout:
    print(host,'hybrid negotiation NOT demonstrated; review TLS library and group policy')
   else: print(host,'default hybrid TLS negotiation: X25519MLKEM768')
  names=[n for n in json.loads((root/'server/ai-agent-names.json').read_text()) if not n.startswith('__usage_')]
  for host,pt,https,path in [('locker.example.org',tls,True,'/store/secret'),('short.example.org',tls,True,'/s/abcdefghijklmnop'),('locker.onion',onion,False,'/store/secret')]:
   for n in names:
    status,h=req(host,pt,path,'Mozilla/5.0 (compatible; '+n.upper()+'/1.0)',https); assert status==403,(host,n,status); assert 'noindex' in h['X-Robots-Tag']; assert 'no-store' in h['Cache-Control']
   # avoid public rate limit from burst of robots requests: one each only, no successful requests until now
   assert req(host,pt,'/robots.txt','GPTBot',https)[0]==200
   for ua in ['Mozilla/5.0 Firefox/128.0','curl/8.5.0','WordPress/6.8','bigsurXai']:
    assert req(host,pt,path,ua,https)[0]==200,(host,ua)
   status,h=req(host,pt,'/robots.txt','Firefox/128.0',https)
   assert status==200 and 'language-model=()' in h['Permissions-Policy']   # nginx's own header; Locker sets Content-Security-Policy (one owner per header)
   print(host, len(names),'agent entries rejected; robots and 4 legitimate agents passed')
  # Nearby has no server signaling at all: no generated config routes it (the application
  # answers unknown paths with 404; see the server suite). Stored ciphertext is never served
  # from disk by nginx: /store/ is always proxied to the application, which enforces expiry,
  # deletion and view limits, and no config points nginx at the private data folders.
  for f in generated.glob('nginx-*.conf'):
   t=f.read_text()
   assert 'nearby' not in t.lower() and 'signal' not in t.lower(),f.name
   assert not re.search(r'^\s*(alias|root)\s',t,re.M),('nginx must not serve files from disk',f.name)
   m=re.search(r'location \^~ /store/ \{(.*?)\n    \}',t,re.S)
   if m: assert 'proxy_pass' in m.group(1) and 'alias' not in m.group(1),f.name
  print('No signaling routes; /store/ is proxied to the application and never served from disk')
  for host in ['locker.example.org','short.example.org']:
   assert req(host,plain,'/up','GPTBot',False)[0]==403
   assert req(host,plain,'/robots.txt','GPTBot',False)[0]==301
  print('HTTP redirect policy passed')
 finally:
  proc.terminate(); proc.wait(timeout=5); mock.shutdown()
