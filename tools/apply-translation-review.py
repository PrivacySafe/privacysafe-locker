#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Apply a reviewed translation workbook (made by tools/make-translation-review.py).

Only rows marked "Needs change" that have a Suggested translation are considered. Each suggestion is
checked against the English: the same {{ui:...}} and {x} placeholders, links, `code` spans and %s markers, the
same heading level, table cells and list marker, and no em or en dashes. A row is applied only if its
current translation still matches the files (otherwise it changed since the workbook was made) and it
can be placed in exactly one spot; anything else is reported for a person to apply. Interface strings
are checked again after writing (the right key, and only it, changed). Plugin catalogs (.po) are
updated and their compiled .mo files rebuilt.

  python3 tools/apply-translation-review.py reviewed.xlsx --plugin ../privacysafe-locker-wordpress
  python3 tools/apply-translation-review.py reviewed.xlsx --plugin ../privacysafe-locker-wordpress --apply

Dry run by default. Exit status 1 if any row could not be applied. Afterwards run the docs check
(tools/test-docs-site.py), the client tests and the plugin tests. Needs openpyxl (a tool dependency).
"""
import argparse, json, os, re, struct, subprocess, sys
from array import array

POMAP = {'es': 'es_ES', 'fr': 'fr_FR', 'de': 'de_DE', 'pt': 'pt_BR', 'zh-CN': 'zh_CN', 'zh-HK': 'zh_HK', 'ja': 'ja', 'ar': 'ar',
         'he': 'he_IL', 'ru': 'ru_RU', 'hi': 'hi_IN', 'bn': 'bn_BD', 'tr': 'tr_TR', 'ko': 'ko_KR', 'vi': 'vi', 'sw': 'sw'}
DASHES = ('\u2014', '\u2013')

# ---------- checks ----------
def tokens(text):
    return {'placeholders': sorted(re.findall(r'\{\{ui:[A-Za-z0-9_-]+\}\}', text)),
            'links': sorted(re.findall(r'\]\(([^)\s]+)\)', text)),
            'code': sorted(re.findall(r'`[^`]+`', text)),
            'printf': sorted(re.findall(r'%(?:\d+\$)?[sd]', text)),
            'braces': sorted(re.findall(r'(?<!\{)\{[A-Za-z0-9_]+\}(?!\})', text))}
def shape(text):
    t = text.lstrip()
    head = re.match(r'^(#{1,6}) ', t)
    lst = re.match(r'^(- |\d+\. )', t)
    return {'heading': head.group(1) if head else '', 'cells': t.count('|') if t.startswith('|') else 0,
            'list': (lst.group(1)[0] if lst else ''), 'lines': len(text.strip().split('\n')) if t.startswith('|') else 0}
def problems(english, suggestion):
    out = []
    if not suggestion.strip(): out.append('empty suggestion')
    if any(d in suggestion for d in DASHES): out.append('contains an em or en dash')
    te, ts = tokens(english), tokens(suggestion)
    for k in te:
        if te[k] != ts[k]: out.append(k + ' differ from the English')
    se, ss = shape(english), shape(suggestion)
    for k in se:
        if se[k] != ss[k]: out.append({'heading': 'heading level differs', 'cells': 'table cells differ', 'list': 'list marker differs', 'lines': 'a table row must stay one line'}[k])
    return out

# ---------- plugin catalogs ----------
def po_unescape(s): return re.sub(r'\\(.)', lambda m: {'n': '\n', 't': '\t', '"': '"', '\\': '\\'}.get(m.group(1), '\\' + m.group(1)), s)
def po_escape(s): return s.replace('\\', '\\\\').replace('"', '\\"').replace('\n', '\\n').replace('\t', '\\t')
def po_entries(path):
    """[(msgid, msgstr, start_line, end_line)] with lines covering the msgstr block."""
    lines = open(path, encoding='utf-8').read().split('\n'); out = []; i = 0
    while i < len(lines):
        if re.match(r'^(msgctxt|msgid_plural) ', lines[i]): raise SystemExit('Plural or context entries are not supported: ' + path)
        m = re.match(r'^msgid "(.*)"$', lines[i])
        if not m: i += 1; continue
        mid = m.group(1); i += 1
        while i < len(lines) and re.match(r'^"(.*)"$', lines[i]): mid += lines[i][1:-1]; i += 1
        m = re.match(r'^msgstr "(.*)"$', lines[i]) if i < len(lines) else None
        if not m: continue
        start = i; mstr = m.group(1); i += 1
        while i < len(lines) and re.match(r'^"(.*)"$', lines[i]): mstr += lines[i][1:-1]; i += 1
        out.append((po_unescape(mid), po_unescape(mstr), start, i))
    return lines, out
def compile_mo(po_path):
    """Write the .mo next to the .po (GNU format, as Python's msgfmt.py writes it)."""
    _, entries = po_entries(po_path)
    pairs = sorted((k, v) for k, v, _, _ in entries if v or k == '')
    ids = strs = b''; offs = []
    for k, v in pairs:
        kb, vb = k.encode('utf-8'), v.encode('utf-8')
        offs.append((len(ids), len(kb), len(strs), len(vb))); ids += kb + b'\0'; strs += vb + b'\0'
    n = len(pairs); keystart = 7 * 4 + 16 * n; valuestart = keystart + len(ids); ko = []; vo = []
    for o1, l1, o2, l2 in offs: ko += [l1, o1 + keystart]; vo += [l2, o2 + valuestart]
    # The empty hash table is placed right after the tables, as msgfmt does: WordPress measures the tables from it.
    data = struct.pack('<Iiiiiii', 0x950412de, 0, n, 7 * 4, 7 * 4 + n * 8, 0, 7 * 4 + 16 * n) + array('i', ko).tobytes() + array('i', vo).tobytes() + ids + strs
    mo = po_path[:-3] + '.mo'; open(mo + '.tmp', 'wb').write(data); os.replace(mo + '.tmp', mo); return mo
def read_mo(path):
    d = open(path, 'rb').read(); magic, _, n, ko, vo = struct.unpack('<IiiII', d[:20]); out = {}
    for i in range(n):
        l1, o1 = struct.unpack('<ii', d[ko + 8 * i:ko + 8 * i + 8]); l2, o2 = struct.unpack('<ii', d[vo + 8 * i:vo + 8 * i + 8])
        out[d[o1:o1 + l1].decode('utf-8')] = d[o2:o2 + l2].decode('utf-8')
    return out

# ---------- workbook ----------
def reviewed_rows(path):
    from openpyxl import load_workbook
    wb = load_workbook(path, read_only=True, data_only=True)
    for sh in wb.worksheets:
        m = re.search(r'\(([A-Za-z]{2}(?:-[A-Z]{2})?)\)$', sh.title)
        if not m or m.group(1) not in POMAP: continue
        for r in sh.iter_rows(min_row=2, values_only=True):
            if not r or len(r) < 8: continue
            rid, area, where, _, en, tr, status, sug = (r + (None,) * 9)[:8]
            if status == 'Needs change' and sug and str(sug).strip():
                yield {'id': rid, 'lang': m.group(1), 'area': area, 'where': where, 'en': en or '', 'tr': tr or '', 'new': str(sug).strip('\n')}

def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('workbook'); ap.add_argument('--repo', default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ap.add_argument('--plugin', required=True); ap.add_argument('--apply', action='store_true', help='write the files (default: dry run)')
    a = ap.parse_args()
    js = os.path.join(a.repo, 'client', 'js', 'i18n-strings.js')
    load = lambda: json.loads(subprocess.run(['node', '-e', "delete require.cache[require.resolve('./i18n-strings.js')];process.stdout.write(JSON.stringify(require('./i18n-strings.js').strings))"], cwd=os.path.dirname(js), capture_output=True, text=True, check=True).stdout)
    ui = load(); applied = []; refused = []; unchanged = []; changed_po = set()
    for row in reviewed_rows(a.workbook):
        rid, lang, area, where, en, tr, new = row['id'], row['lang'], row['area'], str(row['where'] or ''), row['en'], row['tr'], row['new']
        if new == tr: unchanged.append((rid, where or area)); continue   # already the translation: nothing to do
        bad = problems(en, new)
        if bad: refused.append((rid, '; '.join(bad))); continue
        if area == 'Docs':
            m = re.match(r'^([a-z0-9-]+)\.md, (title|menu|description|part \d+ \(\w[\w ]*\))$', where)
            if not m: refused.append((rid, 'unrecognized docs location (apply by hand): ' + where)); continue
            f = os.path.join(a.repo, 'docs-site', 'pages', lang, m.group(1) + '.md'); text = open(f, encoding='utf-8').read()
            if m.group(2) in ('title', 'menu', 'description'):
                old = m.group(2) + ': ' + tr; hits = text.split('\n').count(old); repl = m.group(2) + ': ' + new
                if hits != 1: refused.append((rid, 'changed since the workbook was made (or found %d times): %s' % (hits, where))); continue
                text = '\n'.join(repl if l == old else l for l in text.split('\n'))
            else:
                n = text.count(tr)
                if n != 1: refused.append((rid, 'changed since the workbook was made (or found %d times): %s' % (n, where))); continue
                text = text.replace(tr, new)
            if a.apply: open(f, 'w', encoding='utf-8').write(text)
            applied.append((rid, where))
        elif area == 'Interface':
            if ui.get(lang, {}).get(where) != tr: refused.append((rid, 'changed since the workbook was made: ' + where)); continue
            src = open(js, encoding='utf-8').read(); q = json.dumps(tr, ensure_ascii=False); n = src.count(q)
            if n != 1: refused.append((rid, 'the same text is used %d times; apply by hand: %s' % (n, where))); continue
            if a.apply:
                open(js, 'w', encoding='utf-8').write(src.replace(q, json.dumps(new, ensure_ascii=False)))
                after = load()
                if after[lang].get(where) != new or sum(1 for k in after[lang] if after[lang][k] != ui[lang].get(k)) != 1:
                    open(js, 'w', encoding='utf-8').write(src); refused.append((rid, 'could not be placed safely; restored; apply by hand: ' + where)); continue
                ui = after
            applied.append((rid, where))
        elif area == 'WordPress':
            po = os.path.join(a.plugin, 'languages', 'privacysafe-locker-%s.po' % POMAP[lang]); lines, entries = po_entries(po)
            hit = [e for e in entries if e[0] == en]
            if len(hit) != 1 or hit[0][1] != tr: refused.append((rid, 'changed since the workbook was made: plugin text')); continue
            _, _, s, e = hit[0]; lines[s:e] = ['msgstr "' + po_escape(new) + '"']
            if a.apply: open(po, 'w', encoding='utf-8').write('\n'.join(lines)); changed_po.add(po)
            applied.append((rid, 'plugin text'))
        else:
            refused.append((rid, 'unknown area: %s' % area))
    for po in sorted(changed_po): compile_mo(po)
    mode = 'Applied' if a.apply else 'Would apply (dry run)'
    print('%s: %d' % (mode, len(applied)))
    for rid, where in applied: print('  ok   %s  %s' % (rid, where))
    if unchanged: print('Already the translation (nothing to do): %d' % len(unchanged))
    for rid, where in unchanged: print('  same %s  %s' % (rid, where))
    print('Not applied: %d' % len(refused))
    for rid, why in refused: print('  skip %s  %s' % (rid, why))
    if a.apply and applied: print('Next: run tools/test-docs-site.py, the client tests and the plugin tests.')
    return 1 if refused else 0

if __name__ == '__main__':
    sys.exit(main())
