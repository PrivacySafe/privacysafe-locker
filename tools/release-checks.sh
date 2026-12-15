#!/bin/sh
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Runs every automated check before a release and writes a dated PASS/FAIL record.
# Works from any CI or by hand: sh tools/release-checks.sh
# Needs Node (see server/package.json), the server's pinned dependencies (npm ci in
# server/), python3 and reuse. Browser suites (tests/browser/README.md) need a running
# Locker and Chromium; set BASE and CHROMIUM to include them.
set -u
ROOT=$(cd "$(dirname "$0")/.." && pwd); cd "$ROOT"
# RELEASE_RECORD_DIR puts the record outside the source tree (records describe the test machine; keep them private).
OUT="${RELEASE_RECORD_DIR:-.}/release-checks-$(date -u +%Y-%m-%dT%H%MZ).txt"; mkdir -p "${RELEASE_RECORD_DIR:-.}"; FAILED=0
LOG=$(mktemp); trap 'rm -f "$LOG"' EXIT
check() { name=$1; shift; if "$@" >"$LOG" 2>&1; then echo "PASS  $name" | tee -a "$OUT"; else echo "FAIL  $name" | tee -a "$OUT"; tail -20 "$LOG" >> "$OUT"; FAILED=1; fi; }
echo "PrivacySafe Locker release checks, $(date -u)" > "$OUT"; echo "node $(node --version)" >> "$OUT"
check "client tests" sh -c 'cd client/js && node --test *.test.js'
check "server tests" sh -c 'cd server && npm test'
check "PrivateToken policy and transport" sh -c 'cd server/privacy-pass-lab && npm test'
check "payments core (address checks, amounts, links, x402)" sh -c 'cd client/payments && { [ -d node_modules ] || npm ci --ignore-scripts --no-audit --no-fund >/dev/null; } && node --test payments.test.mjs'
check "market-data service (schedule, budget, key handling, both sources)" sh -c 'cd tools/market-data && node --test updater.test.mjs pricedb.test.mjs'
check "Privacy Pass key-consistency monitor" sh -c 'cd tools/privacy-pass && node --test consistency.test.mjs'
check "packaging with a synthetic CoinGecko key" python3 tools/test-package-secrets.py
if [ -f server/privacy-pass-lab/vendor/privacypass-ts-0.9.0/lib/src/index.js ]; then
  check "PrivateToken blind issuance" sh -c 'cd server/privacy-pass-lab && npm run test:interop'
  check "PrivateToken local client build" sh -c 'cd server/privacy-pass-lab && npm run build:client'
else echo "UNTESTED  PrivateToken blind issuance (pinned optional dependency not installed)" | tee -a "$OUT"; fi
# The extension and the WordPress plugin are separate repositories; when they sit beside this
# one (or LOCKER_EXTENSION_DIR / LOCKER_WORDPRESS_DIR point to them), their checks and the
# cross-component tests run too.
EXT_DIR=${LOCKER_EXTENSION_DIR:-"$ROOT/../privacysafe-locker-extension"}; WP_DIR=${LOCKER_WORDPRESS_DIR:-"$ROOT/../privacysafe-locker-wordpress"}
if [ -f "$EXT_DIR/manifest.json" ]; then check "extension tests" sh -c "cd '$EXT_DIR' && node --test tests/*.test.mjs"
else echo "UNTESTED  extension tests (repository not found)" | tee -a "$OUT"; fi
check "installer tests" sh -c 'python3 deploy/test_platform_install.py && python3 deploy/test_ddos_install.py && python3 deploy/test_dockerfile.py && python3 deploy/test_install_node.py && python3 deploy/test_upstream_repos.py && python3 deploy/test_upgrade_native.py && python3 deploy/test_split_units.py && python3 deploy/test_deployment_modes.py && python3 deploy/test_service_plans.py'
check "REUSE licensing" reuse lint
if command -v nginx >/dev/null 2>&1; then
  check "nginx configs" python3 deploy/test_nginx_ai_edge.py
