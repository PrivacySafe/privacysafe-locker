#!/bin/sh
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
# Upgrades a native installation (made by install.sh or apply-native.sh) to the release this
# script comes with. Only the application code is replaced: client, server and
# tools/market-data in the prefix. Settings (roles/*/server.conf, server/server.conf), private
# data and Lockers, the public price file, the CoinGecko key, the systemd services and their
# users, and the onion address are not touched.
#
# The new code is prepared first, while the old one keeps running; the services are stopped
# only to swap the folders. Then every service must be active and answer: the site, the
# issuer's keys and the upload service's acceptance of them. If any step of the swap or any
# check fails, the old code is put back, the services are started again, and the script exits
# with status 1 (status 3 if even the rollback could not be completed: follow its message).
# On success the old code is kept in <prefix>.previous for a manual rollback.
#
#   sh deploy/upgrade-native.sh            # plan only, changes nothing
#   sudo sh deploy/upgrade-native.sh --apply [--abuse-backend nftables|http|later]
#
# Abuse protection (docs/ABUSE_PROTECTION.md, "Upgrading"): a host that has it keeps its backend
# and is moved to the current services (an unprivileged guard; with nftables, the separate
# enforcement helper). A host without it gets it only when you choose a backend: nftables for a
# dedicated server, http for a shared one; the default, later, installs nothing and says what to
# do. Web server configuration is never rewritten: what it lacks is listed, with the lines to add.
# Exit status 4: the upgrade succeeded but something needs your action (listed at the end).
#
# Test-only: LOCKER_UPGRADE_FAULT=swap|start makes the swap or the start fail on purpose
# (deploy/test_upgrade_native.py and the fresh-host tests use it to check the rollback).
set -eu
REPO=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
ACTION=${1:---dry-run}
ABUSE_CHOICE=later
if [ "${2:-}" = --abuse-backend ]; then ABUSE_CHOICE=${3:-}; case "$ABUSE_CHOICE" in nftables|http|later) ;; *) echo "upgrade-native: --abuse-backend must be nftables, http or later" >&2; exit 2 ;; esac; fi
PREFIX=${PREFIX:-/opt/privacysafe-locker}
NODE=${NODE:-/opt/privacysafe-locker-runtime/node/bin/node}
RUNTIME_TOOLS=/opt/privacysafe-locker-runtime/tools
FAULT=${LOCKER_UPGRADE_FAULT:-}
PARTS="client server tools/market-data"
die() { echo "upgrade-native: $*" >&2; exit 2; }
[ -f "$PREFIX/server/server.js" ] || die "no installation found at $PREFIX"
[ -f "$REPO/server/server.js" ] && [ -d "$REPO/client" ] || die "run this from an unpacked release"
if [ -d "$PREFIX/roles" ]; then SERVICES="privacysafe-locker-upload privacysafe-locker-issuer"; SPLIT=yes
else SERVICES=privacysafe-locker; SPLIT=no; fi
OLD=$(sed -n 's/^  "version": "\(.*\)",$/\1/p' "$PREFIX/server/package.json" | head -1)
NEW=$(sed -n 's/^  "version": "\(.*\)",$/\1/p' "$REPO/server/package.json" | head -1)
if [ "$ACTION" != --apply ]; then
  echo "PLAN ONLY (nothing is changed):"
  echo "  upgrade $PREFIX from ${OLD:-unknown} to ${NEW:-unknown}"
  echo "  prepare the new code next to it (Node packages from the pinned lock file$( [ $SPLIT = yes ] && echo ', the token library'))"
  echo "  stop $SERVICES (and the market-data service if it runs), swap the code, start them again"
  echo "  check that every service is active and answers$( [ $SPLIT = yes ] && echo ' (site, issuer keys, upload service accepting them)'); otherwise put the old code back"
  echo "  keep settings, data, prices, the CoinGecko key, services and onion address; keep the old code in $PREFIX.previous"
  if [ -f /etc/privacysafe-locker/abuse.conf ]; then echo "  abuse protection: move to the current services (unprivileged guard$(grep -q '"http"' /etc/privacysafe-locker/abuse.conf && echo '' || echo ' and enforcement helper')), keeping abuse.conf"
  else echo "  abuse protection: not installed here; add --abuse-backend nftables (dedicated server) or http (shared) to install it"; fi
  echo "  check the web server configuration for the abuse-protection lines (never rewritten; anything missing is listed)"
  echo "To upgrade: sudo sh deploy/upgrade-native.sh --apply"
  exit 0
