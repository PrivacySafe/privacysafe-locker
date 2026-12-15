#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Builds the documentation into a temporary folder and checks it: every page has a title,
# description and heading; no em or en dashes; every internal link and anchor resolves;
# and every help link in the app and the extension points to a page (and anchor) that
# exists, so a help link can never go stale. Exits non-zero on any problem.
import glob, os, re, subprocess, sys, tempfile
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
out = os.path.join(tempfile.mkdtemp(), 'privacysafe-locker')
subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'build-docs-site.py'), out], check=True, stdout=subprocess.DEVNULL)
pages = {os.path.relpath(f, out): open(f, encoding='utf-8').read() for f in glob.glob(os.path.join(out, '*.html')) + glob.glob(os.path.join(out, '*', '*.html'))}
ids = {p: set(re.findall(r'\bid="([^"]+)"', s)) for p, s in pages.items()}
bad = []
for p, s in pages.items():
    if p == 'weblabels.html': continue
    if not re.search(r'<html lang="[a-zA-Z-]+" dir="(ltr|rtl)"', s): bad.append(p + ': no lang and dir')
    if not re.search(r'<title>[^<]+</title>', s): bad.append(p + ': no title')
    if not re.search(r'<meta name="description" content="[^"]{20,}"', s): bad.append(p + ': no description')
    if '<h1>' not in s: bad.append(p + ': no h1')
    if '\u2014' in s or '\u2013' in s: bad.append(p + ': em or en dash')
    if '{{ui:' in s: bad.append(p + ': unfilled app label placeholder')
    # Privacy: nothing is loaded from another site (outbound links are fine).
    for tag in re.findall(r'<(?:script|img|source|iframe|link)\b[^>]*>', s):
        if re.search(r'\b(?:src|srcset)="(?:https?:)?//', tag) or (tag.startswith('<link') and re.search(r'rel="(?:stylesheet|preload|icon|modulepreload|prefetch)"', tag) and re.search(r'href="(?:https?:)?//', tag)):
            bad.append(p + ': loads from another site: ' + tag[:80])
    if re.search(r'<script(?![^>]*\bsrc=)[^>]*>', s): bad.append(p + ': inline script (the docs run only external scripts)')
    for src in re.findall(r'<img[^>]+src="([^"]+)"', s):
        if src.startswith(('http', 'data:')): continue
        if not os.path.exists(os.path.normpath(os.path.join(out, os.path.dirname(p), src))): bad.append('%s: missing image %s' % (p, src))
    for img in re.findall(r'<img[^>]*>', s):
        if ' alt="' not in img: bad.append(p + ': image without alt text')
    for svg in re.findall(r'<svg[^>]*role="img"[^>]*>.*?</svg>', s, re.S):
        t = re.search(r'<title[^>]*>([^<]{20,})</title>', svg)
        if not t: bad.append(p + ': diagram without a description')
    for href in re.findall(r'href="([^"]+)"', s):
        if href.startswith(('http', 'mailto:', 'assets/', '../assets/')): continue
        page, _, anchor = href.partition('#')
        page = os.path.normpath(os.path.join(os.path.dirname(p), page)) if page else p
        if page not in pages: bad.append('%s: broken link %s' % (p, href))
        elif anchor and anchor not in ids[page]: bad.append('%s: missing anchor %s' % (p, href))
DOCS = 'https://privacysafe.app/docs/locker/'
# Help links in the app, and in the extension when its source is beside this repository
# (or at LOCKER_EXTENSION_DIR): every one must resolve to a page that exists.
EXT = os.environ.get('LOCKER_EXTENSION_DIR') or os.path.join(ROOT, '..', 'privacysafe-locker-extension')
sources = glob.glob(os.path.join(ROOT, 'client', 'js', '*.js')) + [os.path.join(ROOT, 'client', 'index.html')]
if os.path.exists(os.path.join(EXT, 'popup.html')): sources.append(os.path.join(EXT, 'popup.html'))
links = 0
for root_, _, fs_ in os.walk(out):
    for fn in fs_:
        if fn.endswith('.css'):
            css = open(os.path.join(root_, fn), encoding='utf-8').read()
            if re.search(r'@import|url\(\s*["\']?(?:https?:)?//', css): bad.append(fn + ': stylesheet loads from another site')
for f in sources:
    s = open(f, encoding='utf-8').read()
    targets = re.findall(re.escape(DOCS) + r'([A-Za-z0-9_.#-]*)', s) + re.findall(r"lockerHelpLink\('([^']*)'", s)
    for t in targets:
        links += 1
        page, _, anchor = t.partition('#')
        page = page or 'index.html'
        if page not in pages: bad.append('%s: help link to missing page %s' % (os.path.relpath(f, ROOT), t))
        elif anchor and anchor not in ids[page]: bad.append('%s: help link to missing anchor %s' % (os.path.relpath(f, ROOT), t))
if links < 6: bad.append('expected at least 6 help links, found %d' % links)
if bad:
    print('Docs check FAILED (%d problems):' % len(bad)); [print('  ' + b) for b in bad[:25]]; sys.exit(1)
print('Docs check passed: %d pages in 17 languages, %d help links' % (len(pages), links))
