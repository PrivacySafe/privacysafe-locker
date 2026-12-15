#!/bin/sh
# SPDX-FileCopyrightText: 2024-2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
# Read-only inventory. Does not install or apply mitigations.
set -u
printf '%s\n' 'PrivacySafe Locker runtime and dependency inventory (read only)'
if [ -r /etc/os-release ]; then grep -E '^(ID|VERSION_ID|PRETTY_NAME)=' /etc/os-release; fi
for cmd in node npm nginx openssl docker; do
  if command -v "$cmd" >/dev/null 2>&1; then
    case "$cmd" in
      node) node --version ;;
      npm) npm --version ;;
      nginx) nginx -v 2>&1 ;;
      openssl) openssl version ;;
      docker) docker --version ;;
    esac
  else
    echo "$cmd is not installed"
  fi
done
if command -v uname >/dev/null 2>&1; then uname -sr; fi
echo 'For targeted advisory checks, use the READ-ONLY check/hunt commands from the PSF security-patches bundle.'
echo 'Do not run any mitigate/apply commands until you verify package and configuration applicability.'
