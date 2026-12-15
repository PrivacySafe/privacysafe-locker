#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2024-2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Interactive, non-destructive PrivacySafe Locker deployment configuration wizard."""
import ipaddress, argparse
import json
import os
from pathlib import Path
import re
import secrets
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent / 'deploy'))
import service_plans as SP   # the plans' rules and PrivacySafe's recommended defaults (deploy/service_plans.py)

ROOT = Path(__file__).resolve().parent

def detect_os():
    if not sys.platform.startswith('linux'):
        return 'unsupported', 'This installer supports GNU/Linux; Docker may work elsewhere.'
    data = {}
    try:
        for line in Path('/etc/os-release').read_text().splitlines():
            if '=' in line:
                k, v = line.split('=', 1)
                data[k] = v.strip('"')
    except OSError:
        pass
    ids = (data.get('ID', '') + ' ' + data.get('ID_LIKE', '')).lower()
    if any(s in ids for s in ('ubuntu','debian','trisquel')): return 'deb', data.get('PRETTY_NAME','Debian family')
    if any(s in ids for s in ('fedora','rhel','centos','rocky','alma')): return 'rpm', data.get('PRETTY_NAME','Red Hat family')
    if 'alpine' in ids: return 'alpine', data.get('PRETTY_NAME','Alpine')
    return 'other', data.get('PRETTY_NAME','GNU/Linux')

def prompt(label, default, enabled=True):
    return (input(f'{label} [{default}]: ').strip() or str(default)) if enabled else str(default)

