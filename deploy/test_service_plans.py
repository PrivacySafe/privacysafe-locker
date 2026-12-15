#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Service plans in the installer and in privacysafe-locker-admin configure: the recommended
defaults are the server's own (one table), the Python rules agree with the server's, the editor
renames, disables and resizes plans and asks again on malformed input, install.py writes the plans
and derives the service ceilings from them, the guided installer offers "Use recommended
defaults" or "Customize service plans" and shows the plans in the review, and configure applies a
change atomically to a running server, or puts the previous configuration back when it fails.
configure runs against a throwaway copy with a stand-in for systemctl that runs the real server."""
import json, os, shutil, signal, subprocess, sys, tempfile, time, unittest, urllib.request
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.path.insert(0, os.path.join(ROOT, 'deploy'))
import service_plans as SP
NODE = os.environ.get('LOCKER_NODE') or ('/opt/node26/bin/node' if os.path.exists('/opt/node26/bin/node') else shutil.which('node'))
def node_validate(sp):
    r = subprocess.run([NODE, '-e', "require(process.argv[1]).validate(JSON.parse(process.argv[2]))", os.path.join(ROOT, 'server', 'service-plans.js'), json.dumps(sp)], capture_output=True, text=True)
    return r.returncode == 0, r.stderr.strip()[-200:]

class Plans(unittest.TestCase):
    def test_one_table_of_defaults(self):
        for dep in ('test', 'production'):
            py = SP.recommended(dep)
            js = json.loads(subprocess.check_output([NODE, '-e', "process.stdout.write(JSON.stringify(require(process.argv[1]).recommended(process.argv[2])))", os.path.join(ROOT, 'server', 'service-plans.js'), dep]))
            self.assertEqual(py, js, dep)
        P = SP.recommended('test')['plans']
        self.assertEqual([P[i]['max_retention_seconds'] // 86400 for i in SP.IDS], [3, 7, 14, 21, 30])
        self.assertEqual({P[i]['default_retention_seconds'] for i in SP.IDS}, {86400})
        self.assertEqual([P[i]['uploads'] for i in SP.IDS], [6, 24, 64, 128, 'unlimited'])

    def test_python_and_server_rules_agree(self):
        base = SP.recommended('test')
        bad = [('pro', 'uploads', None), ('pro', 'uploads', 10 ** 9), ('plus', 'default_retention_seconds', 30 * 86400), ('starter', 'name', '<b>x</b>'),
               ('max', 'max_retention_seconds', 91 * 86400), ('free', 'concurrent_uploads', 0), ('pro', 'purchase_url', 'http://shop.example/pro'), ('plus', 'availability', 'soon')]
        for pid, k, v in bad:
            sp = json.loads(json.dumps(base)); sp['plans'][pid][k] = v
            with self.assertRaises(ValueError, msg=(pid, k, v)): SP.validate(sp)
            self.assertFalse(node_validate(sp)[0], (pid, k, v))
        sp = json.loads(json.dumps(base)); sp['plans']['starter']['name'] = 'Basic'; sp['plans']['max']['max_retention_seconds'] = 10 * 86400
        SP.validate(sp); self.assertTrue(node_validate(sp)[0], node_validate(sp)[1])
        for t, v in (('25 MiB', 25 * SP.MiB), ('150 MB', 150 * SP.MiB), ('1 GiB', SP.GiB), ('2.5 GB', int(2.5 * SP.GiB))): self.assertEqual(SP.parse_size(t), v)
        for t, v in (('12h', 43200), ('24h', 86400), ('3d', 259200), ('14d', 1209600)): self.assertEqual(SP.parse_duration(t), v)
        for t in ('lots', '3 weeks', '-1d'): self.assertRaises(ValueError, SP.parse_duration, t)

    def test_editor(self):
        d = tempfile.mkdtemp(); f = os.path.join(d, 'plans.json')
        try:
            # 2 Starter -> 1 Edit: rename to Basic; then a bad size (asked again), Enter for the rest, save.
            # 3 Plus -> 1 Edit: availability 3 (disabled), Enter for the rest, save.
            # 1 Free -> 1 Edit: 10 uploads; accept the suggested threshold of 20. 8 review, 0 save.
            B = ['']
            ans = (['2', '1', 'Basic', '', '', 'lots'] + B * 11 + ['y'] +       # Starter: availability, uploads, a bad allowance then Enter, 9 more, purchase URL
                   ['3', '1', '', '3'] + B * 12 + ['y'] +                       # Plus: disabled
                   ['1', '1', '', '', '10'] + B * 9 + ['y', 'y'] +              # Free: 10 uploads, accept the suggested threshold
                   ['8', '0'])
            r = subprocess.run([sys.executable, '-I', os.path.join(ROOT, 'deploy', 'service_plans.py'), 'edit', f, '--deployment', 'test'], input='\n'.join(ans) + '\n', capture_output=True, text=True, timeout=60)
            self.assertEqual(r.returncode, 0, r.stdout[-800:] + r.stderr[-400:])
            self.assertIn('Please give', r.stdout)
            self.assertIn('Customize service plans', r.stdout); self.assertIn('9. Restore recommended defaults', r.stdout)
            sp = json.load(open(f))['service_plans']
            self.assertEqual(sp['plans']['starter']['name'], 'Basic'); self.assertEqual(sp['plans']['plus']['availability'], 'disabled')
            self.assertEqual(sp['plans']['free']['uploads'], 10); self.assertEqual(sp['free_abuse']['uploads'], 20)
            self.assertTrue(node_validate(sp)[0])
            self.assertEqual(oct(os.stat(f).st_mode & 0o777), '0o600')
        finally: shutil.rmtree(d, ignore_errors=True)

    def test_install_py_writes_plans_and_ceilings(self):
        d = tempfile.mkdtemp()
        try:
            sp = SP.recommended('production'); sp['plans']['pro']['name'] = 'Business'; sp['plans']['plus']['availability'] = 'disabled'
            json.dump({'service_plans': sp, 'ddos': {'max_active_uploads': 6}}, open(os.path.join(d, 'p.json'), 'w'))
            r = subprocess.run([sys.executable, '-I', os.path.join(ROOT, 'install.py'), '--non-interactive', '--mode', 'native', '--webserver', 'nginx', '--domain', 'locker.example.org', '--deployment', 'production',
                                '--service-plans', os.path.join(d, 'p.json'), '--output', os.path.join(d, 'g')], capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, r.stderr[-600:])
            for role in ('upload.conf', 'issuer.conf'):
                c = json.load(open(os.path.join(d, 'g', 'config', role)))
                self.assertEqual(c['service_plans']['plans']['pro']['name'], 'Business', role)
            c = json.load(open(os.path.join(d, 'g', 'config', 'upload.conf')))
            self.assertEqual(c['lifecycle']['max_retention_seconds'], 30 * 86400); self.assertEqual(c['lifecycle']['retention_seconds'], 86400)
            self.assertEqual(c['ddos']['max_active_uploads'], 6); self.assertNotIn('concurrent', (c.get('access') or {}).get('quota') or {})
            plan = open(os.path.join(d, 'g', 'INSTALL-PLAN.md')).read()
            self.assertIn('Business', plan); self.assertIn('SERVICE PLANS', plan)
            # TEST: the Free plan sets the upload size and retention.
            r = subprocess.run([sys.executable, '-I', os.path.join(ROOT, 'install.py'), '--non-interactive', '--mode', 'native', '--webserver', 'nginx', '--domain', 'locker.example.org', '--deployment', 'test',
                                '--paid-plans-announcement', 'yes', '--output', os.path.join(d, 't')], capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, r.stderr[-600:])
            c = json.load(open(os.path.join(d, 't', 'config', 'server.conf')))
            self.assertEqual((c['maximum_plaintext_file_size'], c['lifecycle']['max_retention_seconds']), (25 * SP.MiB, 3 * 86400))
            self.assertTrue(c['service_plans']['paid_plans_announcement'])
        finally: shutil.rmtree(d, ignore_errors=True)

    def test_guided_installer_step(self):
        sh = os.path.join(ROOT, 'install.sh')
        def run(answers, *args):
            r = subprocess.run(['script', '-qec', ' '.join(['sh', sh, '--plan'] + list(args)), '/dev/null'], input=answers, capture_output=True, text=True, timeout=300)
            return r.stdout.replace('\r', '')
        # TEST, a signup page, announce: yes; Service plans: 2 Customize -> 2 Starter, 1 Edit, rename Basic, Enter x14, save; 0 save. Then the rest by Enter.
        edit = '2\n1\nBasic\n' + '\n' * 15 + 'y\n0\n'
        out = run('\nhttps://example.org/updates/\n\n2\n' + edit + 'locker.example.test\n\n\n\nadmin@example.test\n\n\n\n\n\n\n\n\n\n3\n')
        for line in ('STEP 2 OF 9: Service plans', '1. Use recommended defaults', '2. Customize service plans', 'Announce paid plans as coming soon', 'Customize service plans',
                     'SERVICE PLANS', 'Basic', 'Coming soon', 'FREE ABUSE PROTECTION', 'Secondary threshold: 12 uploads or 300 MiB / 24h', 'Upload restriction: 24h', 'STEP 9 OF 9: Review and install'):
            self.assertIn(line, out)
        out = run('\n\n1\nlocker.example.test\n\n\n\nadmin@example.test\n\n\n\n\n\n\n\n\n\n3\n')
        self.assertIn('Free           6            150 MiB     25 MiB      3 days', out)
        self.assertIn('Pro            Unlimited    50 GiB      100 MiB     30 days', out)
        self.assertIn('Not shown', out, 'an independent free server announces nothing unless asked')

class Configure(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp(); app = self.app = os.path.join(self.d, 'app')
        for sub in ('server', 'deploy', 'client'): os.makedirs(os.path.join(app, sub))
        for f in os.listdir(os.path.join(ROOT, 'server')):
            if f != 'node_modules': (shutil.copytree if os.path.isdir(os.path.join(ROOT, 'server', f)) else shutil.copy2)(os.path.join(ROOT, 'server', f), os.path.join(app, 'server', f))
        os.symlink(os.path.join(ROOT, 'server', 'node_modules'), os.path.join(app, 'server', 'node_modules'))
        os.rmdir(os.path.join(app, 'client')); shutil.copytree(os.path.join(ROOT, 'client'), os.path.join(app, 'client'))
        for f in ('service_plans.py', 'configure-plans.py'): shutil.copy2(os.path.join(ROOT, 'deploy', f), os.path.join(app, 'deploy', f))
        data = os.path.join(self.d, 'data')
        for k in ('store', 'temp', 'res', 'short'): os.makedirs(os.path.join(data, k))
        self.port = 8160
        conf = {'delete_key': os.urandom(32).hex(), 'maximum_file_size': 27267528, 'deployment': 'test', 'lifecycle': {'retention_seconds': 86400, 'max_retention_seconds': 259200},
                'path': {'store': data + '/store', 'client': app + '/client', 'temp': data + '/temp', 'reservations': data + '/res', 'short_links': data + '/short'},
                'http': {'enabled': True, 'listen': '127.0.0.1:%d' % self.port}, 'https': {'enabled': False}, 'access': {'enabled': False}, 'public_origin': 'https://locker.example.test'}
        self.conf = os.path.join(app, 'server', 'server.conf'); json.dump(conf, open(self.conf, 'w')); os.chmod(self.conf, 0o640)
        # A stand-in systemctl: restart runs the real server with this configuration.
        bin_ = os.path.join(self.d, 'bin'); os.makedirs(bin_); self.pidf = os.path.join(self.d, 'pid')
        open(os.path.join(bin_, 'systemctl'), 'w').write('#!/bin/sh\n[ -f %s/fail-once ] && { rm -f %s/fail-once; exit 1; }\n[ -f %s ] && kill $(cat %s) 2>/dev/null; sleep 0.5\ncd %s && LOCKER_DEVELOPMENT=1 setsid %s server.js >>%s/server.log 2>&1 < /dev/null & echo $! > %s\n' % (self.d, self.d, self.pidf, self.pidf, os.path.join(app, 'server'), NODE, self.d, self.pidf))
        os.chmod(os.path.join(bin_, 'systemctl'), 0o755)
        self.env = dict(os.environ, PATH=bin_ + ':' + os.environ['PATH'], NO_PROXY='*')
        subprocess.run(['systemctl', 'restart', 'privacysafe-locker'], env=self.env); self.wait()
    def wait(self):
        for _ in range(60):
            try: return json.load(urllib.request.build_opener(urllib.request.ProxyHandler({})).open('http://127.0.0.1:%d/settings.json' % self.port, timeout=1))
            except Exception: time.sleep(0.25)
    def tearDown(self):
        if os.environ.get('KEEP_LOG'): print(open(os.path.join(self.d, 'server.log')).read()[-3000:])
        try: os.kill(int(open(self.pidf).read()), signal.SIGTERM)
        except Exception: pass
        shutil.rmtree(self.d, ignore_errors=True)
    def configure(self, *args, inp=''):
        return subprocess.run([sys.executable, '-I', os.path.join(self.app, 'deploy', 'configure-plans.py'), '--app', self.app, '--node', NODE] + list(args), input=inp, capture_output=True, text=True, env=self.env, timeout=180)
    def test_apply_and_rollback(self):
        r = self.configure('--show'); self.assertEqual(r.returncode, 0, r.stderr); self.assertIn('Matches the configuration.', r.stdout)
        sp = SP.recommended('test'); sp['plans']['free'].update(name='Community', uploads=10, max_retention_seconds=7 * 86400); sp['free_abuse']['uploads'] = 20
        f = os.path.join(self.d, 'new.json'); json.dump({'service_plans': sp}, open(f, 'w'))
        st = os.stat(self.conf)
        r = self.configure('--file', f, '--yes'); self.assertEqual(r.returncode, 0, r.stdout[-500:] + r.stderr[-500:]); self.assertIn('Applied: the running server offers Community.', r.stdout)
        s = self.wait(); self.assertEqual(s['plans']['plans'][0]['name'], 'Community'); self.assertEqual(s['max_retention_seconds'], 7 * 86400)
        st2 = os.stat(self.conf); self.assertEqual((st.st_uid, st.st_gid, st.st_mode & 0o777), (st2.st_uid, st2.st_gid, st2.st_mode & 0o777), 'owner and mode kept')
        # A configuration the server refuses: put back, service restarted with the previous one.
        bad = json.loads(json.dumps(sp)); bad['plans']['pro']['uploads'] = 'lots'
        json.dump({'service_plans': bad}, open(f, 'w'))
        r = self.configure('--file', f, '--yes'); self.assertNotEqual(r.returncode, 0); self.assertIn('Not applied', r.stderr)
        # A restart that fails: the previous configuration goes back and the service restarts with it.
        sp2 = json.loads(json.dumps(sp)); sp2['plans']['free']['name'] = 'Neighborhood'
        json.dump({'service_plans': sp2}, open(f, 'w')); open(os.path.join(self.d, 'fail-once'), 'w').close()
        r = self.configure('--file', f, '--yes'); self.assertNotEqual(r.returncode, 0); self.assertIn('previous configuration was restored', r.stderr)
        self.assertEqual(json.load(open(self.conf))['service_plans']['plans']['free']['name'], 'Community', 'previous configuration in place')
        self.assertEqual(self.wait()['plans']['plans'][0]['name'], 'Community')
        self.assertFalse([x for x in os.listdir(os.path.dirname(self.conf)) if x.endswith('.tmp')], 'no temporary files left')

if __name__ == '__main__':
    unittest.main()