else echo "UNTESTED  nginx edge (nginx not installed)" | tee -a "$OUT"; fi
if command -v nginx >/dev/null 2>&1 && command -v apache2 >/dev/null 2>&1; then
  check "short-link domain (nginx and Apache)" python3 deploy/test_short_domain_webservers.py
else echo "UNTESTED  short-link domain (nginx or Apache not installed)" | tee -a "$OUT"; fi
check "local references" python3 tools/test-local-refs.py
check "no automatic remote assets" python3 tools/test-no-hotlinks.py
ALSO=""; for d in "$WP_DIR" "$EXT_DIR"; do [ -d "$d" ] && ALSO="$ALSO $d"; done
check "style rules (dashes, US English, GNU/Linux, pause)" sh -c "python3 tools/test-style-rules.py --also $ALSO"
check "docs site" python3 tools/test-docs-site.py
if [ -f "$WP_DIR/privacysafe-locker.php" ] && python3 -c 'import openpyxl' >/dev/null 2>&1; then check "translation review tools" python3 tools/test-translation-review.py --plugin "$WP_DIR"
else echo "UNTESTED  translation review tools (openpyxl or the WordPress repository not found)" | tee -a "$OUT"; fi
if command -v php >/dev/null 2>&1 && [ -f "$WP_DIR/privacysafe-locker.php" ]; then
  check "WordPress plugin" sh -c "cd '$WP_DIR' && php -l privacysafe-locker.php >/dev/null && php -l uninstall.php >/dev/null && php tests/plugin.php >/dev/null"
else echo "UNTESTED  WordPress plugin (php or repository not found)" | tee -a "$OUT"; fi
if [ -n "${CHROMIUM:-}" ]; then check "payment QR codes decode to their exact link" sh -c "cd client/payments && node qr-verify.mjs '$CHROMIUM'"; fi
if [ -n "${CHROMIUM:-}" ] && [ -n "${PRICES:-}" ]; then
  for scheme in light dark; do check "browser: Crypto & Payments end to end, canaries, WCAG AA rules ($scheme)" sh -c "SCHEME=$scheme python3 tests/browser/payments_card.py"; done
  check "browser: Crypto & Payments with the alternative price source (attribution)" sh -c "PRICE_SOURCE=PriceDB OUT=/tmp/locker-payments-alt python3 tests/browser/payments_card.py"
  check "browser: price refresh is the same with and without payments use" python3 tests/browser/market_refresh_trace.py