fi
[ "$(id -u)" -eq 0 ] || die "--apply needs root (sudo)"
NPM="$(dirname "$NODE")/npm"
[ -x "$NODE" ] && [ -x "$NPM" ] || die "Node.js runtime not found at $NODE"
[ ! -e "$PREFIX.previous" ] || die "$PREFIX.previous exists from an earlier upgrade: check it and remove it first"
command -v curl >/dev/null 2>&1 || die "curl is needed for the readiness checks"

# Where each service listens and the name it answers to, from its own settings.
conf_of() { if [ "$SPLIT" = yes ]; then echo "$PREFIX/roles/$1/server.conf"; else echo "$PREFIX/server/server.conf"; fi; }
listen_of() { python3 -I -c 'import json,sys; c=json.load(open(sys.argv[1])); print(c["http"]["listen"])' "$(conf_of "$1")"; }
host_of() { python3 -I -c 'import json,sys; from urllib.parse import urlsplit; c=json.load(open(sys.argv[1])); print(urlsplit(c.get("public_origin") or "http://localhost").netloc)' "$(conf_of "$1")"; }
answers() { # answers ROLE PATH SECONDS: HTTP 200 within the time
  l=$(listen_of "$1") h=$(host_of "$1") end=$(( $(date +%s) + $3 ))
  while :; do
    [ "$(curl --noproxy '*' -s -o /dev/null -m 10 -w '%{http_code}' -H "Host: $h" "http://$l$2" 2>/dev/null || true)" = 200 ] && return 0
    [ "$(date +%s)" -lt "$end" ] || return 1; sleep 3
  done
}
ready() {
  for s in $SERVICES; do systemctl is-active --quiet "$s" || { echo "  $s is not active" >&2; return 1; }; done
  if [ "$SPLIT" = yes ]; then
    answers upload /settings.json 60 || { echo "  the site does not answer" >&2; return 1; }
    answers issuer /.well-known/private-token-issuer-directory 180 || { echo "  the issuer has no keys" >&2; return 1; }
    answers upload /api/upload/epoch 180 || { echo "  the upload service does not accept the issuer's keys" >&2; return 1; }
    for s in $SERVICES; do systemctl is-active --quiet "$s" || { echo "  $s stopped" >&2; return 1; }; done
  else
    answers locker /settings.json 60 || { echo "  the site does not answer" >&2; return 1; }
  fi
  if [ "$FAULT" = start ]; then FAULT=; echo "  (test fault: start)" >&2; return 1; fi
}

# The runtime tools and, if this release pins a newer Node.js, the runtime itself (verified).
if [ -d "$RUNTIME_TOOLS" ]; then
  for f in install-node.py node-version node-release-keys.kbx upstream_repos.py install-admin-cli.sh; do
    case $f in *.py|*.sh) m=0755 ;; *) m=0644 ;; esac
    install -m $m -o root -g root "$REPO/deploy/$f" "$RUNTIME_TOOLS/$f"
  done
  python3 "$REPO/deploy/install-node.py" --apply
fi
umask 022
STAGE=$(mktemp -d "$PREFIX.new.XXXXXX")
cleanup() { rm -rf "$STAGE"; }
trap cleanup EXIT
mkdir "$STAGE/tools"
cp -R "$REPO/client" "$REPO/server" "$STAGE/"; cp -R "$REPO/tools/market-data" "$STAGE/tools/"
rm -rf "$STAGE/server/node_modules" "$STAGE/client/payments/node_modules" "$STAGE/server/server.conf"
[ ! -f "$PREFIX/server/server.conf" ] || cp -p "$PREFIX/server/server.conf" "$STAGE/server/server.conf"
if [ "$SPLIT" = yes ]; then
  (cd "$STAGE/server/privacy-pass-lab" && PATH="$(dirname "$NODE"):$PATH" sh prepare-local.sh --fetch)
  [ -f "$STAGE/client/js/privacy-pass-bundle.mjs" ] || die "Privacy Pass browser bundle missing from the release"
