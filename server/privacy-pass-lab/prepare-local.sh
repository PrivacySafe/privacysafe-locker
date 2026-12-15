#!/bin/sh
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
# No registry access. Populate a verified local npm cache before using this script.
set -eu
cd "$(dirname "$0")"
# --fetch (installer, Docker): download from the registry using the same pinned lockfiles;
# npm ci still verifies every package against its integrity hash. Default: offline only.
OFFLINE=--offline; [ "${1:-}" = --fetch ] && OFFLINE=
sha256sum -c VENDOR-SHA256SUMS.txt >/dev/null
ROOT=$(pwd)
(cd compiler && npm ci $OFFLINE --ignore-scripts --no-audit --no-fund)
cd vendor/privacypass-ts-0.9.0
TSC="$ROOT/compiler/node_modules/.bin/tsc"
[ "$("$TSC" --version)" = 'Version 5.5.4' ] || { echo 'Supply the pinned local TypeScript 5.5.4 compiler via TSC.' >&2; exit 1; }
npm ci $OFFLINE --ignore-scripts --omit=dev --no-audit --no-fund
"$TSC" -b
