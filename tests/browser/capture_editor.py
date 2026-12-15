# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Voice memo and video recording, the ultrasonic guard (a 19 kHz test tone), the photo editor and the contact editor.
# Run against a disposable local Locker with access disabled; see README.md.
import json, time
from playwright.sync_api import sync_playwright
import os
BASE=os.environ.get('BASE','http://127.0.0.1:8090/'); EXE=os.environ.get('CHROMIUM') or None; OUT=os.environ.get('OUT','/tmp/locker-capture'); os.makedirs(OUT, exist_ok=True)
o={'errors':[], 'csp':[], 'layout':[]}
def watch(p, tag):
    p.on('console', lambda m: (m.type=='error') and o['errors'].append(tag+': '+m.text[:200]))
    p.on('pageerror', lambda e: o['errors'].append(tag+' pageerror: '+str(e)[:200]))
    p.add_init_script("document.addEventListener('securitypolicyviolation',e=>{window.__csp=(window.__csp||[]);window.__csp.push(e.violatedDirective+' '+e.blockedURI)})")
MEASURE='''(()=>{const w=document.documentElement.clientWidth,wide=[],small=[];
 for(const el of document.querySelectorAll('main *, .sheet-card *, .camera-card *, .editor-card *')){const r=el.getBoundingClientRect();if(r.width&&r.right>w+1&&!el.closest('pre,.share-link-row,.editor-stage,.editor-tabs'))wide.push(el.tagName+'.'+String(el.className).slice(0,30))}
 for(const el of document.querySelectorAll('main button, main a[href], .sheet-card button, .camera-card button, .editor-card button')){if(el.offsetParent===null||el.closest('.sr-only'))continue;const r=el.getBoundingClientRect();if(!el.matches('p a')&&(r.height<40||r.width<40))small.push((el.id||el.className||el.tagName).toString().slice(0,30)+' '+Math.round(r.width)+'x'+Math.round(r.height))}
 return {overflow:document.documentElement.scrollWidth-w,wide:[...new Set(wide)].slice(0,6),small:[...new Set(small)].slice(0,6)}})()'''
def check(p, name):
    m=p.evaluate(MEASURE)
    if m['overflow']>0 or m['wide'] or m['small']: o['layout'].append({name:m})
def lock(p):
    p.wait_for_selector('text=Ready to encrypt', timeout=15000)
    p.get_by_role('button', name='Lock it').last.click()
    p.wait_for_selector('.share-link-row .field', timeout=30000)
    return p.eval_on_selector('.share-link-row .field', 'e => e.dataset.link || e.value')
def launch(pw, wav):
    return pw.chromium.launch(executable_path=EXE, args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+wav])
import wave, struct, math, random
def make_wav(path, ultrasonic):
    sr=48000; w=wave.open(path,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); random.seed(1); fr=bytearray()
    for i in range(sr*12):
        t=i/sr; v=0.25*math.sin(2*math.pi*220*t)*(0.6+0.4*math.sin(2*math.pi*3*t))+0.12*math.sin(2*math.pi*660*t)+0.02*(random.random()-0.5)
        if ultrasonic: v+=0.05*math.sin(2*math.pi*19000*t)
        fr+=struct.pack('<h', int(max(-1,min(1,v))*32000))
    w.writeframes(bytes(fr)); w.close()
