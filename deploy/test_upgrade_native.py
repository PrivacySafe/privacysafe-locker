#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""upgrade-native.sh: plan-only by default, finds split installs, refuses what it must."""
import os, subprocess, tempfile, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
S = str(ROOT / 'deploy' / 'upgrade-native.sh')
def run(*a, env=None):
    return subprocess.run(['sh', S, *a], capture_output=True, text=True, env={**os.environ, **(env or {})})
with tempfile.TemporaryDirectory() as t:
    p = pathlib.Path(t) / 'opt' / 'privacysafe-locker'
    r = run(env={'PREFIX': str(p)}); assert r.returncode == 2 and 'no installation' in r.stderr, r
    (p / 'server').mkdir(parents=True); (p / 'server' / 'server.js').write_text('')
    (p / 'server' / 'package.json').write_text('{\n  "name": "x",\n  "version": "0.3.0",\n}\n')
    r = run(env={'PREFIX': str(p)}); assert r.returncode == 0 and 'PLAN ONLY' in r.stdout and 'from 0.3.0 to ' in r.stdout and 'privacysafe-locker.service' not in r.stdout, r
    assert 'stop privacysafe-locker ' in r.stdout, r.stdout
    (p / 'roles').mkdir()
    r = run(env={'PREFIX': str(p)}); assert 'privacysafe-locker-upload privacysafe-locker-issuer' in r.stdout and 'put the old code back' in r.stdout and 'token library' in r.stdout, r.stdout
    assert not (pathlib.Path(t) / 'opt' / 'privacysafe-locker.previous').exists()
    if os.geteuid() != 0:
        r = run('--apply', env={'PREFIX': str(p)}); assert r.returncode == 2 and 'needs root' in r.stderr, r
    else:
        (pathlib.Path(t) / 'opt' / 'privacysafe-locker.previous').mkdir()
        r = run('--apply', env={'PREFIX': str(p), 'NODE': '/opt/node26/bin/node' if os.path.exists('/opt/node26/bin/node') else '/usr/bin/node'})
        assert r.returncode == 2 and ('previous exists' in r.stderr or 'runtime not found' in r.stderr), r
src = S and open(S).read()
assert 'ready || rollback' in src and 'exit 3' in src and 'step mv' in src, 'rollback on failed checks and swap steps'
assert 'Upgraded $PREFIX' in src.split('ready || rollback')[1], 'success is announced only after the checks'
print('upgrade-native: all checks passed (the failure paths are exercised on a test install, not here)')