else echo "UNTESTED  browser: Crypto & Payments (set CHROMIUM and PRICES)" | tee -a "$OUT"; fi
if [ -n "${CHROMIUM:-}" ]; then check "browser: private upload transport" python3 tests/browser/private_upload_transport.py
else echo "UNTESTED  browser: private upload transport (set CHROMIUM)" | tee -a "$OUT"; fi
if [ -n "${BASE:-}" ] && [ -n "${CHROMIUM:-}" ]; then
  # The browser suites need a Locker server answering at BASE.
  # The server refuses uploads (503) when disk space runs low; say so plainly instead of
  # letting browser suites fail in confusing ways.
  check "free disk (2 GB)" sh -c 'test "$(df -Pm "${DATA:-/tmp}" | awk "NR==2{print \$4}")" -ge 2048'
  check "test server up" sh -c 'curl -sf "$BASE" >/dev/null && curl -sf "${BASE}settings.json" >/dev/null'
  for t in audit_a11y_privacy keyboard_focus apple_hig passphrase_flow retention shoulder_surfing editor_view_once local_transfer nearby extension_popup extension_e2e extension_menu help_links themes brand_style metadata_fail_closed small_phones upload_failures draft_protection remember_code screen_security back_forward sounds splash tor_canvas_block contact_export contact_camera_safety capture_editor nearby_queue_transport recipient_and_layout voice_changer steganography extension_package abuse_report; do
    if [ "$t" = nearby ]; then
      # Nearby is on by default: always tested. Its test needs a private (local-network) address on this host.
      # Nearby connects two browsers over WebRTC, which can time out under the load of the
      # suites around it; it gets one retry, and the record says so.
      check "browser: $t" sh -c "python3 tests/browser/$t.py | python3 tools/judge-browser.py || { echo 'nearby: retrying once (WebRTC timing under load)' | tee -a '$OUT'; python3 tests/browser/$t.py | python3 tools/judge-browser.py; }"
    else
      check "browser: $t" sh -c "python3 tests/browser/$t.py | python3 tools/judge-browser.py"
    fi
  done
  # Large files (D55): one request below 16 MiB, a segmented session above; byte-identical.
  check "browser: large file streaming" sh -c "PTCONF= LARGE_MB=${LARGE_MB:-32} python3 tests/browser/large_file_stream.py"
  check "browser: zero-knowledge short links and bookmarks" python3 tests/browser/short_links.py
  check "browser: short links in every encryption mode" python3 tests/browser/short_links_modes.py
  check "browser: optional mailing-list invitation (free deployments)" python3 tests/browser/mailing_list.py
  check "browser: your plan, usage and Plans & FAQ (configured plans)" python3 tests/browser/plans_usage.py
  check "browser: About page (videos, plans, FAQ, team, links, privacy)" python3 tests/browser/about_page.py
  check "browser: export and import on the device (encrypted and plain)" python3 tests/browser/exports.py
  check "browser: zero knowledge end to end (requests, storage, server files, guard events)" python3 tests/browser/zero_knowledge.py
  check "abuse protection: kernel blocks in network namespaces (nftables)" python3 -I tests/abuse/kernel_netns.py
  check "abuse protection: generated nginx, guard and Locker end to end (http and nftables)" python3 -I tests/abuse/nginx_events.py
  # Memory of a large send and receive without DevTools network recording (which by itself
  # holds every request body); the numbers go into the record.
  check "browser: large file memory" sh -c "LARGE_MB=${LARGE_MB:-32} node tests/browser/large_file_memory.mjs"
  grep -v '^all checks passed$' "$LOG" | tr -d '\n ' | sed 's/^/      /;s/$/\n/' >> "$OUT"
  # Saving a large download straight to a file (D61); altered or late saves leave nothing.
  check "browser: save a large download to a file" sh -c "python3 tests/browser/save_to_file.py"
  # The extension sends large files in a segmented session too, byte-identical on the website.
  check "browser: extension large file" sh -c "python3 tests/browser/extension_large_file.py"
  # The same suites with the device in dark mode. Locker follows the device, and the browser
  # suites above run with a light device; this pass covers the dark theme.
  for t in audit_a11y_privacy keyboard_focus apple_hig shoulder_surfing extension_popup; do
    check "browser (dark theme): $t" sh -c "python3 tests/browser/in_theme.py dark tests/browser/$t.py | python3 tools/judge-browser.py"
  done
  # The extension's Firefox package against Mozilla's addons-linter (ADDONS_LINTER=path to the binary).
  if [ -n "${ADDONS_LINTER:-}" ]; then
    check "Firefox package" sh -c 'T=$(mktemp -d); cp -r "${LOCKER_EXTENSION_DIR:-../privacysafe-locker-extension}" "$T/x" && (cd "$T/x" && rm -rf dist && python3 tools/package.py >/dev/null) && "$ADDONS_LINTER" --output json "$T"/x/dist/*-firefox.zip | python3 -c "import json,sys; r=json.load(sys.stdin)[\"summary\"]; print(r); sys.exit(1 if r[\"errors\"] or r[\"warnings\"] else 0)"; s=$?; rm -rf "$T"; exit $s'
  else echo "UNTESTED  Firefox package (set ADDONS_LINTER)" | tee -a "$OUT"; fi
  # WCAG 2.0/2.1/2.2 A and AA on every screen in both themes, and on the documentation site.
  for scheme in dark light; do
    check "WCAG: app ($scheme)" sh -c "SCHEME=$scheme python3 tests/browser/wcag_full.py en | python3 tools/judge-wcag.py"
  done
  # Build first (in the foreground: "A && B &" would background the build too), then serve, wait until the
  # server answers, audit, and clean up only after the server has stopped.
  check "WCAG: docs site" sh -c 'python3 tools/build-docs-site.py >/dev/null || exit 1; (cd docs-site/dist && exec python3 -m http.server 8079 --bind 127.0.0.1 >/dev/null 2>&1) & P=$!; i=0; until curl -sf -o /dev/null http://127.0.0.1:8079/privacysafe-locker/ || [ $i -ge 50 ]; do i=$((i+1)); sleep 0.2; done; DOCS=http://127.0.0.1:8079/privacysafe-locker/ python3 tests/browser/docs_a11y.py | python3 tools/judge-browser.py; s=$?; kill $P 2>/dev/null; wait $P 2>/dev/null; rm -rf docs-site/dist; exit $s'
