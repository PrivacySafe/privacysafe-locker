<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Release checks: service access versus file contents

What `tools/release-checks.sh` verifies about service access versus file contents, and the scope of each result. PASS means the named tests passed against this source on a full release run (the latest: 83 checks, 9 December 2026); UNTESTED means the automated checks don't cover it.

**Test browser.** Run the browser checks with `CHROMIUM=tools/chromium-quiet.sh` and `REAL_CHROMIUM` set to the Chromium binary: it turns off Chromium's own background services (sign-in checks, component updates, sync), so the browser makes no connections of its own to Google and every request a test sees comes from the page under test.

| # | Check | Result | Evidence and notes |
|---|---|---|---|
| 1 | Merged into the current source (email-free access, current routes) | PASS | Upload-field rules, provisioning, tests and docs adapted to the current `server.js`, `access.js` and `grants.js`; nothing copied from older snapshots. |
| 2 | Provisioning token scoped to creating invitations only | PASS | `server/provisioning.js`: hash-only token, constant-time check, exact command schema, one-time nonces bound to the process epoch (refused once used, after 2 minutes on a monotonic clock, or after a restart; nothing stored), per-address rate limit, 2 KB bodies, no-store. `provisioning.test.js`: a stolen token is refused on `/up`, `/i`, `/del`, access, listing and unknown provisioning paths. Rotation: `provision-token`, then update `server.conf` and the shop. |
| 3 | No public client-side upload key; cross-site requests refused | PASS | The inherited public upload key is removed. The server refuses cross-site state-changing requests and cross-site downloads (`Sec-Fetch-Site`, `Origin` fallback; `server/cross-site.test.js`, `security-http.test.js`). Creating Lockers still needs a signed access token (`X-Locker-Access`). |
| 4 | No grant-to-file index; access changes can't reach files | PASS | `security-http.test.js` ZK-03: no Locker ID anywhere in access data after a grant uploads. Revoking, replacing and ending access touch only grant records; there is no suspension or renewal. |
| 5 | Every sender encrypts locally with independent per-Locker secrets | PASS (web, extension) / UNTESTED (Android, iOS) | `file-content-boundary.test.js` runs the real website and extension workers both ways, plus the cross-secret drill: a stolen provisioning token, a provisioning invitation, access words, a revocation code, the public locator and another file's key (each also as a SHA-256-shaped key) all fail to open a Locker; access words fail as its passphrase; only its own key opens it. Wrapper source isn't in this repository. |
| 6 | Key delivery: fragments only; every sharing mode | PASS | Every answer (pages, uploads, downloads found or not, shop, access, Nearby, unknown paths) carries no-referrer, a CSP and nosniff (`provisioning.test.js`). After sending and opening, neither browser keeps the key, passphrase or plaintext in any store, and the key leaves the address bar (`tests/browser/retention.py`). Link, link and passphrase, passphrase only, split key: `tests/browser/passphrase_flow.py`; no offsite requests or referrers: `audit_a11y_privacy.py`; no open redirects: `security-http.test.js`. |
| 7 | Server breach drill | PASS (application data) | `http-key-boundary.test.js`: with the stored ciphertext and the server configuration, wrong keys and altered data fail; only the link's secret decrypts. Malicious delivered JavaScript is a separate, open risk (SECURITY_INVARIANTS.md, ZK-09). |
| 8 | Real HTTP tests, full suite, fuzzing | PASS | `http-key-boundary.test.js`, `provisioning.test.js`, `fuzz.test.js` (malformed, duplicate, truncated and giant inputs), whole server suite. |
| 9 | Mobile and extension device tests | PARTIAL: extension PASS for the checks below / UNTESTED on devices and for Android, iOS | See the gates below. Block a wrapper release until its device tests are done. |
| 10c | Brand guide and Apple HIG | PASS | `tests/browser/brand_style.py`: brand palette values, Stack Sans loaded, no proprietary fonts, pill buttons, Increase Contrast with axe clean, in both themes; `apple_hig.py` for targets, fields and text sizes. |
| 10b | Both themes are accessible and private | PASS | The browser suites run in light mode; `tests/browser/in_theme.py dark` reruns the audit (23 screens: axe, offsite requests, CSP, cookies, disk), keyboard, touch targets, shoulder surfing and the extension popup in dark mode; `tests/browser/themes.py` checks switching and storage. |
| 10a | The server prints nothing about requests | PASS | `security-http.test.js`: after uploads (good and malformed), downloads (found and missing), failed access answers, a hostile shop request and Nearby, captured console and stdout/stderr hold no Locker ID, token, address, browser string or submitted secret (with a capture self-check). |
| 10 | Public documentation is precise | PASS | SECURITY_INVARIANTS.md, DATA_REQUESTS.md, PRIVACY.md: client-side encryption, expiring ciphertext, visible sizes, operator control of delivered code, the provisioning website's own records, infrastructure logs; no blanket guarantee. |
| 11 | Licensing, LibreJS, supply chain | PASS (REUSE, weblabels) / UNTESTED (reproducible builds) | `reuse lint`, `weblabels.test.js`. The standalone WordPress plugin is checked by its own tests in this run and was tested on a real WordPress 6.8.3 site against this server. |
| 13 | Translation review tools work end to end | PASS | `tools/test-translation-review.py`: a reviewed workbook is applied safely (placeholders, links, dashes and stale rows checked; plugin .mo files rebuilt byte for byte). Translations themselves are drafts until native speakers review them. |
| 14 | Writing rules hold in everything people read | PASS | `tools/test-style-rules.py` (all three repositories): no em or en dashes, US English, GNU/Linux for the operating system, "pause" for the wait after wrong guesses, licenses "or later", `<strong>` and `<em>` in templates. English text only; history and license texts excluded. |
| 12 | People understand access isn't file access | PASS | "Access lets you create Lockers. It never opens anyone's files..." on the access save screen and Plans page, in all 17 languages; the temporary-storage warning stays visible. |

