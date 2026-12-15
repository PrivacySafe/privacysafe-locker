#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Judge tests/browser/wcag_full.py output: fail on any WCAG A/AA violation, target under 24 px,
text-spacing clipping or sideways scrolling, missing or obscured focus, or too few screens reached
(a broken path must not look like a pass). AAA findings are listed but do not fail the release."""
import json, sys
raw = sys.stdin.read(); r = json.loads(raw[raw.find('{'):])
bad, aaa = [], set()
for name, v in r.items():
    if 'error' in v: continue
    for x in v['aa']: bad.append('%s: %s' % (name, x['id']))
    if v['small24']: bad.append('%s: target under 24 px %s' % (name, v['small24'][:2]))
    if v['tsScroll'] or v['tsClipped']: bad.append('%s: text spacing %s' % (name, v['tsClipped'][:2] or 'scrolls sideways'))
    for f in v['focus']: bad.append('%s: %s' % (name, f))
    for x in v['aaa']: aaa.add(x['id'])
audited = sum(1 for v in r.values() if 'error' not in v)
if audited < 30: bad.append('only %d screens audited' % audited)
print('%d screens audited; AAA and best-practice notes: %s' % (audited, ', '.join(sorted(aaa)) or 'none'))
if bad: print('FAILED:\n  ' + '\n  '.join(bad[:30])); sys.exit(1)
print('all checks passed')