def deployment_summary(deployment, size, unit, retention_hours, max_days, auto_block, mailing=''):
    test = deployment == 'test'
    hours = lambda h: '%d hours' % h if h % 24 or h < 48 else '%d days' % (h // 24)
    return ['Deployment: ' + deployment.upper(), '',
            'Free Locker creation: ' + ('Enabled' if test else 'Disabled (invitations and access)'),
            'Access credentials: ' + ('Not required' if test else 'Required (Words or Emojis; anonymous upload authorization)'),
            'Maximum hosted upload: %d %s%s' % (size, unit, '' if test else ' (plus one unit of rounding)'),
            'Default retention: ' + hours(retention_hours),
            'Maximum retention: %d day%s' % (max_days, '' if max_days == 1 else 's'),
            'Crypto & Payments: Enabled', 'Nearby sharing: Enabled (BETA)',
            'Abuse protection: Enabled' + ('' if auto_block else ' (automatic blocks off; administrator blocks only)'),
            'Persistent visitor logging: Disabled'] + (['Mailing list invitation: Enabled', 'Subscription page: ' + mailing] if mailing else (['Mailing list invitation: Disabled'] if test else []))

# Deployment defaults, shown and offered by install.sh (install.py --print-defaults).
# The size and retention numbers come from the recommended service plans (server/service-plans-defaults.json).
def _plan_defaults(dep):
    up, ret, mx = SP.ceilings(SP.recommended(dep), dep)
    return {'size': up // 1048576, 'unit': 'MB', 'retention_hours': ret // 3600, 'max_days': mx // 86400, 'max_days_limit': 90}
DEFAULTS = {'test': _plan_defaults('test'), 'production': _plan_defaults('production'),
            'service_plans': {'test': SP.recommended('test'), 'production': SP.recommended('production')},
            'max_active_uploads': 8, 'max_active_downloads': 32, 'min_free_mb': 512, 'max_stored_lockers': 100000, 'max_store_gb': 0,
            'abuse_backend_native': 'nftables', 'abuse_backend_docker': 'http', 'tor': True, 'short_links': True, 'auto_block': True}

GUARD_EVENTS = '/run/privacysafe-locker-guard/events.sock'
GUARD_POLICY = '/run/privacysafe-locker-guard-policy'
# HTTP-level enforcement (no kernel firewall): nginx asks the guard about automatic blocks before
# each request. If the guard can't answer, the request goes ahead (nginx's own limits still apply,
# and abuse-doctor reports it): a guard failure never takes the site down. Administrator blocks do
# not depend on the guard: nginx enforces them itself from the compiled geo file (both backends).
NGINX_GUARD_CHECK = '''    auth_request /__locker_guard_check;
    location = /__locker_guard_check { internal; proxy_pass http://locker_guard/check; proxy_http_version 1.1; proxy_set_header Connection "";
        proxy_pass_request_headers off; proxy_pass_request_body off; proxy_set_header Content-Length ""; proxy_set_header X-Locker-Peer $remote_addr;
        proxy_connect_timeout 500ms; proxy_read_timeout 1s; proxy_intercept_errors on; recursive_error_pages on; error_page 500 502 503 504 = @locker_guard_open; }
    location @locker_guard_open { internal; return 204; }
'''
APACHE_GUARD_CHECK = '''    # HTTP-level enforcement (no kernel firewall): each request is checked with the local guard.
    RewriteEngine On
    RewriteMap lockerguard "prg:/usr/local/lib/privacysafe-locker/guard-apache-map"
    RewriteCond ${lockerguard:%{REMOTE_ADDR}} =block
    RewriteRule ^ - [F,L]
'''

def about_media(prefix, onion):
    """The About page's videos, posters and captions, served by nginx from disk with limits of their
    own (at most 64 at once for everyone, 2 per visitor address, 1 MB/s each after the first
    2 MB), so promotional traffic never takes the Locker service's transfer slots or edge budget."""
    per_address = '' if onion else '        limit_conn locker_public_conn 2;\n'
    hsts = '' if onion else '        add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;\n'
    robots = 'noindex, nofollow, noarchive, nocache, nosnippet, noimageindex, noai, noimageai' if onion else 'noai, noimageai'
    return ('    # The About page\'s videos: from disk, apart from the Locker service (docs/ABUSE_PROTECTION.md).\n'
            '    location ^~ /about/media/ {\n'
            '        alias %s/client/about/media/;\n'
            '        limit_except GET { deny all; }\n'
            '%s'
            '        limit_conn locker_about_conn 64;\n'
            '        limit_rate_after 2m;\n'
            '        limit_rate 1m;\n'
            '        sendfile on;\n'
            '        types { video/mp4 mp4; image/jpeg jpg; text/vtt vtt; application/json json; }\n'
            '        default_type application/octet-stream;\n'
            '        add_header Cache-Control "public, max-age=604800" always;\n'
            '        add_header X-Content-Type-Options "nosniff" always;\n'
            '        add_header Content-Security-Policy "default-src \'none\'; sandbox" always;\n'
            '        add_header Cross-Origin-Resource-Policy "same-origin" always;\n'
            '        add_header X-Robots-Tag "%s" always;\n'
            '%s'
            '    }\n') % (prefix, per_address, robots, hsts)

def check_signup_url(v):
    # The operator's own mailing-list page (free deployments): https, a host name, no user name or
    # password, no spaces or control characters. Locker never fetches it; visitors open it themselves.
    from urllib.parse import urlsplit
    if not v or len(v) > 2048 or re.search(r'[\x00-\x20\x7f-\x9f"\'<>`\\]', v): raise ValueError('Signup form URL: give an https:// address')
    try: u = urlsplit(v)
    except ValueError: raise ValueError('Signup form URL: give an https:// address')
    if u.scheme != 'https' or u.username or u.password or not u.hostname or not re.fullmatch(r'(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]', u.hostname, re.I):
        raise ValueError('Signup form URL: give an https:// address with a host name and no user name or password')
    return v

def check_email(v):
    if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', v): raise ValueError('Invalid contact email')
    return v

def check_host(v):
    if not re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9.-]{0,250}', v) or '..' in v:
        raise ValueError('Invalid hostname')
    return v.lower()

SYSTEM_DIRS = {'/', '/bin', '/boot', '/dev', '/etc', '/home', '/lib', '/lib64', '/media', '/mnt', '/opt',
               '/proc', '/root', '/run', '/sbin', '/srv', '/sys', '/tmp', '/usr', '/var', '/var/lib', '/var/tmp'}

def check_install_path(value, name):
    """An absolute, plain path (letters, digits, '.', '_', '-'), never a system directory itself."""
    p = str(value).rstrip('/')
    if not re.fullmatch(r'(?:/[A-Za-z0-9._-]+)+', p) or any(part in ('.', '..') for part in p.split('/')):
        raise ValueError(f'{name} must be an absolute path of letters, digits, ".", "_" and "-"')
    if p in SYSTEM_DIRS: raise ValueError(f'{name} must not be the system directory {p}')
    return p

def inside(child, parent):
    return child == parent or child.startswith(parent + '/')

def nginx_ai_agent_map():
    """Generate nginx PCRE rules from the same local names used by Node."""
    names = json.loads((ROOT / 'server' / 'ai-agent-names.json').read_text(encoding='utf-8'))
    rules = []
    for name in names:
        if name.startswith('__usage_'):
            continue
        # Escape regex metacharacters, then nginx quoted-string metacharacters.
        literal = re.sub(r'([.\\+*?\[\]^$(){}|])', r'\\\1', name)
        pattern = '~*(?:^|[^a-z0-9_])' + literal + '(?:$|[^a-z0-9_])'
        quoted = pattern.replace('\\', '\\\\').replace('"', '\\"')
        rules.append('    "' + quoted + '" 1;')
    return '\n'.join(rules)

def www_redirect_block(domain, www):
    """The alias answers over HTTPS only to redirect to the canonical name: one origin, one set of links."""
    cert, key = '/etc/letsencrypt/live/%s/fullchain.pem' % domain, '/etc/letsencrypt/live/%s/privkey.pem' % domain
    return ('# %s redirects to %s: one origin, one set of links, one browser storage area.\n'
            'server {\n    if ($locker_admin_block) { return 403; }\n    listen 443 ssl;\n    listen [::]:443 ssl;\n    server_name %s;\n'
            '    access_log off;\n    error_log /dev/null crit;\n'
            '    ssl_certificate %s;\n    ssl_certificate_key %s;\n'
            '    ssl_protocols TLSv1.3;\n    ssl_ecdh_curve '+tls_groups()+';\n    ssl_early_data off;\n    ssl_session_tickets off;\n'
            '    server_tokens off;\n    client_header_timeout 15s;\n    limit_req zone=locker_public_req burst=80 nodelay;\n'
            '    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;\n'
            '    return 301 https://%s$request_uri;\n}\n') % (www, domain, www, cert, key, domain)


def www_redirect_block_apache(domain, www):
    cert, key = '/etc/letsencrypt/live/%s/fullchain.pem' % domain, '/etc/letsencrypt/live/%s/privkey.pem' % domain
    return ('# %s redirects to %s: one origin, one set of links, one browser storage area.\n'
            '<VirtualHost *:443>\n    ServerName %s\n    CustomLog /dev/null common\n    ErrorLog /dev/null\n'
            '    SSLEngine on\n    SSLCertificateFile %s\n    SSLCertificateKeyFile %s\n'
            '    SSLProtocol -all +TLSv1.3\n    SSLSessionTickets off\n'
            '    Header always set Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"\n'
            '    RewriteEngine On\n    RewriteRule ^ https://%s%%{REQUEST_URI} [R=301,L,NE]\n</VirtualHost>\n') % (www, domain, www, cert, key, domain)


# TLS key exchange (D56, D59): post-quantum first where the server's OpenSSL has it (3.5 or
# later): SecP384r1MLKEM1024 (ML-KEM-1024 with P-384, the CNSA 2.0 level) for clients that
# offer it, then X25519MLKEM768 (ML-KEM-768 with X25519: the only post-quantum exchange
# today's browsers offer, so without it browsers would get none). The only classical
# fallback is P-384: no plain X25519, no P-256. Certificates are ECDSA P-384 (no
# post-quantum certificates exist in the web PKI yet).
def unfilled(body, name):
    # A placeholder left in a generated file would only fail later, when the web server starts.
    left = sorted(set(re.findall(r'__[A-Z][A-Z0-9_]*__', body)))
    if left: raise SystemExit('internal error: %s has unfilled placeholders: %s' % (name, ', '.join(left)))

def openssl_version():
    import subprocess as _sp
    try: v = _sp.run(['openssl', 'version'], capture_output=True, text=True, timeout=10).stdout or ''
    except Exception: v = ''
    m = re.match(r'OpenSSL \d+\.\d+\.\d+\w*', v)
    return m.group(0) if m else ''

def tls_groups():
    # An explicit list, never one built with OpenSSL's DEFAULT keyword (CVE-2026-2673: OpenSSL 3.5.0
    # to 3.5.5 could then fail to pick the hybrid).
    m = re.match(r'OpenSSL (\d+)\.(\d+)', openssl_version())
    pq = bool(m) and (int(m.group(1)), int(m.group(2))) >= (3, 5)
    return ('SecP384r1MLKEM1024:X25519MLKEM768:' if pq else '') + 'secp384r1'

def pq_readiness(tor):
    # The post-quantum readiness guide's labels: WARN where something should change, and the
    # "accepted for now" list every time, so "as good as it can be" is never read as "safe".
    out = ['', '## Post-quantum readiness', 'Key exchange comes first: traffic recorded today is protected only by the key exchange used when it was sent ("harvest now, decrypt later").']
    if 'MLKEM' in tls_groups():
        out.append('check  HTTPS: TLS 1.3 only; key exchange SecP384r1MLKEM1024 (ML-KEM-1024 with P-384) first, then X25519MLKEM768, then classical P-384. No P-256, no classical X25519.')
    else:
        v = openssl_version() or 'This OpenSSL'
        out.append('WARN   ' + v + ' has no ML-KEM, so HTTPS key exchange is classical P-384 only and recorded traffic is open to "harvest now, decrypt later". '
                   'Install on a release with OpenSSL 3.5 or later (Ubuntu 26.04 LTS, Debian 13), or put a TLS terminator on OpenSSL 3.5 in front, then run this installer again.')
    out += ['check  Certificates: ECDSA P-384 (Certbot --key-type ecdsa --elliptic-curve secp384r1).',
            'check  Files: AES-256-GCM with 256-bit keys made on the device; the server never has a key.',
            'info   Each link carries its file\'s key: senders should share links over a channel with post-quantum key exchange, so a recording of the link cannot be decrypted later.',
            'Accepted for now, with a warning (no stronger option exists yet):',
            'WARN   Browsers support only the X25519MLKEM768 hybrid. It stays second so browsers never fall back to classical key exchange; its classical half is a 256-bit curve.',
            'WARN   No post-quantum web certificates exist yet; P-384 certificates are the strongest available.',
            'WARN   Anonymous upload authorization uses RSA-4096 blind signatures; no standard post-quantum blind signature exists yet. Each issuer key is accepted for at most 5 minutes, so forging a token would need a quantum computer within that time; tokens stay unlinkable whatever happens later. NIST deprecates RSA after 2030 and disallows it after 2035.',
            'WARN   Nearby (beta) uses the browser\'s WebRTC: the browser makes its own DTLS certificate (usually ECDSA P-256) and key exchange; no server setting changes them. The files inside are encrypted with keys exchanged through the camera codes, which never cross the network.']
    if tor:
        out.append('WARN   Tor: the circuit handshake is X25519 and onion addresses are Ed25519, by protocol. Keep tor and OpenSSL current: Tor 0.4.8.17 or later on OpenSSL 3.5 adds ML-KEM to the links between relays.')
    return out

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--mode', choices=['native','docker'], help='deployment type; otherwise prompt')
    p.add_argument('--node-bin', default='/opt/privacysafe-locker-runtime/node/bin/node', help='Node.js for native installs (default: the verified official runtime from deploy/install-node.py)')
    p.add_argument('--webserver', choices=['nginx','apache','none'], help='reverse proxy; none = template-free')
    p.add_argument('--tor', action='store_true', help='generate optional loopback-only Tor configuration')
    p.add_argument('--onion-host', help='existing v3 onion hostname (optional)')
    p.add_argument('--tor-port', type=int, default=9080)

    p.add_argument('--domain', help='public domain (the canonical address)')
    p.add_argument('--www', choices=['yes','no'], default='yes', help='also serve the www alias (www.DOMAIN, or the bare domain if DOMAIN starts with www.), redirecting to DOMAIN')
    p.add_argument('--short-domain', default=None, help="optional short-link domain of your own (for example a short .to name), on this same server; its DNS must point here. Default: the Locker's own address")
    p.add_argument('--short-www', choices=['yes','no'], default=None, help='also serve www.SHORT-DOMAIN (default: yes for a bare domain, no for a subdomain)')
    p.add_argument('--disable-short-links', action='store_true', help='turn off built-in short links (they are on by default)')
    p.add_argument('--enable-short-links', action='store_true', help='built-in short links (the default; kept for older scripts)')
    p.add_argument('--support-email')
    p.add_argument('--mailing-list-url', default='', help='TEST only: your own mailing-list signup page (https), offered to visitors once per session as an optional invitation; Locker never collects email addresses')
    p.add_argument('--privacy-url', help="this server's privacy and terms page (https: URL); hidden if unset")
    p.add_argument('--terms-url', help="this server's terms of service (https: URL); hidden if unset")
    p.add_argument('--security-url', help="this server's security and vulnerability disclosure policy (https: URL); hidden if unset")
    p.add_argument('--about-privacysafe', choices=['yes', 'no'], default='no', help="show PrivacySafe's team, ecosystem and newsletter on the About page (PrivacySafe's own deployments)")
    p.add_argument('--abuse-url', help='where people report abuse (https: or mailto:); defaults to the support email')
    p.add_argument('--deployment', choices=['test','production'], help='TEST (default): free and open to everyone, 25 MB, up to 3 days. PRODUCTION: access-controlled (invitations, tiers, anonymous upload authorization), 100 MB, up to 14 days')
    p.add_argument('--max-size', type=int, default=None, help='advertised integer limit; default 25 (TEST, exact) or 100 (PRODUCTION)')
    p.add_argument('--max-retention-days', type=int, default=None, help='longest expiry for the plans this server enforces, 1-90 days; default from the plans (TEST: Free 3 days; PRODUCTION: up to Pro\'s 30)')
    p.add_argument('--service-plans', default=None, help='a JSON file with "service_plans" (deploy/service_plans.py edit FILE makes one); default: the recommended plans')
    p.add_argument('--paid-plans-announcement', choices=['yes', 'no'], default=None, help='TEST: announce the paid plans as coming soon (Plans & FAQ, and the invitation with a signup page); default no')
    p.add_argument('--abuse-backend', choices=['auto','nftables','http'], default='auto', help='where blocks are enforced: nftables (kernel; native default) or http (the web server asks the guard; Docker default, or a shared host)')
    p.add_argument('--abuse-scope', choices=['locker','locker-ports','host'], default='locker', help='nftables only: Locker traffic to this host on ports 80/443 (default; never forwarded traffic), or every port of this host (an explicit advanced choice)')
    p.add_argument('--abuse-address', action='append', default=[], metavar='IP', help='nftables only, repeatable: limit enforcement to these local addresses of Locker (a host with several addresses)')
    p.add_argument('--auto-block', choices=['yes','no'], default='yes', help='automatic, expiring blocks of abusive sources (default yes; administrator blocks work either way)')
    p.add_argument('--max-unit', choices=['B', 'KB', 'MB', 'GB'], default='MB', help='size unit (binary: 1 MB = 1,048,576 bytes); default MB')
    p.add_argument('--retention-hours', type=int, default=None, help='default expiry for the enforced plans; default from the plans (24)')
    p.add_argument('--cleanup-seconds', type=int, default=60)
    p.add_argument('--external-cleanup', action='store_true', help='also generate external cron example')
    p.add_argument('--cron-minutes', type=int, default=5)
    p.add_argument('--access', choices=['yes','no'], default=None, help='older spelling: yes = --deployment production, no = --deployment test')
    p.add_argument('--rate-limit', type=int, default=30, help='upload attempts per minute')
    p.add_argument('--default-tier', choices=['Starter', 'Plus', 'Max', 'Pro'], default=None, help='tier for members without one set (see docs/UPLOAD_ALLOWANCE.md; change per grant with locker-admin)')
    p.add_argument('--no-upload-allowance', action='store_true', help='turn the per-member upload allowance off')
    p.add_argument('--max-active-uploads', type=int, default=8, help='simultaneous encrypted uploads, service-wide')
    p.add_argument('--max-account-uploads', type=int, default=4, help='simultaneous uploads per signed-in access (each plan sets its own, up to this)')
    p.add_argument('--max-active-downloads', type=int, default=32, help='simultaneous encrypted downloads')
    p.add_argument('--min-free-mb', type=int, default=512, help='disk capacity to preserve after reserving upload slots')
    p.add_argument('--public-rate', type=int, default=20, help='nginx public requests per second per source IP')
    p.add_argument('--public-upload-rate', type=int, default=6, help='nginx public upload requests per minute per source IP')
    p.add_argument('--public-access-rate', type=int, default=30, help='nginx access API requests per minute per source IP')
    p.add_argument('--edge-rate', type=int, default=1000, help='nginx service-wide requests per second for all Locker services together (shared edge budget, never per visitor)')
    p.add_argument('--edge-burst', type=int, default=2000, help='nginx service-wide request burst above --edge-rate')
    p.add_argument('--edge-connections', type=int, default=1024, help='nginx service-wide concurrent requests to the Locker services')
    p.add_argument('--onion-rate', type=int, default=60, help='onion nginx service-wide requests per second')
    p.add_argument('--onion-upload-rate', type=int, default=10, help='onion nginx service-wide uploads per second')
    p.add_argument('--disable-tor-pow', action='store_true', help='disable Tor dynamic proof-of-work (not recommended)')
    p.add_argument('--tor-intro-rate', type=int, default=20, help='Tor introduction requests per second')
    p.add_argument('--tor-intro-burst', type=int, default=100, help='Tor introduction burst')
    p.add_argument('--tor-pow-queue-rate', type=int, default=30, help='Tor rendezvous requests per second')
    p.add_argument('--tor-pow-queue-burst', type=int, default=100, help='Tor rendezvous burst')
    p.add_argument('--tor-max-streams', type=int, default=200, help='per Tor rendezvous circuit stream cap')
    p.add_argument('--prefix', default='/opt/privacysafe-locker', help='where the application is installed (default /opt/privacysafe-locker)')
    p.add_argument('--data-dir', default='/var/lib/privacysafe-locker', help='native: where private data is kept, outside any web root (default /var/lib/privacysafe-locker)')
    p.add_argument('--output', type=Path, default=ROOT/'deploy'/'generated')
    p.add_argument('--max-store-gb', type=int, default=0, help='all stored Lockers together, in GB (binary); 0 = no ceiling (the free-disk reserve still applies)')
    p.add_argument('--max-stored-lockers', type=int, default=100000, help='number of stored Lockers, service-wide (0 = no ceiling)')
    p.add_argument('--non-interactive', action='store_true')
    p.add_argument('--print-defaults', action='store_true', help='print the defaults that install.sh shows (JSON) and exit; changes nothing')
    a = p.parse_args()
    if a.print_defaults:
        # The one source of the defaults install.sh displays and offers (no separate copies there).
        print(json.dumps(DEFAULTS)); return
    family, pretty = detect_os()
    print('Detected operating system:', pretty)
    if family == 'unsupported' and a.mode != 'docker':
        raise ValueError('Use GNU/Linux for native service installation')
    interactive = not a.non_interactive
    # Native installs use the verified official Node.js 26 runtime (deploy/install-node.py). Other targets use Docker.
    raw = {}
    try:
        for line in Path('/etc/os-release').read_text().splitlines():
            if '=' in line:
                k, v = line.split('=', 1); raw[k] = v.strip().strip('\"')
    except OSError: pass
    # Deployment: TEST unless PRODUCTION is chosen. Contradictory choices are refused, never guessed.
    deployment = a.deployment
    if a.access is not None:
        implied = 'production' if a.access == 'yes' else 'test'
        if deployment and deployment != implied:
            raise ValueError(f'--deployment {deployment} contradicts --access {a.access}; choose one')
        deployment = deployment or implied
    if deployment is None:
        if interactive:
            print('\nPrivacySafe Locker deployment\n\n  1. TEST - Free and open to everyone (default)\n  2. PRODUCTION - Access-controlled deployment\n')
            choice = prompt('Select deployment', '1', True).strip().lower()
            if choice in ('1', 'test'): deployment = 'test'
            elif choice in ('2', 'production'): deployment = 'production'
            else: raise ValueError('Choose 1 (TEST) or 2 (PRODUCTION)')
        else: deployment = 'test'
    default_mode = 'native'   # every supported system: the verified official Node.js runtime (install-node.py)
    mode = a.mode or (prompt('Deployment (native/docker)', default_mode, interactive).lower())
    if mode not in ('native','docker'): raise ValueError('Deployment must be native or docker')
    domain = check_host(a.domain or prompt('Public domain', 'locker.example.org', interactive))
    short_domain = check_host(a.short_domain).lower() if a.short_domain else domain
    domain_alias = domain[4:] if domain.startswith('www.') else 'www.' + domain
    if a.short_domain and short_domain in (domain, domain_alias):
        raise ValueError('The short-link domain must differ from the Locker address (leave it out to use the Locker address)')
    if a.short_domain and short_domain.endswith('.onion'):
        raise ValueError('The short-link domain must be a public domain; onion visitors always get links on the onion address')
    short_www_on = (a.short_www or ('no' if short_domain.count('.') >= 2 and not short_domain.startswith('www.') else 'yes')) == 'yes'
    short_www = (short_domain[4:] if short_domain.startswith('www.') else 'www.' + short_domain) if (a.short_domain and short_www_on) else ''
    if a.enable_short_links and a.disable_short_links: raise ValueError('Choose only one short-link option')
    short_enabled = not a.disable_short_links   # on by default (secure default: the secret stays in the link fragment)
    webserver = a.webserver or prompt('Reverse proxy (nginx/apache/none)', 'nginx', interactive).lower()
    if webserver not in ('nginx','apache','none'): raise ValueError('Invalid reverse proxy')
    tor = a.tor or (prompt('Generate optional Tor configuration (yes/no)', 'no', interactive).lower() == 'yes')
    if tor and not 1024 <= a.tor_port <= 65535: raise ValueError('Tor listener port must be 1024-65535')
    onion = a.onion_host or (prompt('Existing v3 onion hostname (blank to configure later)', '', interactive) if tor else '')
    if onion and not re.fullmatch(r'[a-z2-7]{56}\.onion',onion): raise ValueError('Invalid v3 onion hostname')
    # Optional: the operator's own contact, shown in Settings. Nothing about users is collected.
    support = a.support_email or prompt('Support contact email (optional, blank for none)', '', interactive)
    if support: support = check_email(support)
    test = deployment == 'test'
    mailing = check_signup_url(a.mailing_list_url) if a.mailing_list_url else ''
    if mailing and not test: raise ValueError('--mailing-list-url applies to TEST (free access) only; PRODUCTION keeps the access screen')
    guard_backend = a.abuse_backend if a.abuse_backend != 'auto' else ('http' if mode == 'docker' else 'nftables')
    if a.abuse_backend == 'nftables' and mode == 'docker':
        raise ValueError('--abuse-backend nftables needs the guard on the host; with Docker use http (see docs/ABUSE_PROTECTION.md)')
    if test and (a.default_tier is not None or a.no_upload_allowance):
        raise ValueError('--default-tier and --no-upload-allowance apply to PRODUCTION only (TEST has no access or allowances)')
    if a.default_tier is None: a.default_tier = 'Starter'
    allow = not test
    max_unit = a.max_unit
    # TEST sizes are exact (25 MB means 26,214,400 bytes of plaintext); PRODUCTION keeps one unit of
    # rounding headroom, as before.
    exact = test
    # Service plans: the operator's file or the recommended plans. The older size and retention
    # options change the plans this server enforces (Free on TEST, the paid plans on PRODUCTION).
    if a.service_plans:
        doc = json.load(open(a.service_plans, encoding='utf-8'))
        plans = doc.get('service_plans', doc)
        ddos_extra = doc.get('ddos', {}) if isinstance(doc.get('ddos'), dict) else {}
    else: plans, ddos_extra = SP.recommended(deployment), {}
    if a.paid_plans_announcement is not None: plans['paid_plans_announcement'] = a.paid_plans_announcement == 'yes'
    if a.max_retention_days is not None and not 1 <= a.max_retention_days <= 90: raise ValueError('--max-retention-days must be 1-90')
    if a.retention_hours is not None and not 1 <= a.retention_hours <= 2160: raise ValueError('--retention-hours must be 1-2160')
    for ep in SP.enforced(plans, deployment):
        if a.max_size is not None: ep['max_upload_bytes'] = a.max_size * {'B': 1, 'KB': 1024, 'MB': 1048576, 'GB': 1073741824}[max_unit]
        if a.max_retention_days is not None: ep['max_retention_seconds'] = a.max_retention_days * 86400
        if a.retention_hours is not None: ep['default_retention_seconds'] = a.retention_hours * 3600
    SP.validate(plans)
    plan_up, plan_ret, plan_max = SP.ceilings(plans, deployment)
    if a.max_size is None:
        if plan_up % 1048576 == 0: max_unit, plan_size = 'MB', plan_up // 1048576
        elif plan_up % 1024 == 0: max_unit, plan_size = 'KB', plan_up // 1024
        else: max_unit, plan_size = 'B', plan_up
    else: plan_size = a.max_size
    if a.retention_hours is None: a.retention_hours = max(1, plan_ret // 3600)
    if a.max_retention_days is None: a.max_retention_days = max(1, -(-plan_max // 86400))
    max_size = int(prompt('Displayed maximum file size (' + max_unit + ')', plan_size, interactive))
    scale = {'B': 1, 'KB': 1024, 'MB': 1048576, 'GB': 1073741824}[max_unit]   # binary, shown as KB/MB/GB
    # The round-up is ALWAYS at most one unit for B/KB/MB, but exactly 100 MB for GB.
    rounding = 0 if exact else 107374182 if max_unit == 'GB' else scale
    max_plain = max_size * scale + rounding
    # PLK3 maximum: 24-byte header + 4096-byte metadata + 16-byte
    # metadata tag + 16-byte tag for each 1 MiB plaintext record.
    step = 1 << max(0, max_plain.bit_length() - 4)
    padded = max(262144, ((max_plain + step - 1) // step) * step)
    overhead = 24 + 4096 + 16 + 16 * ((padded + 1048576 - 1) // 1048576)
    max_cipher = padded + overhead
    proxy_bytes = max_cipher + 2 * 1048576
    proxy_mb = (proxy_bytes + 1048575) // 1048576   # nginx's m suffix is MiB
    retention = int(prompt('Retention (hours)', a.retention_hours, interactive))
    clean = int(prompt('Application cleanup interval (seconds)', a.cleanup_seconds, interactive))
    max_retention_days = int(prompt('Longest expiry a sender may choose (days)', a.max_retention_days if a.max_retention_days is not None else DEFAULTS[deployment]['max_days'], interactive))
    rate = int(prompt('Upload rate limit (requests/minute)', a.rate_limit, interactive))
    ext = a.external_cleanup or (prompt('Generate optional external cron cleanup (yes/no)', 'yes', interactive).lower() == 'yes')
    cron = int(prompt('Cron cadence (minutes)', a.cron_minutes, interactive)) if ext else a.cron_minutes
    if not 1 <= max_size or max_cipher > 2147483648: raise ValueError('Advertised maximum or encrypted ceiling is outside the supported size range')
    if not 1 <= retention <= 8760: raise ValueError('Retention must be 1-8760 hours')
    if not 1 <= max_retention_days <= 90: raise ValueError('--max-retention-days must be 1-90')
    if retention > max_retention_days * 24: raise ValueError('Default retention must not exceed the longest expiry (--max-retention-days)')
    if not 10 <= clean <= 86400: raise ValueError('Cleanup interval must be 10-86400 seconds')
    if not 1 <= cron <= 59: raise ValueError('Cron minutes must be 1-59')
    if not 1 <= rate <= 10000: raise ValueError('Rate limit must be 1-10000')
    caps = [('max-active-uploads',a.max_active_uploads,1,64),
            ('max-account-uploads',a.max_account_uploads,1,16),
            ('max-active-downloads',a.max_active_downloads,1,512),
            ('min-free-mb',a.min_free_mb,0,1048576),
            ('public-rate',a.public_rate,1,1000),
            ('public-upload-rate',a.public_upload_rate,1,1000),
            ('public-access-rate',a.public_access_rate,1,1000),
            ('edge-rate',a.edge_rate,10,100000),
            ('edge-burst',a.edge_burst,0,1000000),
            ('edge-connections',a.edge_connections,16,100000),
            ('onion-rate',a.onion_rate,1,1000),
            ('onion-upload-rate',a.onion_upload_rate,1,1000),
            ('tor-intro-rate',a.tor_intro_rate,1,1000),
            ('tor-intro-burst',a.tor_intro_burst,1,10000),
            ('tor-pow-queue-rate',a.tor_pow_queue_rate,1,1000),
            ('tor-pow-queue-burst',a.tor_pow_queue_burst,1,10000),
            ('tor-max-streams',a.tor_max_streams,10,65535)]
    for name,value,low,high in caps:
        if not low <= value <= high: raise ValueError('Invalid '+name)
    if a.max_account_uploads > a.max_active_uploads: raise ValueError('Per-account uploads must not exceed global uploads')
    if a.tor_intro_burst < a.tor_intro_rate or a.tor_pow_queue_burst < a.tor_pow_queue_rate:
        raise ValueError('Tor bursts must be >= their sustained rates')
    out = a.output.resolve()
    if out.exists() and any(out.iterdir()):
        raise ValueError(f'Destination is nonempty: {out}. Use a fresh output directory to avoid overwriting secrets.')
    out.mkdir(parents=True, exist_ok=True)
    (out/'config').mkdir(exist_ok=True)
    isdocker = mode == 'docker'
    prefix = check_install_path(a.prefix, '--prefix')
    node_bin = check_install_path(a.node_bin, '--node-bin')
    data_dir = check_install_path(a.data_dir, '--data-dir')
    if inside(data_dir, prefix) or inside(prefix, data_dir):
        raise ValueError('--data-dir and --prefix must be separate (private data never inside the application)')
    # Private data lives in a folder with a random name, generated for this deployment, so its
    # location can't be guessed from the source. The real protection is that it is outside every
    # web root and readable only by the service user; the random name is defense in depth.
    label = secrets.token_hex(12)
    data_root = ('/data' if isdocker else data_dir) + '/' + label
    private = data_root
    client = '/app/client' if isdocker else prefix + '/client'
    DATA_DIRS = ('store', 'temporary', 'reservations', 'accounts', 'short-links')
    cfg = {
        'delete_key': secrets.token_hex(32),
        'maximum_file_size': max_cipher,
        'maximum_plaintext_file_size': max_plain,
        'display_file_size': dict({'value': max_size, 'unit': max_unit}, **({'exact': True} if exact else {})),
        'deployment': deployment,
        'lifecycle': {'retention_seconds': retention*3600,'max_retention_seconds': max_retention_days*86400,'cleanup_interval_seconds': clean},
        'upload_rate_limit': {'enabled': True,'max_requests': rate,'window_seconds': 60},
        'ddos': {'max_active_uploads':a.max_active_uploads,
                 'max_active_uploads_per_account':a.max_account_uploads,
                 'max_active_downloads':a.max_active_downloads,
                 'min_free_bytes':a.min_free_mb*1048576,
                 'max_store_bytes':a.max_store_gb*1073741824, 'max_stored_objects':a.max_stored_lockers,
                 'header_timeout_seconds':15,
                 'request_timeout_seconds':1800,
                 'socket_idle_timeout_seconds':120,
                 # TEST is open to everyone: a service-wide budget of new ciphertext (2 GiB in any 10
                 # minutes) bounds what a distributed flood of small uploads can store. 0 = off.
                 'upload_bytes_per_10_minutes': 2147483648 if test else 0},
        # temporary and store share one folder, so they are on one filesystem (atomic publish).
        'path': {'store':private+'/store','client':client,'temp':private+'/temporary','reservations':private+'/reservations',
                 'short_links':private+'/short-links'},
        'short_links': {'enabled': short_enabled, 'domain': short_domain, **({'www': bool(short_www)} if short_domain != domain else {})},
        'abuse_protection': {'events_socket': GUARD_EVENTS},
        'nearby': {'enabled': True},  # D49: on by default, labeled beta; set False to switch off
        'http': {'enabled':True,'listen':(':8080' if isdocker else '127.0.0.1:8080')}, 'https':{'enabled':False,'listen':':443'},
        'public_origin':f'https://{domain}',
        'onion_service': {'hostname': onion},
        'access': {'enabled': allow, 'secret':secrets.token_hex(32),
                   'accounts_dir':private+'/accounts',
                   # Upload allowance per member, from their tier (or a custom limit staff set);
                   # refills continuously. No upload history is kept.
                   # Simultaneous uploads per member come from each plan.
                   'quota':{'enabled': not a.no_upload_allowance, 'default_tier': a.default_tier}},
        # Plan names, allowances, sizes, retention and opens: the one definition (server/service-plans.js).
        'service_plans': plans
    }
    for k, v in ddos_extra.items():
        if k in ('max_active_uploads', 'max_active_downloads', 'max_upload_starts_per_minute', 'max_requests_per_second',
                 'storage_warning_percent', 'storage_elevated_percent', 'storage_restrict_percent', 'storage_emergency_percent'): cfg['ddos'][k] = v
    if cfg['ddos']['max_active_uploads_per_account'] > cfg['ddos']['max_active_uploads']: cfg['ddos']['max_active_uploads_per_account'] = cfg['ddos']['max_active_uploads']
    if support: cfg['access']['support_email'] = support
    # Public market prices for Crypto & Payments, written by the separate market-data
    # service (tools/market-data) and served as /public-data/market-prices.json.
    if not isdocker: cfg['market_data'] = {'file': prefix + '/public-data/market-prices.json'}
    links = {}
    for key, value in (('privacy', a.privacy_url), ('abuse', a.abuse_url), ('terms', a.terms_url), ('security', a.security_url)):
        if not value: continue
        ok = re.fullmatch(r'https://[^\s"\'<>`\\]+', value) or (key == 'abuse' and re.fullmatch(r'mailto:[^\s"\'<>`\\@]+@[^\s"\'<>`\\]+', value))
        if not ok: sys.exit('--%s-url must be an https: address%s' % (key, ' or a mailto: address' if key == 'abuse' else ''))
        links[key] = value
    if links: cfg['links'] = links
    # The public About page (/about/): product, videos, plans and FAQ from this configuration.
    cfg['about'] = {'enabled': True, 'privacysafe': a.about_privacysafe == 'yes'}
    # Free deployments: the operator's own mailing-list page, or off.
    if test: cfg['mailing_list'] = {'enabled': bool(mailing), 'url': mailing}
    # Privacy Pass (D51, D53, D54): with access on, uploads are always authorized with anonymous
    # tokens by two services: the issuer (access records, allowances, signing keys) and the
    # upload service (public epoch manifest and the encrypted store). There is no direct mode.
    # Without access there are no accounts, so there is nothing to authorize.
    split = allow
    role_root = {'issuer': data_root + '/issuer', 'upload': data_root + '/upload'}; manifest_dir = data_root + '/manifest'
    issuer_addr = '127.0.0.1:8081' if split else '127.0.0.1:8080'
    if split:
        import copy
        cfg['upload_authorization'] = 'private-token'
        def role_paths(root): return {'store':root+'/store','client':client,'temp':root+'/temporary','reservations':root+'/reservations','short_links':root+'/short-links'}
        issuer = copy.deepcopy(cfg); issuer['path'] = role_paths(role_root['issuer']); issuer['delete_key'] = secrets.token_hex(32)
        issuer['access']['accounts_dir'] = role_root['issuer'] + '/accounts'; issuer['http']['listen'] = ':8080' if isdocker else issuer_addr
        issuer['privacy_pass'] = {'role': 'issuer', 'manifest_dir': manifest_dir, 'classes_per_doubling': 8, 'forbidden_paths': [role_root['upload']]}
        upload = copy.deepcopy(cfg); upload['path'] = role_paths(role_root['upload']); upload.pop('access', None)
        if support: upload['support_email'] = support   # shown in Settings and Setup; the upload service has no access section
        for k in ('provisioning', 'plans'): upload.pop(k, None)
        upload['privacy_pass'] = {'role': 'upload', 'manifest_dir': manifest_dir, 'state_file': role_root['upload'] + '/privacy-pass-verifier.json', 'forbidden_paths': [role_root['issuer']]}
        for name, c in (('issuer', issuer), ('upload', upload)):
            f = out/'config'/(name + '.conf'); f.write_text(json.dumps(c, indent=2)+'\n', encoding='utf-8'); f.chmod(0o600)
    else:
        cfg['upload_authorization'] = 'direct'   # open service: no access, no credential
    conf = out/'config'/'server.conf'
    conf.write_text(json.dumps(cfg, indent=2)+'\n', encoding='utf-8')
    # Abuse protection: the guard's own settings (/etc/privacysafe-locker/abuse.conf). Nothing in it
    # can keep automatic blocks or log visitors; those are not settings (docs/ABUSE_PROTECTION.md).
    scope = 'locker' if a.abuse_scope == 'locker-ports' else a.abuse_scope
    for ip in a.abuse_address:
        try: addr = ipaddress.ip_address(ip)
        except ValueError: sys.exit('--abuse-address must be an IP address of this server')
        if addr.is_loopback or addr.is_link_local or addr.is_unspecified: sys.exit('--abuse-address: loopback, link-local and unspecified addresses are not Locker\'s public addresses')
    abuse_conf = {'backend': guard_backend, 'scope': scope, 'automatic_blocking': a.auto_block == 'yes'}
    if a.abuse_address and guard_backend == 'nftables': abuse_conf['destination_addresses'] = [str(ipaddress.ip_address(x)) for x in a.abuse_address]
    (out/'abuse.conf').write_text(json.dumps(abuse_conf, indent=2) + '\n', encoding='utf-8')
    conf.chmod(0o600)
    # Paths for deploy/apply-native.sh (shell) and deploy/bootstrap-host.py (JSON). Every value
    # passed check_install_path or is a fixed name, so the shell file is safe to source.
    www_domain = ((domain[4:] if domain.startswith('www.') else 'www.' + domain) if a.www == 'yes' else '')
    dirs = [data_root + '/' + d for d in DATA_DIRS]
    paths = {'mode': mode, 'prefix': prefix,
             'data_dir': data_dir if not isdocker else '/data', 'data_root': data_root, 'dirs': dirs, 'node': node_bin, 'www': www_domain or None}
    (out/'config'/'install-paths.json').write_text(json.dumps(paths, indent=2)+'\n', encoding='utf-8')
    role_dirs = {r: ' '.join([role_root[r] + '/' + d for d in ('store','temporary','reservations','short-links')] + ([role_root[r] + '/accounts'] if r == 'issuer' else [])) for r in role_root}
    (out/'config'/'install-paths.env').write_text(
        "PREFIX='%s'\nDATA='%s'\nDATA_ROOT='%s'\nDIRS='%s'\nNODE='%s'\nSPLIT='%s'\nMANIFEST='%s'\nISSUER_ROOT='%s'\nUPLOAD_ROOT='%s'\nISSUER_DIRS='%s'\nUPLOAD_DIRS='%s'\n" % (paths['prefix'], paths['data_dir'], data_root, ' '.join(dirs), node_bin,
        'yes' if split else 'no', manifest_dir, role_root['issuer'], role_root['upload'], role_dirs['issuer'], role_dirs['upload']), encoding='utf-8')
    placeholders = {'__AI_AGENT_MAP__': nginx_ai_agent_map() if webserver == 'nginx' else '',
                    '__DOMAIN__': domain,
                    '__TLS_GROUPS__': tls_groups(),
                    '__ISSUER_ADDR__': issuer_addr,
                    '__EDGE_APP__': '127.0.0.1:8070', '__EDGE_ISSUER__': '127.0.0.1:8071',
                    '__EDGE_RATE__': str(a.edge_rate), '__EDGE_BURST__': str(a.edge_burst), '__EDGE_CONN__': str(a.edge_connections),
                    '__WWW_DOMAIN__': www_domain,
                    '__WWW_TLS_REDIRECT__': (www_redirect_block_apache if webserver == 'apache' else www_redirect_block)(domain, www_domain) if www_domain else '',
                    '__CERT__': '/etc/letsencrypt/live/'+domain+'/fullchain.pem',
                    '__KEY__': '/etc/letsencrypt/live/'+domain+'/privkey.pem',
                    '__BODY_LIMIT__': str(proxy_mb),
                    '__BODY_LIMIT_BYTES__': str(proxy_bytes),
                    '__ONION_HOST__': onion or 'REPLACE_WITH_YOUR_V3_ONION_HOST',
                    '__TOR_PORT__': str(a.tor_port),
                    '__PUBLIC_RATE__': str(a.public_rate),
                    '__PUBLIC_UPLOAD_RATE__': str(a.public_upload_rate),
                    '__PUBLIC_ACCESS_RATE__': str(a.public_access_rate),
                    '__ONION_RATE__': str(a.onion_rate),
                    '__ONION_UPLOAD_RATE__': str(a.onion_upload_rate),
                    '__TOR_INTRO_RATE__': str(a.tor_intro_rate),
                    '__TOR_INTRO_BURST__': str(a.tor_intro_burst),
                    '__TOR_POW_ENABLED__': '0' if a.disable_tor_pow else '1',
                    '__TOR_POW_QUEUE_RATE__': str(a.tor_pow_queue_rate),
                    '__TOR_POW_QUEUE_BURST__': str(a.tor_pow_queue_burst),
                    '__TOR_MAX_STREAMS__': str(a.tor_max_streams),
                    '__GUARD_EVENTS__': GUARD_EVENTS, '__GUARD_POLICY__': GUARD_POLICY,
                    '__GUARD_HTTP_CHECK__': NGINX_GUARD_CHECK if guard_backend == 'http' else '',
                    '__GUARD_APACHE_CHECK__': APACHE_GUARD_CHECK if guard_backend == 'http' else '',
                    '__ABOUT_MEDIA__': about_media(prefix, False) if not isdocker else '',
                    '__ABOUT_MEDIA_ONION__': about_media(prefix, True) if not isdocker else ''}
    if webserver != 'none':
        name = 'nginx' if webserver == 'nginx' else 'apache'
        templates = [('webservers/'+name+'.conf.template',name+'-locker.conf')]
        if tor: templates.extend([('webservers/tor-'+name+'.conf.template',name+'-tor.conf'),('webservers/torrc.example','torrc.locker.example')])
        for src,dst in templates:
            body=(ROOT/'deploy'/src).read_text(encoding='utf-8')
            for k,v in placeholders.items():body=body.replace(k,v)
            unfilled(body, src)
            if not www_domain:   # no alias: Apache refuses an empty ServerAlias
                body = ''.join(l for l in body.splitlines(True) if l.strip() != 'ServerAlias')
            (out/dst).write_text(body,encoding='utf-8')
    if short_enabled and short_domain != domain and webserver != 'none':
        template = ROOT/'deploy'/'webservers'/('short-nginx.conf.template' if webserver == 'nginx' else 'short-apache.conf.template')
        body = template.read_text(encoding='utf-8')
        for k, v in {'__SHORT_DOMAIN__':short_domain,'__SHORT_WWW_DOMAIN__':short_www,'__DOMAIN__':domain,'__CERT__':'/etc/letsencrypt/live/'+short_domain+'/fullchain.pem',
                     '__KEY__':'/etc/letsencrypt/live/'+short_domain+'/privkey.pem'}.items():
            body = body.replace(k, v)
        body = body.replace('__AI_AGENT_MAP__', placeholders['__AI_AGENT_MAP__']).replace('__TLS_GROUPS__', placeholders['__TLS_GROUPS__'])
        if not short_www:   # no alias: Apache refuses an empty ServerAlias
            body = ''.join(l for l in body.splitlines(True) if l.strip() != 'ServerAlias')
        unfilled(body, template.name)
        (out/('nginx-short.conf' if webserver == 'nginx' else 'apache-short.conf')).write_text(body, encoding='utf-8')
    if not isdocker:
        gu = (ROOT/'deploy'/'locker-guard.service.template').read_text(encoding='utf-8')
        gu = gu.replace('__PREFIX__', prefix).replace('__NODE__', node_bin).replace('__GUARD_GROUPS__', 'locker-enforce' if guard_backend == 'nftables' else '')
        unfilled(gu, 'locker-guard.service.template')
        (out/'privacysafe-locker-guard.service').write_text(gu, encoding='utf-8')
        if guard_backend == 'nftables':
            en = (ROOT/'deploy'/'locker-enforce.service.template').read_text(encoding='utf-8').replace('__PREFIX__', prefix).replace('__NODE__', node_bin)
            unfilled(en, 'locker-enforce.service.template')
            (out/'privacysafe-locker-enforce.service').write_text(en, encoding='utf-8')
        unit = (ROOT/'deploy'/'locker.service.template').read_text(encoding='utf-8')
        unit = unit.replace('__PREFIX__', prefix).replace('__DATA_DIR__', data_dir).replace('__NODE__', node_bin)
        (out/'privacysafe-locker.service').write_text(unit, encoding='utf-8')
        if split:
            for role, other, rw_paths in (('issuer', 'upload', role_root['issuer'] + ' ' + manifest_dir), ('upload', 'issuer', role_root['upload'])):
                u = (ROOT/'deploy'/'locker.service.template').read_text(encoding='utf-8')
                u = u.replace('Description=PrivacySafe Locker (Node.js)', 'Description=PrivacySafe Locker %s service (Node.js)' % role)
                if role == 'issuer':
                    # Coordinated restarts: restarting (or stopping) the upload service restarts (or
                    # stops) the issuer too, and the issuer starts after it, so its fresh keys are
                    # published after the upload service started and are accepted at once. Spent
                    # tokens stay in memory only; nothing about them is kept across restarts.
                    u = u.replace('After=network.target\n', 'After=network.target privacysafe-locker-upload.service\nPartOf=privacysafe-locker-upload.service\n', 1)
                u = u.replace('User=locker\n', 'User=locker-%s\n' % role).replace('Group=locker\n', 'Group=locker-%s\n' % role)
                u = u.replace('WorkingDirectory=__PREFIX__/server', 'WorkingDirectory=__PREFIX__/roles/' + role)
                u = u.replace('ReadWritePaths=__DATA_DIR__', 'ReadWritePaths=%s\n# The other role\'s data does not exist for this service.\nInaccessiblePaths=%s' % (rw_paths, role_root[other]))
                u = u.replace('__PREFIX__', prefix).replace('__DATA_DIR__', data_dir).replace('__NODE__', node_bin)
                (out/('privacysafe-locker-%s.service' % role)).write_text(u, encoding='utf-8')
        # Market-data service: installed, not enabled (it needs the owner's CoinGecko key).
        md = (ROOT/'deploy'/'market-data.service.template').read_text(encoding='utf-8')
        md = md.replace('__PREFIX__', prefix).replace('__NODE__', node_bin).replace('__DATA_ROOT__', data_root)
        unfilled(md, 'market-data.service.template')
        (out/'privacysafe-locker-market-data.service').write_text(md, encoding='utf-8')
        env = (ROOT/'tools'/'market-data'/'.env.example').read_text(encoding='utf-8')
        env = env.replace('MD_OUT=/opt/privacysafe-locker/public-data/market-prices.json', 'MD_OUT=' + prefix + '/public-data/market-prices.json')
        (out/'market-data.env').write_text(env, encoding='utf-8')
    else:
        # Docker: the host folder deploy/data is mounted at /data in the container.
        for item in DATA_DIRS:
            (out/'data'/label/item).mkdir(parents=True, exist_ok=True)
        if split:
            # Two containers. Each mounts only its own data; the upload container gets the
            # issuer's public manifest read-only and nothing else of the issuer's.
            for role in ('issuer', 'upload'):
                for item in ('store', 'temporary', 'reservations', 'short-links') + (('accounts',) if role == 'issuer' else ()):
                    (out/'data'/label/role/item).mkdir(parents=True, exist_ok=True)
            (out/'data'/label/'manifest').mkdir(parents=True, exist_ok=True)
            base = (ROOT/'deploy'/'docker-compose.yml').read_text(encoding='utf-8')
            svc = base[base.index('  locker:\n'):]
            def role_service(role, port, mounts):
                s = svc.replace('  locker:\n', '  locker-%s:\n' % role, 1).replace('context: ..', 'context: ' + str(ROOT), 1)
                s = s.replace('${LOCKER_PORT:-8080}:8080', '%d:8080' % port, 1)
                return s.replace('      - ./data:/data\n      - ./config/server.conf:/app/server/server.conf:ro\n', mounts, 1)
            d = '/data/' + label
            upload_svc = role_service('upload', 8080, '      - ./data/%s/upload:%s/upload\n      - ./data/%s/manifest:%s/manifest:ro\n      - ./config/upload.conf:/app/server/server.conf:ro\n' % (label, d, label, d))
            issuer_svc = role_service('issuer', 8081, '      - ./data/%s/issuer:%s/issuer\n      - ./data/%s/manifest:%s/manifest\n      - ./config/issuer.conf:/app/server/server.conf:ro\n' % (label, d, label, d))
            (out/'docker-compose.privacy-pass.yml').write_text('# Generated by install.py: Privacy Pass with separate issuer and upload containers.\nservices:\n' + issuer_svc + upload_svc, encoding='utf-8')
    if ext:
        if isdocker:
            task = f'*/{cron} * * * * root cd {prefix} && /usr/bin/docker compose -f deploy/docker-compose.yml run --rm --no-deps -T --entrypoint node locker /app/server/locker-cleanup.js /app/server/server.conf >/dev/null 2>&1'
        else:
            task = (f'*/{cron} * * * * locker-upload cd {prefix}/roles/upload && {node_bin} {prefix}/server/locker-cleanup.js {prefix}/roles/upload/server.conf >/dev/null 2>&1' if split
                    else f'*/{cron} * * * * locker cd {prefix}/server && {node_bin} locker-cleanup.js {prefix}/server/server.conf >/dev/null 2>&1')
        (out/'locker-cleanup.cron').write_text('# Optional, install separately; follows server.conf retention and size settings.\n'+task+'\n', encoding='utf-8')
    else:
        task = '(not requested)'
    (out/'nginx-upload-limit.example.conf').write_text(
        '# Use in the nginx HTTPS server block; review proxy and TLS settings separately.\n'
        + f'client_max_body_size {proxy_mb}m;\n'
        + '# Includes 2 MB allowance for multipart framing. The Locker backend enforces the exact cap.\n',
        encoding='utf-8')
    lines_guard = ['Abuse protection: ' + ('kernel firewall (nftables), ' + ('every port of this host' if scope == 'host' else 'Locker traffic to this host on ports 80 and 443' + (' at ' + ', '.join(a.abuse_address) if a.abuse_address else '')) if guard_backend == 'nftables' else 'website only (the web server checks each request)') + '; automatic blocks ' + ('on, verified evidence only' if a.auto_block == 'yes' else 'off') + ' (docs/ABUSE_PROTECTION.md)']
    summary = deployment_summary(deployment, max_size, max_unit, retention, max_retention_days, a.auto_block == 'yes', mailing) + [''] + SP.table(plans, deployment, mailing)
    lines = [f'# PrivacySafe Locker {mode} installation plan', f'Detected OS: {pretty}', ''] + summary + ['',
       f'Public URL: https://{domain}/', f'Support: {support}',
       f'Reverse proxy: {webserver}',
       f'DoS limits: {a.max_active_uploads} active uploads; {a.max_account_uploads} per account; {a.max_active_downloads} downloads; {a.min_free_mb} MB free disk reserve', f'Tor template: {tor}; onion host: {onion or "not set"}',
       f'Short links: {short_enabled}; hostname: {short_domain}' + (f' (and {short_www})' if short_www else ''), *lines_guard,
       'Short links use this exact Locker backend. The same-host default needs no additional DNS or certificate.',
       'If a distinct short domain is selected, its DNS and TLS certificate must be configured on the same host.',
       'Short links stay on the origin of Locker or Tor; optional secondary short-host links redirect only to the configured Locker origin.',
       'Never copy config/server.conf into a public web directory.',
       'Uploads need no client-side key: the server refuses cross-site requests and, with access on, requires a signed access token.',
       'The admin must enforce TLS at the reverse proxy and keep 8080 loopback-only.',
       'The installation wizard DOES NOT run commands as root or change an existing installation.',
       '', '## Configuration and deployment']
    if isdocker:
        lines += ['Install a supported Docker Engine and Compose plugin.'] + ([
          'Anonymous upload authorization: two containers. From the generated folder: docker compose -f docker-compose.privacy-pass.yml up -d --build',
          'Keep config/issuer.conf, config/upload.conf and data/ next to docker-compose.privacy-pass.yml.',
          'Reverse proxy: /api/access/, /api/provision/ and /.well-known/private-token-issuer-directory to 127.0.0.1:8081, everything else to 127.0.0.1:8080 (the generated nginx or Apache file does this).'] if split else [
          'Copy generated/config/server.conf to deploy/config/server.conf.',
          'Copy generated/data/* to deploy/data/ (including hidden files).',
          'Run from repository root: docker compose -f deploy/docker-compose.yml up -d --build']) + [
          'Ensure deploy/data is writable by UID 1000 (the node user in the image).',
          'Example: sudo chown -R 1000:1000 deploy/data',
          'Confirm reverse proxy forwards HTTPS to http://127.0.0.1:8080.']
    else:
        lines += ['Install a maintained Node.js runtime (26.14.0+), npm, and optionally nginx; keep distro packages patched.',
          'Create the dedicated unprivileged locker user.',
          f'Application: {prefix} (owned by root, readable by locker). Private data: {data_root} (mode 0700, owner locker).',
          'Recommended: sudo sh deploy/apply-native.sh '+str(out)+' --apply  (creates exactly these paths; refuses to overwrite).',
          f'Manual: copy generated/config/server.conf to {prefix}/server/server.conf (owner root, group locker, mode 0640); create the folders listed in generated/config/install-paths.json (mode 0700, owner locker).',
          f'From {prefix}/server run: npm ci --omit=dev --ignore-scripts (installs exactly the pinned versions).',
          'Use the generated privacysafe-locker.service (its ReadWritePaths matches the data folder) and run nginx as the HTTPS reverse proxy.',
          'Run one Locker server per data folder: two servers must never share a store.',
          'On Alpine/OpenRC, use an OpenRC service instead of systemd; service file is not auto-installed.']
    lines += ['', '## Webserver and optional Tor',
       'Template files are in this generated directory. They are NOT automatically activated.',
       'Fresh-host setup: sudo python3 deploy/bootstrap-host.py --generated '+str(out)+' --cert-email '+support+' [--apply]',
       'Bootstrap uses distribution packages, obtains a Certbot standalone HTTP-01 certificate, and only then enables the HTTPS proxy.',
       'For an already issued certificate: use --certbot skip; no certificate files are overwritten.',
       'Port 80 must be reachable from the Internet for Certbot standalone verification.',
       'Bootstrap refuses existing deployment directories and existing port 80 listeners.',
       'Enable nginx or Apache required modules and review CSP and routing in staging.',
       'Keep only ONE front-end reverse proxy bound to the public 80/443 ports.',
       'Tor is installed, activated and announced automatically by bootstrap when selected.',
       'Tor private keys remain inside the Tor-owned HiddenServiceDir, never in Locker storage.',
       'The generated Tor service enables introduction-point DoS limits and adaptive proof-of-work by default.',
       'Onion visitors share a loopback proxy address; nginx onion limits use service-wide buckets, NOT client IP.',
       'nginx limits use anonymous, volatile shared-memory counters, never access logs or disk tracking.',
       'Apache relies on mod_reqtimeout plus application concurrency limits; prefer nginx for stronger edge throttling.',
       'DDoS mitigation cannot prevent link saturation: discuss upstream network capacity with your hosting provider.',
       'App upload concurrency checks free disk before admitting upload and reserves maximum upload space in memory.',
       'Never serve the private server.conf, accounts, or upload temporary directory from a webroot.',
       ] + pq_readiness(tor) + [
       '', '## External cron', 'Optional external cleanup: '+ ('enabled' if ext else 'disabled'),
              'Cron entry: '+task, 'The cron task reads size and retention on EACH run.',
              'Do not run old mtime +24h or filesize +26MB crontab rules.',
              'Never delete the /reservations directory.',
              '', '## Smoke tests',
              '1. With the application running, inspect https://'+domain+'/settings.json.',
              '2. Verify a test encrypted upload, share-link decryption, manual deletion and expiry.',
              '3. Check /store/ returns a binary attachment with the sandbox CSP for a known test item.',
              '4. Confirm cleanup removes a disposable expired object, never a live file.']
    (out/'INSTALL-PLAN.md').write_text('\n'.join(lines)+'\n', encoding='utf-8')
    print('\n' + '\n'.join(summary) + '\n')
    print('Created configuration:', out)
    print('Plan:', out/'INSTALL-PLAN.md')
    if 'MLKEM' not in tls_groups():   # say it now as well, not only in the plan
        print('WARN: ' + (openssl_version() or 'This OpenSSL') + ' has no ML-KEM: HTTPS key exchange will be classical P-384 only, open to "harvest now, decrypt later". See the plan\'s post-quantum section.', file=sys.stderr)

if __name__ == '__main__':
    try: main()
    except (ValueError, OSError, EOFError) as e:
        print('Installer stopped:', e, file=sys.stderr)
        sys.exit(2)
