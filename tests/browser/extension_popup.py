# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# The browser extension loaded into Chromium: its popup in Japanese, Arabic (right to
# left) and English, axe on each, no page errors, and no email sign-in left.
import json, os, tempfile
from playwright.sync_api import sync_playwright
EXT = os.environ.get('LOCKER_EXTENSION_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'privacysafe-locker-extension')   # the extension repository (sibling or LOCKER_EXTENSION_DIR)
AXE=open(os.environ['AXE']).read() if os.environ.get('AXE') else None
out={}
with sync_playwright() as pw:
    for lang in ['ja','ar','en']:
        ctx=pw.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get('CHROMIUM') or None, channel=None if os.environ.get('CHROMIUM') else 'chromium', headless=True, locale=lang,
            args=['--disable-extensions-except='+EXT,'--load-extension='+EXT,'--lang='+lang], viewport={'width':380,'height':700})
        sw=ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker',timeout=15000)
        eid=sw.url.split('/')[2]
        p=ctx.new_page(); errs=[]; p.on('pageerror',lambda e: errs.append(str(e)[:120]))
        p.goto('chrome-extension://%s/popup.html'%eid); p.wait_for_timeout(800)
        ax=[]
        if AXE:
            p.evaluate(AXE)
            ax=p.evaluate("async()=>(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v=>v.id+': '+v.nodes[0].target.join(' '))")
        expect={'ja':'Locker に接続','ar':'اتصل بـ Locker الخاص بك','en':'Connect to your Locker'}[lang]
        out[lang]={'translated':p.inner_text('#connection h2')==expect,'rtl_right':(p.evaluate('document.documentElement.dir')=='rtl')==(lang=='ar'),'no_email_signin':p.locator('input[type=email]').count()==0,'lang':p.evaluate('document.documentElement.lang'),'dir':p.evaluate('document.documentElement.dir'),
          'connect':p.inner_text('#connection h2'),'help':p.inner_text('#connection p')[:50],'footer':p.inner_text('footer')[:60],
          'access_title':p.evaluate("document.querySelector('#identity h2').textContent"),'email_field':p.locator('input[type=email]').count(),'axe':ax,'errors':errs}
        ctx.close()
flat={'errors':[e for v in out.values() for e in v['errors']],'axe':{l:v['axe'] for l,v in out.items()}}
for l,v in out.items():
    for k in ('translated','rtl_right','no_email_signin'): flat[l+'_'+k]=v[k]
print(json.dumps(flat,indent=1,ensure_ascii=False))