fi
(cd "$STAGE/server" && PATH="$(dirname "$NODE"):$PATH" "$NPM" ci --omit=dev --ignore-scripts --no-audit --no-fund)
chmod -R u=rwX,go=rX "$STAGE/client" "$STAGE/server" "$STAGE/tools"
[ ! -f "$STAGE/server/server.conf" ] || chmod 0640 "$STAGE/server/server.conf"
MARKET=no; systemctl is-active --quiet privacysafe-locker-market-data 2>/dev/null && MARKET=yes
ALL=$SERVICES; [ $MARKET = no ] || ALL="$ALL privacysafe-locker-market-data"

# Put the old code back, whatever point the swap reached. The new code goes to <prefix>.failed-<time>.
rollback() {
  echo "Upgrade failed: putting ${OLD:-the previous version} back." >&2
  FAILED="$PREFIX.failed-$(date -u +%Y%m%dT%H%M%SZ)"; mkdir -p "$FAILED/tools"
  systemctl stop $ALL 2>/dev/null || true
  ok=yes
  for p in $PARTS; do
    if [ -e "$PREFIX.previous/$p" ]; then
      if [ -e "$PREFIX/$p" ]; then mv "$PREFIX/$p" "$FAILED/$p" || ok=no; fi
      mv "$PREFIX.previous/$p" "$PREFIX/$p" || ok=no
    fi
  done
  if [ $ok = yes ]; then rm -rf "$PREFIX.previous"; systemctl start $ALL || true; fi
  if [ $ok = yes ] && ready; then
    echo "Rolled back: ${OLD:-the previous version} is running again. The new code is in $FAILED for inspection." >&2; exit 1
  fi
  echo "ROLLBACK INCOMPLETE. Check $PREFIX, $PREFIX.previous and $FAILED: client, server and tools/market-data must be the old ones in $PREFIX; then: sudo systemctl start $ALL" >&2
  exit 3
}

# Swap: the only time the site is down.
systemctl stop $ALL
mkdir -m 0755 "$PREFIX.previous" "$PREFIX.previous/tools"
step() { "$@" || rollback; }
step mv "$PREFIX/client" "$PREFIX.previous/client"
step mv "$PREFIX/server" "$PREFIX.previous/server"
step mv "$PREFIX/tools/market-data" "$PREFIX.previous/tools/market-data"
step mv "$STAGE/client" "$PREFIX/client"
if [ "$FAULT" = swap ]; then FAULT=; echo "  (test fault: swap)" >&2; rollback; fi
step mv "$STAGE/server" "$PREFIX/server"
step mv "$STAGE/tools/market-data" "$PREFIX/tools/market-data"
systemctl start $ALL || true
echo "Checking that every service runs and answers..."
ready || rollback
echo "Upgraded $PREFIX from ${OLD:-unknown} to ${NEW:-unknown}; every service is running and answering."
# The installation checks, current with this release (install.sh and the docs name this path).
install -d -m 0755 "$PREFIX/deploy"; install -m 0755 "$REPO/deploy/verify-install.py" "$PREFIX/deploy/verify-install.py"
# privacysafe-locker-admin configure: the plan editor and its rules (the same as the installer's).
install -m 0644 "$REPO/deploy/service_plans.py" "$PREFIX/deploy/service_plans.py"; install -m 0755 "$REPO/deploy/configure-plans.py" "$PREFIX/deploy/configure-plans.py"

