#!/bin/sh
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Install (or update) PrivacySafe Locker's abuse protection (docs/ABUSE_PROTECTION.md). Run as
# root by apply-native.sh and upgrade-native.sh.
#   sh deploy/install-guard.sh PREFIX NODE GENERATED_DIR_OR_-
# Creates the users and groups:
#   locker-guard          the guard (no privileges); primary group locker-guard-events, which the
#                         web server and the Locker services join to reach the events socket
#   locker-enforce        the enforcement helper (nftables backend only; CAP_NET_ADMIN); its group
#                         locker-enforce has one member, locker-guard, which may open its socket
# installs /etc/privacysafe-locker/abuse.conf if there is none (an existing one is kept), the
# systemd units (replaced on every run: customize them with `systemctl edit`, never by editing),
# the boot-time memory folder for the web server's copy of the administrator rules, the path unit
# that reloads nginx when they change, the timer that ends timed administrator rules while the guard
# is stopped, and for Apache the RewriteMap helper. It never touches the
# host's own firewall rules: the helper manages a table of its own (inet privacysafe_locker).
set -eu
PREFIX=$1; NODE=$2; GEN=${3:--}
HERE=$(cd "$(dirname "$0")" && pwd)
[ "$(id -u)" -eq 0 ] || { echo "install-guard.sh: run as root" >&2; exit 2; }
getent group locker-guard-events >/dev/null 2>&1 || groupadd --system locker-guard-events
if ! id locker-guard >/dev/null 2>&1; then
  useradd --system --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin -g locker-guard-events locker-guard
fi
for u in locker locker-issuer locker-upload www-data nginx; do
  id "$u" >/dev/null 2>&1 && usermod -a -G locker-guard-events "$u"
done
install -d -m 0755 /etc/privacysafe-locker
if [ ! -f /etc/privacysafe-locker/abuse.conf ]; then
  if [ "$GEN" != - ] && [ -f "$GEN/abuse.conf" ]; then install -m 0644 "$GEN/abuse.conf" /etc/privacysafe-locker/abuse.conf
  else printf '{\n  "backend": "nftables",\n  "scope": "locker",\n  "automatic_blocking": true\n}\n' > /etc/privacysafe-locker/abuse.conf; chmod 0644 /etc/privacysafe-locker/abuse.conf; fi
fi
BACKEND=$("$NODE" -e 'try{process.stdout.write(JSON.parse(require("fs").readFileSync("/etc/privacysafe-locker/abuse.conf","utf8")).backend||"nftables")}catch(e){process.stdout.write("nftables")}')
GUARD_GROUPS=
if [ "$BACKEND" = nftables ]; then
  getent group locker-enforce >/dev/null 2>&1 || groupadd --system locker-enforce
  if ! id locker-enforce >/dev/null 2>&1; then
    useradd --system --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin -g locker-enforce locker-enforce
  fi
  usermod -a -G locker-enforce locker-guard
  GUARD_GROUPS=locker-enforce
  command -v nft >/dev/null 2>&1 || echo "WARNING: nft not found; install the nftables package (sudo apt-get install nftables), or set \"backend\": \"http\" in /etc/privacysafe-locker/abuse.conf" >&2
