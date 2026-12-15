#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""End-to-end test of the translation review tools, on temporary copies (the real files are untouched).

Makes a workbook with tools/make-translation-review.py, fills it like a reviewer would, then checks
tools/apply-translation-review.py: valid suggestions are applied (docs, interface, plugin catalog with
its .mo rebuilt); rows changed since the workbook was made, missing placeholders, em dashes and text
used in several places are refused; rows marked OK are ignored; a dry run changes nothing.

  python3 tools/test-translation-review.py --plugin ../privacysafe-locker-wordpress

Needs openpyxl; prints SKIP and exits 0 without it.
"""
import argparse, hashlib, importlib.util, json, os, re, shutil, subprocess, sys, tempfile
try:
    from openpyxl import load_workbook
except ImportError:
    print('SKIP translation review tools (openpyxl not installed)'); sys.exit(0)
ap = argparse.ArgumentParser(); ap.add_argument('--plugin', required=True); a = ap.parse_args()
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fails = []
def check(ok, what): print(('ok   ' if ok else 'FAIL ') + what); (None if ok else fails.append(what))
tmp = tempfile.mkdtemp(prefix='psl-review-')
try:
    ign = shutil.ignore_patterns('node_modules', 'dist', '.git')
    repo = shutil.copytree(REPO, os.path.join(tmp, 'locker'), ignore=ign); plug = shutil.copytree(os.path.abspath(a.plugin), os.path.join(tmp, 'plugin'), ignore=ign)
    tools = os.path.join(repo, 'tools'); book = os.path.join(tmp, 'review.xlsx'); done = os.path.join(tmp, 'reviewed.xlsx')
    subprocess.run([sys.executable, os.path.join(tools, 'make-translation-review.py'), '--repo', repo, '--plugin', plug, '--out', book], check=True, capture_output=True)
    js = os.path.join(repo, 'client', 'js', 'i18n-strings.js'); src = open(js, encoding='utf-8').read()
    ui = json.loads(subprocess.run(['node', '-e', "process.stdout.write(JSON.stringify(require('./i18n-strings.js').strings))"], cwd=os.path.dirname(js), capture_output=True, text=True, check=True).stdout)
    wb = load_workbook(book); want = {}
    def mark(sheet, pred, new, outcome, status='Needs change'):
        for r in wb[sheet].iter_rows(min_row=2):
            if pred(r): r[6].value = status; r[7].value = new(r[5].value) if callable(new) else new; want[r[0].value] = outcome; return r
        raise SystemExit('no row for ' + outcome)
    es, fr, de, ru, ja = 'Spanish (es)', 'French (fr)', 'German (de)', 'Russian (ru)', 'Japanese (ja)'
    mark(es, lambda r: r[2].value == 'access.md, description', lambda t: t.rstrip('.') + ', revisado.', 'applied')
    mark(es, lambda r: str(r[2].value).startswith('access.md, part 1 '), lambda t: t + ' Frase añadida en la revisión.', 'applied')
    stale = mark(es, lambda r: str(r[2].value).startswith('access.md, part 2 ') and len(str(r[5].value)) > 20, lambda t: t + ' Otra frase.', 'changed since')
    mark(fr, lambda r: r[1].value == 'Docs' and '{{ui:' in str(r[5].value), lambda t: re.sub(r'\{\{ui:[A-Za-z0-9_-]+\}\}', 'ce bouton', t, count=1), 'placeholders differ')
    uniq = [k for k in ui['de'] if src.count(json.dumps(ui['de'][k], ensure_ascii=False)) == 1 and '{' not in ui['de'][k] and len(ui['de'][k]) > 25]
    mark(de, lambda r: r[1].value == 'Interface' and r[2].value == uniq[0], lambda t: t.rstrip('.') + ' (geprüft).', 'applied')
    mark(de, lambda r: r[1].value == 'Interface' and r[2].value == uniq[1], lambda t: t + ' \u2014 jetzt', 'em or en dash')
    dup = [k for k in ui['ru'] if src.count(json.dumps(ui['ru'][k], ensure_ascii=False)) > 1 and '{' not in ui['ru'][k]]
    mark(ru, lambda r: r[1].value == 'Interface' and r[2].value == dup[0], lambda t: t + ' (проверено)', 'apply by hand')
    mark(es, lambda r: r[1].value == 'Interface' and r[2].value == 'expiresIn', lambda t: t.replace('{x}', 'pronto'), 'braces differ')
    jrow = mark(ja, lambda r: r[1].value == 'WordPress' and r[4].value == 'Not provisioned', lambda t: t + '（確認済み）', 'applied')
    jnew = jrow[7].value; check(jnew != jrow[5].value, 'the plugin suggestion differs from the current translation')
    mark(es, lambda r: r[1].value == 'Interface' and r[2].value == 'chooseFile', lambda t: t, 'same')
    ok_row = mark(es, lambda r: r[1].value == 'Interface' and r[2].value == 'agInviteBad', 'Sugerencia ignorada', 'ignored', status='OK')
    wb.save(done)
    page = os.path.join(repo, 'docs-site', 'pages', 'es', 'access.md'); s = open(page, encoding='utf-8').read()
    open(page, 'w', encoding='utf-8').write(s.replace(stale[5].value, stale[5].value.replace(' ', ' (editado) ', 1)))   # edited after the workbook was made
    watched = [page, js] + [os.path.join(plug, 'languages', 'privacysafe-locker-ja.' + e) for e in ('po', 'mo')]
    digest = lambda: [hashlib.sha256(open(f, 'rb').read()).hexdigest() for f in watched]
    run = lambda *extra: subprocess.run([sys.executable, os.path.join(tools, 'apply-translation-review.py'), done, '--repo', repo, '--plugin', plug, *extra], capture_output=True, text=True)
    before = digest(); dry = run(); check(digest() == before, 'a dry run changes no files')
    check(dry.returncode == 1, 'exit status 1 when some rows cannot be applied')
    for rid, outcome in want.items():
        line = [l for l in dry.stdout.split('\n') if (' ' + str(rid) + ' ') in l]
        if outcome == 'ignored': check(not line, rid + ': a row marked OK is ignored'); continue
        if outcome == 'same': check(bool(line) and line[0].strip().startswith('same'), rid + ': a suggestion equal to the translation is reported, not applied'); continue
        got = 'applied' if line and line[0].strip().startswith('ok') else (line[0] if line else 'missing')
        check(got == 'applied' if outcome == 'applied' else (outcome in got), '%s: %s' % (rid, outcome))
    out = run('--apply'); check('Applied: 4' in out.stdout, 'four rows applied')
    text = open(page, encoding='utf-8').read(); check('revisado.' in text and 'Frase añadida en la revisión.' in text, 'docs page updated')
    now = json.loads(subprocess.run(['node', '-e', "process.stdout.write(JSON.stringify(require('./i18n-strings.js').strings))"], cwd=os.path.dirname(js), capture_output=True, text=True, check=True).stdout)
    changed = [(l, k) for l in now for k in now[l] if now[l][k] != ui[l].get(k)]
    check(changed == [('de', uniq[0])], 'exactly one interface string changed, the right one')
    spec = importlib.util.spec_from_file_location('apply', os.path.join(tools, 'apply-translation-review.py')); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    check(m.read_mo(os.path.join(plug, 'languages', 'privacysafe-locker-ja.mo')).get('Not provisioned') == jnew, 'plugin .mo rebuilt with the new translation')
    for po in sorted(f for f in os.listdir(os.path.join(plug, 'languages')) if f.endswith('.po') and 'ja' not in f):   # unchanged catalogs rebuild byte for byte
        p = os.path.join(plug, 'languages', po); orig = open(p[:-3] + '.mo', 'rb').read(); m.compile_mo(p)
        if open(p[:-3] + '.mo', 'rb').read() != orig: check(False, 'compiler reproduces ' + po[:-3] + '.mo'); break
    else: check(True, 'the compiler reproduces every unchanged plugin catalog byte for byte')
finally:
    shutil.rmtree(tmp, ignore_errors=True)
print('translation review tools: ' + ('all checks passed' if not fails else '%d failed' % len(fails)))
sys.exit(1 if fails else 0)
