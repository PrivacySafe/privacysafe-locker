#!/bin/sh
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
# Daily (privacysafe-locker-update.timer): keep the upstream signing keys current and the Node.js runtime
# on the newest verified 26.x release; restart Locker only when Node.js changed. Operating system
# packages (nginx, Apache, tor and the rest) are updated by unattended-upgrades.
set -u
T=/opt/privacysafe-locker-runtime/tools
python3 "$T/upstream_repos.py" --refresh || echo "privacysafe-locker-update: could not refresh an upstream signing key" >&2
python3 "$T/install-node.py" --update; rc=$?
if [ "$rc" -eq 10 ]; then
  if [ -f __PREFIX__/roles/issuer/server.conf ]; then   # access on: issuer and upload services (Privacy Pass)
    NODE=/opt/privacysafe-locker-runtime/node/bin/node sh "$T/install-admin-cli.sh" __PREFIX__ __PREFIX__/roles/issuer/server.conf /usr/local/bin/privacysafe-locker-admin locker-issuer
    systemctl restart privacysafe-locker-issuer privacysafe-locker-upload
  else
    NODE=/opt/privacysafe-locker-runtime/node/bin/node sh "$T/install-admin-cli.sh" __PREFIX__ __PREFIX__/server/server.conf /usr/local/bin/privacysafe-locker-admin locker
    systemctl restart privacysafe-locker
  fi
  exit 0
fi
exit "$rc"
