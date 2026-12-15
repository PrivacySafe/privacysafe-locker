#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2024-2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""PrivacySafe Locker onion-service installer support (Debian-family systemd hosts).

No Tor control port, HTTP API, account metadata, or onion keys are used by the
Locker application. Tor alone owns /var/lib/tor/privacysafe_locker.
"""
import base64
import hashlib
import os
from pathlib import Path
import re
import stat
import subprocess
import tempfile
import time

SERVICE_DIR = Path('/var/lib/tor/privacysafe_locker')
TORRC = Path('/etc/tor/torrc')
MARKER_BEGIN = '# BEGIN PRIVACYSAFE LOCKER ONION SERVICE (managed by installer)'
MARKER_END = '# END PRIVACYSAFE LOCKER ONION SERVICE'
HOST_RE = re.compile(r'[a-z2-7]{56}\.onion\Z')


def valid_v3_hostname(host):
    if not isinstance(host, str) or not HOST_RE.fullmatch(host):
        return False
    try:
        raw = base64.b32decode(host[:-6].upper())
    except (ValueError, base64.binascii.Error):
        return False
    if len(raw) != 35 or raw[-1] != 3:
        return False
    checksum = hashlib.sha3_256(b'.onion checksum' + raw[:32] + bytes([3])).digest()[:2]
    return raw[32:34] == checksum


TOR_DOS_DEFAULTS = {
    'HiddenServicePoWDefensesEnabled': 1,
    'HiddenServicePoWQueueRate': 30,
    'HiddenServicePoWQueueBurst': 100,
    'HiddenServiceEnableIntroDoSDefense': 1,
    'HiddenServiceEnableIntroDoSRatePerSec': 20,
    'HiddenServiceEnableIntroDoSBurstPerSec': 100,
    'HiddenServiceMaxStreams': 200,
    'HiddenServiceMaxStreamsCloseCircuit': 1,
}

def torrc_block(port, service_dir=SERVICE_DIR, dos=None):
    if not isinstance(port, int) or not 1024 <= port <= 65535:
        raise ValueError('Tor proxy port must be between 1024 and 65535')
    if not isinstance(service_dir, Path) or not service_dir.is_absolute() or ' ' in str(service_dir):
        raise ValueError('HiddenServiceDir must be an absolute path without whitespace')
    opts = TOR_DOS_DEFAULTS.copy() if dos is None else dos
    if set(opts) != set(TOR_DOS_DEFAULTS):
        raise ValueError('Unexpected Tor DoS configuration fields')
    for key, value in opts.items():
        if not isinstance(value, int) or value < 0 or value > 65535:
            raise ValueError('Invalid Tor setting ' + key)
    if opts['HiddenServicePoWDefensesEnabled'] not in (0,1) or opts['HiddenServiceEnableIntroDoSDefense'] != 1:
        raise ValueError('Invalid Tor defense switches')
    if opts['HiddenServiceMaxStreamsCloseCircuit'] != 1 or opts['HiddenServiceMaxStreams'] < 10:
        raise ValueError('Invalid Tor stream limits')
    if any(opts[key] == 0 for key in ('HiddenServicePoWQueueRate','HiddenServicePoWQueueBurst',
                                      'HiddenServiceEnableIntroDoSRatePerSec','HiddenServiceEnableIntroDoSBurstPerSec')):
        raise ValueError('Tor rate limits may not be disabled')
    dos_lines = ''.join(key+' '+str(value)+'\n' for key,value in opts.items())
    return (f'\n{MARKER_BEGIN}\n' 
            f'HiddenServiceDir {service_dir}\n'
            'HiddenServiceVersion 3\n'
            f'HiddenServicePort 80 127.0.0.1:{port}\n'
            + dos_lines + f'{MARKER_END}\n')


def torrc_with_service(previous, port, service_dir=SERVICE_DIR, dos=None):
    if MARKER_BEGIN in previous or MARKER_END in previous:
        raise ValueError('Locker Tor service is already configured; refusing to overwrite')
    if str(service_dir) in previous:
        raise ValueError('HiddenServiceDir is already referenced in torrc')
    if '\x00' in previous:
        raise ValueError('Malformed torrc')
    return previous.rstrip('\n') + '\n' + torrc_block(port, service_dir, dos)


def atomic_replace(path, contents, mode=0o644):
    """Write in the same directory and atomically replace a regular file."""
    if path.is_symlink() or (path.exists() and not path.is_file()):
        raise ValueError('Refusing to replace a symlink or nonregular file: ' + str(path))
    tmpname = None
    try:
        with tempfile.NamedTemporaryFile(dir=str(path.parent), prefix='.locker-',
                                         mode='wb', delete=False) as f:
            tmpname = f.name
            os.fchmod(f.fileno(), mode)
            f.write(contents)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmpname, path)
        fd = os.open(str(path.parent), os.O_RDONLY | os.O_DIRECTORY)
        try: os.fsync(fd)
        finally: os.close(fd)
    finally:
        if tmpname and os.path.exists(tmpname):
            os.unlink(tmpname)


def install_torrc(port, torrc=TORRC, service_dir=SERVICE_DIR, run=None, dos=None):
    """Add one managed stanza; verify, restoring the exact old torrc on failure."""
    if run is None:
        run = lambda argv: subprocess.run(argv, check=True)
    if service_dir.exists():
        raise ValueError('Existing Tor service directory: ' + str(service_dir) + '; refusing to overwrite keys')
    if torrc.is_symlink() or not torrc.is_file():
        raise ValueError('Tor configuration is not a regular file: ' + str(torrc))
    before = torrc.read_bytes()
    after = torrc_with_service(before.decode('utf-8'), port, service_dir, dos).encode('utf-8')
    mode = stat.S_IMODE(torrc.stat().st_mode)
    atomic_replace(torrc, after, mode)
    try:
        run(['tor', '--verify-config', '-f', str(torrc)])
    except Exception:
        atomic_replace(torrc, before, mode)
        raise


def tor_service_restart(run=None):
    if run is None:
        run = lambda argv: subprocess.run(argv, check=True)
    # Debian/Ubuntu's active Tor instance is tor@default; tor.service may be
    # only a coordinating one-shot unit that does not reload this instance.
    run(['systemctl', 'enable', '--now', 'tor@default.service'])
    run(['systemctl', 'restart', 'tor@default.service'])


def wait_for_hostname(service_dir=SERVICE_DIR, timeout=35, sleep=time.sleep):
    hostname_file = service_dir / 'hostname'
    count = max(1, int(timeout))
    for _ in range(count):
        try:
            # Tor generates hostname as a public file; never read/export its keys.
            host = hostname_file.read_text(encoding='ascii').strip()
            if valid_v3_hostname(host):
                return host
        except (OSError, UnicodeError):
            pass
        sleep(1)
    raise RuntimeError('Tor did not generate a valid v3 hostname; inspect tor@default.service')


def set_onion_host(config_path, hostname):
    """Update only onion hostname in a private JSON config; preserve permissions."""
    import json
    if not valid_v3_hostname(hostname):
        raise ValueError('Not a valid Tor v3 hostname')
    if config_path.is_symlink() or not config_path.is_file():
        raise ValueError('Server config is missing or a symlink')
    config = json.loads(config_path.read_text())
    current = config.get('onion_service', {}).get('hostname', '')
    if current and current != hostname:
        raise ValueError('Existing onion hostname differs; refusing to overwrite')
    config['onion_service'] = {'hostname': hostname}
    old = config_path.stat()
    atomic_replace(config_path, (json.dumps(config, indent=2)+'\n').encode(), stat.S_IMODE(old.st_mode))
    os.chown(config_path, old.st_uid, old.st_gid)
