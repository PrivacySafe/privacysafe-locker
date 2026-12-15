# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Share contact, Take photo (Chromium's fake camera), file-safety warnings and injection
# attempts against a disposable local Locker with access disabled. See README.md.
import json, re, time
from playwright.sync_api import sync_playwright
import os
BASE=os.environ.get('BASE','http://127.0.0.1:8090/'); EXE=os.environ.get('CHROMIUM') or None
out={'errors':[], 'csp':[], 'layout':[]}
OUT=os.environ.get('OUT','/tmp/locker-contact'); os.makedirs(OUT, exist_ok=True)
def watch(p, tag):
    p.on('console', lambda m: (m.type=='error') and out['errors'].append(tag+': '+m.text[:200]))
    p.on('pageerror', lambda e: out['errors'].append(tag+' pageerror: '+str(e)[:200]))
    p.add_init_script("document.addEventListener('securitypolicyviolation',e=>{window.__csp=(window.__csp||[]);window.__csp.push(e.violatedDirective+' '+e.blockedURI)})")
def lock(p):
    p.wait_for_selector('text=Ready to encrypt', timeout=10000)
    p.get_by_role('button', name='Lock it').last.click()
    # A file that claims to be an image but isn't one can't have its hidden details removed;
    # Locker stops and asks (fail closed). These hostile test files are sent anyway, as a
    # sender would choose, so the recipient side can be checked.
    try:
        p.get_by_role('button', name='Send original').click(timeout=3000); out.setdefault('sent_after_metadata_prompt', []).append(True)
    except Exception: pass
    p.wait_for_selector('.share-link-row .field', timeout=20000)
    return p.eval_on_selector('.share-link-row .field', 'e => e.dataset.link || e.value')
MEASURE='''(()=>{const w=document.documentElement.clientWidth,wide=[],small=[];
 for(const el of document.querySelectorAll('main *, .camera-card *')){const r=el.getBoundingClientRect();if(r.width&&r.right>w+1&&!el.closest('pre,.previewtext,.share-link-row'))wide.push(el.tagName+'.'+String(el.className).slice(0,30))}
 for(const el of document.querySelectorAll('main button, main a[href], main input, main select, main textarea')){if(el.offsetParent===null||el.closest('.sr-only'))continue;const r=el.getBoundingClientRect();if(!el.matches('p a')&&(r.height<44||r.width<44))small.push((el.id||el.className||el.tagName).toString().slice(0,30)+' '+Math.round(r.width)+'x'+Math.round(r.height))}
 return {overflow:document.documentElement.scrollWidth-w,wide:[...new Set(wide)].slice(0,6),small:[...new Set(small)].slice(0,6)}})()'''
def check(p, name):
    m=p.evaluate(MEASURE); 
    if m['overflow']>0 or m['wide'] or m['small']: out['layout'].append({name:m})