# ---- Abuse protection (docs/ABUSE_PROTECTION.md, "Upgrading") ----
ACTIONS=''
need() { ACTIONS="$ACTIONS
  - $1"; }
if [ -f /etc/privacysafe-locker/abuse.conf ] || [ "$ABUSE_CHOICE" != later ]; then
  if [ ! -f /etc/privacysafe-locker/abuse.conf ]; then
    install -d -m 0755 /etc/privacysafe-locker
    printf '{\n  "backend": "%s",\n  "scope": "locker",\n  "automatic_blocking": true\n}\n' "$ABUSE_CHOICE" > /etc/privacysafe-locker/abuse.conf; chmod 0644 /etc/privacysafe-locker/abuse.conf
  fi
  if sh "$REPO/deploy/install-guard.sh" "$PREFIX" "$NODE" -; then
    # The Locker services report abuse they see to the guard: add the one setting if it's missing
    # (a structured edit of the JSON; every other setting stays as it is).
    for c in $( [ "$SPLIT" = yes ] && echo "$PREFIX/roles/issuer/server.conf $PREFIX/roles/upload/server.conf" || echo "$PREFIX/server/server.conf"); do
      python3 -I - "$c" <<'PY' && CHANGED=yes || true
import json, os, sys
p = sys.argv[1]; c = json.load(open(p))
if 'abuse_protection' in c: sys.exit(1)
c['abuse_protection'] = {'events_socket': '/run/privacysafe-locker-guard/events.sock'}
st = os.stat(p); tmp = p + '.upgrade-tmp'
fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_EXCL, st.st_mode & 0o777)
with os.fdopen(fd, 'w') as f: json.dump(c, f, indent=2); f.write('\n')
os.chown(tmp, st.st_uid, st.st_gid); os.replace(tmp, p)
PY
    done
    [ "${CHANGED:-no}" = no ] || systemctl restart $SERVICES 2>/dev/null || true
  else need "abuse protection could not be installed: run sudo sh $REPO/deploy/install-guard.sh $PREFIX $NODE - and read its message"; fi
  BACKEND=$(python3 -I -c 'import json; print(json.load(open("/etc/privacysafe-locker/abuse.conf")).get("backend","nftables"))' 2>/dev/null || echo nftables)
  # The web server: checked, never rewritten.
  SITES=$(grep -ls "server_name\|ServerName" /etc/nginx/conf.d/*.conf /etc/nginx/sites-enabled/* /etc/apache2/sites-enabled/* 2>/dev/null | xargs grep -l "127.0.0.1:8080\|privacysafe" 2>/dev/null || true)
  for f in $SITES; do
    case "$f" in
      /etc/nginx/*)
        case "$f" in *-onion*|*tor*) continue ;; esac
        grep -q 'upstream locker_guard' "$f" || need "$f: add the guard's events upstream and the @locker_refused locations (refusals are then reported)"
        grep -q 'locker_admin_block' "$f" || need "$f: add the geo and map blocks and 'if (\$locker_admin_block) { return 403; }' (administrator blocks then hold in nginx, even if the guard stops)"
        grep -q 'admin.map' "$f" || need "$f: replace the administrator geo block with the geo and map blocks that include admin.geo and admin.map (timed administrator blocks then end on time inside nginx, without a reload; until then they end at the next reload)"
        grep -q 'locker_edge_app' "$f" || need "$f: add the service-wide edge budget (the locker_edge zones, upstreams and their two servers) and send proxy_pass to locker_edge_app and locker_edge_issuer"
        [ "$BACKEND" != http ] || grep -q 'auth_request /__locker_guard_check' "$f" || need "$f: add the per-request check (auth_request /__locker_guard_check) for the HTTP backend" ;;
      /etc/apache2/*)
        [ "$BACKEND" != http ] || grep -q 'RewriteMap lockerguard' "$f" || need "$f: add the RewriteMap lockerguard lines for the HTTP backend" ;;
    esac
  done
  [ -z "$ACTIONS" ] || need "the exact lines are in docs/ABUSE_PROTECTION.md, \"Upgrading\"; check with sudo nginx -t, then sudo systemctl reload nginx"
  privacysafe-locker-admin abuse-doctor >/dev/null 2>&1 || need "abuse-doctor reports a problem: sudo privacysafe-locker-admin abuse-doctor"
else
  need "abuse protection is not installed on this host: run this again with --abuse-backend nftables (a dedicated server) or --abuse-backend http (a shared server), or see docs/ABUSE_PROTECTION.md"
fi
echo "The old code is in $PREFIX.previous. Remove it once you are satisfied; a later upgrade needs it gone."
if [ -n "$ACTIONS" ]; then echo "ACTION REQUIRED (the upgrade itself succeeded):$ACTIONS"; exit 4; fi
exit 0