else echo "UNTESTED  browser suites (set BASE and CHROMIUM)" | tee -a "$OUT"; fi
if [ -n "${GBASE:-}" ] && [ -n "${GCONF:-}" ] && [ -n "${CHROMIUM:-}" ]; then
  check "browser: sign-in and plans" sh -c "python3 tests/browser/access_grants_plans.py | python3 tools/judge-browser.py"
  check "browser: recovery phrase" sh -c "python3 tests/browser/recovery_phrase.py | python3 tools/judge-browser.py"
  check "browser: self-service revocation" sh -c "python3 tests/browser/revocation.py | python3 tools/judge-browser.py"
  check "browser: setup link" sh -c "python3 tests/browser/setup_link.py | python3 tools/judge-browser.py"
  check "browser: voice disguise fails closed" sh -c "python3 tests/browser/voice_disguise.py | python3 tools/judge-browser.py"
else echo "UNTESTED  sign-in suites (set GBASE and GCONF)" | tee -a "$OUT"; fi
# Privacy Pass (D53) on a deployment made by the installer, issuer and upload roles split behind
# their web server: PTBASE is its https address (PTCA: its CA file, if private); PTCONF, PTDIR, PTSERVER, PTUSER as in
# tests/browser/private_token_e2e.py; ROUTE_LOG (optional) lets the extension test see its requests.
if [ -n "${PTBASE:-}" ] && [ -n "${PTCONF:-}" ] && [ -n "${CHROMIUM:-}" ]; then
  check "Privacy Pass: website" sh -c 'BASE="$PTBASE" python3 tests/browser/private_token_e2e.py'
  check "Privacy Pass with Crypto & Payments (split roles)" python3 tests/browser/private_token_payments_e2e.py
  check "Privacy Pass: extension" sh -c 'BASE="$PTBASE" python3 tests/browser/private_token_extension_e2e.py'
  check "Privacy Pass: large file streaming" sh -c 'BASE="$PTBASE" LARGE_MB=${LARGE_MB:-32} python3 tests/browser/large_file_stream.py'
  # One perspective, over at least one epoch change (6 minutes): local agreement and consistency
  # over time only. Independent perspectives need other networks (docs/PRIVACY_PASS_DEPLOYMENT.md).
  check "Privacy Pass: key consistency over time on the deployment (one perspective)" sh -c 'NODE_EXTRA_CA_CERTS="${PTCA:-}" node tools/privacy-pass/consistency.mjs --minutes 6 --every 20 --label release-suite ${RELEASE_RECORD_DIR:+--save "$RELEASE_RECORD_DIR/key-consistency.json"} "$PTBASE"'
else echo "UNTESTED  Privacy Pass deployment suites (set PTBASE and PTCONF)" | tee -a "$OUT"; fi
echo "OUT OF SCOPE  Android and iOS apps (separate)" | tee -a "$OUT"
if [ "$FAILED" -ne 0 ]; then echo "RESULT FAIL" | tee -a "$OUT"; exit 1; fi
if grep -q "^UNTESTED " "$OUT"; then echo "RESULT INCOMPLETE" | tee -a "$OUT"; exit 2; fi
echo "RESULT PASS" | tee -a "$OUT"; echo "Record: $OUT"