Run everything with `sh tools/release-checks.sh` (writes a dated PASS/FAIL record). Set `RELEASE_RECORD_DIR` to write the record outside the source tree: records describe the test machine, so keep them private. `tools/package.py` refuses to package any record it finds.

The WordPress plugin: `php -l` and its tests (`tests/plugin.php`) pass in this run (PHP 8.3); its full lifecycle and the short-lived provisioning protocol were also tested on a real WordPress 6.8.3 site.

## Browser extension and mobile wrapper gates

| Gate | Result | Evidence and notes |
|---|---|---|
| Extension and website encryption interoperate | PASS | `file-content-boundary.test.js`, both directions; `extension/crypto/encryption.js` is byte-identical to the website's (test-enforced). |
| Minimal extension permissions; no content scripts | PASS | `manifest.json`: `storage` and `offscreen` only; host access optional and requested in context; no content scripts; extension CSP `script-src 'self'`. |
| No secrets in logs or outside APIs | PASS (source) | No console logging in the extension; it talks only to the Locker origin the person chose. |
| Extension storage | NOTED | After a send, the last job (including its share link) is kept in `storage.session` so the popup can show it again: browser-managed session storage, automatically expired after five minutes and cleared on explicit completion or browser exit. |
| Extension loaded in Chromium: popup in Japanese, Arabic and English, axe, no errors, no email sign-in; store listing localized (`_locales`, 16 locales) | PASS | `tests/browser/extension_popup.py`, `extension/tests/i18n.test.mjs` |
| Extension transfers end to end in Chromium, both directions | PASS | `tests/browser/extension_e2e.py`: the extension sends, the website opens; the website sends, the extension opens and saves the exact file; the key stays in the fragment and out of the status line. Uses a test-only copy that pre-grants the local test host (no other change). |
| Extension sign-in with access, on real browsers, hostile proxies and URLs | UNTESTED | Needs manual runs in Chrome, Firefox and Brave (see `extension/BRAVE_COMPATIBILITY.md`). |
| Android and iOS: WebView origin rules, navigation, native bridges, downloads, logs, crash reporting, remote debugging off, TLS, no plaintext staging | UNTESTED | Wrapper source isn't in this repository. Run the cross-secret drill and retention checks on the release binaries. |

## What every release run covers

**Every full release run covers:** the web app, server, browser extension, WordPress plugin (syntax and tests) and admin tool, in light and dark, at 390 and 320 CSS px, with accessibility (axe), keyboard, touch-target, privacy (no third-party requests, cookies or stored contents), shoulder-surfing, upload-failure, draft, remember-code, metadata-dialog and access-and-purchase-path suites. Documentation: 460 pages in 17 languages build and pass the docs check (links, anchors, help links, alt text, no inline scripts, no third-party loads).

Nearby browser tests require a test server with nearby.enabled=true and NEARBY_BETA_TEST=1. Re-run all applicable checks against the deployed build before publication.

## Test servers

A full run makes many access requests from one address. Give the access-required test server `"access": {"attempts_per_hour": 5000}` (the default, 180, is right for production), give it `"steganography": {"enabled": false}` so the off switch is tested (Hide or reveal is on by default), and `"plans": {"enabled": true, "shop": "https://…"}` so the buy path is tested.
