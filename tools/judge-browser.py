# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Reads a browser suite's JSON result (stdin) and exits 1 if anything failed: page errors,
# any check that is false, accessibility violations, offsite requests, CSP violations,
# disk leaks, cookies, keyboard or layout problems. The suites report findings rather
# than exiting non-zero, so release-checks.sh pipes them through this.
import json, sys
INFO_ONLY = {'share_text_has_pass', 'downloads', 'files'}   # 'downloads' lists file names; the suite asserts on them separately   # recorded for information, not a failure either way
LISTS = {'errors', 'offsite', 'csp', 'disk_leaks', 'cookies', 'hostile_dialogs', 'problems', 'layout'}
try:
    o = json.loads(sys.stdin.read())
except Exception as e:
    print('no JSON result:', e); sys.exit(1)
bad = []
for k, v in o.items():
    if k in INFO_ONLY: continue
    if v is False: bad.append(k)
    elif k in LISTS and v: bad.append(k + ': ' + json.dumps(v)[:200])
    elif isinstance(v, dict) and v and all(isinstance(x, (list, dict)) for x in v.values()):
        # axe results per screen, or per-screen layout findings (lists, or dicts of lists)
        for screen, found in v.items():
            items = found if isinstance(found, list) else [y for x in found.values() if isinstance(x, list) for y in x]
            if items: bad.append(k + ' / ' + str(screen) + ': ' + json.dumps(items)[:200])
if bad:
    print('FAILED:'); [print('  ' + b) for b in bad]; sys.exit(1)
print('all checks passed')
