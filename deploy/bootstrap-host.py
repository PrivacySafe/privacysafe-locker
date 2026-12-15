#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2024-2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Explicit fresh-host bootstrap. No changes without --apply.

Supports Ubuntu 26.04 LTS, Debian 13, Trisquel 12. Ubuntu offers native Node.js 26 or Docker Node.js 26.
Certbot standalone HTTP-01 needs inbound port 80; no existing listener.
"""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import socket
import subprocess
import sys
from platform_support import os_release, validate
from onion_setup import (SERVICE_DIR, TORRC, MARKER_BEGIN, install_torrc,
                         tor_service_restart, wait_for_hostname, set_onion_host)

ROOT = Path(__file__).resolve().parent.parent


def run(args, apply):
    print('+', ' '.join(str(a) for a in args))
    if apply:
        subprocess.run(list(map(str, args)), check=True)


def nginx_confd(apply, upstream):
    """nginx.org packages use /etc/nginx/conf.d/*.conf; the distributions' use sites-available/sites-enabled."""
    conf = Path('/etc/nginx/nginx.conf')
    if apply and conf.exists(): return 'sites-enabled' not in conf.read_text(encoding='utf-8')
    return 'nginx' in upstream


def reboot_on(a):
    """Automatic reboots are opt-in (--auto-reboot); --no-auto-reboot is kept for older scripts."""
    return bool(a.auto_reboot) and not a.no_auto_reboot


def automatic_updates(a):
    """Security updates install by themselves, including nginx and tor from their upstream repositories."""
    if a.no_auto_updates:
        print('+ NOTE automatic security updates not configured (chosen): install them yourself, regularly')
        return
    conf = ('// PrivacySafe Locker: security updates install automatically every day.\n'
            'APT::Periodic::Update-Package-Lists "1";\nAPT::Periodic::Unattended-Upgrade "1";\n'
            'Unattended-Upgrade::Origins-Pattern {\n        "site=nginx.org";\n        "site=deb.torproject.org";\n};\n'
            + ('Unattended-Upgrade::Automatic-Reboot "true";\nUnattended-Upgrade::Automatic-Reboot-Time "%s";\n' % a.reboot_time if reboot_on(a) else 'Unattended-Upgrade::Automatic-Reboot "false";\n'))
    if a.apply: Path('/etc/apt/apt.conf.d/52privacysafe-locker-upgrades').write_text(conf, encoding='utf-8')
    else: print('+ WRITE /etc/apt/apt.conf.d/52privacysafe-locker-upgrades (daily security updates incl. nginx.org and the Tor Project' + ('; reboot at %s when an update needs it' % a.reboot_time if reboot_on(a) else '; no automatic reboots') + ')')
    run(['systemctl','enable','--now','unattended-upgrades'], a.apply)


def runtime_updates(a, prefix):
    """The daily job for what apt does not update: the Node.js runtime and the upstream signing keys."""
    tools = Path('/opt/privacysafe-locker-runtime/tools')
    run(['install','-d','-m','0755','-o','root','-g','root',str(tools)], a.apply)
    for f, mode in (('install-node.py','0755'),('node-version','0644'),('node-release-keys.kbx','0644'),('upstream_repos.py','0755'),('install-admin-cli.sh','0755')):
        run(['install','-m',mode,'-o','root','-g','root',str(ROOT/'deploy'/f),str(tools/f)], a.apply)
    script = (ROOT/'deploy'/'privacysafe-locker-update.sh').read_text(encoding='utf-8').replace('__PREFIX__', str(prefix))
    if a.apply:
        Path('/usr/local/sbin/privacysafe-locker-update').write_text(script, encoding='utf-8'); os.chmod('/usr/local/sbin/privacysafe-locker-update', 0o755)
    else: print('+ WRITE /usr/local/sbin/privacysafe-locker-update (daily: newest verified Node.js 26.x, current signing keys)')
    for u in ('privacysafe-locker-update.service','privacysafe-locker-update.timer'):
        run(['install','-m','0644',str(ROOT/'deploy'/u),'/etc/systemd/system/'+u], a.apply)
    run(['systemctl','daemon-reload'], a.apply)
    run(['systemctl','enable','--now','privacysafe-locker-update.timer'], a.apply)


def ipv6_ok():
    import socket
    try: socket.socket(socket.AF_INET6, socket.SOCK_STREAM).close(); return True
    except OSError: return False


def has_dns(name):
    """The certificate covers www. only if that name has a DNS record (one record is enough to install)."""
    import socket
    try: socket.getaddrinfo(name, 443); return True
    except OSError: print('+ NOTE', name, 'has no DNS record: the certificate covers the main domain only'); return False


def free_port(port):
    s = socket.socket()
    try:
        s.bind(('0.0.0.0', port))
        return True
    except OSError:
        return False
    finally:
        s.close()


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--generated', type=Path, required=True, help='install.py output directory')
    p.add_argument('--apply', action='store_true', help='perform system changes; default is dry run')
    p.add_argument('--cert-email', help='Certbot ACME account email; required unless --certbot skip')
    p.add_argument('--certbot', choices=['standalone','skip'], default='standalone')
    p.add_argument('--nginx-packages', choices=['nginx.org','distro'], default='nginx.org', help='nginx from nginx.org (newest releases and fixes; default) or from the distribution')
    p.add_argument('--tor-packages', choices=['torproject','distro'], default='torproject', help='tor from the Tor Project (default) or from the distribution')
    p.add_argument('--auto-reboot', action='store_true', help='reboot automatically at --reboot-time when an update needs it (off unless chosen)')
    p.add_argument('--reboot-time', default='04:30', help='maintenance time for automatic reboots, HH:MM in the server\'s time zone (default 04:30)')
    p.add_argument('--no-auto-reboot', action='store_true', help='never reboot automatically (the default; kept for older scripts)')
    p.add_argument('--no-auto-updates', action='store_true', help='do not install security updates automatically (not recommended: you must then install them yourself)')
    p.add_argument('--no-full-upgrade', action='store_true', help='do not update every installed package first (only what Locker needs is installed)')
    p.add_argument('--enable-cron', action='store_true')
    p.add_argument('--enable-tor', action='store_true', help='enable generated Tor onion service; selected automatically when install.py --tor was used')
    p.add_argument('--os-release', default='/etc/os-release', help=argparse.SUPPRESS)
    a = p.parse_args()
    import re as _re
    if not _re.fullmatch(r'([01][0-9]|2[0-3]):[0-5][0-9]', a.reboot_time): p.error('--reboot-time must be HH:MM (00:00 to 23:59)')
    os.environ.setdefault('DEBIAN_FRONTEND', 'noninteractive'); os.environ.setdefault('NEEDRESTART_MODE', 'a')   # never stop at a prompt
    os_info = os_release(a.os_release)
    distro, version = validate(os_info)
    gen = a.generated.resolve()
    cfg_path = gen/'config/server.conf'
    plan = gen/'INSTALL-PLAN.md'
    if not cfg_path.is_file() or not plan.is_file():
        p.error('Missing installer output; first run python3 install.py --mode native ...')
    cfg = json.loads(cfg_path.read_text())
    domain = cfg['public_origin'].removeprefix('https://')
    www_domain = domain[4:] if domain.startswith('www.') else 'www.' + domain
    short_domain = ((cfg.get('short_links') or {}).get('domain') if (cfg.get('short_links') or {}).get('enabled') else None)
    # The www name of a separate short-link domain, if the installer was told to serve it.
    short_alias = ((short_domain[4:] if short_domain.startswith('www.') else 'www.' + short_domain)
                   if short_domain and short_domain != domain and (cfg.get('short_links') or {}).get('www') else None)
    if not re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9.-]{0,250}', domain):
        p.error('Invalid generated public domain')
    mode = 'docker' if cfg.get('http',{}).get('listen') == ':8080' else 'native'
    # Access on: separate issuer and upload services (Privacy Pass), as install.py generated them.
    split = (gen/'config/issuer.conf').is_file()
    if split and mode == 'docker':
        p.error('Docker with access on runs two containers (issuer and upload): follow the Docker steps in '+str(plan)+' (docker compose -f docker-compose.privacy-pass.yml). For a fresh host, native mode is recommended.')
    # Only enable one proxy. Do not guess based on system state.
    servers = [n for n in ('nginx', 'apache') if (gen/(n+'-locker.conf')).exists()]
    if len(servers) != 1:
        p.error('Exactly one nginx or Apache template must exist (choose --webserver nginx/apache in install.py).')
    proxy = servers[0]
    # The single --tor installer selection controls both generation and activation.
    tor_requested = (gen/(proxy+'-tor.conf')).exists()
    if a.enable_tor and not tor_requested:
        p.error('--enable-tor requires generated Tor templates; rerun install.py --tor')
    if tor_requested:
        if not (gen/'torrc.locker.example').is_file():
            p.error('Missing generated Tor configuration example')
        if cfg.get('onion_service', {}).get('hostname'):
            p.error('Automatic onion creation requires a fresh service; omit --onion-host in install.py')
        if a.apply and (SERVICE_DIR.exists() or (TORRC.is_file() and MARKER_BEGIN in TORRC.read_text())):
            p.error('PrivacySafe Tor service already exists. Refusing to overwrite its keys or configuration.')
        tor_ports = re.findall(r'127\.0\.0\.1:(\d+)', (gen/(proxy+'-tor.conf')).read_text())
        if not tor_ports:
            p.error('Cannot determine loopback Tor listener from generated template')
        tor_port = int(tor_ports[0])
        if not 1024 <= tor_port <= 65535:
            p.error('Invalid Tor listener port')
        if a.apply and not free_port(tor_port):
            p.error('Tor reverse-proxy listener port is occupied')
    if cfg.get('http',{}).get('listen') not in ('127.0.0.1:8080', ':8080'):
        p.error('Unsupported Node bind. Rerun install.py in native or Docker mode.')
    if a.certbot == 'standalone':
        if not a.cert_email or not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', a.cert_email):
            p.error('--cert-email valid@example.org required for Certbot issuance')
    if a.apply and os.geteuid() != 0:
        p.error('--apply requires root (sudo)')
    # Guard before modifying anything. Never clobber existing site, private data, or service.
    # Every path comes from install.py's output, so bootstrap and the server always agree.
    layout = json.loads((gen/'config'/'install-paths.json').read_text(encoding='utf-8'))
    app_dir = Path(layout['prefix'])
    paths = [app_dir] + [Path('/etc/systemd/system/' + u) for u in ('privacysafe-locker.service', 'privacysafe-locker-issuer.service', 'privacysafe-locker-upload.service')]
    if mode == 'native': paths.append(Path(layout['data_dir']))
    dest = Path('/etc/nginx/sites-available')/(domain+'.conf') if proxy=='nginx' else Path('/etc/apache2/sites-available')/(domain+'.conf')
    paths.append(dest)
    # A separate short-link domain gets its own vhost beside the Locker's (it only redirects).
    short_conf = gen/(('nginx' if proxy == 'nginx' else 'apache')+'-short.conf')
    short_vhost = bool(short_domain and short_domain != domain and short_conf.is_file())
    if short_vhost: paths.append(dest.with_name(short_domain+'.conf'))
    if a.apply:
        if a.certbot == 'standalone' and not free_port(80):
            p.error('Port 80 is occupied before installation; aborting on potentially existing web server')
        colliding = [str(x) for x in paths if x.exists()]
        if colliding:
            p.error('Existing deployment paths: '+', '.join(colliding)+'. Refusing overwrite.')
    www_name = layout.get('www', www_domain)   # the alias that redirects to the canonical name, or none
    if www_name and a.certbot == 'standalone' and not has_dns(www_name):
        if a.apply: p.error(www_name + ' has no DNS record: add an A or AAAA record for it, or install without it (--www no)')
    print(f'\nDetected: {distro} {version} | Proxy: {proxy} | Site: {domain}' + (f' (and {www_name}, redirecting)' if www_name else '') + f' | Certbot: {a.certbot} | apply: {a.apply}')
    packages=['ca-certificates','curl','python3','openssl','cron','certbot',
              'nginx' if proxy=='nginx' else 'apache2']
    if mode == 'native': packages += ['nftables']   # abuse protection's kernel backend (its own table; host rules untouched)
    if mode == 'native': packages += ['gpgv', 'xz-utils', 'libatomic1']   # the verified official Node.js runtime is installed by deploy/install-node.py, not from apt; its GNU/Linux builds need libatomic (Node.js 25 and later)
    else: packages += ['docker.io', 'docker-compose' if distro == 'debian' else 'docker-compose-v2']
    if tor_requested: packages.append('tor')
    packages.append('unattended-upgrades')
    APT = ['apt-get','-y','-o','Dpkg::Options::=--force-confdef','-o','Dpkg::Options::=--force-confold']
    # Everything current first: the newest security fixes for the whole system, not only Locker's packages.
    run(['apt-get','update'], a.apply)
    if a.no_full_upgrade: print('+ NOTE the full system upgrade is skipped (chosen); install pending updates yourself')
    else: run(APT+['full-upgrade'], a.apply)
    # nginx and tor from their own projects (newest releases and security fixes first), signing keys
    # verified and packages pinned; Apache stays with the distribution, which backports its security
    # fixes (the Apache project publishes no apt repository, and third-party ones are not trusted here).
    import upstream_repos
    upstream = upstream_repos.setup((['nginx'] if proxy == 'nginx' and a.nginx_packages == 'nginx.org' else [])
                                    + (['tor'] if tor_requested and a.tor_packages == 'torproject' else []), os_info, a.apply, run)
    if 'tor' in upstream: packages.append('deb.torproject.org-keyring')   # keeps the Tor Project's signing key current
    run(APT+['install','--no-install-recommends',*packages], a.apply)
    automatic_updates(a)
    if a.apply and tor_requested:
        reported = subprocess.check_output(['tor','--version'],text=True)
        m = re.search(r'Tor version (\d+)\.(\d+)\.(\d+)',reported)
        if not m or tuple(map(int,m.groups())) < (0,4,8):
            raise RuntimeError('Tor 0.4.8+ is required for adaptive onion proof-of-work. Upgrade Tor before proceeding.')
    node_bin = layout.get('node', '/usr/bin/node')
    if mode == 'native' and node_bin.startswith('/opt/privacysafe-locker-runtime/'):
        run([sys.executable, str(ROOT/'deploy'/'install-node.py'), '--apply'], a.apply)   # signature- and checksum-verified
    if a.apply and mode == 'native':
        ver = subprocess.check_output([node_bin,'-p','process.versions.node'], text=True).strip()
        parts = tuple(int(x) for x in ver.split('.'))
        if parts < (26,14,0):
            raise RuntimeError('Node.js 26.14.0 or newer is required at '+node_bin+'.')
        print('Verified Node.js '+ver+' at '+node_bin)
    elif not a.apply:
        print('+ VERIFY Node.js >= 26.14.0 at '+node_bin if mode == 'native' else '+ VERIFY Docker Compose availability')
    # Apt may auto-start nginx/apache. Stop the freshly installed proxy before standalone ACME.
    # On a fresh host this is safe; existing port-80 listeners are refused before apt.
    if a.certbot == 'standalone':
        run(['systemctl','stop', 'nginx' if proxy == 'nginx' else 'apache2'], a.apply)
        if a.apply and not free_port(80):
            p.error('Port 80 remains occupied after package setup; cannot issue certificate')
    # Obtain certificate before installing a vhost referring to it.
    if a.certbot == 'standalone':
        run(['certbot','certonly','--standalone','--preferred-challenges','http',
             '--non-interactive','--agree-tos','--email',a.cert_email,'--key-type','ecdsa','--elliptic-curve','secp384r1',
             '-d',domain,*(['-d',www_name] if www_name else []),'--keep-until-expiring'],a.apply)
        if short_domain and short_domain != domain:
            # A secondary name remains on this same server, but requires its own
            # DNS and TLS provisioning. Never silently send short links to it.
            run(['certbot','certonly','--standalone','--preferred-challenges','http',
                 '--non-interactive','--agree-tos','--email',a.cert_email,'--key-type','ecdsa','--elliptic-curve','secp384r1',
                 '-d',short_domain,*(['-d',short_alias] if short_alias else []),'--keep-until-expiring'],a.apply)
    else:
        if a.apply and not (Path('/etc/letsencrypt/live')/domain/'fullchain.pem').exists():
            p.error('Certbot skipped but no certificate exists at the generated default location.')
        if a.apply and short_domain and short_domain != domain and not (Path('/etc/letsencrypt/live')/short_domain/'fullchain.pem').exists():
            p.error('Certbot skipped but no certificate exists for the optional short-link hostname.')
        print('+ VERIFY existing TLS certificate and key')
    # Install the application. Native and Docker both have a strict fresh-path guard.
    if mode == 'native':
        run(['sh',str(ROOT/'deploy/apply-native.sh'),str(gen),'--apply'],a.apply)
        runtime_updates(a, app_dir)   # the Node.js runtime and upstream keys stay current too
    else:
        dest_app = app_dir
        print('+ INSTALL Docker application under', dest_app)
        if a.apply:
            shutil.copytree(ROOT, dest_app, ignore=shutil.ignore_patterns('node_modules', 'generated', '__pycache__', '*.zip', 'server.conf'))
            docker_config = dest_app/'deploy/config'
            docker_config.mkdir(parents=True,exist_ok=True)
            for src,dst in [('server.conf','server.conf')]:
                shutil.copy2(gen/'config'/src, docker_config/dst)
            (docker_config/'server.conf').chmod(0o600)
            data = dest_app/'deploy/data'
            # The random data folder and its subfolders, exactly as install.py generated them.
            shutil.copytree(gen/'data', data, dirs_exist_ok=True)
            for d in data.rglob('*'):
                if d.is_dir(): d.chmod(0o700)
            run(['chown','-R','1000:1000',str(data)],True)
        run(['systemctl','enable','--now','docker'],a.apply)
        if a.apply:
            compose = ['docker','compose'] if subprocess.run(['docker','compose','version'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode == 0 else ['docker-compose']
            if not shutil.which(compose[0]): raise RuntimeError('Docker Compose executable not found')
        else:
            compose = ['docker','compose'] if distro != 'debian' else ['docker-compose']
        # Abuse protection on a Docker host: website-only (HTTP) backend, the guard in a container of
        # its own (no network, no capabilities). The host's web server group gets the events socket.
        run(['groupadd','-f','--system','locker-guard-events'],a.apply)
        for web_user in ('www-data','nginx'):
            if a.apply and subprocess.run(['id',web_user],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode == 0: run(['usermod','-a','-G','locker-guard-events',web_user],True)
        tmpfiles = ('d /run/privacysafe-locker-guard 0750 1000 locker-guard-events -\n'
                    'd /run/privacysafe-locker-guard-policy 0750 1000 locker-guard-events -\n'
                    'f /run/privacysafe-locker-guard-policy/admin.geo 0640 1000 locker-guard-events -\n')
        if a.apply:
            Path('/etc/tmpfiles.d/privacysafe-locker-guard.conf').write_text(tmpfiles, encoding='utf-8')
            gid = subprocess.check_output(['getent','group','locker-guard-events'],text=True).split(':')[2]
            (dest_app/'deploy/.env').write_text('LOCKER_GUARD_EVENTS_GID=%s\n' % gid, encoding='utf-8')
            shutil.copy2(gen/'abuse.conf', dest_app/'deploy/config/abuse.conf'); (dest_app/'deploy/config/abuse.conf').chmod(0o644)
            (dest_app/'deploy/data/guard').mkdir(mode=0o700, exist_ok=True); run(['chown','1000:1000',str(dest_app/'deploy/data/guard')],True)
        else: print('+ WRITE /etc/tmpfiles.d/privacysafe-locker-guard.conf, deploy/.env (LOCKER_GUARD_EVENTS_GID), deploy/config/abuse.conf')
        run(['systemd-tmpfiles','--create','/etc/tmpfiles.d/privacysafe-locker-guard.conf'],a.apply)
        run([*compose,'-f',str(dest_app/'deploy/docker-compose.yml'),'--profile','abuse-protection','up','-d','--build'],a.apply)

    confd = proxy == 'nginx' and nginx_confd(a.apply, upstream)
    if proxy=='nginx':
        if not ipv6_ok():   # an IPv4-only kernel: leave out the IPv6 listeners, or nginx refuses to start
            for f in gen.glob('nginx-*.conf'):
                body = f.read_text(encoding='utf-8'); f.write_text(''.join(l for l in body.splitlines(True) if not l.strip().startswith('listen [::]')), encoding='utf-8')
            print('+ NOTE this server has no IPv6: the site listens on IPv4 only')
        if confd:   # nginx.org packages read /etc/nginx/conf.d/*.conf (no sites-enabled)
            dest = Path('/etc/nginx/conf.d')/(domain+'.conf')
            if not a.apply or Path('/etc/nginx/conf.d/default.conf').exists():   # no stock welcome page on the bare IP address
                run(['rm','-f','/etc/nginx/conf.d/default.conf'],a.apply)
        elif Path('/etc/nginx/sites-enabled/default').is_symlink():   # a fresh server: no stock welcome page on the bare IP address
            run(['rm','/etc/nginx/sites-enabled/default'],a.apply)
        run(['install','-m','0644',str(gen/'nginx-locker.conf'),str(dest)],a.apply)
        if not confd: run(['ln','-s',str(dest),'/etc/nginx/sites-enabled/'+domain+'.conf'],a.apply)
        if short_vhost:
            run(['install','-m','0644',str(short_conf),str(dest.with_name(short_domain+'.conf'))],a.apply)
            if not confd: run(['ln','-s',str(dest.with_name(short_domain+'.conf')),'/etc/nginx/sites-enabled/'+short_domain+'.conf'],a.apply)
        run(['nginx','-t'],a.apply)
        run(['systemctl','enable','--now','nginx'],a.apply)
        run(['systemctl','reload','nginx'],a.apply)
        reload_cmd='systemctl try-reload-or-restart nginx'   # in a standalone renewal the server is stopped here (the post hook starts it)
    else:
        for mod in ('ssl','headers','proxy','proxy_http','rewrite','reqtimeout'):
            run(['a2enmod',mod],a.apply)
        hardening = '# PrivacySafe Locker: server-wide settings (a dedicated server)\nServerName localhost\nServerTokens Prod\nServerSignature Off\nTraceEnable Off\nSSLProtocol -all +TLSv1.3\nSSLSessionTickets off\nSSLCompression off\n'
        if a.apply: Path('/etc/apache2/conf-available/zz-privacysafe-locker-hardening.conf').write_text(hardening, encoding='utf-8')
        else: print('+ WRITE /etc/apache2/conf-available/zz-privacysafe-locker-hardening.conf (ServerTokens Prod, no TRACE, TLS 1.3 only)')
        run(['a2enconf','zz-privacysafe-locker-hardening'],a.apply)   # zz: loads after the distribution's security.conf, so these settings win
        if Path('/etc/apache2/conf-enabled/other-vhosts-access-log.conf').exists():   # it logs every site's visitors to one file
            run(['a2disconf','other-vhosts-access-log'],a.apply)
        if Path('/etc/apache2/sites-enabled/000-default.conf').exists():   # a fresh server: no stock page on the bare IP address
            run(['a2dissite','000-default'],a.apply)
        run(['install','-m','0644',str(gen/'apache-locker.conf'),str(dest)],a.apply)
        run(['a2ensite',domain+'.conf'],a.apply)
        if short_vhost:
            run(['install','-m','0644',str(short_conf),str(dest.with_name(short_domain+'.conf'))],a.apply)
            run(['a2ensite',short_domain+'.conf'],a.apply)
        run(['apache2ctl','configtest'],a.apply)
        run(['systemctl','enable','--now','apache2'],a.apply)
        run(['systemctl','reload','apache2'],a.apply)
        reload_cmd='systemctl try-reload-or-restart apache2'   # in a standalone renewal the server is stopped here (the post hook starts it)
    # Standalone renewal requires port 80; schedule brief proxy downtime only when
    # Certbot actually renews. On busy hosts, switch to webroot/ACME plugin instead.
    hookbase = Path('/etc/letsencrypt/renewal-hooks')
    if a.certbot == 'standalone':
        renewal_cmds = [('pre','systemctl stop '+('apache2' if proxy=='apache' else 'nginx')), ('post','systemctl start '+('apache2' if proxy=='apache' else 'nginx'))]
        for stage, command in renewal_cmds:
            path=hookbase/stage/('privacysafe-locker-'+domain)
            if a.apply:
                path.parent.mkdir(parents=True,exist_ok=True)
                if path.exists(): p.error('Renewal hook exists: '+str(path))
                path.write_text('#!/bin/sh\nset -eu\n'+command+'\n')
                path.chmod(0o755)
            else:
                print('+ WRITE standalone renewal hook',path, ':',command)
    # Deploy hook reloads proxy after successful issuance.
    hook=hookbase/'deploy'/('privacysafe-locker-'+domain)
    if a.apply:
        hook.parent.mkdir(parents=True,exist_ok=True)
        if hook.exists(): p.error('Renewal hook exists; not overwriting: '+str(hook))
        hook.write_text('#!/bin/sh\nset -eu\n'+reload_cmd+'\n')
        hook.chmod(0o755)
        run(['systemctl','enable','--now','certbot.timer'],True) if Path('/lib/systemd/system/certbot.timer').exists() or Path('/usr/lib/systemd/system/certbot.timer').exists() else print('Check distro Certbot renewal timer manually')
    else:
        print('+ WRITE renewal hook',hook, ':',reload_cmd)
    if a.enable_cron:
        cr=gen/'locker-cleanup.cron'
        if not cr.exists(): p.error('No generated cron file; rerun install.py --external-cleanup')
        if mode == 'docker' and distro == 'debian' and a.apply:
            contents=cr.read_text().replace('/usr/bin/docker compose ', '/usr/bin/docker-compose ')
            Path('/etc/cron.d/privacysafe-locker').write_text(contents)
            Path('/etc/cron.d/privacysafe-locker').chmod(0o644)
        else:
            run(['install','-m','0644',str(cr),'/etc/cron.d/privacysafe-locker'],a.apply)
    if tor_requested:
        # A fresh Tor v3 service is generated automatically. No onion private
        # keys are placed in application config, web directories or backups.
        print('\n+ CONFIGURE Tor onion service on loopback port', tor_port)
        onion_dest = (Path('/etc/nginx/conf.d') if confd else Path('/etc/nginx/sites-available') if proxy == 'nginx' else
                      Path('/etc/apache2/sites-available'))/(domain+'-onion.conf')
        if a.apply and onion_dest.exists():
            p.error('Onion vhost already exists; refusing to overwrite '+str(onion_dest))
        if a.apply:
            tor_example = (gen/'torrc.locker.example').read_text()
            names = ('HiddenServicePoWDefensesEnabled','HiddenServicePoWQueueRate',
                     'HiddenServicePoWQueueBurst','HiddenServiceEnableIntroDoSDefense',
                     'HiddenServiceEnableIntroDoSRatePerSec','HiddenServiceEnableIntroDoSBurstPerSec',
                     'HiddenServiceMaxStreams','HiddenServiceMaxStreamsCloseCircuit')
            dos = {}
            for name in names:
                found = re.findall(r'^'+re.escape(name)+r'\s+(\d+)\s*$',tor_example,re.M)
                if len(found) != 1:
                    p.error('Missing or duplicate Tor DoS setting: '+name)
                dos[name] = int(found[0])
            install_torrc(tor_port,dos=dos)
            tor_service_restart()
            hostname = wait_for_hostname()
        else:
            hostname = 'GENERATED_BY_TOR_AT_INSTALL'
            print('+ VALIDATE torrc; enable and restart tor@default.service; read v3 hostname')
        src = (gen/(proxy+'-tor.conf')).read_text()
        if 'REPLACE_WITH_YOUR_V3_ONION_HOST' not in src:
            p.error('Expected Tor hostname placeholder is missing from generated vhost')
        rendered = src.replace('REPLACE_WITH_YOUR_V3_ONION_HOST', hostname)
        if a.apply:
            onion_dest.write_text(rendered)
            onion_dest.chmod(0o644)
        else:
            print('+ WRITE Tor reverse-proxy vhost', onion_dest)
        if proxy == 'nginx':
            if not confd: run(['ln','-s',str(onion_dest),'/etc/nginx/sites-enabled/'+domain+'-onion.conf'],a.apply)
            run(['nginx','-t'],a.apply)
            run(['systemctl','reload','nginx'],a.apply)
        else:
            run(['a2ensite',domain+'-onion.conf'],a.apply)
            run(['apache2ctl','configtest'],a.apply)
            run(['systemctl','reload','apache2'],a.apply)
        # Access on (Privacy Pass): the issuer and upload services each have their own configuration.
        if mode == 'native' and split:
            live_confs = [app_dir/'roles/issuer/server.conf', app_dir/'roles/upload/server.conf']
        else:
            live_confs = [app_dir/'server/server.conf' if mode=='native' else app_dir/'deploy/config/server.conf']
        for live_conf in live_confs:
            if a.apply: set_onion_host(live_conf, hostname)
            else: print('+ SET onion_service.hostname in',live_conf)
        if mode == 'native':
            run(['systemctl','restart'] + (['privacysafe-locker-issuer','privacysafe-locker-upload'] if split else ['privacysafe-locker']),a.apply)
        else:
            run([*compose,'-f',str(Path('/opt/privacysafe-locker/deploy/docker-compose.yml')),
                 'restart','locker'],a.apply)
        print('\nTor onion service:', ('http://'+hostname+'/' if a.apply else 'generated automatically when applied'))
        print('Tor Browser discovers it from the HTTPS Onion-Location header and HTML meta tag.')
        print('Validate inside Tor Browser: upload and download stay on the .onion host.')
    print('\nDone.' if a.apply else '\nDry-run complete; no host changes made.')
    print('Post-install: check DNS, port 80/443, https://'+domain+'/settings.json, certificate renewal dry-run, and encrypted upload/decrypt flow.')

if __name__=='__main__':
    try: main()
    except (ValueError, OSError, subprocess.CalledProcessError, RuntimeError) as e:
        print('Bootstrap stopped:',e,file=sys.stderr)
        sys.exit(2)
