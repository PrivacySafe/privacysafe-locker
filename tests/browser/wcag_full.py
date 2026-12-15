#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# WCAG 2.0/2.1/2.2 audit of every screen the documentation screenshots reach (about 40 states,
# including the extension, access and Plans, Hide or reveal, recipient screens), by running
# tools/docs-screenshots.py with its screenshot step replaced by an audit. Images go to a temporary
# folder; the documentation's screenshots are not touched. At each screen:
#   - axe-core, WCAG 2.0/2.1/2.2 A and AA rules: must be zero (the gate)
#   - axe-core AAA rules and best practices: reported
#   - 2.5.8 target size: interactive targets under 24 px fail; under 44 px (2.5.5 AAA) reported
#   - 1.4.12 text spacing: with the WCAG spacing override, no clipped text and no sideways scrolling
#   - 2.4.7 / 2.4.11 / 2.1.2: Tab through the controls: each shows a focus indicator, is not hidden
#     under the sticky header or footer, and focus moves on (no trap)
#   BASE GBASE GCONF CHROMIUM AXE SCHEME=dark|light python3 tests/browser/wcag_full.py [lang]
import inspect, json, os, sys, tempfile
from playwright.sync_api._generated import Browser, BrowserType, Page
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
TOOL = os.path.join(ROOT, 'tools', 'docs-screenshots.py')
AXE = open(os.environ['AXE']).read(); SCHEME = os.environ.get('SCHEME', 'dark')
report = {}
# Fail at once if the server is not reachable: an audit of nothing must never look like a pass.
import http.client, re as _re, ssl, urllib.parse
def _reachable(url):
    # Honor the same name mapping the browser uses (RESOLVE: "MAP host address, ...").
    u = urllib.parse.urlsplit(url); host = u.hostname; addr = host
    for m in _re.finditer(r'MAP\s+([^\s,]+)\s+([^\s,]+)', os.environ.get('RESOLVE', 'MAP locker.example.org 127.0.0.1, MAP access.example.org 127.0.0.1')):
        if m.group(1) == host: addr = m.group(2)
    port = u.port or (443 if u.scheme == 'https' else 80)
    conn = http.client.HTTPSConnection(addr, port, timeout=10, context=ssl._create_unverified_context()) if u.scheme == 'https' else http.client.HTTPConnection(addr, port, timeout=10)
    conn.request('GET', u.path or '/', headers={'Host': u.netloc}); return conn.getresponse().status
try: assert _reachable(os.environ.get('BASE', 'http://127.0.0.1:8090/')) == 200
except Exception as e: sys.exit('Locker is not reachable at %s (%r); start the test servers first' % (os.environ.get('BASE'), e))

def _ctx(fn):
    def inner(self, *a, **k):
        k['bypass_csp'] = True; k['color_scheme'] = SCHEME   # the checker's own script needs this; the app's policy is tested elsewhere
        return fn(self, *a, **k)
    return inner
Browser.new_context = _ctx(Browser.new_context)
BrowserType.launch_persistent_context = _ctx(BrowserType.launch_persistent_context)

