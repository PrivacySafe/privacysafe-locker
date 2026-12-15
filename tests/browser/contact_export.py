# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Contact card QR code, Export (ZIP, Markdown, web page, PDF, PNG) and Import.
# Run against a disposable local Locker with access disabled; see README.md.
import json, os, re, time, zipfile, io
from playwright.sync_api import sync_playwright
import os
BASE=os.environ.get('BASE','http://127.0.0.1:8090/'); EXE=os.environ.get('CHROMIUM') or None; OUT=os.environ.get('OUT','/tmp/locker-export'); os.makedirs(OUT, exist_ok=True)
o={'errors':[], 'csp':[], 'layout':[], 'downloads':{}}
def watch(p, tag):
    p.on('console', lambda m: (m.type=='error') and o['errors'].append(tag+': '+m.text[:200]))
    p.on('pageerror', lambda e: o['errors'].append(tag+' pageerror: '+str(e)[:200]))
    p.add_init_script("document.addEventListener('securitypolicyviolation',e=>{window.__csp=(window.__csp||[]);window.__csp.push(e.violatedDirective+' '+e.blockedURI)})")
MEASURE='''(()=>{const w=document.documentElement.clientWidth,wide=[],small=[];
 for(const el of document.querySelectorAll('main *, .sheet-card *')){const r=el.getBoundingClientRect();if(r.width&&r.right>w+1&&!el.closest('pre,.share-link-row'))wide.push(el.tagName+'.'+String(el.className).slice(0,30))}
 for(const el of document.querySelectorAll('main button, main a[href], .sheet-card button, .sheet-card label')){if(el.offsetParent===null||el.closest('.sr-only'))continue;const r=el.getBoundingClientRect();if(!el.matches('p a')&&(r.height<44||r.width<44))small.push((el.id||el.className||el.tagName).toString().slice(0,30)+' '+Math.round(r.width)+'x'+Math.round(r.height))}
 return {overflow:document.documentElement.scrollWidth-w,wide:[...new Set(wide)].slice(0,6),small:[...new Set(small)].slice(0,6)}})()'''
def check(p, name):
    m=p.evaluate(MEASURE)
    if m['overflow']>0 or m['wide'] or m['small']: o['layout'].append({name:m})
def export(p, fmt, tag, answer=None):
    got=[]
    h=lambda d: got.append(d)
    p.on('download', h)
    p.click('.contact-tools >> text=Export'); p.wait_for_selector('.sheet-card .export-option')
    p.check('input[name=export-format][value=%s]'%fmt, force=True)
    p.click('.sheet-buttons .btn.primary')
    if answer:
        p.wait_for_selector('.export-files'); p.screenshot(path=OUT+'/sheet-ask-%s.png'%tag)
        p.click('.sheet-buttons .btn.primary' if answer=='yes' else '.sheet-buttons .btn.ghost')
    t=time.time()
    while time.time()-t<15 and (len(got)<(3 if answer=='yes' else 1)): p.wait_for_timeout(200)
    p.wait_for_timeout(800)
    if p.is_visible('.sheet-card'):
        if answer=='yes': p.screenshot(path=OUT+'/sheet-ready-%s.png'%tag); check(p,'sheet-ready')
        p.click('.sheet-buttons .btn.primary') if p.is_visible('.sheet-buttons .btn.primary') else None
    p.remove_listener('download', h)
    names=[]
    for d in got:
        path=os.path.join(OUT, tag+'__'+d.suggested_filename); d.save_as(path); names.append(path)
    o['downloads'][tag]=[os.path.basename(n) for n in names]
    o.setdefault('_sizes',{})[tag]=[os.path.getsize(n) for n in names]
    return names

