# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# The app against the PrivacySafe brand guide (press kit, brand.json 3.2.0) and Apple's
# Human Interface Guidelines, in both themes: brand palette values, Stack Sans actually
# loaded and no proprietary fonts named, pill buttons kept, and Increase Contrast
# (prefers-contrast: more) honored with no accessibility violations.
import json, os
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
AXE = open(os.environ['AXE']).read() if os.environ.get('AXE') else None
BRAND = {
    'dark':  {'--bg': '#1A1916', '--surface': '#262624', '--surface-2': '#2A2926', '--line-strong': '#4A4A45', '--text': '#FAF9F5', '--muted': '#C2C0B6', '--quiet': '#C2C0BA', '--orange': '#FB521F', '--orange-text': '#FD9C7F', '--fill-orange': '#FB521F', '--on-orange': '#150601'},
    'light': {'--bg': '#FAF9F5', '--surface': '#FFFFFF', '--surface-2': '#F1EFE8', '--text': '#1A1916', '--muted': '#55534C', '--quiet': '#6B6962', '--orange': '#297AAE', '--orange-text': '#1F5F88', '--fill-orange': '#297AAE', '--on-orange': '#FFFFFF', '--focus': '#1F5F88'},
    # Dark: the PrivacySafe flame; --quiet and --orange-text reach 7:1 on every text surface.
    # Light (owner decision D70, the PrivacySafe light palette): blue #297AAE and turquoise #267B8D for marks and fills,
    # blue dark #1F5F88 for small text (6.5:1), primary buttons on the blue-to-turquoise gradient with white text (4.68:1 or better).
}
PROPRIETARY = ['helvetica', 'arial', 'segoe ui"', 'sf pro', 'san francisco', '-apple-system', 'blinkmacsystemfont']
o = {'errors': []}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    for scheme in ['light', 'dark']:
        p = b.new_page(viewport={'width': 390, 'height': 844}, color_scheme=scheme, has_touch=True, is_mobile=True)
        if scheme == 'light': p.add_init_script("try{localStorage.setItem('locker-theme','light')}catch(e){}")   # Locker is dark unless Light is chosen
        p.on('pageerror', lambda e: o['errors'].append(str(e)[:120]))
        p.goto(BASE); p.wait_for_selector('#hometiles'); p.wait_for_timeout(400)
        got = p.evaluate("(names) => Object.fromEntries(names.map(n => [n, getComputedStyle(document.documentElement).getPropertyValue(n).trim().toUpperCase()]))", list(BRAND[scheme]))
        o[scheme + '_brand_palette'] = all(got[k] == v.upper() for k, v in BRAND[scheme].items())
        if not o[scheme + '_brand_palette']: o[scheme + '_palette_detail'] = {k: got[k] for k in got if got[k] != BRAND[scheme][k].upper()}
        fam = p.evaluate("getComputedStyle(document.body).fontFamily").lower()
        o[scheme + '_stack_sans_first'] = fam.startswith('"stack sans text"')
        o[scheme + '_stack_sans_loaded'] = p.evaluate("document.fonts.ready.then(() => document.fonts.check('16px \"Stack Sans Text\"'))")
        o[scheme + '_no_proprietary_fonts'] = not any(x in fam for x in PROPRIETARY)
        radii = p.evaluate("[...document.querySelectorAll('.btn, .capture-btn, .icon-btn')].filter(e=>e.offsetParent).map(e=>{const s=getComputedStyle(e);return parseFloat(s.borderTopLeftRadius)>=e.offsetHeight/2-1})")
        o[scheme + '_pill_buttons'] = len(radii) > 0 and all(radii)
        # A primary button as a <button> and as a link styled as a button (links have their own light-theme color rule).
        btn = p.evaluate("(() => { const out = []; for (const tag of ['button', 'a']) { const e = document.createElement(tag); e.className = 'btn primary'; e.textContent = 'Test'; if (tag === 'a') e.href = '#'; document.body.appendChild(e); const s = getComputedStyle(e); out.push([s.backgroundImage, s.color]); e.remove(); } return out; })()")
        # Light: the blue-to-turquoise gradient with white text. Dark: the flame with dark text.
        want = {'light': [['rgb(41, 122, 174)', 'rgb(38, 123, 141)'], 'rgb(255, 255, 255)'], 'dark': [None, 'rgb(21, 6, 1)']}[scheme]
        o[scheme + '_primary_button_colors'] = all((want[0] is None or all(c in b[0] for c in want[0])) and b[1] == want[1] for b in btn)
        if not o[scheme + '_primary_button_colors']: o[scheme + '_primary_button_detail'] = btn
        before = p.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--muted').trim()")
        p.emulate_media(color_scheme=scheme, contrast='more'); p.wait_for_timeout(200)
        after = p.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--muted').trim()")
        o[scheme + '_increase_contrast_strengthens_text'] = before != after
        if AXE:
            p.evaluate(AXE)
            v = p.evaluate("async()=>(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v=>v.id)")
            o[scheme + '_increase_contrast_axe_clean'] = v == []
            if v: o[scheme + '_axe'] = v
        p.close()
    b.close()
print(json.dumps(o, indent=1))
