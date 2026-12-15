#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Static guard against automatic third-party asset loads. Navigation links are allowed.
Dynamic requests and runtime behavior still require browser/network verification.
"""
from html.parser import HTMLParser
from pathlib import Path
import os
import re
import sys

REMOTE = re.compile(r'^\s*(?:[a-z][a-z0-9+.-]*:)?//', re.I)
CSS = re.compile(r'''(?:url\(\s*|@import\s+)["']?\s*((?:https?:)?//[^\s"')]+)''', re.I)
JS = re.compile(r'''(?:\bimport\s*\(\s*|\bfrom\s+|\bimport\s+|\bimportScripts\(\s*|\bfetch\(\s*)["']((?:https?:)?//[^"']+)''')
ASSET_RELS = {'stylesheet', 'icon', 'apple-touch-icon', 'mask-icon', 'preload', 'prefetch', 'modulepreload', 'preconnect', 'dns-prefetch', 'manifest'}

class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.bad = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        keys = ['src', 'poster', 'background', 'data'] if tag in {'script','img','iframe','audio','video','source','embed','object','track','input','image','body'} else []
        if tag in {'image','use'}: keys += ['href','xlink:href']
        if tag == 'link' and ASSET_RELS.intersection((a.get('rel') or '').lower().split()): keys += ['href']
        for key in keys:
            value = a.get(key) or ''
            if REMOTE.match(value): self.bad.append((self.getpos()[0], tag+' '+key))
        if tag in {'img','source'} and re.search(r'(?:^|,\s*)(?:https?:)?//', a.get('srcset') or '', re.I): self.bad.append((self.getpos()[0], tag+' srcset'))
        if CSS.search(a.get('style') or ''): self.bad.append((self.getpos()[0], 'inline style'))
    handle_startendtag = handle_starttag

def scan(text, suffix):
    found=[]
    if suffix in ('.html','.svg'):
        p=Page(); p.feed(text); found+=p.bad
    if suffix in ('.css','.html','.svg'):
        found += [(text.count('\n',0,m.start())+1,'remote CSS reference') for m in CSS.finditer(text)]
    if suffix in ('.js','.mjs','.html'):
        found += [(text.count('\n',0,m.start())+1,'remote script or literal fetch') for m in JS.finditer(text)]
    return found

# Positive and negative controls. Do not flag deliberately activated hyperlinks.
assert scan('<script src="//example.invalid/a.js"></script>', '.html')
assert scan('<link rel="preconnect" href="https://example.invalid">', '.html')
assert scan('body{background:url(https://example.invalid/a.png)}', '.css')
assert scan('import("https://example.invalid/a.js")', '.js')
assert not scan('<a href="https://example.invalid">Read</a><link rel="canonical" href="https://example.invalid">', '.html')
root=Path(__file__).resolve().parents[1]
ext=Path(os.environ.get('LOCKER_EXTENSION_DIR',str(root.parent/'privacysafe-locker-extension')))
paths=[root/'client',root/'docs-site',ext]
count=0;bad=[]
for directory in paths:
    if not directory.exists(): continue
    for p in directory.rglob('*'):
        if not p.is_file() or p.suffix.lower() not in {'.html','.svg','.css','.js','.mjs'} or 'node_modules' in p.parts or 'tests' in p.parts or p.name.endswith(('.test.js','.test.mjs')): continue
        text=p.read_text(encoding='utf-8',errors='replace');count+=1
        for line,kind in scan(text,p.suffix.lower()):bad.append(f'{p.relative_to(directory)}:{line} {kind}')
print(f'Checked {count} files; {len(bad)} automatic remote reference(s).')
for row in bad: print(row)
sys.exit(bool(bad))
