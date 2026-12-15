#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Check the project's writing and code rules in the public text people read.

  - no em or en dashes (use commas, colons, periods or plain hyphens)
  - US English (canceled, license, color, center, labeled...)
  - "GNU/Linux" for the operating system ("Linux" only for the kernel)
  - "pause", never "lockout", for access that waits after wrong guesses
  - licenses are "or later", never "-only"
  - semantic <strong> and <em> in page templates, never <b> or <i>

English text only (other languages have their own spelling), and not in history (changelogs and
dated reviews), official license texts, third-party notices or deliberately hostile test data.

  python3 tools/test-style-rules.py [--also ../privacysafe-locker-wordpress ../privacysafe-locker-extension]
"""
import argparse, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP = re.compile(r'(^|/)(node_modules|LICENSES|vendor|dist|\.git)(/|$)|\.min\.js$|/docs-site/pages/(?!en/)|/_locales/(?!en/)'
                  r'|(^|/)(CHANGELOG\.md|THIRD_PARTY_SOFTWARE\.md|REVIEW_\d{4}-\d{2}-\d{2}\.md|robots\.txt|ai-agent-names\.json)$'
                  r'|/privacy-pass-lab/runtime-dependencies\.json$|\.test\.(js|mjs)$|(^|/)tests/|/i18n/(chrome|diagrams)\.json$|wordlist|\.po$|/js/strings\.js$|/i18n-strings\.js$|/test-style-rules\.py$')
TEXT = ('.md', '.html', '.php', '.js', '.mjs', '.py', '.sh', '.8', '.txt', '.conf', '.toml', '.json')
DASH = re.compile('[\u2013\u2014]')
UK = re.compile(r'\b(cancelled|cancelling|licence[ds]?|colour\w*|behaviour\w*|organis(e|ed|es|ing|ation)\w*|favour\w*|centre[ds]?|honour\w*|catalogue[ds]?'
                r'|analyse[ds]?|realise[ds]?|recognis\w*|utilis\w*|minimis\w*|maximis\w*|prioritis\w*|authoris\w*|customis\w*|initialis\w*|normalis\w*'
                r'|summaris\w*|labelled|labelling|travelled|modelled|grey)\b', re.I)
LINUX = re.compile(r'(?<!GNU/)\bLinux\b(?! kernel)(?! Foundation)')   # the Linux Foundation is an organization's name, not the OS
LOCKOUT = re.compile(r'\block[- ]?outs?\b', re.I)
ONLY = re.compile(r'\b(A?GPL|LGPL)-\d\.\d-only\b|\bversion 3 only\b', re.I)
BI = re.compile(r'</?(b|i)>')

def files(base):
    for d, dirs, fs in os.walk(base):
        dirs[:] = [x for x in dirs if not SKIP.search(os.path.join(d, x) + '/')]
        for f in fs:
            p = os.path.join(d, f)
            if p.endswith(TEXT) and not SKIP.search(p): yield p

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--also', nargs='*', default=[]); a = ap.parse_args()
    bad = []
    for base in [ROOT] + a.also:
        for p in files(base):
            try: text = open(p, encoding='utf-8').read()
            except (UnicodeDecodeError, OSError): continue
            rel = os.path.relpath(p, os.path.dirname(base))
            for n, line in enumerate(text.split('\n'), 1):
                for name, rx, scope in (('em or en dash', DASH, True), ('UK spelling', UK, True), ('"Linux" for the OS (say GNU/Linux)', LINUX, True),
                                        ('"lockout" (say pause)', LOCKOUT, True), ('"-only" license (say "or later")', ONLY, True),
                                        ('<b> or <i> (use <strong> or <em>)', BI, p.endswith(('.html', '.php')))):
                    m = scope and rx.search(line)
                    if m: bad.append('%s:%d %s: %s' % (rel, n, name, line.strip()[:100]))
    # English interface text
    try:
        en = json.loads(subprocess.run(['node', '-e', "process.stdout.write(JSON.stringify(require('./i18n-strings.js').strings.en))"],
                                       cwd=os.path.join(ROOT, 'client', 'js'), capture_output=True, text=True, check=True).stdout)
        for k, v in en.items():
            for name, rx in (('em or en dash', DASH), ('UK spelling', UK), ('"Linux" for the OS', LINUX), ('"lockout"', LOCKOUT)):
                if rx.search(v): bad.append('interface text %s %s: %s' % (k, name, v[:100]))
    except (OSError, subprocess.CalledProcessError, ValueError) as e:
        bad.append('could not read the interface text: %s' % e)
    for b in bad: print(b)
    print('style rules: ' + ('all checks passed' if not bad else '%d problems' % len(bad)))
    return 1 if bad else 0

if __name__ == '__main__':
    sys.exit(main())