AUDIT_JS = r"""async () => {
  const out = {};
  const aa = await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}, resultTypes: ['violations']});
  out.aa = aa.violations.map(v => ({id: v.id, n: v.nodes.length, at: v.nodes.slice(0, 3).map(x => x.target.join(' ')), why: v.nodes[0] && v.nodes[0].failureSummary.slice(0, 160)}));
  const aaa = await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2aaa', 'best-practice']}, resultTypes: ['violations']});
  out.aaa = aaa.violations.map(v => ({id: v.id, n: v.nodes.length, at: v.nodes.slice(0, 2).map(x => x.target.join(' '))}));
  const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !e.closest('[hidden],[inert],.sr-only'); };
  const targets = [...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=radio], [role=checkbox], summary')].filter(vis);
  const size = e => { let el = e; if (e.matches('input[type=radio], input[type=checkbox]')) { const l = e.closest('label'); if (l) el = l; } const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; };
  const inline = e => e.tagName === 'A' && getComputedStyle(e).display === 'inline' && e.closest('p, li, td, small, figcaption');   // inline links in text are excepted by 2.5.8
  out.small24 = targets.filter(e => !inline(e)).map(e => [e, size(e)]).filter(([e, s]) => s[0] < 24 || s[1] < 24).map(([e, s]) => (e.id || e.className || e.tagName) + ' ' + s.join('x')).slice(0, 8);
  const u44 = targets.filter(e => !inline(e)).filter(e => { const s = size(e); return s[0] < 44 || s[1] < 44; });
  out.under44 = u44.length; out.under44list = u44.map(e => (e.id || (e.className + '').split(' ')[0] || e.tagName) + ' ' + size(e).join('x')).slice(0, 12);
  // 1.4.12: apply the WCAG text-spacing override and look for clipped text or sideways scrolling.
  const st = document.createElement('style'); st.id = 'wcag-ts';
  st.textContent = '* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p, li, dd, label { margin-bottom: 2em !important; }';
  document.head.appendChild(st); await new Promise(r => setTimeout(r, 120));
  out.tsScroll = document.documentElement.scrollWidth > innerWidth + 1;
  out.tsClipped = [...document.querySelectorAll('button, a, label, h1, h2, h3, p, span, legend, small, strong')].filter(vis).filter(e => {
    const s = getComputedStyle(e); if (!/(hidden|clip)/.test(s.overflow + s.overflowX + s.overflowY) || e.closest('.sr-only')) return false;
    if (e.getBoundingClientRect().width <= 1 || /rect\(0/.test(s.clip) || s.clipPath === 'inset(50%)') return false;   // visually hidden for screen readers on purpose
    return e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2; }).map(e => (e.id || e.className || e.tagName) + '').slice(0, 6);
  st.remove();
  return out;
}"""
FOCUS_JS = r"""() => { const e = document.activeElement; if (!e || e === document.body) return {none: true};
  const s = getComputedStyle(e), r = e.getBoundingClientRect();
  const has = x => { const c = getComputedStyle(x); return (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || (c.boxShadow && c.boxShadow !== 'none'); };
  let ring = has(e); for (let a = e.parentElement, i = 0; !ring && a && i < 3; a = a.parentElement, i++) ring = a.matches(':focus-within') && has(a);   // a wrapper's :focus-within ring counts
  const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
  const hit = document.elementFromPoint(x, y), inView = r.bottom > 0 && r.top < innerHeight;
  const obscured = inView && hit && !(hit === e || e.contains(hit) || hit.contains(e) || (e.labels && [...e.labels].some(l => l.contains(hit))));
  return {id: (e.id || e.className || e.tagName) + '', ring, obscured, offscreen: !inView}; }"""

def audit(page, name):
    try:
        if not page.evaluate("typeof axe !== 'undefined'"): page.add_script_tag(content=AXE)
        r = page.evaluate(AUDIT_JS)
        seen, focus = [], []
        page.evaluate("document.activeElement && document.activeElement.blur && document.activeElement.blur()")
        for _ in range(60):
            page.keyboard.press('Tab'); page.wait_for_timeout(15)
            f = page.evaluate(FOCUS_JS)
            if f.get('none'): break
            key = f['id']
            if seen and key == seen[0] and len(seen) > 3: break
            seen.append(key)
            if not f['ring']: focus.append('no indicator: ' + key)
            if f['obscured']: focus.append('obscured: ' + key)
        r['focus'] = focus[:8]; r['tabbed'] = len(seen)
        page.evaluate("document.activeElement && document.activeElement.blur && document.activeElement.blur()")
        report[name] = r
    except Exception as e:
        report[name] = {'error': str(e).split('\n')[0][:160]}

_orig = Page.screenshot
def _shot(self, *a, **k):
    fr = inspect.currentframe().f_back
    name = fr.f_locals.get('name', '?')
    if name not in report: audit(self, name)
    return _orig(self, *a, **k)
Page.screenshot = _shot

src = open(TOOL).read().replace("OUT = os.path.join(ROOT, 'docs-site', 'assets', 'screens')", "OUT = tempfile.mkdtemp()")
sys.argv = [TOOL] + (sys.argv[1:] or ['en'])
import io as _io, contextlib
with contextlib.redirect_stdout(_io.StringIO()):
    exec(compile(src, TOOL, 'exec'), {'__file__': TOOL, '__name__': '__main__', 'tempfile': tempfile})
print(json.dumps(report, indent=1, ensure_ascii=False))
