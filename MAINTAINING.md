<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
# Maintaining PrivacySafe Locker

How to understand, build, test, translate and release this project with ordinary tools. Nothing here requires any AI service.

## Repository map

| Path | Contents |
|---|---|
| `client/` | The web client: `index.html`, `js/` (one module per screen; `encryption.js` is the PLK3 worker; `i18n-strings.js` holds all 17 languages), `css/`, fonts, images, sounds |
| `server/` | The Node.js server (`server.js`), access (`access.js`, `grants.js`), provisioning, lifecycle and cleanup, identifier namespaces, the admin CLI (`locker-admin.js`) and their tests (`*.test.js`) |
| `deploy/` | Installer helpers, systemd, nginx, Apache, Tor and Docker templates, and their tests |
| `install.py` | Generates a deployment configuration |
| `docs/` | Architecture, security and privacy documentation (start with SECURITY_INVARIANTS.md, DATA_INVENTORY.md, NETWORK_INVENTORY.md) |
| `docs-site/` | Public documentation sources (`pages/<language>/*.md`) and builder |
| `tests/browser/` | Browser suites (Playwright for Python) |
| `tools/` | Release checks, docs build, extension export, benchmarks |

The browser extension and the WordPress plugin are separate repositories (`privacysafe-locker-extension`, `privacysafe-locker-wordpress`).

## Build and test

```sh
cd server && npm ci && npm test          # server (Node 26.14.0+)
cd client/js && node --test *.test.js    # client
python3 deploy/test_platform_install.py && python3 deploy/test_ddos_install.py
python3 tools/build-docs-site.py && python3 tools/test-docs-site.py   # needs Python Markdown
reuse lint                               # licensing
sh tools/release-checks.sh               # everything, with BASE/GBASE/GCONF/CHROMIUM for browser suites
```

Place `privacysafe-locker-extension` beside this repository (or set `LOCKER_EXTENSION_DIR`) to run the cross-component tests; without it they are skipped with a stated reason.

## Shared with the extension

This repository is the authority for the encryption worker, interface text and store listings used by the extension. After changing them, run `node tools/export-extension-shared.mjs ../privacysafe-locker-extension`, which also writes the extension's `shared/SHARED_MANIFEST.json`. `client/js/extension-sync.test.js` detects divergence.

## Translations

Interface text lives in `client/js/i18n-strings.js` (17 languages; every key must exist in all). Documentation translations are in `docs-site/pages/<language>/`. When an English page changes, list it in `docs-site/i18n/stale.json`; security-critical pages then show the current English until retranslated. Translations should be reviewed by native speakers.

## Changing security-relevant behavior

Read docs/SECURITY_INVARIANTS.md first. Each invariant names the test that enforces it; do not weaken a test to make a change pass. Record architectural decisions in the changelog with the reason.

## Releasing

1. Run `sh tools/release-checks.sh` with the browser suites and keep the record.
2. Update CHANGELOG.md and version numbers.
3. Build archives from the repository contents only, verify them, and sign them with the maintainers' key.
