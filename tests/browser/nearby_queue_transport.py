# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Real Chromium RTCDataChannel transport, no Locker server or external signaling.
The Python harness passes SDP locally, not through the application's beta signaling.
This tests the actual queue function, not the full UI or network deployment.
"""
import json, os, threading
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200); self.send_header('Content-Type','text/html'); self.end_headers(); self.wfile.write(b'<!doctype html><title>Local test</title>')
    def log_message(self, *_): pass
server = ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or '/usr/bin/chromium',args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns'])
        p=browser.new_page(); p.goto(f'http://127.0.0.1:{server.server_port}/')
        p.evaluate('window.lockerApp={modules:{addmodule(){}}}')
        p.add_script_tag(content=(Path(__file__).resolve().parents[2]/'client/js/local-transfer.js').read_text())
        result=p.evaluate('''async () => {
          const a=new RTCPeerConnection({iceServers:[]}), b=new RTCPeerConnection({iceServers:[]});
          const files=[new File([new Uint8Array(200000).fill(42)],'one.bin'),new File(['decline'],'two.txt'),new File([],'empty.bin')];
          const got=[], complete=[], errors=[], offered=[]; let sender, receiver;
          const ui=(role)=>({clean:n=>n,fail:()=>errors.push(role),offer:(m,reply)=>{offered.push(m.name);reply(m.i!==1)},progress(){},received:(blob,m)=>got.push({blob,m}),complete:(x,n)=>complete.push([role,x,n])});
          const wait=async fn=>{let start=Date.now();while(!fn()){if(Date.now()-start>15000)throw Error('Timeout '+JSON.stringify(errors));await new Promise(r=>setTimeout(r,20))}};
          const gather=async pc=>{const t0=Date.now();await wait(()=>pc.iceGatheringState==='complete'||(Date.now()-t0>=3000&&/\\na=candidate:/.test(pc.localDescription.sdp)))};   // same rule as the app's gathered()
          try {
            b.ondatachannel=e=>{receiver=lockerNearbyQueue(b,e.channel,null,ui('receiver'))};
            const dc=a.createDataChannel('locker-queue-v3',{ordered:true}); sender=lockerNearbyQueue(a,dc,files,ui('sender'));
            await a.setLocalDescription(await a.createOffer());await gather(a);await b.setRemoteDescription(a.localDescription);
            await b.setLocalDescription(await b.createAnswer());await gather(b);await a.setRemoteDescription(b.localDescription);
            await wait(()=>receiver&&dc.readyState==='open');sender.confirm();await new Promise(r=>setTimeout(r,100));const gated=offered.length===0;receiver.confirm();
            await wait(()=>complete.length===2||errors.length);const bytes=got[0]?new Uint8Array(await got[0].blob.arrayBuffer()):[];
            return {gated,offer_order:offered.join(',')==='one.bin,two.txt,empty.bin',exact_bytes:bytes.length===200000&&bytes.every(x=>x===42),empty_file:got.length===2&&got[1].blob.size===0,receiver_ack:complete.length===2&&complete.every(x=>x[1]===2&&x[2]===3),errors};
          } finally {sender?.dispose();receiver?.dispose();a.close();b.close()}
        }''')
        browser.close(); print(json.dumps(result,indent=2)); assert not result['errors'] and all(v is True for k,v in result.items() if k!='errors')
finally:
    server.shutdown(); server.server_close()
