#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""privacysafe-locker-admin configure: change the service plans of an installed Locker without
reinstalling. Uses the installer's own editor, rules and recommended defaults (service_plans.py).

  sudo privacysafe-locker-admin configure             the interactive editor
  sudo privacysafe-locker-admin configure --show      configured and running plans, side by side
  sudo privacysafe-locker-admin configure --file F    apply the "service_plans" (and "ddos") of a JSON file
  sudo privacysafe-locker-admin configure --defaults  apply PrivacySafe's recommended plans
  add --yes to apply without the final question (automation)

Applying: every service configuration (one on TEST; the authorization and storage services on
PRODUCTION) gets the same plans, written atomically; the services restart; the change counts only
when the running server reports the new plans. If anything fails, the previous configuration is
put back and the services restart with it. Existing Lockers keep their expiry; access grants keep
their tier and any custom limits (they follow their tier's new allowances unless they have their own).
Nothing about this is logged."""
import argparse, json, os, subprocess, sys, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import service_plans as SP

def die(msg, code=1):
    print('ERROR: ' + msg, file=sys.stderr); sys.exit(code)

def configs(app):
    split = [os.path.join(app, 'roles', r, 'server.conf') for r in ('issuer', 'upload')]
    if all(os.path.isfile(p) for p in split): return split, ['privacysafe-locker-issuer', 'privacysafe-locker-upload'], split[1]
    one = os.path.join(app, 'server', 'server.conf')
    if not os.path.isfile(one): die('No Locker configuration under ' + app)
    return [one], ['privacysafe-locker'], one

def running(conf):
    listen = str((conf.get('http') or {}).get('listen') or '127.0.0.1:8080')
    host, _, port = listen.rpartition(':'); host = host or '127.0.0.1'
    req = urllib.request.Request('http://%s:%s/settings.json' % (host, port), headers={'Host': (conf.get('public_origin') or 'https://localhost').split('//', 1)[-1]})
    with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=5) as r: return json.load(r)

def expected_names(sp, deployment):
    """What the public settings should list, as server/service-plans.js publicView does."""
    out = []
    for i in SP.IDS:
        p = sp['plans'][i]
        if p['availability'] == 'disabled': continue
        if deployment == 'test' and i != 'free' and not sp['paid_plans_announcement'] and p['availability'] == 'coming_soon': continue
        if deployment != 'test' and i == 'free': continue
        out.append(p['name'])
    return out

def write_atomic(path, doc):
    st = os.stat(path); tmp = path + '.configure.tmp'
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8') as f: json.dump(doc, f, indent=1); f.write('\n'); f.flush(); os.fsync(f.fileno())
    os.chown(tmp, st.st_uid, st.st_gid); os.chmod(tmp, st.st_mode & 0o7777)
    os.replace(tmp, path)
    d = os.open(os.path.dirname(path), os.O_RDONLY)
    try: os.fsync(d)
    finally: os.close(d)

def main():
    ap = argparse.ArgumentParser(prog='privacysafe-locker-admin configure')
    ap.add_argument('--app', default='/opt/privacysafe-locker'); ap.add_argument('--node', default='node')
    g = ap.add_mutually_exclusive_group(); g.add_argument('--show', action='store_true'); g.add_argument('--file'); g.add_argument('--defaults', action='store_true')
    ap.add_argument('--yes', action='store_true')
    a = ap.parse_args()
    files, units, primary = configs(a.app)
    docs = [json.load(open(p, encoding='utf-8')) for p in files]
    conf = json.load(open(primary, encoding='utf-8'))
    deployment = 'production' if conf.get('deployment') == 'production' or (conf.get('access') or {}).get('enabled') else 'test'
    mailing = ((conf.get('mailing_list') or {}).get('url') or '') if (conf.get('mailing_list') or {}).get('enabled') else ''
    current = conf.get('service_plans') or SP.recommended(deployment)
    if a.show:
        print('CONFIGURED\n'); [print(l) for l in SP.table(current, deployment, mailing)]
        try:
            s = running(conf); names = [p['name'] for p in ((s.get('plans') or {}).get('plans') or [])]
            ok = names == expected_names(current, deployment)
            print('\nRUNNING\n\nPlans offered by the running server: %s\n%s' % (', '.join(names) or 'none', 'Matches the configuration.' if ok else 'DIFFERS from the configuration: restart the service, or run configure again.'))
        except Exception as e: print('\nRUNNING\n\nThe running server could not be asked (%s).' % str(e)[:80])
        return 0
    if os.geteuid() != 0: die('Run as root (sudo privacysafe-locker-admin configure).')
    ddos = dict(conf.get('ddos') or {})
    if a.file:
        doc = json.load(open(a.file, encoding='utf-8')); new = doc.get('service_plans', doc)
        for k, v in (doc.get('ddos') or {}).items():
            if k in SP.GLOBAL_DEFAULTS: ddos[k] = v
    elif a.defaults:
        new = SP.recommended(deployment); new['paid_plans_announcement'] = bool(current.get('paid_plans_announcement'))
    else:
        new, ddos = SP.editor(current, deployment, ddos, mailing)
    try: SP.validate(new)
    except ValueError as e: die('Not applied: ' + str(e))
    for w in SP.warnings(new): print('WARNING: ' + w)
    print(); [print(l) for l in SP.table(new, deployment, mailing)]; print()
    up, dret, mret = SP.ceilings(new, deployment)
    plain_ceiling = conf.get('maximum_plaintext_file_size') or 0
    if plain_ceiling and up > plain_ceiling:
        print('NOTE: the largest upload of a plan (%s) is above this server\'s upload ceiling (%s); it stays at the ceiling until the web server and service limits are raised (run the installer with --max-size).' % (SP.fmt_size(up), SP.fmt_size(plain_ceiling)))
    if not a.yes:
        if not sys.stdin.isatty(): die('Add --yes to apply without a terminal.')
        if not SP.yesno('Apply these plans and restart the Locker service now?', True): print('Nothing was changed.'); return 0
    backups = [open(p, 'rb').read() for p in files]
    for p, d in zip(files, docs):
        d['service_plans'] = new
        lc = dict(d.get('lifecycle') or {}); lc['max_retention_seconds'] = mret; lc['retention_seconds'] = min(dret, mret); d['lifecycle'] = lc
        if 'ddos' in d or ddos: d['ddos'] = dict(d.get('ddos') or {}, **{k: v for k, v in ddos.items() if k in SP.GLOBAL_DEFAULTS})
        if (d.get('access') or {}).get('quota', {}).get('concurrent') is not None: d['access']['quota'].pop('concurrent')
    def restore(why):
        for p, b in zip(files, backups):
            tmp = p + '.configure.tmp'; st = os.stat(p)
            with open(tmp, 'wb') as f: f.write(b); f.flush(); os.fsync(f.fileno())
            os.chown(tmp, st.st_uid, st.st_gid); os.chmod(tmp, st.st_mode & 0o7777); os.replace(tmp, p)
        subprocess.run(['systemctl', 'restart'] + units, check=False)
        die('%s. The previous configuration was restored and the service restarted with it.' % why)
    # The server's own check first (the same code that runs at start).
    check = "const fs=require('fs');for(const f of process.argv.slice(2)){const c=JSON.parse(fs.readFileSync(f,'utf8'));require(process.argv[1]+'/server/service-plans.js').validate(c.service_plans);require(process.argv[1]+'/server/lifecycle.js').validate(c);require(process.argv[1]+'/server/traffic-guard.js').settings(c);}"
    for p, d in zip(files, docs): write_atomic(p, d)
    r = subprocess.run([a.node, '-e', check, a.app] + files, capture_output=True, text=True)
    if r.returncode != 0: restore('The server refused the configuration (%s)' % (r.stderr.strip().splitlines() or ['unknown'])[-1][:160])
    r = subprocess.run(['systemctl', 'restart'] + units, capture_output=True, text=True)
    if r.returncode != 0: restore('Restarting %s failed' % ', '.join(units))
    want = expected_names(new, deployment)
    for _ in range(30):
        try:
            names = [p['name'] for p in ((running(conf).get('plans') or {}).get('plans') or [])]
            if names == want: print('Applied: the running server offers %s.' % ', '.join(names)); return 0
        except Exception: pass
        time.sleep(2)
    restore('The running server did not report the new plans within a minute')

if __name__ == '__main__':
    sys.exit(main())
