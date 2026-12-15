# SPDX-FileCopyrightText: 2024-2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Offline installer regression tests. No root or network access required."""
import subprocess
import tempfile
from pathlib import Path
import sys
import shutil, unittest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT/'deploy'))
from platform_support import validate

class InstallerPlatformTests(unittest.TestCase):
    def test_supported_releases(self):
        for ident, ver in [('ubuntu','24.04'),('ubuntu','26.04'),('debian','13'),('trisquel','12')]:
            self.assertEqual(validate({'ID':ident,'VERSION_ID':ver}),(ident,ver))
        self.assertEqual(validate({'ID':'debian','VERSION_CODENAME':'sid'}),('debian','unstable'), 'unstable and testing carry no VERSION_ID')
        self.assertEqual(validate({'ID':'trisquel','VERSION_ID':'12.0'}),('trisquel','12'))
    def test_reject_unsupported(self):
        for ident, ver in [('ubuntu','22.04'),('debian','12'),('trisquel','11'),('fedora','42')]:
            with self.assertRaises(ValueError): validate({'ID':ident,'VERSION_ID':ver})
    def test_generate_and_bootstrap_dry_run(self):
        for ident, ver, mode, server in [('debian','13','native','nginx'),('debian','','native','nginx'),('trisquel','12.0','native','nginx'),('ubuntu','24.04','native','nginx'),('ubuntu','26.04','native','nginx'),('ubuntu','26.04','docker','nginx'),('ubuntu','26.04','docker','apache'),('debian','13','docker','apache'),('trisquel','12','docker','nginx')]:
            with self.subTest(distro=ident),tempfile.TemporaryDirectory() as t:
                t=Path(t)
                osfile=t/'os-release'
                osfile.write_text('ID='+ident+'\n'+('VERSION_ID="'+ver+'"\n' if ver else 'VERSION_CODENAME=sid\n'))
                generated=t/'generated'
                subprocess.run([sys.executable,str(ROOT/'install.py'),'--non-interactive','--mode',mode,'--webserver',server,'--domain','test.example.org','--support-email','support@example.org','--output',str(generated)]+(['--access','no'] if mode=='docker' else []),check=True,capture_output=True)
                result=subprocess.run([sys.executable,str(ROOT/'deploy/bootstrap-host.py'),'--generated',str(generated),'--cert-email','admin@example.org','--os-release',str(osfile)],check=True,capture_output=True,text=True)
                self.assertIn('Dry-run complete; no host changes made',result.stdout)
                self.assertIn('certbot certonly --standalone',result.stdout)
                self.assertIn('install --no-install-recommends',result.stdout)
                self.assertIn('apache2' if server=='apache' else 'nginx',result.stdout)
                self.assertIn('install-node.py --apply' if mode=='native' else 'docker-compose' if ident=='debian' else 'docker.io',result.stdout)
                if mode == 'native':   # the verified official runtime, never Ubuntu's too-old nodejs package
                    self.assertNotIn(' nodejs', result.stdout); self.assertIn('/opt/privacysafe-locker-runtime/node/bin/node', (generated/'privacysafe-locker.service').read_text())
                if ident == 'ubuntu' and mode == 'docker':
                    self.assertIn('docker-compose-v2', result.stdout)
                    self.assertNotIn('nodejs npm', result.stdout)
                    self.assertEqual(__import__('json').loads((generated/'config/server.conf').read_text())['http']['listen'], ':8080')
    def test_docker_with_access_is_refused_with_the_steps(self):
        # Access on runs two containers; the fresh-host bootstrap points to the generated steps instead.
        with tempfile.TemporaryDirectory() as t:
            t=Path(t); osfile=t/'os-release'; osfile.write_text('ID=ubuntu\nVERSION_ID="26.04"\n'); generated=t/'generated'
            subprocess.run([sys.executable,str(ROOT/'install.py'),'--non-interactive','--mode','docker','--webserver','nginx','--domain','test.example.org','--access','yes','--output',str(generated)],check=True,capture_output=True)
            r=subprocess.run([sys.executable,str(ROOT/'deploy/bootstrap-host.py'),'--generated',str(generated),'--cert-email','admin@example.org','--os-release',str(osfile)],capture_output=True,text=True)
            self.assertNotEqual(r.returncode,0); self.assertIn('docker-compose.privacy-pass.yml',r.stderr)
    def test_onion_with_access_sets_both_services(self):
        with tempfile.TemporaryDirectory() as t:
            t=Path(t); osfile=t/'os-release'; osfile.write_text('ID=ubuntu\nVERSION_ID="26.04"\n'); generated=t/'generated'
            subprocess.run([sys.executable,str(ROOT/'install.py'),'--non-interactive','--mode','native','--webserver','nginx','--domain','test.example.org','--access','yes','--tor','--output',str(generated)],check=True,capture_output=True)
            r=subprocess.run([sys.executable,str(ROOT/'deploy/bootstrap-host.py'),'--generated',str(generated),'--cert-email','admin@example.org','--enable-tor','--os-release',str(osfile)],check=True,capture_output=True,text=True)
            self.assertIn('roles/issuer/server.conf',r.stdout); self.assertIn('roles/upload/server.conf',r.stdout)
            self.assertIn('systemctl restart privacysafe-locker-issuer privacysafe-locker-upload',r.stdout)
            self.assertNotIn('systemctl restart privacysafe-locker\n',r.stdout)
    def gen(self, t, domain, www, server='nginx', tor=False):
        out=t/('g-'+domain+www+server)
        subprocess.run([sys.executable,str(ROOT/'install.py'),'--non-interactive','--mode','native','--webserver',server,'--domain',domain,'--www',www,'--output',str(out)]+(['--tor'] if tor else []),check=True,capture_output=True)
        return out
    def test_domains_canonical_and_alias(self):
        with tempfile.TemporaryDirectory() as t:
            t=Path(t)
            on=(self.gen(t,'privacysafe.example','yes')/'nginx-locker.conf').read_text()
            self.assertIn('server_name privacysafe.example www.privacysafe.example;', on)   # port 80: both, redirected
            self.assertIn('server_name www.privacysafe.example;', on); self.assertEqual(on.count('return 301 https://privacysafe.example$request_uri;'), 1)
            self.assertIn('return 301 https://$host$request_uri;', on, 'HTTP goes to the same host first (HSTS preload rule)')
            # main site, its downloads, the alias, and the About page, its sitemap and its videos (whose locations repeat the server's headers)
            self.assertEqual(on.count('max-age=63072000; includeSubDomains; preload'), 6, 'main site, downloads, alias, About page, sitemap, About videos')
            self.assertIn('server_name privacysafe.example;   # the canonical name only', on)
            off=(self.gen(t,'privacysafe.example','no')/'nginx-locker.conf').read_text()
            self.assertNotIn('www.', off.split('limit_conn_zone')[1].replace('www.example', ''))
            prim=(self.gen(t,'www.privacysafe.example','yes')/'nginx-locker.conf').read_text()
            self.assertIn('server_name privacysafe.example;', prim); self.assertIn('return 301 https://www.privacysafe.example$request_uri;', prim)
            ap=(self.gen(t,'privacysafe.example','no','apache')/'apache-locker.conf').read_text()
            self.assertNotIn('ServerAlias\n', ap.replace(' ','') if False else ap); self.assertFalse(any(l.strip()=='ServerAlias' for l in ap.splitlines()), 'no empty ServerAlias')
    def test_nginx_hardening(self):
        with tempfile.TemporaryDirectory() as t:
            c=(self.gen(Path(t),'privacysafe.example','yes')/'nginx-locker.conf').read_text()
            default=c[c.index('listen 443 ssl default_server'):]; default=default[:default.index('}')]
            for d in ('ssl_reject_handshake on;','ssl_protocols TLSv1.3;','ssl_session_tickets off;','ssl_early_data off;'): self.assertIn(d, default)
            self.assertIn('return 444;', c); self.assertNotIn('TLSv1.2', c)
            main=c[c.index('# the canonical name only'):]; main_server=main[:main.index('    location ')]
            for h in ('Content-Security-Policy','X-Frame-Options','Referrer-Policy','X-Content-Type-Options','X-DNS-Prefetch-Control'):
                self.assertNotIn('add_header '+h, main_server, h+' is set by Locker; nginx must not duplicate it')
            self.assertIn('proxy_hide_header Strict-Transport-Security;', main_server)
    @unittest.skipUnless(shutil.which('nginx'), 'nginx not installed')
    def test_generated_configs_pass_nginx_t(self):
        import socket
        try: socket.socket(socket.AF_INET6, socket.SOCK_STREAM).close(); v6=True
        except OSError: v6=False
        with tempfile.TemporaryDirectory() as t:
            t=Path(t); g=self.gen(t,'privacysafe.example','yes',tor=True)
            subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=privacysafe.example','-keyout',str(t/'k.pem'),'-out',str(t/'c.pem')],check=True,capture_output=True)
            sites=''
            for n in ('nginx-locker.conf','nginx-tor.conf'):
                (t/'admin.geo').write_text(''); (t/'admin.map').write_text('')   # created at boot by systemd-tmpfiles on a real host
                body=(g/n).read_text().replace('/run/privacysafe-locker-guard-policy/admin.geo',str(t/'admin.geo')).replace('/run/privacysafe-locker-guard-policy/admin.map',str(t/'admin.map')).replace('/etc/letsencrypt/live/privacysafe.example/fullchain.pem',str(t/'c.pem')).replace('/etc/letsencrypt/live/privacysafe.example/privkey.pem',str(t/'k.pem')).replace('REPLACE_WITH_YOUR_V3_ONION_HOST','a'*56+'.onion')
                if not v6: body=''.join(l for l in body.splitlines(True) if not l.strip().startswith('listen [::]'))
                (t/n).write_text(body); sites+='    include %s;\n' % (t/n)
            (t/'nginx.conf').write_text('pid %s;\nevents {}\nhttp {\n%s}\n' % (t/'nginx.pid', sites))
            r=subprocess.run(['nginx','-t','-q','-p',str(t),'-e',str(t/'err.log'),'-c',str(t/'nginx.conf')],capture_output=True,text=True)
            self.assertEqual(r.returncode,0,r.stderr+(t/'err.log').read_text() if (t/'err.log').exists() else r.stderr)
if __name__=='__main__': unittest.main()
