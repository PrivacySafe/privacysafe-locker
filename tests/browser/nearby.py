# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
# Real browser WebRTC and full UI; the test harness substitutes camera reads by
# copying emitted non-URL QR strings in memory. No physical camera is tested.
import json, os, time
from playwright.sync_api import sync_playwright
BASE=os.environ.get('BASE','http://127.0.0.1:8090/'); EXE=os.environ.get('CHROMIUM') or None
AXE=open(os.environ['AXE']).read() if os.environ.get('AXE') else None
out={'errors':[],'axe':{},'axe_executed':bool(AXE)}; requests=[]; secret='Nearby optical pairing test. '*400

def wait_js(page, expr, timeout=30000):
    # Polls from the test, not with eval inside the page: Locker's Content Security Policy forbids eval,
    # and the test must run under the same policy as the app.
    import time
    end = time.time() + timeout / 1000
    while time.time() < end:
        try:
            if page.evaluate('() => !!(' + expr + ')'): return
        except Exception: pass
        page.wait_for_timeout(200)
    raise TimeoutError('condition not met: ' + expr[:80])

def axe(p,name):
    if not AXE:return
    if not p.evaluate('!!window.axe'):p.evaluate(AXE)
    out['axe'][name]=p.evaluate("async () => (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v=>v.id)")

def prepare(browser):
    ctx=browser.new_context(permissions=['camera'],accept_downloads=True,viewport={'width':390,'height':844})
    p=ctx.new_page(); p.on('pageerror',lambda e:out['errors'].append(str(e)[:160]));p.on('request',lambda q:requests.append((q.url,q.post_data or '')))
    p.add_init_script("window.__incoming=[]; window.BarcodeDetector=class {async detect(){return window.__incoming.splice(0).map(rawValue=>({rawValue}))}}")
    p.goto(BASE+'#local');p.wait_for_selector('#lt-nearby-beta');p.check('#lt-nearby-beta')
    p.evaluate("""()=>{window.__frames=[];const draw=window.lockerQRCodeSVG;window.lockerQRCodeSVG=(v,o)=>{if(v.startsWith('PSNB2:')&&!window.__frames.includes(v))window.__frames.push(v);return draw(v,o)}}""")
    return p

def relay(a,b):
    wait_js(a,"window.__frames.length && window.__frames.length === Number(window.__frames[0].split(':')[3].split('/')[1])",45000)
    frames=a.evaluate('window.__frames'); b.evaluate('x=>window.__incoming.push(...x)',frames)
    return frames

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=EXE,args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--disable-features=WebRtcHideLocalIpsWithMdns'])
    s=prepare(b); r=prepare(b)
    s.click('.lt-choose .btn.primary')
    s.locator('#lt-file').set_input_files([{'name':'first.txt','mimeType':'text/plain','buffer':b'first'},{'name':'second.txt','mimeType':'text/plain','buffer':b'second'},{'name':'third.txt','mimeType':'text/plain','buffer':b'third'}])
    rows=s.locator('.lt-queue-preview li')
    rows.nth(1).locator('[data-action=nbMoveUp]').focus();s.keyboard.press('Enter')
    out['keyboard_reorder']=rows.nth(0).inner_text().startswith('second.txt')
    out['focus_preserved']=s.evaluate("document.activeElement.matches('.lt-queue-controls button:not(:disabled)')")
    rows.nth(1).locator('[data-action=nbRemove]').click()
    out['remove_file']=rows.count()==2 and not any('first.txt' in x for x in rows.all_inner_texts())
    axe(s,'queue editor')
    while rows.count():rows.first.locator('[data-action=nbRemove]').click()
    out['empty_queue_focus']=s.evaluate("document.activeElement.id==='lt-file'")
    s.fill('#lt-text',secret);s.click('.lt-body .btn.primary')
    s.wait_for_selector('.lt-pair');s.locator('.lt-pair button').first.click();axe(s,'offer codes')
    r.click('.lt-choose .btn.ghost');r.locator('.lt-pair button').first.click();offer=relay(s,r)
    wait_js(r,"document.querySelector('.lt-pair button[aria-pressed]') !== null",45000);r.locator('.lt-pair button').first.click()
    s.locator('.lt-pair button').last.click();s.locator('.lt-pair button').first.click();answer=relay(r,s)
    r.locator('.lt-pair button').last.click();s.wait_for_selector('.lt-verify',timeout=45000);r.wait_for_selector('.lt-verify',timeout=45000)
    out['sas_match']=s.inner_text('.lt-sas')==r.inner_text('.lt-sas') and len(s.inner_text('.lt-sas').split())==8
    out['no_offer_before_confirmation']=not r.get_by_text('Accept',exact=True).count()
    r.click('.lt-verify');out['no_offer_after_one_confirmation']=not r.get_by_text('Accept',exact=True).count();s.click('.lt-verify')
    r.get_by_text('Accept',exact=True).wait_for(timeout=45000);axe(r,'file offer');r.get_by_text('Accept',exact=True).click();r.wait_for_selector('.lt-body a[download]',timeout=45000)
    with r.expect_download() as d:r.locator('.lt-body a[download]').first.click()
    out['file_exact']=open(d.value.path(),'rb').read()==secret.encode()
    out['no_signaling_requests']=not any('/api/nearby' in u or 'PSNB2:' in (u+body) or 'a=fingerprint' in body or 'a=candidate' in body or secret in body for u,body in requests)
    out['non_url_frames']=all(x.startswith('PSNB2:') for x in offer+answer)
    b.close()
print(json.dumps(out,indent=1))
