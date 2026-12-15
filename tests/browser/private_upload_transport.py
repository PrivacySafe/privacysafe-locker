# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Synthetic, dependency-light browser test. No Locker service or real access is used."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json, os, shutil
from playwright.sync_api import sync_playwright
MODULE = (Path(__file__).resolve().parents[2] / 'client/js/private-upload.mjs').read_bytes()
seen = []
class Target(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        seen.append(('target',self.path)); self.send_response(200); self.end_headers()
    do_POST = do_GET
class Source(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def send(self,code,body=b'',content='text/plain',headers=None):
        self.send_response(code);self.send_header('Content-Type',content)
        self.send_header('Content-Length',str(len(body)))
        for k,v in (headers or {}).items(): self.send_header(k,v)
        self.end_headers();self.wfile.write(body)
    def do_GET(self):
        if self.path=='/': return self.send(200,b'<!doctype html><title>Local transport test</title>', 'text/html',{'Set-Cookie':'testCookie=synthetic; Path=/; SameSite=Strict'})
        if self.path=='/private-upload.mjs': return self.send(200,MODULE,'text/javascript')
        if self.path=='/api/access/upload-token':return self.send(200,b'{"mode":"direct"}','application/json')
        if self.path.startswith('/store/'):
            seen.append(('download',self.headers.get('Cookie'),self.headers.get('Referer'),self.headers.get('X-Locker-Owner')))
            return self.send(307,headers={'Location':f'http://127.0.0.1:{target.server_port}/redirect'})
        self.send(404)
    def do_POST(self):
        self.rfile.read(int(self.headers.get('Content-Length','0')))
        seen.append(('upload',self.headers.get('Cookie'),self.headers.get('Referer'),self.headers.get('X-Locker-Access')))
        return self.send(307,headers={'Location':f'http://127.0.0.1:{target.server_port}/redirect'})
target=ThreadingHTTPServer(('127.0.0.1',0),Target)
source=ThreadingHTTPServer(('127.0.0.1',0),Source)
for srv in (source,target):Thread(target=srv.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or shutil.which('chromium'),headless=True,args=['--no-sandbox'])
        page=browser.new_page(); page.goto(f'http://127.0.0.1:{source.server_port}/')
        result=page.evaluate('''async()=>{
          const m=await import('/private-upload.mjs'), base=location.origin+'/';
          const rejects=async p=>{try{await p;return false;}catch{return true;}};
          const a=await m.prepareUpload({base,session:'synthetic',bytes:300000});
          return {mode:a.mode,uploadRejected:await rejects(m.directUpload({base,form:new FormData(),authorization:a,session:'synthetic'})),
          downloadRejected:await rejects(m.fetchEncrypted({base,ident:'n1-00000000-AAAAAAAAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBB',owner:'synthetic'})),
          downgradeRejected:await rejects(m.prepareUpload({base,session:'synthetic',bytes:300000,expectedMode:'private-token'}))};
        }''')
        browser.close()
    assert result=={'mode':'direct','uploadRejected':True,'downloadRejected':True,'downgradeRejected':True},result
    assert seen==[('upload',None,None,'synthetic'),('download',None,None,'synthetic')],seen
    print(json.dumps({'pass':True,'checks':result,'redirectTargetRequests':0,'cookiesForwarded':0,'referrersForwarded':0}))
finally:
    for srv in (source,target):srv.shutdown();srv.server_close()
