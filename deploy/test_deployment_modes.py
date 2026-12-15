# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""TEST and PRODUCTION deployments from install.py and install.sh: defaults, exact sizes,
retention, contradictions refused, older flags, interactive choice, abuse protection files."""
import json, os, shutil, subprocess, sys, tempfile, unittest
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def gen(*args, stdin=None):
    out = tempfile.mkdtemp(prefix='psl-modes-')
    r = subprocess.run([sys.executable, os.path.join(ROOT, 'install.py'), '--mode', 'native', '--webserver', 'nginx', '--domain', 'locker.example.test', '--output', out + '/g'] + list(args),
                       input=stdin, capture_output=True, text=True)
    return r, out + '/g'
def conf(g, name='server.conf'): return json.load(open(os.path.join(g, 'config', name)))
class Modes(unittest.TestCase):
    def test_default_is_test(self):
        r, g = gen('--non-interactive'); self.assertEqual(r.returncode, 0, r.stderr)
        c = conf(g)
        self.assertEqual(c['deployment'], 'test'); self.assertEqual(c['upload_authorization'], 'direct'); self.assertFalse(c['access']['enabled'])
        self.assertEqual(c['maximum_plaintext_file_size'], 26214400, '25 MB exactly'); self.assertEqual(c['display_file_size'], {'value': 25, 'unit': 'MB', 'exact': True})
        self.assertEqual(c['lifecycle']['retention_seconds'], 86400); self.assertEqual(c['lifecycle']['max_retention_seconds'], 259200)
        self.assertTrue(c['nearby']['enabled']); self.assertNotIn('plans', c); self.assertNotIn('provisioning', c)
        self.assertEqual(c['ddos']['upload_bytes_per_10_minutes'], 2147483648)
        self.assertFalse(os.path.exists(os.path.join(g, 'config', 'issuer.conf')), 'no issuer service in TEST')
        for line in ('Deployment: TEST', 'Free Locker creation: Enabled', 'Access credentials: Not required', 'Maximum hosted upload: 25 MB', 'Default retention: 24 hours',
                     'Maximum retention: 3 days', 'Crypto & Payments: Enabled', 'Nearby sharing: Enabled (BETA)', 'Abuse protection: Enabled', 'Persistent visitor logging: Disabled'):
            self.assertIn(line, r.stdout)
        self.assertEqual(json.load(open(g + '/abuse.conf')), {'backend': 'nftables', 'scope': 'locker', 'automatic_blocking': True})
        gu = open(g + '/privacysafe-locker-guard.service').read(); en = open(g + '/privacysafe-locker-enforce.service').read()
        self.assertIn('\nCapabilityBoundingSet=\n', gu); self.assertIn('\nAmbientCapabilities=\n', gu); self.assertIn('SupplementaryGroups=locker-enforce', gu)
        self.assertIn('\nCapabilityBoundingSet=CAP_NET_ADMIN\n', en, 'only the enforcement helper holds CAP_NET_ADMIN')
        r, g2 = gen('--non-interactive', '--abuse-backend', 'http')
        self.assertFalse(os.path.exists(g2 + '/privacysafe-locker-enforce.service'), 'no helper with the HTTP backend')
        self.assertIn('\nSupplementaryGroups=\n', open(g2 + '/privacysafe-locker-guard.service').read())
        r, g3 = gen('--non-interactive', '--abuse-address', '192.0.2.10', '--abuse-address', '2001:db8::10')
        self.assertEqual(json.load(open(g3 + '/abuse.conf'))['destination_addresses'], ['192.0.2.10', '2001:db8::10'])
        r, _ = gen('--non-interactive', '--abuse-address', '127.0.0.1'); self.assertNotEqual(r.returncode, 0)
    def test_production_unchanged(self):
        r, g = gen('--non-interactive', '--deployment', 'production'); self.assertEqual(r.returncode, 0, r.stderr)
        u = conf(g, 'upload.conf')
        self.assertEqual(u['deployment'], 'production'); self.assertEqual(u['upload_authorization'], 'private-token')
        self.assertEqual(u['maximum_plaintext_file_size'], 105906176, '100 MB with its unit of headroom, as before'); self.assertEqual(u['lifecycle']['max_retention_seconds'], 2592000, 'the longest paid plan (Pro, 30 days) is the service ceiling'); self.assertEqual(u['service_plans']['plans']['pro']['max_retention_seconds'], 2592000)
        self.assertEqual(u['ddos'].get('upload_bytes_per_10_minutes'), 0)
        self.assertTrue(conf(g, 'issuer.conf')['access']['enabled'])
    def test_older_flags_and_contradictions(self):
        r, g = gen('--non-interactive', '--access', 'yes'); self.assertEqual(conf(g, 'upload.conf')['deployment'], 'production')
        r, g = gen('--non-interactive', '--access', 'no'); self.assertEqual(conf(g)['deployment'], 'test')
        for args in (('--deployment', 'test', '--access', 'yes'), ('--deployment', 'production', '--access', 'no'), ('--default-tier', 'Plus'), ('--no-upload-allowance',),
                     ('--max-retention-days', '91'), ('--retention-hours', '96'), ('--mode', 'docker', '--abuse-backend', 'nftables')):
            r, _ = gen('--non-interactive', *args); self.assertNotEqual(r.returncode, 0, args); self.assertIn('Installer stopped', r.stderr)
    def test_interactive_choice(self):
        answers = '2\n' + '\n' * 40
        r, g = gen(stdin=answers); self.assertEqual(r.returncode, 0, r.stderr[-400:])
        self.assertIn('1. TEST - Free and open to everyone (default)', r.stdout); self.assertEqual(conf(g, 'upload.conf')['deployment'], 'production')
        r, g = gen(stdin='\n' * 40); self.assertEqual(conf(g)['deployment'], 'test')
    def test_install_sh(self):
        sh = os.path.join(ROOT, 'install.sh')
        r = subprocess.run(['sh', sh, '--plan', '--domain', 'locker.example.test', '--email', 'a@example.test', '--test', '--production'], capture_output=True, text=True)
        self.assertIn('contradicts', r.stderr)
        r = subprocess.run(['sh', sh, '--plan', '--domain', 'locker.example.test', '--email', 'a@example.test', '--open', '--production'], capture_output=True, text=True)
        self.assertIn('contradicts', r.stderr)
        r = subprocess.run(['sh', sh, '--plan', '--domain', 'locker.example.test', '--email', 'a@example.test'], capture_output=True, text=True, stdin=subprocess.DEVNULL)
        for line in ('STEP 9 OF 9: Review and install', 'Deployment: TEST (free access)', 'Free           6            150 MiB     25 MiB      3 days     Available', 'Pro            Unlimited    50 GiB      100 MiB     30 days    Not shown', 'Default retention for every plan: 24 hours', 'Crypto & Payments: Enabled', 'Nearby (BETA): Enabled',
                     'Short links: Enabled', 'Market prices: Disabled (optional)', 'Automatic blocks: Expiring, observed abuse only', 'Visitor IP histories: None',
                     'Abuse protection: all local addresses, ports 80 and 443', 'Automatic reboots: Disabled', 'No changes have been made to your server.', 'nothing on this server was changed'):
            self.assertIn(line, r.stdout)
        self.assertNotIn('OF 8', r.stdout)
        self.assertNotIn('Website: https://locker.example.test (and', r.stdout, 'a subdomain gets no www alias by default')
        r = subprocess.run(['sh', sh, '--plan', '--domain', 'example.test', '--email', 'a@example.test', '--abuse-protection', 'website', '--no-auto-updates'], capture_output=True, text=True, stdin=subprocess.DEVNULL)
        for line in ('Website: https://example.test (and www.example.test, redirecting)', 'Abuse protection: website only', 'Security updates: Disabled', 'Automatic reboots: Disabled'):
            self.assertIn(line, r.stdout)
        r = subprocess.run(['sh', sh, '--plan', '--domain', 'locker.example.test', '--email', 'a@example.test', '--max-retention-days', '91'], capture_output=True, text=True, stdin=subprocess.DEVNULL)
        self.assertNotEqual(r.returncode, 0); self.assertIn('max-retention-days must be 1-90', r.stderr)
        r = subprocess.run(['sh', sh, '--domain', 'locker.example.test', '--email', 'a@example.test'], capture_output=True, text=True, stdin=subprocess.DEVNULL)
        self.assertNotEqual(r.returncode, 0, 'no terminal and no --yes: nothing is installed')
    @unittest.skipUnless(shutil.which('script'), 'needs script(1) for a terminal')
    def test_install_sh_questions_on_a_terminal(self):
        sh = os.path.join(ROOT, 'install.sh')
        def run(answers, *args):
            r = subprocess.run(['script', '-qec', ' '.join(['sh', sh] + list(args)), '/dev/null'], input=answers, capture_output=True, text=True, timeout=300)
            return r.stdout.replace('\r', '')
        # The menu; 3 = preview. Then the nine steps: deployment, a bad then a good signup page, announce paid plans;
        # service plans (a bad choice, then the recommended defaults); domain, www, Apache; a bad email then a good one;
        # Tor; support, a bad privacy URL then none, no abuse URL, use support for abuse; website-only protection;
        # updates, reboots, a bad time then a good one; then "Display detailed installation plan".
        out = run('3\n\nhttp://bad\nhttps://example.org/updates/\n\n3\n\nlocker.example.test\n\nlocker.example.test\nexample.net\n\n2\nnot-an-email\nadmin@example.test\n\nhelp@example.test\nhttp://x\n\n\n\n\n\n2\n\ny\n25:00\n03:15\n1\n')
        for line in ('1. Guided installation (recommended)', '3. Preview installation without making changes', 'STEP 1 OF 9: Deployment', 'STEP 2 OF 9: Service plans', '1. Use recommended defaults', '2. Customize service plans', 'Choose a number from 1 to 2.', 'Announce paid plans as coming soon', 'Coming soon (announced)', 'Free access. 25 MB uploads. Up to 3 days.',
                     'Access-controlled service.', 'STEP 3 OF 9: Website address', '1. Nginx (recommended)', 'STEP 4 OF 9: HTTPS', 'Certificate email (private)', 'STEP 5 OF 9: Tor access',
                     'STEP 6 OF 9: Public contact information', 'STEP 7 OF 9: Abuse protection', 'STEP 8 OF 9: Security updates', 'Not an email address.', 'Give an https:// address',
                     'Use the support email for abuse reports?', 'Terms of service URL (optional)', 'Security policy URL (optional)', 'Use HH:MM', 'Public support email: help@example.test', 'Abuse reports: mailto:help@example.test', 'Short links: Enabled',
                     'Abuse protection: website only', 'Automatic reboots: At 03:15, only when an update needs it', 'STEP 9 OF 9: Review and install', 'No changes have been made to your server.',
                     'nothing on this server was changed', 'Web server: Apache', 'Market prices: Disabled (optional)', 'reboot at 03:15 when an update needs it', 'Signup form URL (optional)', 'Invalid address. Give an https://', 'Mailing list invitation: Enabled', 'Subscription page: https://example.org/updates/',
                     'Short link domain (optional)', 'That is the website address.', 'Also answer at www.example.net?', 'Short link domain: https://example.net (and www.example.net)', 'DNS for example.net (short links)'):
            self.assertIn(line, out)
        for gone in ('Market prices (optional)', 'Short links (recommended)', 'permission', 'OF 8'):
            self.assertNotIn(gone, out, 'the guided installation asks only the nine steps')
        # Change settings from the review screen (step 1 to PRODUCTION), then exit.
        out = run('\n\n\nlocker.example.test\n\n\n\nadmin@example.test\n\n\n\n\n\n\n\n\n\n2\n1\n2\n3\n', '--plan')
        self.assertEqual(out.count('STEP 1 OF 9: Deployment'), 2); self.assertIn('Deployment: PRODUCTION (access-controlled)', out); self.assertIn('Nothing was changed.', out)
        self.assertEqual(out.count('Signup form URL (optional)'), 1, 'asked for TEST only'); self.assertIn('Mailing list invitation: Disabled', out)
        self.assertIn('Short link domain: locker.example.test (the website address)', out, 'Enter skips the short domain')
        # Advanced: storage ceilings, short links, market prices and the firewall scope; out-of-range or invalid answers are asked again.
        out = run('\n\n\nlocker.example.test\n\n\n\nadmin@example.test\n\n\n\n\n\n\n\n\n\n\n\nn\n2\nhttp://bad\nhttps://prices.example.org\n\n\n2\n999.1.1.1 192.0.2.10\n192.0.2.10\n\n\n1\n', '--plan', '--advanced')
        for line in ('ADVANCED SETTINGS', 'Upload sizes, retention and allowances are set per plan (step 2)', 'Short links: Disabled',
                     'Market prices (optional)', '1. CoinGecko', '2. Other configured provider', '3. Disabled', 'An https:// address or an http://....onion address',
                     'Market prices: Other configured provider', 'Firewall scope', 'Invalid address. Try again.', 'Protection applies to the selected addresses and ports.',
                     'Abuse protection: selected addresses (192.0.2.10), ports 80 and 443'):
            self.assertIn(line, out)
        self.assertNotIn('Cake', out)
        # The entire host needs a confirmation; declining keeps the recommended scope.
        out = run('\n\n\nlocker.example.test\n\n\n\nadmin@example.test\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n3\n\n\n\n3\n', '--plan', '--advanced')
        self.assertIn('Apply protection to the entire host?', out); self.assertIn('Kept: all local addresses, ports 80 and 443.', out)
        self.assertIn('Abuse protection: all local addresses, ports 80 and 443', out)
        out = run('', '--plan', '--domain', 'locker.example.test', '--email', 'a@example.test', '--yes')
        self.assertNotIn('STEP 1 OF 9', out); self.assertIn('Deployment: TEST', out)
        r = subprocess.run(['sh', sh, '--plan', '--domain', 'locker.example.test', '--email', 'a@example.test', '--prices', 'coingecko'], capture_output=True, text=True, stdin=subprocess.DEVNULL)
        self.assertIn('needs --coingecko-key-file', r.stderr)
        r = subprocess.run(['sh', sh, '--plan', '--domain', 'locker.example.test', '--email', 'a@example.test', '--prices', 'default', '--price-url', 'https://prices.example.org', '--prices-confirmed', '--webserver', 'apache'], capture_output=True, text=True, stdin=subprocess.DEVNULL)
        self.assertIn('Market prices: Other configured provider', r.stdout); self.assertIn('Web server: Apache', r.stdout)
        for args in (('--abuse-address', 'not-an-ip'), ('--abuse-address', '127.0.0.1'), ('--abuse-scope', 'host', '--abuse-address', '192.0.2.10'), ('--reboot-time', '4:30')):
            r = subprocess.run(['sh', sh, '--plan', '--domain', 'locker.example.test', '--email', 'a@example.test'] + list(args), capture_output=True, text=True, stdin=subprocess.DEVNULL)
            self.assertNotEqual(r.returncode, 0, args)
        r = subprocess.run(['sh', sh, '--plan', '--domain', 'locker.example.test', '--email', 'a@example.test', '--no-onion', '--prices', 'default', '--price-url', 'http://' + 'a' * 56 + '.onion'], capture_output=True, text=True, stdin=subprocess.DEVNULL)
        self.assertIn('needs Tor', r.stderr)
        r = subprocess.run(['sh', sh, '--plan', '--domain', 'locker.example.test', '--email', 'a@example.test', '--production', '--mailing-list-url', 'https://example.org/'], capture_output=True, text=True, stdin=subprocess.DEVNULL)
        self.assertIn('TEST (free access) only', r.stderr)
        r = subprocess.run(['sh', sh, '--plan', '--domain', 'locker.example.test', '--email', 'a@example.test', '--mailing-list-url', 'javascript:alert(1)'], capture_output=True, text=True, stdin=subprocess.DEVNULL)
        self.assertIn('--mailing-list-url must be', r.stderr)
        # The short-link domain: the operator's own, never the website address, never with short links off.
        for args, msg in ((('--short-domain', 'locker.example.test'), '--short-domain must be'), (('--short-domain', 'www.locker.example.test'), '--short-domain must be'),
                          (('--short-domain', 'bad_name'), '--short-domain must be'), (('--short-domain', 'example.net', '--no-short-links'), 'contradicts')):
            r = subprocess.run(['sh', sh, '--plan', '--domain', 'locker.example.test', '--email', 'a@example.test'] + list(args), capture_output=True, text=True, stdin=subprocess.DEVNULL)
            self.assertNotEqual(r.returncode, 0, args); self.assertIn(msg, r.stderr, args)
        r = subprocess.run(['sh', sh, '--plan', '--domain', 'locker.example.test', '--email', 'a@example.test', '--short-domain', 'EXAMPLE.net'], capture_output=True, text=True, stdin=subprocess.DEVNULL)
        self.assertIn('Short link domain: https://example.net (and www.example.net)', r.stdout); self.assertIn('-d example.net -d www.example.net --keep-until-expiring', r.stdout, 'one certificate for both short names')
        self.assertIn('nginx-short.conf', r.stdout); self.assertIn('FAIL     DNS for example.net (short links)', r.stdout)
        r = subprocess.run(['sh', sh, '--plan', '--domain', 'locker.example.test', '--email', 'a@example.test', '--short-domain', 's.example.net', '--webserver', 'apache'], capture_output=True, text=True, stdin=subprocess.DEVNULL)
        self.assertIn('Short link domain: https://s.example.net\n', r.stdout + '\n'); self.assertNotIn('www.s.example.net', r.stdout, 'a subdomain: no www name by default')
        r = subprocess.run(['sh', sh, '--plan', '--domain', 'locker.example.test', '--email', 'a@example.test', '--mailing-list-url', 'https://example.org/locker-updates/'], capture_output=True, text=True, stdin=subprocess.DEVNULL)
        self.assertIn('Subscription page: https://example.org/locker-updates/', r.stdout)
        r = subprocess.run(['sh', sh, '--plan', '--short-links', '--no-short-links'], capture_output=True, text=True)
        self.assertIn('contradicts', r.stderr)
if __name__ == '__main__': unittest.main()
