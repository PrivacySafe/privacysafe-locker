#!/bin/sh
# SPDX-FileCopyrightText: 2024-2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
# Explicit, opt-in native installer. Every path comes from the generated install-paths.env
# (written by install.py), so the service, the data folders and server.conf always agree.
# No existing installation is overwritten.
set -eu
REPO=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
GENERATED=${1:-"$REPO/deploy/generated"}
ACTION=${2:---dry-run}
for f in config/server.conf config/install-paths.env privacysafe-locker.service; do
  [ -r "$GENERATED/$f" ] || { echo "Run python3 install.py in native mode first (missing $GENERATED/$f)." >&2; exit 2; }
done
# Source only the four expected assignments of plain paths (install.py validates them).
if grep -Ev "^(PREFIX|DATA|DATA_ROOT|DIRS|NODE|SPLIT|MANIFEST|ISSUER_ROOT|UPLOAD_ROOT|ISSUER_DIRS|UPLOAD_DIRS)='[A-Za-z0-9/._ -]*'$" "$GENERATED/config/install-paths.env" | grep -q .; then
  echo "Unexpected content in install-paths.env; refusing." >&2; exit 2
fi
. "$GENERATED/config/install-paths.env"
SPLIT=${SPLIT:-no}
if [ "$ACTION" != --apply ]; then
  echo "DRY RUN (no changes):"
  if [ "$SPLIT" != yes ]; then
    echo "Would create the unprivileged user locker"
    echo "Would install the application in $PREFIX (owned by root, readable by locker)"
    echo "Would create the private data folders (mode 0700, owner locker):"
    for d in $DIRS; do echo "  $d"; done
  else
    echo "Would install the application in $PREFIX (owned by root, readable by the services)"
  fi
  echo "Would install the pinned Node packages with npm ci --omit=dev --ignore-scripts"
  echo "Would install the privacysafe-locker-admin command (runs as locker) and its manual page"
  if [ "$SPLIT" = yes ]; then
    echo "Anonymous upload authorization: would create users locker-issuer and locker-upload, give each its own data folder ($ISSUER_ROOT, $UPLOAD_ROOT),"
    echo "  a public manifest folder ($MANIFEST, writable only by the issuer), compile the pinned token library (privacypass-ts),"
    echo "  and install and enable privacysafe-locker-issuer.service and privacysafe-locker-upload.service"
  else
    echo "Would install and enable privacysafe-locker.service (systemd); never modifies nginx or Apache"
  fi
  echo "Would install the abuse protection service (privacysafe-locker-guard, user locker-guard; deploy/install-guard.sh)"
  echo "Would keep the optional cron entry separate (not installed automatically)"
  echo "To install on an EMPTY host: sudo sh deploy/apply-native.sh '$GENERATED' --apply"
  exit 0
fi
[ "$(id -u)" -eq 0 ] || { echo "--apply requires root" >&2; exit 2; }
[ ! -e "$PREFIX" ] || { echo "Existing $PREFIX found: refusing to overwrite" >&2; exit 2; }
[ ! -e "$DATA" ] || { echo "Existing $DATA found: refusing to overwrite" >&2; exit 2; }
NODE=${NODE:-/usr/bin/node}; NPM="$(dirname "$NODE")/npm"
[ -x "$NODE" ] || { echo "Node.js not found at $NODE. Install the verified runtime first: sudo python3 deploy/install-node.py --apply" >&2; exit 2; }
[ -x "$NPM" ] || { echo "npm not found next to $NODE" >&2; exit 2; }
# The single-service user exists only without access (open mode); split installs use
# locker-issuer and locker-upload and never create it.
if [ "$SPLIT" != yes ] && ! id locker >/dev/null 2>&1; then
  if command -v useradd >/dev/null 2>&1; then
    useradd --system --home-dir "$DATA" --shell /usr/sbin/nologin locker
  elif command -v adduser >/dev/null 2>&1; then
    adduser -D -H -s /sbin/nologin locker
  else
    echo "Cannot create user; install manually" >&2; exit 2
  fi
fi
umask 077
mkuser() {
  id "$1" >/dev/null 2>&1 && return 0
  if command -v useradd >/dev/null 2>&1; then useradd --system --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin "$1"
  elif command -v adduser >/dev/null 2>&1; then adduser -D -H -s /sbin/nologin "$1"
  else echo "Cannot create user $1; install manually" >&2; exit 2; fi
}
if [ "$SPLIT" = yes ]; then mkuser locker-issuer; mkuser locker-upload; fi
mkuser locker-market   # market-data service: public prices only
mkdir -p "$PREFIX"
cp -R "$REPO/client" "$REPO/server" "$PREFIX/"
rm -rf "$PREFIX/server/node_modules"
mkdir -p "$PREFIX/tools"; rm -rf "$PREFIX/tools/market-data"; cp -R "$REPO/tools/market-data" "$PREFIX/tools/"
# The installation checks, so administrators can run them again later (install.sh names this path).
install -d -m 0755 "$PREFIX/deploy"; install -m 0755 "$REPO/deploy/verify-install.py" "$PREFIX/deploy/verify-install.py"
# privacysafe-locker-admin configure: the plan editor and its rules (the same as the installer's).
install -m 0644 "$REPO/deploy/service_plans.py" "$PREFIX/deploy/service_plans.py"; install -m 0755 "$REPO/deploy/configure-plans.py" "$PREFIX/deploy/configure-plans.py"
rm -rf "$PREFIX/client/payments/node_modules"   # build and test tools only
chmod -R u=rwX,go=rX "$PREFIX"
install -d -m 0700 "$DATA" "$DATA_ROOT"
if [ "$SPLIT" != yes ]; then
  install -m 0640 -o root -g locker "$GENERATED/config/server.conf" "$PREFIX/server/server.conf"   # readable, not writable, by the service
  for d in $DIRS; do install -d -m 0700 "$d"; done
  chown -R locker:locker "$DATA"
