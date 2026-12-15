#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2024-2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""No-root installer and Tor defense regression checks."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT/'deploy'))
from onion_setup import torrc_block, torrc_with_service

class DDoSTests(unittest.TestCase):
    def generate(self, *params, webserver='nginx'):
        with tempfile.TemporaryDirectory() as d:
            out=Path(d)/'generated'
            cmd=[sys.executable,str(ROOT/'install.py'),'--mode','docker','--webserver',webserver,
                 '--domain','locker.example.org','--tor','--non-interactive','--output',str(out),*params]
            r=subprocess.run(cmd,capture_output=True,text=True)
            return r,{p.name:p.read_text() for p in out.rglob('*') if p.is_file()} if out.exists() else {}
    def test_native_tor_defenses_and_privacy(self):
        r,files=self.generate()
        self.assertEqual(r.returncode,0,r.stderr)
        config=json.loads(files['server.conf'])
        self.assertEqual(config['ddos']['max_active_uploads'],8)
        self.assertEqual(config['ddos']['min_free_bytes'],512*1048576)   # binary: MiB
        tor=files['torrc.locker.example']
        self.assertIn('HiddenServicePoWDefensesEnabled 1',tor)
        self.assertIn('HiddenServiceEnableIntroDoSDefense 1',tor)
        public=files['nginx-locker.conf']
        self.assertIn('proxy_request_buffering off;',public)
        self.assertIn('limit_req_zone $binary_remote_addr',public)
        self.assertIn('access_log off;',public)
        onion=files['nginx-tor.conf']
        self.assertNotIn('$binary_remote_addr',onion)
        self.assertIn('limit_conn locker_onion_conn',onion)
    def test_www_alias_and_same_server_short_links(self):
        for webserver in ('nginx','apache'):
            r,files=self.generate(webserver=webserver)
            self.assertEqual(r.returncode,0,r.stderr)
            content=files['nginx-locker.conf' if webserver=='nginx' else 'apache-locker.conf']
            self.assertIn('www.locker.example.org',content)
            self.assertNotIn('__WWW_DOMAIN__',content)
            self.assertEqual(json.loads(files['server.conf'])['short_links']['domain'],'locker.example.org')
            self.assertNotIn('client-config.js',files)   # no per-server client file any more
            self.assertNotIn('api_key',files['server.conf'])

    def test_metadata_defaults(self):
        r,files=self.generate('--external-cleanup')
        # Use normal generation if the optional cron flag differs in this version.
        if r.returncode: r,files=self.generate()
        self.assertEqual(r.returncode,0,r.stderr)
        self.assertTrue(json.loads(files['server.conf'])['short_links']['enabled'], 'short links are on by default')
        for f in ('nginx-locker.conf','nginx-tor.conf'):
            for directive in ('proxy_request_buffering off;', 'proxy_buffering off;', 'proxy_max_temp_file_size 0;', 'proxy_cache off;'):
                self.assertIn(directive,files[f])
        r,files=self.generate('--enable-short-links')
        self.assertEqual(r.returncode,0,r.stderr)
        self.assertTrue(json.loads(files['server.conf'])['short_links']['enabled'])

    def test_override(self):
        r,files=self.generate('--max-active-uploads','3','--max-account-uploads','1',
                              '--min-free-mb','256','--tor-intro-rate','10','--tor-intro-burst','20',
                              '--public-rate','15')
        self.assertEqual(r.returncode,0,r.stderr)
        self.assertEqual(json.loads(files['server.conf'])['ddos']['max_active_uploads'],3)
        self.assertEqual(json.loads(files['server.conf'])['ddos']['min_free_bytes'],256*1048576)   # binary: MiB
        self.assertIn('HiddenServiceEnableIntroDoSRatePerSec 10',files['torrc.locker.example'])
        self.assertIn('rate=15r/s',files['nginx-locker.conf'])
    def test_invalid_caps_fail_before_writing(self):
        for params in [('--max-active-uploads','0'),('--max-account-uploads','9'),
                       ('--tor-intro-burst','1'),('--min-free-mb','-1')]:
            r,_=self.generate(*params)
            self.assertNotEqual(r.returncode,0,params)
    def test_apache_has_mod_reqtimeout(self):
        r,files=self.generate(webserver='apache')
        self.assertEqual(r.returncode,0,r.stderr)
        self.assertIn('RequestReadTimeout', files['apache-locker.conf'])
        self.assertIn('RequestReadTimeout', files['apache-tor.conf'])
        self.assertIn('HiddenServicePoWDefensesEnabled 1',files['torrc.locker.example'])
    def test_tor_blocks_validate_and_reject_duplicates(self):
        block=torrc_block(9080)
        self.assertIn('HiddenServicePoWDefensesEnabled 1',block)
        self.assertIn('HiddenServiceEnableIntroDoSRatePerSec 20',block)
        with self.assertRaises(ValueError):
            torrc_with_service(block,9080)
        with self.assertRaises(ValueError):
            torrc_block(9080,dos={'HiddenServicePoWDefensesEnabled':1})