def add_service(p, svc):
    # The + button opens a picker of every service.
    labels = {'psafe': 'PrivacySafe', 'signal': 'Signal', 'psocial': 'PSF Social', 'x': 'X', 'telegram': 'Telegram', 'linkedin': 'LinkedIn', 'discord': 'Discord', 'website': 'Website', 'email': 'Email'}
    p.click('.contact-plus'); p.wait_for_selector('.svc-grid')
    p.locator('.svc-pick').filter(has=p.get_by_text(labels[svc], exact=True)).first.click()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE, args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    # Phone layouts of home and the contact editor
    for w,h in [(320,568),(390,844),(430,932)]:
        pg=b.new_context(viewport={'width':w,'height':h}, permissions=['camera']).new_page(); watch(pg,'p%d'%w)
        pg.goto(BASE); pg.wait_for_selector('#hometiles'); pg.wait_for_timeout(400); check(pg,'home-%d'%w); pg.screenshot(path=OUT+'/home-%d.png'%w)
        pg.click('#tilememo'); check(pg,'memo-%d'%w)
        pg.goto(BASE+'#contact'); pg.wait_for_selector('#contactview'); check(pg,'contact-%d'%w); pg.screenshot(path=OUT+'/contact-edit-%d.png'%w, full_page=True)
        pg.click('.contact-photo-edit'); pg.click('.action-item >> text=Take photo'); pg.wait_for_selector('.camera-buttons .btn.primary:not([disabled])'); check(pg,'camera-%d'%w)
        pg.get_by_role('button', name='Cancel').click()
        out['csp']+=pg.evaluate('window.__csp||[]')
    # Contact card end to end at 390
    ctx=b.new_context(viewport={'width':390,'height':844}, permissions=['camera']); p=ctx.new_page(); watch(p,'creator')
    p.goto(BASE); p.wait_for_selector('#hometiles'); p.click('#newcontact'); p.wait_for_selector('#contactview')
    p.fill('#contact-name','Alex Rivera'); p.fill('#contact-note','Say hi at the meetup.')
    p.click('.contact-photo-edit'); p.click('.action-item >> text=Take photo'); p.wait_for_selector('.camera-buttons .btn.primary:not([disabled])')
    p.locator('.camera-buttons .btn.primary').first.click(); p.get_by_role('button', name='Use photo').click()
    p.wait_for_selector('.contact-photo-edit img')
    p.fill('#contact-v-1','alex@example.org'); add_service(p,'psafe'); p.fill('.contact-edit-row:last-child input','alex @ privacysafe.example')
    for svc,val in [('psocial','@AlexRivera'),('x','https://x.com/AlexRivera'),('telegram','@AlexRivera'),('linkedin','https://www.linkedin.com/in/alex-rivera/'),('discord','alex_rivera'),('website','javascript:alert(1)')]:
        add_service(p, svc)
        p.fill('.contact-edit-row:last-child input', val)
    # Invalid website should block locking
    p.click('.contact-form-actions .btn.primary'); out['invalid_blocked']=p.inner_text('.contact-form-status')
    p.fill('.contact-edit-row:last-child input','example.org')
    # Keyboard reorder: move the PrivacySafe handle (row 2) to the top
    p.focus('.contact-edit-row:nth-child(2) .contact-grip'); p.keyboard.press('ArrowUp')
    out['order_after_key']=p.evaluate('[...document.querySelectorAll(".contact-edit-label span:last-child")].map(e=>e.textContent)')
    # Pointer drag: move the last row (Website) above row 2
    g=p.locator('.contact-edit-row:last-child .contact-grip').bounding_box(); t=p.locator('.contact-edit-row:nth-child(2)').bounding_box()
    p.mouse.move(g['x']+g['width']/2,g['y']+g['height']/2); p.mouse.down(); p.mouse.move(g['x']+20,t['y']+5,steps=12); p.mouse.up()
    out['order_after_drag']=p.evaluate('[...document.querySelectorAll(".contact-edit-label span:last-child")].map(e=>e.textContent)')
    p.click('text=Preview'); p.wait_for_selector('#contact-preview .contact-card'); p.screenshot(path=OUT+'/contact-preview-390.png', full_page=True)
    p.click('.contact-form-actions .btn.primary'); link=lock(p)
    p.wait_for_selector('.contact-card'); p.screenshot(path=OUT+'/contact-owner-390.png', full_page=True)
    # Recipient
    r=b.new_context(viewport={'width':390,'height':844}).new_page(); watch(r,'recipient')
    r.goto(link); r.get_by_role('button', name='Open Locker').click(); r.wait_for_selector('.contact-card'); r.wait_for_timeout(500)
    check(r,'card-390'); r.screenshot(path=OUT+'/contact-recipient-390.png', full_page=True)
    out['card']=r.evaluate('''(()=>({title:document.querySelector('#downloaded_filename').textContent,
      rows:[...document.querySelectorAll('.contact-row')].map(e=>[e.dataset.service,e.tagName,e.getAttribute('href'),e.getAttribute('rel'),e.getAttribute('target')]),
      photo:(document.querySelector('.contact-photo')||{}).src||'', save:document.querySelector('.contact-actions a').download,
      dlbtn:getComputedStyle(document.querySelector('#dlbtn')).display, view:getComputedStyle(document.querySelector('#inbrowserbtn')).display}))()''')
    # Injection: a hand-made malicious card uploaded directly (bypassing the editor)
    evil={'v':1,'name':'<img src=x onerror=alert(1)>','note':'<script>alert(2)</script>','photo':'PHN2ZyBvbmxvYWQ9YWxlcnQoMyk+','items':[
      {'s':'website','v':'javascript:alert(4)'},{'s':'x','v':'"><svg onload=alert(5)>'},{'s':'email','v':'a@b.co?subject=<script>'},
      {'s':'telegram','v':'ok_name'},{'s':'__proto__','v':'x'},{'s':'mastodon','v':'u@evil.example/<script>'},{'s':'website','v':'https://good.example/a?b=1'}]}
    p.goto(BASE); p.wait_for_selector('#hometiles')
    p.evaluate('(j)=>{const b=new Blob([JSON.stringify(j)],{type:"application/vnd.privacysafe.contact+json"});b.name="x.json";lockerApp.home.doupload(b)}', evil)
    link2=lock(p)
    r2=b.new_context(viewport={'width':390,'height':844}).new_page(); watch(r2,'evil-recipient')
    r2.on('dialog', lambda d: (out['errors'].append('ALERT FIRED '+d.message), d.dismiss()))
    r2.goto(link2); r2.get_by_role('button', name='Open Locker').click(); r2.wait_for_selector('.contact-card'); r2.wait_for_timeout(500)
    out['evil']=r2.evaluate('''(()=>({scripts:document.querySelectorAll('main script, main img[onerror], main svg[onload]').length,
      name:document.querySelector('.contact-name').textContent, photo:!!document.querySelector('.contact-photo'),
      hrefs:[...document.querySelectorAll('.contact-row')].map(e=>e.getAttribute('href'))}))()''')
    # File safety: disguised program, HTML posing as PNG, ODT with macros
    def send(js, arg=None):
        p.goto(BASE); p.wait_for_selector('#hometiles'); p.evaluate(js, arg) if arg is not None else p.evaluate(js); return lock(p)
    files={
     'rlo_exe': '()=>{const b=new Blob([new Uint8Array([0x4D,0x5A,0x90,0,3,0,0,0,4,0])],{type:"image/jpeg"});b.name="photo\\u202Egpj.exe";lockerApp.home.doupload(b)}',
     'html_png': '()=>{const b=new Blob(["<!DOCTYPE html><script>alert(9)</script>"],{type:"image/png"});b.name="cat.png";lockerApp.home.doupload(b)}',
     'html_typed': '()=>{const b=new Blob(["<!DOCTYPE html><script>alert(9)</script>"],{type:"text/html"});b.name="page.html";lockerApp.home.doupload(b)}',
    }
    odt='''()=>{const enc=new TextEncoder();const files=[["mimetype","application/vnd.oasis.opendocument.text"],["content.xml","<x/>"],["Basic/Standard/Module1.xml","Sub Main"]];
      const parts=[],cent=[];let off=0;const le=(n,b)=>{const a=new Uint8Array(b);for(let i=0;i<b;i++)a[i]=(n>>>(8*i))&255;return a};
      for(const [n,d] of files){const nb=enc.encode(n),db=enc.encode(d);const h=new Uint8Array(30);h.set(le(0x04034B50,4),0);h.set(le(db.length,4),18);h.set(le(db.length,4),22);h.set(le(nb.length,2),26);parts.push(h,nb,db);
        const c=new Uint8Array(46);c.set(le(0x02014B50,4),0);c.set(le(db.length,4),20);c.set(le(db.length,4),24);c.set(le(nb.length,2),28);c.set(le(off,4),42);cent.push(c,nb);off+=30+nb.length+db.length}
      const cl=cent.reduce((a,x)=>a+x.length,0);const e=new Uint8Array(22);e.set(le(0x06054B50,4),0);e.set(le(files.length,2),8);e.set(le(files.length,2),10);e.set(le(cl,4),12);e.set(le(off,4),16);
      const b=new Blob([...parts,...cent,e]);b.name="Minutes.odt";lockerApp.home.doupload(b)}'''
    files['odt_macro']=odt
    out['files']={}
    for k,js in files.items():
        link=send(js)
        q=b.new_context(viewport={'width':390,'height':844}).new_page(); watch(q,k); q.on('dialog', lambda d: (out['errors'].append('ALERT FIRED '+d.message), d.dismiss()))
        q.goto(link); q.get_by_role('button', name='Open Locker').click(); q.wait_for_selector('#downloaded_filename:visible'); q.wait_for_timeout(900)
        out['files'][k]=q.evaluate('''(()=>{const v=document.querySelector('#inbrowserbtn'),d=document.querySelector('#dlbtn');
          return {name:document.querySelector('#downloaded_filename').textContent, ext:document.querySelector('#downloaded_ext').textContent,
           warnings:[...document.querySelectorAll('.file-warning strong')].map(e=>e.textContent), mismatch:[...document.querySelectorAll('.file-warning p')].map(e=>e.textContent),
           view:getComputedStyle(v).display!=='none', download:d.getAttribute('download')}})()''')
        q.screenshot(path=OUT+'/file-%s.png'%k, full_page=True)
        out['csp']+=q.evaluate('window.__csp||[]')
    out['csp']+=p.evaluate('window.__csp||[]')+r.evaluate('window.__csp||[]')+r2.evaluate('window.__csp||[]')
    b.close()
# Each hostile file must reach the recipient with its specific warning (recorded in 'files').
EXPECT = {'rlo_exe': 'can run code', 'html_png': 'may not match its name', 'html_typed': 'can run code', 'odt_macro': 'contains macros'}
for k, phrase in EXPECT.items():
    rec = out.get('files', {}).get(k, [])
    texts = [x for x in (rec if isinstance(rec, list) else [y for v in rec.values() for y in (v if isinstance(v, list) else [v])]) if isinstance(x, str)]
    out['warned_' + k] = any(phrase in w for w in texts)
print(json.dumps(out, indent=1, ensure_ascii=False))
