#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Service plans for the installer and `privacysafe-locker-admin configure`: the recommended
defaults (server/service-plans-defaults.json, the same table the server reads), validation (the
same rules as server/service-plans.js; the server checks again when it starts), readable sizes
and durations, the review table, and the interactive editor.

  python3 deploy/service_plans.py edit FILE [--deployment test|production]   interactive editor
  python3 deploy/service_plans.py show FILE [--deployment test|production]   the review table
  python3 deploy/service_plans.py recommended test|production                  the defaults (JSON)

Input conventions: sizes like 25 MiB, 150 MB, 1 GiB (binary: 1 MB = 1,048,576 bytes, as the
interface shows them); durations like 12h, 24h, 3d, 14d; "unlimited" where allowed."""
import json, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
IDS = ['free', 'starter', 'plus', 'max', 'pro']
PAID = IDS[1:]
UNLIMITED = 'unlimited'
MiB, GiB, TiB, HOUR, DAY = 1048576, 1073741824, 1099511627776, 3600, 86400
MAX_VIEWS = 9999
LIMITS = {'uploads': (1, 100000), 'bytes': (MiB, 16 * TiB), 'period': (HOUR, 30 * DAY), 'max_upload': (MiB, 1920 * MiB),
          'retention': (HOUR, 90 * DAY), 'concurrent': (1, 16)}
NAME_RE = re.compile(r'^[^\W_][\w .&+\'()-]*$', re.UNICODE)

def defaults():
    with open(os.path.join(ROOT, 'server', 'service-plans-defaults.json'), encoding='utf-8') as f:
        return json.load(f)

def recommended(deployment):
    d = defaults(),
    d = d[0]; dep = 'production' if deployment == 'production' else 'test'
    plans = {i: dict(d['plans'][i], availability=d['availability'][dep][i]) for i in IDS}
    return {'paid_plans_announcement': False, 'plans': plans, 'free_abuse': dict(d['free_abuse'], exempt=[])}

# ---------- readable values ----------
def parse_size(text):
    s = str(text).strip().replace(',', '')
    m = re.fullmatch(r'(\d+(?:\.\d+)?)\s*(B|KB|KiB|MB|MiB|GB|GiB|TB|TiB)?', s, re.I)
    if not m: raise ValueError('a size like 25 MiB, 150 MB or 1 GiB')
    unit = (m.group(2) or 'MiB').lower().replace('i', '')
    scale = {'b': 1, 'kb': 1024, 'mb': MiB, 'gb': GiB, 'tb': TiB}[unit]
    v = float(m.group(1)) * scale
    if v != int(v): raise ValueError('a whole number of bytes')
    return int(v)

def parse_duration(text):
    s = str(text).strip().lower()
    m = re.fullmatch(r'(\d+)\s*(m|min|h|hours?|d|days?)', s)
    if not m: raise ValueError('a duration like 12h, 24h, 3d or 14d')
    n, u = int(m.group(1)), m.group(2)[0]
    return n * {'m': 60, 'h': HOUR, 'd': DAY}[u]

def fmt_size(b):
    for unit, scale in (('TiB', TiB), ('GiB', GiB), ('MiB', MiB), ('KiB', 1024)):
        if b >= scale:
            v = b / scale
            return ('%d %s' % (v, unit)) if v == int(v) else ('%.1f %s' % (v, unit))
    return '%d B' % b

def fmt_duration(sec):
    if sec % HOUR == 0 and sec <= 2 * DAY: return '%dh' % (sec // HOUR)
    if sec % DAY == 0: return '%dd' % (sec // DAY)
    if sec % HOUR == 0: return '%dh' % (sec // HOUR)
    return '%dm' % (sec // 60)

def human_duration(sec):
    if sec % HOUR == 0 and sec <= DAY: n = sec // HOUR; return '%d hour%s' % (n, '' if n == 1 else 's')
    if sec % DAY == 0: n = sec // DAY; return '%d day%s' % (n, '' if n == 1 else 's')
    if sec % HOUR == 0: n = sec // HOUR; return '%d hour%s' % (n, '' if n == 1 else 's')
    return '%d minutes' % (sec // 60)

def fmt_count(v): return 'Unlimited' if v == UNLIMITED else str(v)

# ---------- validation (the server's rules; nothing is silently fixed) ----------
PLAN_KEYS = sorted(list(json.load(open(os.path.join(ROOT, 'server', 'service-plans-defaults.json')))['plans']['free'].keys()) + ['availability'])

def _int(v, lo_hi, what):
    lo, hi = lo_hi
    if not isinstance(v, int) or isinstance(v, bool) or v < lo or v > hi: raise ValueError('%s must be %d to %d' % (what, lo, hi))
    return v

def safe_url(v, what):
    if v in ('', None): return ''
    if not isinstance(v, str) or len(v) > 2048 or not re.fullmatch(r'https://[A-Za-z0-9.-]+\.[A-Za-z]{2,63}(?::\d{1,5})?(?:/[^\s"\'<>`\\]*)?', v):
        raise ValueError('%s must be an https:// address' % what)
    return v

def validate_plan(p, pid):
    w = 'plan %s' % pid
    if not isinstance(p, dict) or sorted(p.keys()) != PLAN_KEYS: raise ValueError('%s needs exactly: %s' % (w, ', '.join(PLAN_KEYS)))
    name = p['name'].strip() if isinstance(p['name'], str) else ''
    if not name or len(name) > 40 or not NAME_RE.match(name) or re.search(r'[<>"`\\]', name): raise ValueError('%s: the name must be 1 to 40 letters, digits, spaces, . & + \' ( ) -' % w)
    if p['availability'] not in ('available', 'coming_soon', 'disabled'): raise ValueError('%s: availability must be available, coming_soon or disabled' % w)
    if p['uploads'] != UNLIMITED: _int(p['uploads'], LIMITS['uploads'], '%s: uploads (or unlimited)' % w)
    _int(p['upload_allowance_bytes'], LIMITS['bytes'], '%s: upload allowance (bytes)' % w)
    _int(p['allowance_period_seconds'], LIMITS['period'], '%s: allowance period (seconds)' % w)
    if p['allowance_period_seconds'] % 900: raise ValueError('%s: the allowance period must be whole quarter hours' % w)
    if p['upload_allowance_bytes'] * (p['allowance_period_seconds'] // 900) > 2 ** 53 - 1: raise ValueError('%s: the upload allowance is too large for its period' % w)
    _int(p['max_upload_bytes'], LIMITS['max_upload'], '%s: maximum upload (bytes)' % w)
    _int(p['max_retention_seconds'], LIMITS['retention'], '%s: maximum retention (seconds)' % w)
    _int(p['default_retention_seconds'], LIMITS['retention'], '%s: default retention (seconds)' % w)
    if p['default_retention_seconds'] > p['max_retention_seconds']: raise ValueError('%s: the default retention is longer than the maximum retention' % w)
    _int(p['concurrent_uploads'], LIMITS['concurrent'], '%s: concurrent uploads' % w)
    if not isinstance(p['unlimited_views'], bool): raise ValueError('%s: unlimited opens must be true or false' % w)
    _int(p['max_views'], (1, MAX_VIEWS), '%s: maximum opens' % w)
    if p['default_views'] == UNLIMITED:
        if not p['unlimited_views']: raise ValueError('%s: default opens is unlimited but unlimited opens are not allowed' % w)
    else:
        _int(p['default_views'], (1, MAX_VIEWS), '%s: default opens (or unlimited)' % w)
        if p['default_views'] > p['max_views']: raise ValueError('%s: default opens is above maximum opens' % w)
    safe_url(p['purchase_url'], '%s: purchase URL' % w)
    pr = p['price']
    if pr != '' and (not isinstance(pr, str) or len(pr) > 40 or pr.strip() != pr or re.search(r'[<>"`\\\x00-\x1f\x7f]', pr)): raise ValueError('%s: the price must be plain text, at most 40 characters' % w)
    return p

def validate(sp):
    if not isinstance(sp, dict) or set(sp) - {'paid_plans_announcement', 'plans', 'free_abuse'}: raise ValueError('service_plans has unknown settings')
    if not isinstance(sp.get('paid_plans_announcement'), bool): raise ValueError('paid_plans_announcement must be true or false')
    if not isinstance(sp.get('plans'), dict) or sorted(sp['plans']) != sorted(IDS): raise ValueError('service_plans needs exactly the plans: ' + ', '.join(IDS))
    for i in IDS: validate_plan(sp['plans'][i], i)
    names = [sp['plans'][i]['name'].strip().lower() for i in IDS]
    if len(set(names)) != len(names): raise ValueError('two plans have the same name')
    a, f = sp.get('free_abuse'), sp['plans']['free']
    if not isinstance(a, dict) or sorted(a) != ['block_seconds', 'bytes', 'exempt', 'period_seconds', 'uploads']: raise ValueError('free_abuse needs exactly: block_seconds, bytes, exempt, period_seconds, uploads')
    _int(a['uploads'], LIMITS['uploads'], 'free-service threshold (uploads)'); _int(a['period_seconds'], LIMITS['period'], 'free-service accounting period')
    _int(a['bytes'], LIMITS['bytes'], 'free-service threshold (bytes)'); _int(a['block_seconds'], (60, 7 * DAY), 'temporary upload restriction')
    if f['uploads'] != UNLIMITED and a['uploads'] < f['uploads']: raise ValueError('the free-service threshold (%d) must not be lower than the %s plan\'s uploads (%d)' % (a['uploads'], f['name'], f['uploads']))
    if a['bytes'] < f['upload_allowance_bytes']: raise ValueError('the free-service byte threshold must not be lower than the %s plan\'s upload allowance' % f['name'])
    if not isinstance(a['exempt'], list) or len(a['exempt']) > 256: raise ValueError('exempt must be a list of addresses or networks')
    import ipaddress
    for x in a['exempt']:
        try: ipaddress.ip_network(x, strict=True)
        except Exception: raise ValueError('invalid exempt address or network: %s' % str(x)[:60])
    return sp

def warnings(sp):
    w, P = [], sp['plans']
    for i in IDS:
        p = P[i]
        if p['availability'] == 'disabled': continue
        if p['upload_allowance_bytes'] < p['max_upload_bytes']: w.append('%s: the upload allowance is smaller than one largest upload.' % p['name'])
        if p['max_retention_seconds'] > 30 * DAY: w.append('%s: retention longer than 30 days keeps more data on the server; size the storage ceilings for it.' % p['name'])
        if p['concurrent_uploads'] > 4: w.append('%s: %d simultaneous uploads is high; check the service-wide upload limit.' % (p['name'], p['concurrent_uploads']))
        if p['max_upload_bytes'] > 500 * MiB: w.append('%s: uploads over 500 MB may fail on phones with little memory.' % p['name'])
    paid = [i for i in PAID if P[i]['availability'] != 'disabled']
    more = lambda x, y: y != UNLIMITED and (x == UNLIMITED or x > y)
    for a, b in zip(paid, paid[1:]):
        A, B = P[a], P[b]
        if A['upload_allowance_bytes'] > B['upload_allowance_bytes'] or more(A['uploads'], B['uploads']) or A['max_retention_seconds'] > B['max_retention_seconds']:
            w.append('%s offers less than %s in at least one allowance.' % (B['name'], A['name']))
    return w

def enforced(sp, deployment):
    """The plans this server enforces: Free on TEST, the available paid plans on PRODUCTION."""
    if deployment == 'test': return [sp['plans']['free']]
    out = [sp['plans'][i] for i in PAID if sp['plans'][i]['availability'] == 'available']
    return out or [sp['plans'][i] for i in PAID if sp['plans'][i]['availability'] != 'disabled'] or [sp['plans']['starter']]

def ceilings(sp, deployment):
    """Service-wide ceilings derived from the enforced plans: largest upload, default and longest retention."""
    e = enforced(sp, deployment)
    return max(p['max_upload_bytes'] for p in e), min(p['default_retention_seconds'] for p in e), max(p['max_retention_seconds'] for p in e)

def table(sp, deployment, mailing=''):
    """The review lines: one row per plan, then the announcement and the free-service fair use."""
    P = sp['plans']; out = ['SERVICE PLANS', '', '%-14s %-12s %-11s %-11s %-10s %s' % ('Name', 'Uploads/24h', 'Allowance', 'Max upload', 'Retention', 'Status')]
    for i in IDS:
        p = P[i]
        per = '' if p['allowance_period_seconds'] == DAY else '/' + fmt_duration(p['allowance_period_seconds'])
        status = {'available': 'Available', 'coming_soon': 'Coming soon', 'disabled': 'Disabled'}[p['availability']]
        if deployment == 'test' and i != 'free' and p['availability'] != 'disabled': status = 'Coming soon' if sp['paid_plans_announcement'] else 'Not shown'
        if deployment == 'production' and i == 'free': status = 'Not offered' if p['availability'] != 'disabled' else 'Disabled'
        out.append('%-14s %-12s %-11s %-11s %-10s %s' % (p['name'][:14], fmt_count(p['uploads']) + per, fmt_size(p['upload_allowance_bytes']), fmt_size(p['max_upload_bytes']), human_duration(p['max_retention_seconds']), status))
    out.append('')
    if deployment == 'test':
        out.append('Paid plans: ' + ('Coming soon (announced)' if sp['paid_plans_announcement'] else 'Not announced'))
        out.append('Mailing list: ' + ('Enabled' if mailing else 'Disabled'))
        a = sp['free_abuse']
        out += ['', 'FREE ABUSE PROTECTION', '', 'Secondary threshold: %d uploads or %s / %s' % (a['uploads'], fmt_size(a['bytes']), fmt_duration(a['period_seconds'])),
                'Upload restriction: %s (never extended; forgotten when it ends)' % fmt_duration(a['block_seconds'])]
    out.append('Default retention for every plan: ' + ', '.join(sorted({human_duration(P[i]['default_retention_seconds']) for i in IDS})))
    out.append('Most one person can keep stored here at once (allowance x longest retention): ' + ', '.join('%s %s' % (p['name'], fmt_size(stored_ceiling(p))) for p in enforced(sp, deployment)))
    return out

def stored_ceiling(p):
    """Worst case for one person: a full allowance every period, each Locker kept for the longest retention."""
    periods = -(-p['max_retention_seconds'] // p['allowance_period_seconds'])
    return p['upload_allowance_bytes'] * max(1, periods)

# ---------- the interactive editor (install.sh and privacysafe-locker-admin configure) ----------
def ask(label, current, parse, show=str):
    while True:
        try: raw = input('%s [%s]: ' % (label, show(current)))
        except EOFError: raise SystemExit('No answer (end of input)')
        raw = raw.strip()
        if not raw: return current
        try: return parse(raw)
        except ValueError as e: print('  Please give %s.' % e)

def yesno(label, default):
    while True:
        try: raw = input('%s [%s]: ' % (label, 'Y/n' if default else 'y/N')).strip().lower()
        except EOFError: raise SystemExit('No answer (end of input)')
        if not raw: return default
        if raw in ('y', 'yes'): return True
        if raw in ('n', 'no'): return False
        print('  Please answer y or n.')

def count_or_unlimited(raw, lo=1, hi=100000):
    if raw.lower() == UNLIMITED: return UNLIMITED
    if not raw.isdigit() or not lo <= int(raw) <= hi: raise ValueError('a whole number from %d to %d, or unlimited' % (lo, hi))
    return int(raw)

def whole(lo, hi):
    def f(raw):
        if not raw.isdigit() or not lo <= int(raw) <= hi: raise ValueError('a whole number from %d to %d' % (lo, hi))
        return int(raw)
    return f

def bounded(parse, lo, hi, what):
    def f(raw):
        v = parse(raw)
        if not lo <= v <= hi: raise ValueError('%s from %s to %s' % (what, (fmt_size if what == 'a size' else fmt_duration)(lo), (fmt_size if what == 'a size' else fmt_duration)(hi)))
        return v
    return f

def name_parse(raw):
    if not NAME_RE.match(raw) or len(raw) > 40 or re.search(r'[<>"`\\]', raw): raise ValueError('1 to 40 letters, digits, spaces and . & + \' ( ) -')
    return raw

def price_parse(raw):
    if raw.lower() == 'none': return ''
    if len(raw) > 40 or re.search(r'[<>"`\\\x00-\x1f\x7f]', raw): raise ValueError('plain text, at most 40 characters')
    return raw

def url_parse(raw):
    if raw.lower() in ('none', '-'): return ''
    return safe_url(raw, 'the purchase URL')

def edit_plan(sp, pid, deployment):
    p = dict(sp['plans'][pid])
    print('\nCustomize %s\n' % p['name'])
    p['name'] = ask('Plan name', p['name'], name_parse)
    if pid != 'free' or deployment == 'test':
        avail = {'1': 'available', '2': 'coming_soon', '3': 'disabled'}
        cur = {v: k for k, v in avail.items()}[p['availability']]
        print('Availability: 1 Available for new access, 2 Coming soon, 3 Disabled (existing grants stay valid)')
        p['availability'] = avail[ask('Availability', cur, lambda r: r if r in avail else (_ for _ in ()).throw(ValueError('1, 2 or 3')))]
    p['uploads'] = ask('Uploads per allowance period (or unlimited)', p['uploads'], count_or_unlimited)
    p['upload_allowance_bytes'] = ask('Upload allowance', p['upload_allowance_bytes'], bounded(parse_size, *LIMITS['bytes'], 'a size'), fmt_size)
    p['allowance_period_seconds'] = ask('Allowance period', p['allowance_period_seconds'], bounded(parse_duration, *LIMITS['period'], 'a duration'), fmt_duration)
    p['max_upload_bytes'] = ask('Maximum upload', p['max_upload_bytes'], bounded(parse_size, *LIMITS['max_upload'], 'a size'), fmt_size)
    p['default_retention_seconds'] = ask('Default retention', p['default_retention_seconds'], bounded(parse_duration, *LIMITS['retention'], 'a duration'), fmt_duration)
    p['max_retention_seconds'] = ask('Maximum retention', p['max_retention_seconds'], bounded(parse_duration, *LIMITS['retention'], 'a duration'), fmt_duration)
    p['concurrent_uploads'] = ask('Concurrent uploads', p['concurrent_uploads'], whole(*LIMITS['concurrent']))
    p['default_views'] = ask('Default opens (or unlimited)', p['default_views'], lambda r: count_or_unlimited(r, 1, MAX_VIEWS))
    p['max_views'] = ask('Maximum opens', p['max_views'], whole(1, MAX_VIEWS))
    p['unlimited_views'] = yesno('Allow unlimited opens?', p['unlimited_views'])
    if pid != 'free':
        p['purchase_url'] = ask('Purchase URL (optional; none to clear)', p['purchase_url'], url_parse, lambda v: v or '')
        p['price'] = ask('Price shown on the About page, such as $5 a month (optional; none to clear)', p['price'], price_parse, lambda v: v or '')
    try: validate_plan(p, pid)
    except ValueError as e: print('  Not saved: %s' % e); return
    if yesno('Save changes?', True):
        old_free = sp['plans']['free']['uploads']
        sp['plans'][pid] = p
        if pid == 'free' and p['uploads'] != UNLIMITED and old_free != p['uploads']:
            # Suggest a proportionate fair-use threshold; never override an explicit one silently.
            sug = p['uploads'] * 2
            if sp['free_abuse']['uploads'] < p['uploads'] or yesno('Set the free-service threshold to %d uploads (twice the plan)?' % sug, sp['free_abuse']['uploads'] < p['uploads']):
                sp['free_abuse']['uploads'] = max(sug, p['uploads'])
            if sp['free_abuse']['bytes'] < p['upload_allowance_bytes']: sp['free_abuse']['bytes'] = p['upload_allowance_bytes'] * 2

def edit_abuse(sp):
    a = dict(sp['free_abuse']); f = sp['plans']['free']
    print('\nFree-service abuse protection\n\nCounted per network address in memory only; restrictions are temporary and never extended.\n')
    print('Uploads per allowance period: %s (the %s plan; edit it there)' % (fmt_count(f['uploads']), f['name']))
    a['uploads'] = ask('Secondary upload threshold', a['uploads'], whole(f['uploads'] if f['uploads'] != UNLIMITED else 1, 100000))
    a['period_seconds'] = ask('Secondary accounting period', a['period_seconds'], bounded(parse_duration, *LIMITS['period'], 'a duration'), fmt_duration)
    a['bytes'] = ask('Secondary upload allowance', a['bytes'], bounded(parse_size, f['upload_allowance_bytes'], 16 * TiB, 'a size'), fmt_size)
    a['block_seconds'] = ask('Temporary upload restriction', a['block_seconds'], bounded(parse_duration, 60, 7 * DAY, 'a duration'), fmt_duration)
    sp['free_abuse'] = a

GLOBAL = [('max_active_uploads', 'Concurrent hosted uploads across the service', 1, 64),
          ('max_active_downloads', 'Concurrent downloads across the service', 1, 512),
          ('max_upload_starts_per_minute', 'New uploads per minute, service-wide', 1, 1000000),
          ('max_requests_per_second', 'Requests per second, service-wide', 1, 1000000),
          ('storage_warning_percent', 'Storage warning threshold (% used)', 1, 99),
          ('storage_elevated_percent', 'Elevated storage warning (% used)', 1, 99),
          ('storage_restrict_percent', 'Restrict new uploads at (% used)', 1, 99),
          ('storage_emergency_percent', 'Emergency storage protection at (% used)', 1, 99)]

def edit_global(ddos):
    print('\nGlobal service limits (they take precedence over every plan; capacity-test before raising them)\n')
    for k, label, lo, hi in GLOBAL: ddos[k] = ask(label, ddos.get(k, GLOBAL_DEFAULTS[k]), whole(lo, hi))
    if not ddos['storage_warning_percent'] <= ddos['storage_elevated_percent'] <= ddos['storage_restrict_percent'] <= ddos['storage_emergency_percent']:
        print('  The storage thresholds must rise in order (warning, elevated, restrict, emergency); kept as they were.')
        for k in ('storage_warning_percent', 'storage_elevated_percent', 'storage_restrict_percent', 'storage_emergency_percent'): ddos[k] = GLOBAL_DEFAULTS[k]

GLOBAL_DEFAULTS = {'max_active_uploads': 8, 'max_active_downloads': 32, 'max_upload_starts_per_minute': 240, 'max_requests_per_second': 1000,
                   'storage_warning_percent': 70, 'storage_elevated_percent': 80, 'storage_restrict_percent': 85, 'storage_emergency_percent': 90}

def editor(sp, deployment, ddos=None, mailing=''):
    """The customization menu. Returns the edited plans (and global limits); nothing is written here."""
    sp = json.loads(json.dumps(sp)); ddos = dict(ddos or {})
    rec = recommended(deployment)
    while True:
        P = sp['plans']
        print('\nCustomize service plans\n')
        for n, i in enumerate(IDS, 1): print('%d. %s' % (n, P[i]['name']))
        print('6. Free-service abuse protection\n7. Global service limits\n8. Review all plans\n9. Restore recommended defaults\n0. Save and continue\n')
        c = ask('Select', '0', lambda r: r if r in [str(x) for x in range(10)] else (_ for _ in ()).throw(ValueError('a number from 0 to 9')))
        if c in '12345':
            pid = IDS[int(c) - 1]
            print('\n%s: 1 Edit, 2 Restore its recommended values, 0 Back' % P[pid]['name'])
            d = ask('Select', '1', lambda r: r if r in ('0', '1', '2') else (_ for _ in ()).throw(ValueError('0, 1 or 2')))
            if d == '1': edit_plan(sp, pid, deployment)
            elif d == '2' and yesno('Restore %s to the recommended values (its name becomes %s)?' % (P[pid]['name'], rec['plans'][pid]['name']), False):
                P[pid] = dict(rec['plans'][pid])
        elif c == '6': edit_abuse(sp)
        elif c == '7': edit_global(ddos)
        elif c == '8':
            print(); [print(l) for l in table(sp, deployment, mailing)]
            for w in warnings(sp): print('WARNING: ' + w)
        elif c == '9':
            if yesno('Restore every plan and the free-service protection to the recommended defaults?', False):
                keep = sp['paid_plans_announcement']; sp = recommended(deployment); sp['paid_plans_announcement'] = keep
        else:
            try: validate(sp)
            except ValueError as e: print('  Can\'t save yet: %s' % e); continue
            for w in warnings(sp): print('WARNING: ' + w)
            return sp, ddos

def main(argv):
    import argparse
    ap = argparse.ArgumentParser(description='PrivacySafe Locker service plans')
    sub = ap.add_subparsers(dest='cmd', required=True)
    e = sub.add_parser('edit'); e.add_argument('file'); e.add_argument('--deployment', choices=['test', 'production'], default='test'); e.add_argument('--mailing', default='')
    s = sub.add_parser('show'); s.add_argument('file'); s.add_argument('--deployment', choices=['test', 'production'], default='test'); s.add_argument('--mailing', default=''); s.add_argument('--announce', action='store_true')
    r = sub.add_parser('recommended'); r.add_argument('deployment', choices=['test', 'production'])
    a = ap.parse_args(argv)
    if a.cmd == 'recommended': print(json.dumps(recommended(a.deployment), indent=1)); return 0
    try: doc = json.load(open(a.file, encoding='utf-8'))
    except FileNotFoundError: doc = {}
    sp = doc.get('service_plans') or recommended(a.deployment)
    if a.cmd == 'show':
        if a.deployment == 'test': sp['paid_plans_announcement'] = a.announce
        validate(sp); [print(l) for l in table(sp, a.deployment, a.mailing)]; [print('WARNING: ' + w) for w in warnings(sp)]; return 0
    sp, ddos = editor(sp, a.deployment, doc.get('ddos'), a.mailing)
    doc['service_plans'] = sp
    if ddos: doc['ddos'] = ddos
    tmp = a.file + '.tmp'
    with open(os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), 'w', encoding='utf-8') as f: json.dump(doc, f, indent=1)
    os.replace(tmp, a.file)
    return 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
