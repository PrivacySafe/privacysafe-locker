#!/bin/sh
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Runs the test browser with Chromium's own background services off (sign-in checks, component
# updates, sync, field trials), so a test run makes no connections of the browser's own to
# Google; every remaining request comes from the page under test. Use it as CHROMIUM:
#   CHROMIUM="$PWD/tools/chromium-quiet.sh" REAL_CHROMIUM=/path/to/chrome sh tools/release-checks.sh
exec "${REAL_CHROMIUM:?set REAL_CHROMIUM to the Chromium binary}" --disable-background-networking --disable-component-update --disable-sync \
  --disable-default-apps --no-first-run --disable-domain-reliability --disable-client-side-phishing-detection --metrics-recording-only "$@"
