<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Browser tests

Run against disposable local Lockers (never production), with Python Playwright and Chromium (set `CHROMIUM`; `AXE` points to axe-core for accessibility checks). Most suites use an open server (`BASE`, for example `http.listen` `127.0.0.1:8090` with `access.enabled` false); the access and Plans suite uses a second server with access required (`GBASE`, and `GCONF` for its `server.conf`, used to issue an invitation with `locker-admin.js invite`); the Nearby suite needs the beta enabled and `NEARBY_BETA_TEST=1`. The extension suites use the extension repository beside this one (or `LOCKER_EXTENSION_DIR`). `tools/release-checks.sh` runs every suite and records the results.

```
CHROMIUM=/path/to/chrome python3 tests/browser/contact_camera_safety.py
CHROMIUM=/path/to/chrome python3 tests/browser/contact_export.py         # QR, Export in all five formats, Import of .zip and .md
AXE=/path/to/axe.min.js DATA=/path/to/locker-data CHROMIUM=/path/to/chrome python3 tests/browser/audit_a11y_privacy.py  # WCAG 2.2 AA on 23 screens; no outside requests, cookies or WebRTC; nothing identifying on disk
AXE=/path/to/axe.min.js CHROMIUM=/path/to/chrome python3 tests/browser/editor_view_once.py  # editor tools change pixels; View once opens once
GBASE=http://access-locker/ GCONF=/path/to/server.conf AXE=/path/to/axe.min.js CHROMIUM=/path/to/chrome python3 tests/browser/access_grants_plans.py  # needs a server with access required and plans on
AXE=/path/to/axe.min.js CHROMIUM=/path/to/chrome python3 tests/browser/local_transfer.py   # encrypted screen-to-camera transfer, end to end
AXE=/path/to/axe.min.js CHROMIUM=/path/to/chrome python3 tests/browser/nearby.py   # Nearby, device to device; the server never sees the file
CHROMIUM=/path/to/chrome python3 tests/browser/retention.py   # no key, passphrase or plaintext kept in any browser store
CHROMIUM=/path/to/chrome python3 tests/browser/extension_popup.py   # extension popup in ja/ar/en, axe
CHROMIUM=/path/to/chrome python3 tests/browser/extension_e2e.py     # extension and website send to each other
LARGE_MB=64 CHROMIUM=/path/to/chrome python3 tests/browser/large_file_stream.py   # 16 MiB and up: encrypted and sent in a segmented session; byte-identical
LARGE_MB=256 CHROMIUM=/path/to/chrome node tests/browser/large_file_memory.mjs     # memory of a large send and receive, without DevTools network recording
SAVE_MB=48 CHROMIUM=/path/to/chrome python3 tests/browser/save_to_file.py         # save a large download straight to a file; altered or late saves leave no file
EXT_MB=24 CHROMIUM=/path/to/chrome python3 tests/browser/extension_large_file.py   # the extension sends 16 MiB and up in a segmented session
CHROMIUM=/path/to/chrome python3 tests/browser/back_forward.py          # Back after opening a Locker never shows it again; pages are not stored
PTBASE=https://your-test-locker/ PTCONF=/path/to/issuer/server.conf CHROMIUM=/path/to/chrome python3 tests/browser/private_token_e2e.py   # Privacy Pass, website
BASE=https://your-test-locker/ PTCONF=/path/to/issuer/server.conf CHROMIUM=/path/to/chrome python3 tests/browser/private_token_extension_e2e.py   # Privacy Pass, extension
CHROMIUM=/path/to/chrome python3 tests/browser/apple_hig.py             # iPhone: 44-point targets, 16 px fields, no tiny text, pill buttons
CHROMIUM=/path/to/chrome python3 tests/browser/shoulder_surfing.py      # keys, QR codes, passphrases and secrets hidden until Show; Copy and Paste
CHROMIUM=/path/to/chrome python3 tests/browser/keyboard_focus.py        # every Tab stop: visible focus, on screen, kept inside dialogs
CHROMIUM=/path/to/chrome python3 tests/browser/tor_canvas_block.py      # simulates Tor Browser's canvas block; features adapt, nothing blank
AXE=/path/to/axe.min.js CHROMIUM=/path/to/chrome python3 tests/browser/passphrase_flow.py  # per-Locker passphrase end to end
CHROMIUM=/path/to/chrome python3 tests/browser/capture_editor.py         # voice, video, ultrasonic guard (19 kHz test tone), photo editor, contact editor  # access disabled: tiles, Share contact, fake camera, malicious card, file warnings, 320-430 px
```

The extension suites need a full Chromium (set `CHROMIUM`, or let Playwright use its `chromium` channel); the reduced headless shell can't load extensions. The Privacy Pass suites run against a deployment made by the installer, with the issuer and upload roles split behind their web server; `tools/release-checks.sh` runs them when `PTBASE` and `PTCONF` are set.

Screen readers: the automated checks confirm names, roles and focus order, but please also try NVDA with Firefox (Windows) and TalkBack (Android) before a release.

Each prints JSON. A pass means: `errors` and `cspViolations`/`csp` are empty, `seedInRequests` is empty (the decryption key never reaches the network), `unlabelledScripts` is empty (every script is on the LibreJS page), recipients decrypt, Markdown renders with no script elements and no `javascript:` links, and the generator's minimums hold.

## Retired JavaScript suites

The email-era `*.mjs` suites were retired when email access was removed. Their checks live on in:

| Retired suite | Now covered by |
|---|---|
| `flow.mjs` | `passphrase_flow.py`, `extension_e2e.py`, `capture_editor.py` (upload, share, recipient decrypt, QR, image preview, memo) |
| `choices.mjs` | `shoulder_surfing.py`, `passphrase_flow.py`, `contact_export.py` (choices, Markdown, secret generator) |
| `limits.mjs` | `recipient_and_layout.py` (custom date in another time zone, two-open limit, no cookies); `capture_editor.py` (short link checked by default when the server offers it) |
| `privacy.mjs` | `recipient_and_layout.py` (nothing downloads before Open, key leaves the address bar); `metadata_fail_closed.py` (photo details); `remember_code.py`, `retention.py` (forget on this device) |
| `languages.mjs` | `recipient_and_layout.py` (right-to-left, remembered choice); `help_links.py`, `audit_a11y_privacy.py` |
| `mobile.mjs` | `small_phones.py`, `apple_hig.py`, `recipient_and_layout.py` (landscape, tablet, 200% text) |
| `viewers.mjs` | `recipient_and_layout.py` (PDF never embedded, GIF still under reduced motion, zoom and rotate, unsupported formats) |
| `keyboard.mjs` | `keyboard_focus.py` |
| `a11y.mjs` | `audit_a11y_privacy.py`, and axe checks inside most suites |
| `secrets.mjs` | `shoulder_surfing.py`, `passphrase_flow.py` |

