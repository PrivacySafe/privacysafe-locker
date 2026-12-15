# SPDX-FileCopyrightText: 2024-2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Supported native target validation for PrivacySafe Locker."""
from pathlib import Path

SUPPORTED = {'ubuntu': {'24.04', '26.04'}, 'debian': {'13', 'unstable'}, 'trisquel': {'12'}}


def os_release(path='/etc/os-release'):
    result = {}
    for raw in Path(path).read_text(encoding='utf-8').splitlines():
        if '=' not in raw or raw.startswith('#'):
            continue
        key, value = raw.split('=', 1)
        result[key] = value.strip().strip('"').strip("'")
    return result


def validate(info):
    distro = info.get('ID', '').lower()
    version = info.get('VERSION_ID', '')
    if distro == 'debian' and not version:
        major = 'unstable'                       # Debian unstable (sid) and testing carry no VERSION_ID
    elif distro in ('debian', 'trisquel'):
        major = version.split('.')[0]            # 13, 12 (Trisquel writes 12.0)
    else:
        major = '.'.join(version.split('.')[:2])  # Ubuntu point releases share their series
    if distro not in SUPPORTED or major not in SUPPORTED[distro]:
        raise ValueError(f'Unsupported GNU/Linux distribution: {distro} {version or info.get("VERSION_CODENAME", "")}. Supported: Ubuntu 24.04 LTS, Ubuntu 26.04 LTS, Debian 13 (stable), Debian unstable or testing, Trisquel 12.')
    return distro, major