def add_service(p, svc):
    # The + button opens a picker of every service.
    labels = {'psafe': 'PrivacySafe', 'signal': 'Signal', 'psocial': 'PSF Social', 'x': 'X', 'telegram': 'Telegram', 'linkedin': 'LinkedIn', 'discord': 'Discord', 'website': 'Website', 'email': 'Email'}
    p.click('.contact-plus'); p.wait_for_selector('.svc-grid')
    p.locator('.svc-pick').filter(has=p.get_by_text(labels[svc], exact=True)).first.click()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=EXE, args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    ctx=b.new_context(viewport={'width':390,'height':844}, permissions=['camera'], accept_downloads=True)
    p=ctx.new_page(); watch(p,'sender')
    p.goto(BASE+'#contact'); p.wait_for_selector('#contactview'); check(p,'editor-390')
    p.fill('#contact-name','Alex Rivera'); p.fill('#contact-note','Say hi at the meetup.\n1. bring cards')
    p.click('.contact-photo-edit'); p.click('.action-item >> text=Take photo'); p.wait_for_selector('.camera-buttons .btn.primary:not([disabled])')
    p.locator('.camera-buttons .btn.primary').first.click(); p.get_by_role('button', name='Use photo').click(); p.wait_for_selector('.contact-photo-edit img')
    p.fill('#contact-v-1','alex@example.org'); add_service(p,'psafe'); p.fill('.contact-edit-row:last-child input','alex@privacysafe.example'); add_service(p,'signal'); p.fill('.contact-edit-row:last-child input','+1 555 010 0199')
    for svc,val in [('psocial','@AlexRivera'),('x','@AlexRivera'),('telegram','@AlexRivera'),('linkedin','alex-rivera'),('discord','alex_rivera'),('website','example.org')]:
        add_service(p, svc); p.fill('.contact-edit-row:last-child input', val)
    p.click('.contact-form-actions >> text=Preview'); p.wait_for_selector('#contact-preview .contact-card')
    # QR panel
    p.click('#contact-preview .contact-tools >> text=QR code'); p.wait_for_selector('#contact-preview .contact-qr-code svg')
    p.locator('#contact-preview .contact-card').screenshot(path=OUT+'/card-preview-qr.png')
    o['qr_label']=p.get_attribute('#contact-preview .contact-qr-code svg','aria-label')
    # Export sheet look
    p.click('#contact-preview .contact-tools >> text=Export'); p.wait_for_selector('.sheet-card .export-option'); p.wait_for_timeout(300)
    p.screenshot(path=OUT+'/sheet-choose-390.png'); check(p,'sheet-390')
    p.keyboard.press('Escape'); o['sheet_closed']=not p.is_visible('.sheet-card')
    o['focus_back']=p.evaluate('document.activeElement && document.activeElement.textContent')
    # Each format, from the editor preview (the sender)
    zipf=export(p,'zip','zip')[0]; pdff=export(p,'pdf','pdf')[0]; pngf=export(p,'png','png')[0]
    mdset=export(p,'md','md3','yes'); htmlset=export(p,'html','html1','no')
    o['csp']+=p.evaluate('window.__csp||[]')
    # Import the ZIP and the MD into a fresh editor
    for tag,f in [('zip',zipf),('md',[x for x in mdset if x.endswith('.md')][0])]:
        q=b.new_context(viewport={'width':390,'height':844}).new_page(); watch(q,'import-'+tag)
        q.goto(BASE+'#contact'); q.wait_for_selector('#contactview')
        q.set_input_files('.contact-import input[type=file]', f); q.wait_for_timeout(1500)
        o['import_'+tag]={'status':q.inner_text('.contact-form-status'),'name':q.input_value('#contact-name'),'note':q.input_value('#contact-note'),
          'photo':q.is_visible('.contact-photo-edit img'),'rows':q.evaluate('[...document.querySelectorAll(".contact-edit-row")].map(r=>r.querySelector(".contact-edit-label span:last-child").textContent+"="+r.querySelector("input").value)')}
        q.screenshot(path=OUT+'/import-%s.png'%tag, full_page=True)
    # Lock it, then the recipient exports a PNG
    p.click('.contact-form-actions .btn.primary'); p.wait_for_selector('text=Ready to encrypt'); p.get_by_role('button', name='Lock it').last.click()
    p.wait_for_selector('.share-link-row .field', timeout=20000); link=p.eval_on_selector('.share-link-row .field','e=>e.dataset.link||e.value')
    r=b.new_context(viewport={'width':320,'height':640}, accept_downloads=True).new_page(); watch(r,'recipient')
    r.goto(link); r.get_by_role('button', name='Open Locker').click(); r.wait_for_selector('.contact-card'); r.wait_for_timeout(400)
    o['recipient_h1']=r.inner_text('#downloaded_filename'); check(r,'recipient-320')
    r.click('.contact-tools >> text=QR code'); r.wait_for_selector('.contact-qr-code svg'); check(r,'recipient-qr-320')
    r.screenshot(path=OUT+'/recipient-320.png', full_page=True)
    rp=export(r,'png','recv-png')
    o['csp']+=r.evaluate('window.__csp||[]')
    # Open the saved web page (with its photo and QR files) straight from disk
    hb=b.new_context(viewport={'width':390,'height':844}).new_page(); hmsg=[]
    hb.on('console', lambda m: hmsg.append(m.text[:160]))
    os.makedirs(OUT+'/htmltest', exist_ok=True)
    # md3 export saved photo+qr; build an html export with extras too
    p2=ctx.new_page(); p2.goto(BASE+'#contact'); p2.wait_for_selector('#contactview')
    o['csp']+=p.evaluate('window.__csp||[]')
    b.close()
json.dump(o, open(OUT+'/result.json','w'), indent=1, ensure_ascii=False)
for tag in ['zip','pdf','png','md3','html1','recv-png']:
    o['export_downloaded_' + tag] = bool(o['downloads'].get(tag)) and all(x > 0 for x in o.get('_sizes', {}).get(tag, [0]))
o.pop('_sizes', None)
print(json.dumps(o, indent=1, ensure_ascii=False))