fi
# Apache, HTTP-level backend: the RewriteMap helper it runs for each request check.
install -d -m 0755 /usr/local/lib/privacysafe-locker
printf '#!/bin/sh\nexec "%s" "%s/server/abuse/apache-map.js"\n' "$NODE" "$PREFIX" > /usr/local/lib/privacysafe-locker/guard-apache-map
chmod 0755 /usr/local/lib/privacysafe-locker/guard-apache-map
unit() {   # unit TEMPLATE DEST: fill the placeholders
  sed -e "s#__PREFIX__#$PREFIX#g" -e "s#__NODE__#$NODE#g" -e "s#__GUARD_GROUPS__#$GUARD_GROUPS#g" "$HERE/$1" > "$2.tmp" && chmod 0644 "$2.tmp" && mv "$2.tmp" "$2"
}
if command -v systemctl >/dev/null 2>&1 && [ -d /run/systemd/system ]; then
  install -m 0644 "$HERE/privacysafe-locker-guard.tmpfiles" /etc/tmpfiles.d/privacysafe-locker-guard.conf
  systemd-tmpfiles --create /etc/tmpfiles.d/privacysafe-locker-guard.conf
  if [ "$GEN" != - ] && [ -f "$GEN/privacysafe-locker-guard.service" ]; then
    install -m 0644 "$GEN/privacysafe-locker-guard.service" /etc/systemd/system/privacysafe-locker-guard.service
  else unit locker-guard.service.template /etc/systemd/system/privacysafe-locker-guard.service; fi
  for u in privacysafe-locker-asn-update.service privacysafe-locker-asn-update.timer privacysafe-locker-guard-policy.path privacysafe-locker-guard-expire.timer; do
    install -m 0644 "$HERE/$u" "/etc/systemd/system/$u"
  done
  # The reload unit (root: tests and reloads nginx) and the expiry unit (no privileges: ends timed
  # administrator rules while the guard is stopped) name files under PREFIX.
  # The reload script runs as root: installed root-owned, not writable by any service user.
  install -d -m 0755 -o root -g root "$PREFIX/deploy"
  install -m 0755 -o root -g root "$HERE/abuse-policy-reload.sh" "$PREFIX/deploy/abuse-policy-reload.sh"
  unit privacysafe-locker-guard-policy.service /etc/systemd/system/privacysafe-locker-guard-policy.service
  unit privacysafe-locker-guard-expire.service /etc/systemd/system/privacysafe-locker-guard-expire.service
  if [ "$BACKEND" = nftables ]; then
    if [ "$GEN" != - ] && [ -f "$GEN/privacysafe-locker-enforce.service" ]; then
      install -m 0644 "$GEN/privacysafe-locker-enforce.service" /etc/systemd/system/privacysafe-locker-enforce.service
    else unit locker-enforce.service.template /etc/systemd/system/privacysafe-locker-enforce.service; fi
  fi
  systemctl daemon-reload
  if [ "$BACKEND" = nftables ]; then
    systemctl enable privacysafe-locker-enforce.service >/dev/null 2>&1
    systemctl restart privacysafe-locker-enforce.service
  elif [ -f /etc/systemd/system/privacysafe-locker-enforce.service ]; then
    systemctl disable --now privacysafe-locker-enforce.service >/dev/null 2>&1 || true
  fi
  # The ASN refresh timer is installed but not enabled: it does nothing until asn_update_url is
  # set, and then only when the administrator enables it (systemctl enable --now privacysafe-locker-asn-update.timer).
  systemctl enable privacysafe-locker-guard.service privacysafe-locker-guard-policy.path privacysafe-locker-guard-expire.timer >/dev/null 2>&1
  systemctl restart privacysafe-locker-guard.service
  systemctl restart privacysafe-locker-guard-policy.path privacysafe-locker-guard-expire.timer
  echo "Abuse protection: privacysafe-locker-guard running ($BACKEND$([ "$BACKEND" = nftables ] && echo ', enforcement helper privacysafe-locker-enforce')). Check: sudo privacysafe-locker-admin abuse-doctor"
else
  install -d -m 0750 -o locker-guard -g locker-guard-events /run/privacysafe-locker-guard-policy
  for f in admin.geo admin.map; do
    [ -f "/run/privacysafe-locker-guard-policy/$f" ] || install -m 0640 -o locker-guard -g locker-guard-events /dev/null "/run/privacysafe-locker-guard-policy/$f"
  done
  echo "systemd not active: start the services yourself (see docs/ABUSE_PROTECTION.md): $([ "$BACKEND" = nftables ] && echo "as locker-enforce with CAP_NET_ADMIN: $NODE $PREFIX/server/abuse/enforcer.js /etc/privacysafe-locker/abuse.conf; then ")as locker-guard: $NODE $PREFIX/server/abuse/guard.js /etc/privacysafe-locker/abuse.conf"
fi