make_wav(OUT+'/clean.wav', False); make_wav(OUT+'/beacon.wav', True)
with sync_playwright() as pw:
    b=launch(pw,OUT+'/clean.wav')
    ctx=b.new_context(viewport={'width':390,'height':844}, permissions=['camera','microphone'])
    p=ctx.new_page(); watch(p,'clean')
    p.goto(BASE); p.wait_for_selector('#hometiles'); p.click('#hometoolsbtn'); p.wait_for_selector('#takevoice:visible'); p.wait_for_timeout(300)
    o['capture_buttons']=p.evaluate('[...document.querySelectorAll(".capture-btn")].filter(b=>!b.hidden).map(b=>b.textContent)')
    check(p,'home-390'); p.screenshot(path=OUT+'/home-390.png')
    # Voice memo: starts at once
    (p.is_visible('#takevoice') or p.click('#hometoolsbtn')); p.click('#takevoice'); p.wait_for_selector('.rec-stop:visible', timeout=10000); p.wait_for_timeout(2500)
    o['voice_guard']=p.inner_text('.rec-guard'); o['voice_time']=p.inner_text('.rec-time')
    check(p,'voice-390'); p.screenshot(path=OUT+'/voice-recording.png')
    p.click('.rec-stop'); p.wait_for_selector('audio.rec-preview:not([hidden])')
    o['voice_live_indicator_off_after_stop']=not p.evaluate('document.querySelector(".camera-overlay").classList.contains("is-live")')
    o['voice_status']=p.inner_text('.camera-status'); o['voice_size']=p.inner_text('.rec-size')
    p.screenshot(path=OUT+'/voice-done.png')
    p.get_by_role('button', name='Use recording').click()
    link=lock(p); o['voice_name']=p.inner_text('#downloaded_filename')
    r=b.new_context(viewport={'width':390,'height':844}).new_page(); watch(r,'voice-recipient')
    r.goto(link); r.get_by_role('button', name='Open Locker').click(); r.wait_for_selector('#downloaded_filename:visible'); r.wait_for_timeout(800)
    o['voice_recipient']={'name':r.inner_text('#downloaded_filename'),'audio':r.evaluate('!!document.querySelector("#downloaddetails audio, .preview audio")')}
    # Video
    p.goto(BASE); p.click('#hometoolsbtn'); p.wait_for_selector('#takevideo:visible'); (p.is_visible('#takevideo') or p.click('#hometoolsbtn')); p.click('#takevideo')
    p.wait_for_selector('.camera-buttons .btn.primary:visible >> text=Record', timeout=10000); p.wait_for_timeout(500)
    o['video_guard']=p.inner_text('.rec-guard'); p.screenshot(path=OUT+'/video-ready.png'); check(p,'video-390')
    p.get_by_role('dialog').get_by_role('button', name='Record', exact=True).click(); p.wait_for_timeout(2200); p.screenshot(path=OUT+'/video-recording.png')
    p.click('.rec-stop'); p.wait_for_selector('video.rec-preview:not([hidden])')
    o['video_size']=p.inner_text('.rec-size'); p.get_by_role('button', name='Use recording').click()
    p.wait_for_selector('text=Ready to encrypt'); o['video_lock_line']=p.inner_text('.view-lock .lead')
    # Photo editor: a sharp checkerboard, pixelate a box, check the box lost its detail
    p.goto(BASE); p.wait_for_selector('#hometiles')
    p.evaluate('''()=>{const c=document.createElement('canvas');c.width=800;c.height=600;const g=c.getContext('2d');
      for(let y=0;y<600;y+=4)for(let x=0;x<800;x+=4){g.fillStyle=((x+y)/4)%2?'#fff':'#000';g.fillRect(x,y,4,4)}
      g.fillStyle='#e33';g.font='bold 60px sans-serif';g.fillText('SECRET 1234',120,320);
      c.toBlob(b=>{b.name='Receipt.png';lockerApp.home.doupload(b)},'image/png')}''')
    p.wait_for_selector('.lock-photo img'); check(p,'lock-photo-390'); p.screenshot(path=OUT+'/lock-photo.png')
    p.click('.lock-photo-actions .btn'); p.wait_for_selector('.editor-card .editor-ov'); p.wait_for_timeout(300)
    p.screenshot(path=OUT+'/editor-open.png'); check(p,'editor-390')
    ov=p.locator('.editor-ov').bounding_box()
    # drag box over the left half
    p.mouse.move(ov['x']+ov['width']*0.05, ov['y']+ov['height']*0.1); p.mouse.down()
    p.mouse.move(ov['x']+ov['width']*0.5, ov['y']+ov['height']*0.9, steps=10); p.mouse.up(); p.wait_for_timeout(300)
    o['editor_status']=p.inner_text('.editor-status')
    p.screenshot(path=OUT+'/editor-hidden.png')
    # Fill tool over the text with brush, then crop, then undo crop
    p.click('.seg-btn >> text=Fill'); p.click('.seg-btn >> text=Brush')
    p.mouse.move(ov['x']+ov['width']*0.55, ov['y']+ov['height']*0.52); p.mouse.down(); p.mouse.move(ov['x']+ov['width']*0.85, ov['y']+ov['height']*0.52, steps=8); p.mouse.up()
    p.click('.editor-tab >> text=Crop'); p.wait_for_timeout(200); ov=p.locator('.editor-ov').bounding_box(); o['ov_stable']=True; p.mouse.move(ov['x']+5, ov['y']+5); p.mouse.down(); p.mouse.move(ov['x']+ov['width']*0.9, ov['y']+ov['height']*0.9, steps=6); p.mouse.up()
    p.click('text=Apply crop'); o['after_crop']=p.evaluate('[document.querySelector(".editor-img").width,document.querySelector(".editor-img").height]')
    p.click('.editor-undo'); o['after_undo']=p.evaluate('[document.querySelector(".editor-img").width,document.querySelector(".editor-img").height]')
    p.click('.editor-tab >> text=Adjust'); p.click('text=Touch up'); p.fill('#pe-b','30'); p.dispatch_event('#pe-b','input'); p.wait_for_timeout(200)
    p.click('.editor-tab >> text=Rotate'); o['after_rotate']=p.evaluate('[document.querySelector(".editor-img").width,document.querySelector(".editor-img").height]')
    p.click('.editor-tab >> text=Rotate'); p.click('.editor-tab >> text=Rotate'); p.click('.editor-tab >> text=Rotate')
    p.screenshot(path=OUT+'/editor-adjust.png')
    p.click('.editor-top .btn.primary'); p.wait_for_selector('.lock-edit-note:not(:empty)')
    o['edited']={'note':p.inner_text('.lock-edit-note'),'line':p.inner_text('.view-lock .lead')}
    # measure detail in the pixelated half vs the untouched corner
    o['detail']=p.evaluate('''async()=>{const i=document.querySelector('.lock-thumb');await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const g=c.getContext('2d');g.drawImage(i,0,0);
      const v=(x,y,w,h)=>{const d=g.getImageData(x,y,w,h).data;let s=0,ss=0,n=0;for(let k=0;k<d.length;k+=4){const l=d[k];s+=l;ss+=l*l;n++}const m=s/n;return Math.round(Math.sqrt(ss/n-m*m))};
      return {hidden:v(100,150,120,120), untouched:v(680,20,100,60), size:[c.width,c.height]}}''')
    p.screenshot(path=OUT+'/lock-edited.png')
    # Contact editor: defaults, + picker, generated picture, short link default
    p.goto(BASE+'#contact'); p.wait_for_selector('#contactview')
    o['default_rows']=p.evaluate('[...document.querySelectorAll(".contact-edit-label span:last-child")].map(e=>e.textContent)')
    p.screenshot(path=OUT+'/contact-default.png', full_page=True); check(p,'contact-390')
    p.click('.contact-plus'); p.wait_for_selector('.svc-grid'); p.wait_for_timeout(400); p.screenshot(path=OUT+'/picker-390.png'); check(p,'picker-390')
    o['picker_count']=p.evaluate('document.querySelectorAll(".svc-pick").length')
    p.keyboard.press('ArrowRight'); p.click('.svc-pick >> text=Telegram')
    o['focus_after_add']=p.evaluate('document.activeElement.placeholder')
    p.fill('#contact-name','Alex Rivera'); p.fill('.contact-edit-row:nth-child(1) input','@AlexRivera'); p.fill('.contact-edit-row:nth-child(2) input','alex@example.org'); p.fill('.contact-edit-row:nth-child(3) input','@AlexRivera')
    p.click('.contact-photo-edit'); p.click('.action-item >> text=Generate'); p.wait_for_selector('.contact-photo-edit img')
    p.click('.contact-photo-edit'); p.click('.action-item >> text=Another'); p.wait_for_timeout(200)
    p.screenshot(path=OUT+'/contact-avatar.png')
    p.click('.contact-form-actions .btn.primary'); p.wait_for_selector('text=Ready to encrypt')
    o['short_link_default_follows_server']=p.evaluate('''async()=>{const s=await (await fetch('/settings.json')).json(); const on=!!s.short_links;
      const c=document.querySelector("#lock-short"); return on ? !!(c&&c.checked) : !(c&&c.checked)}''')   # checked by default when the server offers short links
    p.get_by_role('button', name='Lock it').last.click(); p.wait_for_selector('.share-link-row .field', timeout=30000)
    o['owner_links']=p.evaluate('[...document.querySelectorAll(".share-links .field-label")].map(e=>e.textContent)')
    o['owner_qr']=p.evaluate('!!document.querySelector(".share-qr svg")')
    link=p.eval_on_selector('.share-link-row .field','e=>e.dataset.link||e.value')
    r=b.new_context(viewport={'width':390,'height':844}).new_page(); watch(r,'contact-recipient')
    r.goto(link); r.get_by_role('button', name='Open Locker').click(); r.wait_for_selector('.contact-card'); r.wait_for_timeout(300)
    o['recipient_share_folded']=r.evaluate('!(document.querySelector(".share-details")||{}).open')   # sharing a card on is one tap away
    r.screenshot(path=OUT+'/contact-recipient.png', full_page=True)
    o['csp']+=p.evaluate('window.__csp||[]')+r.evaluate('window.__csp||[]')
    b.close()
    # Ultrasonic beacon in the room
    b=launch(pw,OUT+'/beacon.wav')
    p=b.new_context(viewport={'width':390,'height':844}, permissions=['camera','microphone']).new_page(); watch(p,'beacon')
    p.goto(BASE); p.click('#hometoolsbtn'); p.wait_for_selector('#takevoice:visible'); (p.is_visible('#takevoice') or p.click('#hometoolsbtn')); p.click('#takevoice')
    p.wait_for_selector('.rec-guard.is-alert', timeout=15000)
    o['beacon']={'text':p.inner_text('.rec-guard'),'live':p.evaluate('document.querySelector(".camera-overlay").classList.contains("is-live")'),
      'use_visible':p.is_visible('text=Use recording'),'preview':p.is_visible('.rec-preview'),'role':p.get_attribute('.rec-guard','role')}
    p.screenshot(path=OUT+'/beacon-tripped.png')
    # Video with the beacon: trips before recording too
    p.get_by_role('button', name='Cancel').click(); (p.is_visible('#takevideo') or p.click('#hometoolsbtn')); p.click('#takevideo'); p.wait_for_selector('.rec-guard.is-alert', timeout=15000)
    o['beacon_video']=p.inner_text('.rec-guard')[:60]
    b.close()
json.dump(o, open(OUT+'/result.json','w'), indent=1, ensure_ascii=False)
print(json.dumps(o, indent=1, ensure_ascii=False))