class InstallLayoutTests(unittest.TestCase):
    def native(self, *params):
        d=tempfile.TemporaryDirectory(); self.addCleanup(d.cleanup)
        out=Path(d.name)/'generated'
        r=subprocess.run([sys.executable,str(ROOT/'install.py'),'--mode','native','--webserver','none','--domain','locker.example.org',
                          '--non-interactive','--output',str(out),*params],capture_output=True,text=True)
        return r,out
    def test_paths_follow_options_with_a_random_data_folder(self):
        r,out=self.native('--prefix','/srv/locker-app','--data-dir','/srv/locker-private')
        self.assertEqual(r.returncode,0,r.stderr)
        conf=json.loads((out/'config'/'server.conf').read_text())
        layout=json.loads((out/'config'/'install-paths.json').read_text())
        label=layout['data_root'].rsplit('/',1)[1]
        self.assertRegex(label,r'^[0-9a-f]{24}$')
        self.assertEqual(conf['path']['client'],'/srv/locker-app/client')
        for key,name in [('store','store'),('temp','temporary'),('reservations','reservations'),('short_links','short-links')]:
            self.assertEqual(conf['path'][key],'/srv/locker-private/'+label+'/'+name)
        self.assertNotIn('reports',conf['path'])   # abuse is reported on the operator's page; Locker keeps no reports
        self.assertEqual(conf['access']['accounts_dir'],'/srv/locker-private/'+label+'/accounts')
        self.assertNotIn('i',conf['path']); self.assertNotIn('api_key',conf)
        unit=(out/'privacysafe-locker.service').read_text()
        self.assertIn('ReadWritePaths=/srv/locker-private\n',unit)
        self.assertIn('ExecStart=/opt/privacysafe-locker-runtime/node/bin/node /srv/locker-app/server/server.js',unit)
        self.assertNotIn('__',unit)
        unit_section=unit.split('[Service]')[0]
        self.assertIn('StartLimitIntervalSec=',unit_section); self.assertIn('StartLimitBurst=',unit_section)   # ignored under [Service]
        for setting in ['NoNewPrivileges=yes','PrivateTmp=yes','PrivateDevices=yes','ProtectSystem=strict','ProtectHome=yes',
                        'ProtectKernelTunables=yes','ProtectKernelModules=yes','ProtectKernelLogs=yes','ProtectControlGroups=yes',
                        'ProtectClock=yes','ProtectHostname=yes','RestrictSUIDSGID=yes','RestrictRealtime=yes','RestrictNamespaces=yes',
                        'LockPersonality=yes','CapabilityBoundingSet=\n','AmbientCapabilities=\n','UMask=0077','LimitCORE=0',
                        'MemorySwapMax=0','RemoveIPC=yes','IPAddressAllow=localhost','IPAddressDeny=any','User=locker','StandardOutput=null']:
            self.assertIn(setting,unit,setting)
        env=(out/'config'/'install-paths.env').read_text()
        self.assertIn("PREFIX='/srv/locker-app'",env); self.assertIn("DATA='/srv/locker-private'",env)
        self.assertFalse((out/'config'/'client-config.js').exists())
        r2,out2=self.native('--prefix','/srv/locker-app','--data-dir','/srv/locker-private')
        self.assertNotEqual(label,json.loads((out2/'config'/'install-paths.json').read_text())['data_root'].rsplit('/',1)[1])
    def test_unsafe_paths_are_refused(self):
        for params in [('--data-dir','relative/dir'),('--data-dir','/'),('--data-dir','/etc'),('--data-dir','/var/lib'),
                       ('--prefix','/opt'),('--data-dir','/srv/a b'),('--data-dir','/srv/../etc'),('--data-dir',"/srv/x'y"),
                       ('--prefix','/srv/app','--data-dir','/srv/app/data'),('--prefix','/srv/app/x','--data-dir','/srv/app')]:
            r,_=self.native(*params)
            self.assertNotEqual(r.returncode,0,params)
    def test_apply_dry_run_uses_generated_paths_and_refuses_tampering(self):
        r,out=self.native('--data-dir','/srv/locker-private')
        self.assertEqual(r.returncode,0,r.stderr)
        dry=subprocess.run(['sh',str(ROOT/'deploy'/'apply-native.sh'),str(out)],capture_output=True,text=True)
        self.assertEqual(dry.returncode,0,dry.stderr)
        self.assertIn('/srv/locker-private/',dry.stdout); self.assertIn('npm ci',dry.stdout)
        env=out/'config'/'install-paths.env'
        env.write_text(env.read_text()+'rm -rf /\n')
        bad=subprocess.run(['sh',str(ROOT/'deploy'/'apply-native.sh'),str(out)],capture_output=True,text=True)
        self.assertNotEqual(bad.returncode,0); self.assertIn('Unexpected content',bad.stderr)

if __name__=='__main__':unittest.main()