else
  # Each role owns only its own folder; the data root, owned by root, is traversable, not readable.
  chown root:root "$DATA" "$DATA_ROOT"
  chmod 0711 "$DATA" "$DATA_ROOT"
  for d in "$ISSUER_ROOT" $ISSUER_DIRS; do install -d -m 0700 "$d"; done
  for d in "$UPLOAD_ROOT" $UPLOAD_DIRS; do install -d -m 0700 "$d"; done
  install -d -m 0755 "$MANIFEST"
  chown -R locker-issuer:locker-issuer "$ISSUER_ROOT" "$MANIFEST"; chown -R locker-upload:locker-upload "$UPLOAD_ROOT"
  # The parent too, explicitly: under umask 077 some install(1) implementations (uutils
  # coreutils, Ubuntu 26.04) create missing parents 0700, and the services could not reach it.
  install -d -m 0755 "$PREFIX/roles"
  for r in issuer upload; do
    install -d -m 0755 "$PREFIX/roles/$r"
    install -m 0640 -o root -g "locker-$r" "$GENERATED/config/$r.conf" "$PREFIX/roles/$r/server.conf"
    runuser -u "locker-$r" -- test -r "$PREFIX/roles/$r/server.conf" || { echo "locker-$r cannot read its settings in $PREFIX/roles/$r" >&2; exit 2; }
  done
  # The browser bundle ships prebuilt; the issuer needs the compiled library.
  (cd "$PREFIX/server/privacy-pass-lab" && PATH="$(dirname "$NODE"):$PATH" sh prepare-local.sh --fetch)
  [ -f "$PREFIX/client/js/privacy-pass-bundle.mjs" ] || { echo "Privacy Pass browser bundle missing from the package" >&2; exit 2; }
  chmod -R u=rwX,go=rX "$PREFIX/server/privacy-pass-lab" "$PREFIX/client"
fi
(cd "$PREFIX/server" && PATH="$(dirname "$NODE"):$PATH" "$NPM" ci --omit=dev --ignore-scripts --no-audit --no-fund)
if [ "$SPLIT" = yes ]; then
  NODE="$NODE" sh "$(dirname "$0")/install-admin-cli.sh" "$PREFIX" "$PREFIX/roles/issuer/server.conf" /usr/local/bin/privacysafe-locker-admin locker-issuer
else
  NODE="$NODE" sh "$(dirname "$0")/install-admin-cli.sh" "$PREFIX" "$PREFIX/server/server.conf" /usr/local/bin/privacysafe-locker-admin locker
fi
chmod -R u=rwX,go=rX "$PREFIX/server/node_modules"
# Market data: the public price file's folder (written only by locker-market) and its
# settings. The key file is the owner's to add; nothing here creates or reads it.
install -d -m 0755 -o locker-market -g locker-market "$PREFIX/public-data"
install -d -m 0755 /etc/privacysafe-locker
[ -f /etc/privacysafe-locker/market-data.env ] || install -m 0644 "$GENERATED/market-data.env" /etc/privacysafe-locker/market-data.env
# Abuse protection: started before the Locker services, so they can report to it from the start.
sh "$(dirname "$0")/install-guard.sh" "$PREFIX" "$NODE" "$GENERATED"
if command -v systemctl >/dev/null 2>&1 && [ -d /run/systemd/system ]; then
  install -m 0644 "$GENERATED/privacysafe-locker-market-data.service" /etc/systemd/system/privacysafe-locker-market-data.service
  if [ "$SPLIT" = yes ]; then
    for r in issuer upload; do install -m 0644 "$GENERATED/privacysafe-locker-$r.service" "/etc/systemd/system/privacysafe-locker-$r.service"; done
    systemctl daemon-reload
    systemctl enable --now privacysafe-locker-issuer.service privacysafe-locker-upload.service
  else
    install -m 0644 "$GENERATED/privacysafe-locker.service" /etc/systemd/system/privacysafe-locker.service
    systemctl daemon-reload
    systemctl enable --now privacysafe-locker.service
  fi
else
  echo "systemd not active; configure and start your native service manager manually."
fi
echo "Application installed in $PREFIX; private data in $DATA_ROOT."
echo "Configure the generated TLS reverse proxy (nginx or Apache) manually."
echo "Optional cron entry: $GENERATED/locker-cleanup.cron"
echo "Market prices for Crypto & Payments are off until you add a CoinGecko key: see $PREFIX/tools/market-data/README.md"
