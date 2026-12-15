#!/bin/sh
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# A disposable local Locker for trying Crypto & Payments: open service (no access
# codes), random secrets, everything in ./demo-data. Not for production; use
# install.sh for that.
#
#   sh tools/demo-local.sh                         Locker only (no prices)
#   COINGECKO_KEY_FILE=~/cg.key sh tools/demo-local.sh   with live CoinGecko prices
#
# The key file must hold only your CoinGecko Pro API key, readable only by you
# (chmod 600). The key is never printed or put on a command line.
set -eu
ROOT=$(cd "$(dirname "$0")/.." && pwd)
DATA=${DEMO_DATA:-$ROOT/demo-data}
PORT=${PORT:-8080}
NODE=${NODE:-node}
command -v "$NODE" >/dev/null 2>&1 || { echo "Node.js 26 or later is required (https://nodejs.org)." >&2; exit 1; }
"$NODE" -e 'if (+process.versions.node.split(".")[0] < 26) { console.error("Node.js 26 or later is required; this is " + process.version); process.exit(1) }'
mkdir -p "$DATA/run" "$DATA/public-data"
if [ ! -d "$ROOT/server/node_modules" ]; then (cd "$ROOT/server" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund); fi
# A fresh open-service configuration with random secrets, derived from the example.
"$NODE" -e '
const fs = require("fs"), crypto = require("crypto"), [root, data, port] = process.argv.slice(1);
const c = JSON.parse(fs.readFileSync(root + "/server/server.conf.example", "utf8"));
c.delete_key = crypto.randomBytes(32).toString("hex");
c.access = {enabled: false}; c.upload_authorization = "direct";
c.path = {store: data + "/store", client: root + "/client", temp: data + "/temp", reservations: data + "/reservations", short_links: data + "/short-links", reports: data + "/reports"};
c.http = {enabled: true, listen: "127.0.0.1:" + port}; if (c.https) c.https.enabled = false;
c.market_data = {file: data + "/public-data/market-prices.json"};
fs.writeFileSync(data + "/run/server.conf", JSON.stringify(c, null, 1), {mode: 0o600});
' "$ROOT" "$DATA" "$PORT"
pids=""
cleanup() { for p in $pids; do kill "$p" 2>/dev/null || true; done; }
trap cleanup EXIT INT TERM
if [ -n "${COINGECKO_KEY_FILE:-}" ]; then
  # Served only on 127.0.0.1 to you: nothing is published, so the publishing gate
  # (MD_PUBLISH_CONFIRMED, docs/CRYPTO_PAYMENTS.md "Licensing") is set to private-demo.
  MD_TRANSPORT=subscription MD_PUBLISH_CONFIRMED=private-demo MD_KEY_FILE="$COINGECKO_KEY_FILE" MD_OUT="$DATA/public-data/market-prices.json" MD_STATE="$DATA/market-state.json" \
    "$NODE" "$ROOT/tools/market-data/updater.mjs" &
  pids="$pids $!"
  echo "Market data: live CoinGecko prices every minute (Data by CoinGecko API)."
else
  echo "Market data: off. Set COINGECKO_KEY_FILE to a file holding your CoinGecko key for live prices."
fi
(cd "$DATA/run" && LOCKER_DEVELOPMENT=1 exec "$NODE" "$ROOT/server/server.js") &
pids="$pids $!"
echo "Locker: http://127.0.0.1:$PORT/#contact  (Ctrl+C to stop; data in $DATA)"
wait
