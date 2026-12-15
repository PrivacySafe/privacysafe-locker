#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Split (access on) installs: coordinated restarts, no single-service user, cleanup as the upload role."""
import subprocess, sys, tempfile, pathlib, shutil
ROOT = pathlib.Path(__file__).resolve().parent.parent
with tempfile.TemporaryDirectory() as t:
    out = pathlib.Path(t) / 'gen'
    subprocess.run([sys.executable, '-I', str(ROOT / 'install.py'), '--non-interactive', '--mode', 'native', '--webserver', 'nginx', '--domain', 'locker.example.org',
                    '--access', 'yes', '--external-cleanup', '--support-email', 'support@example.org', '--output', str(out)], check=True, capture_output=True)
    issuer = (out / 'privacysafe-locker-issuer.service').read_text(); upload = (out / 'privacysafe-locker-upload.service').read_text()
    unit = issuer.split('[Service]')[0]
    assert 'PartOf=privacysafe-locker-upload.service' in unit and 'After=network.target privacysafe-locker-upload.service' in unit, unit
    assert 'PartOf=' not in upload and 'privacysafe-locker-issuer' not in upload.split('[Service]')[0], upload
    assert 'User=locker-issuer' in issuer and 'User=locker-upload' in upload
    if shutil.which('systemd-analyze'):
        for f in ('privacysafe-locker-issuer.service', 'privacysafe-locker-upload.service'):
            r = subprocess.run(['systemd-analyze', 'verify', '--man=no', str(out / f)], capture_output=True, text=True, env={'SYSTEMD_OFFLINE': '1', 'PATH': '/usr/bin:/bin'})
            bad = [l for l in (r.stderr + r.stdout).splitlines() if 'PartOf' in l or 'After' in l or 'Unknown' in l]
            assert not bad, bad
    import json
    up = json.loads((out / 'config' / 'upload.conf').read_text()); iss = json.loads((out / 'config' / 'issuer.conf').read_text())
    assert up.get('support_email') == 'support@example.org' and 'access' not in up and iss['access']['support_email'] == 'support@example.org', up
    cron = (out / 'locker-cleanup.cron').read_text()
    assert ' locker-upload cd ' in cron and '/roles/upload/server.conf' in cron and ' locker cd ' not in cron, cron
    plan = subprocess.run(['sh', str(ROOT / 'deploy' / 'apply-native.sh'), str(out)], capture_output=True, text=True).stdout
    assert 'user locker\n' not in plan and 'owner locker' not in plan and 'locker-issuer and locker-upload' in plan, plan
    src = (ROOT / 'deploy' / 'apply-native.sh').read_text()
    assert 'if [ "$SPLIT" != yes ] && ! id locker' in src
print('split units: all checks passed')
