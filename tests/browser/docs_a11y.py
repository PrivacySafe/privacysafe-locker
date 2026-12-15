#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# The documentation site against WCAG 2.0/2.1/2.2: every English page, plus Arabic (right to
# left) and Japanese samples, served from docs-site/dist:
#   - axe-core A and AA rules: zero violations (AAA and best practices reported)
#   - 2.5.8: targets at least 24 px (inline links in sentences excepted); 1.4.10: no sideways
#     scrolling at 320 px; 1.4.12: no clipped text with the WCAG text-spacing override
#   - 2.4.7: every control reached by Tab shows a focus indicator
#   - 1.1.1 / 1.2.1 / 2.2.2: every figure and video has a text version; no video plays by itself
#   DOCS=http://127.0.0.1:8079/privacysafe-locker/ CHROMIUM=... AXE=... python3 tests/browser/docs_a11y.py
import json, os, re, urllib.request
from playwright.sync_api import sync_playwright
DOCS = os.environ.get('DOCS', 'http://127.0.0.1:8079/privacysafe-locker/'); EXE = os.environ.get('CHROMIUM') or None
AXE = open(os.environ['AXE']).read()
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'docs-site', 'pages', 'en')
pages = sorted(f[:-3] for f in os.listdir(ROOT) if f.endswith('.md'))
urls = [DOCS + ('' if p == 'index' else p + '.html') for p in pages] + [DOCS + 'ar/hide-or-reveal.html', DOCS + 'ar/security.html', DOCS + 'ja/making-a-locker.html']
JS = r"""async () => {
  const o = {};
  const aa = await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}, resultTypes: ['violations']});
  o.aa = aa.violations.map(v => v.id + ' x' + v.nodes.length + ' ' + v.nodes[0].target.join(' '));
  const aaa = await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2aaa','best-practice']}, resultTypes: ['violations']});
  o.aaa = aaa.violations.map(v => v.id + ' x' + v.nodes.length + ' ' + v.nodes[0].target.join(' '));
  const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const inline = e => e.tagName === 'A' && getComputedStyle(e).display === 'inline' && e.closest('p, li, td, figcaption, small, dd, blockquote');
  o.small = [...document.querySelectorAll('a[href], button, input, select, summary')].filter(vis).filter(e => !inline(e))
    .filter(e => { const r = e.getBoundingClientRect(); return r.width < 24 || r.height < 24; }).map(e => (e.textContent.trim().slice(0, 24) || e.tagName) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 6);
  o.figuresWithoutText = [...document.querySelectorAll('figure.figure, figure.video')].filter(f => !f.querySelector('details.media-text li')).length;
  o.autoplay = [...document.querySelectorAll('video')].some(v => v.autoplay || !v.paused);
  const st = document.createElement('style'); st.textContent = '* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p, li { margin-bottom: 2em !important; }';
  document.head.appendChild(st); await new Promise(r => setTimeout(r, 100));
  o.tsClipped = [...document.querySelectorAll('a, button, h1, h2, h3, p, li, span, summary')].filter(vis).filter(e => { const s = getComputedStyle(e); if (!/(hidden|clip)/.test(s.overflow + s.overflowX + s.overflowY)) return false; if (/rect\(0/.test(s.clip)) return false; return e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2; }).map(e => e.tagName + '.' + e.className).slice(0, 5);
  o.tsScroll = document.documentElement.scrollWidth > innerWidth + 1; st.remove();
  return o;
}"""
out, bad = {}, []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    for width in (1280, 320):
        c = b.new_context(viewport={'width': width, 'height': 900}, bypass_csp=True); p = c.new_page()
        for u in urls:
            p.goto(u); p.wait_for_load_state('load'); p.add_script_tag(content=AXE)
            key = re.sub(r'^.*privacysafe-locker/', '', u) or 'index'
            if width == 320:
                r = {'reflow320': p.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")}
            else:
                r = p.evaluate(JS); nofocus = []
                for _ in range(40):
                    p.keyboard.press('Tab')
                    f = p.evaluate("""() => { const e = document.activeElement; if (!e || e === document.body) return null; const has = x => { const c = getComputedStyle(x); return (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || (c.boxShadow && c.boxShadow !== 'none'); };
                      let ok = has(e); for (let a = e.parentElement, i = 0; !ok && a && i < 3; a = a.parentElement, i++) ok = a.matches(':focus-within') && has(a); return ok ? '' : (e.textContent.trim().slice(0, 30) || e.tagName); }""")
                    if f is None: break
                    if f: nofocus.append(f)
                r['noFocusRing'] = sorted(set(nofocus))[:5]
            out.setdefault(key, {}).update(r)
        c.close()
    b.close()
for k, r in out.items():
    probs = [x for x in [('aa', r.get('aa')), ('small', r.get('small')), ('tsClipped', r.get('tsClipped')), ('noFocusRing', r.get('noFocusRing'))] if x[1]]
    if r.get('tsScroll'): probs.append(('tsScroll', True))
    if r.get('reflow320') is False: probs.append(('reflow320', False))
    if r.get('figuresWithoutText'): probs.append(('figuresWithoutText', r['figuresWithoutText']))
    if r.get('autoplay'): probs.append(('autoplay', True))
    if probs: bad.append((k, probs))
aaa = sorted({x.split(' x')[0] for r in out.values() for x in r.get('aaa', [])})
print(json.dumps({'pages': len(out), 'problems': bad[:20], 'aaa_and_best_practice': aaa, 'all_checks_passed': not bad}, indent=1, ensure_ascii=False))
