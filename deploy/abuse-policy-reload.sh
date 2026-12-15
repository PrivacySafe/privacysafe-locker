#!/bin/sh
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Run as root by privacysafe-locker-guard-policy.service when the administrator blocks change:
# test nginx's configuration, reload it if the test passes, and record the result in a root-owned
# memory-backed folder as one line, overwritten each time (no history):
#   loaded|failed|inactive <generation> <unix time>
# A configuration that fails the test is never loaded: nginx keeps the previous one, whose timed
# blocks still end on time. A failure makes the unit fail, so systemctl --failed shows it.
set -u
D=/run/privacysafe-locker-guard-policy
S=/run/privacysafe-locker-policy-state
install -d -m 0755 -o root -g root "$S"
G=$(sed -n '1s/.*generation \([0-9a-f]\{16\}\).*/\1/p' "$D/admin.geo" 2>/dev/null)
[ -n "$G" ] || G=none
if systemctl is-active --quiet nginx.service; then
  if nginx -t -q >/dev/null 2>&1 && systemctl reload nginx.service; then ST=loaded; else ST=failed; fi
else
  ST=inactive
fi
T=$(mktemp "$S/.nginx.XXXXXX") || exit 1
printf '%s %s %s\n' "$ST" "$G" "$(date +%s)" > "$T" && chmod 0644 "$T" && mv -f "$T" "$S/nginx"
[ "$ST" != failed ]
