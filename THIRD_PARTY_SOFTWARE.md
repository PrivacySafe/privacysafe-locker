<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Third-party software in PrivacySafe Locker

| Component | Files | Version | License | Copyright | Source | Status |
|---|---|---|---|---|---|---|
| Up1 | `client/js/{dragresize,shims,updown}.js` unchanged; `client/js/{encryption,loadencryption}.js` replaced for Web Crypto; `main.js`, `home.js`, `download.js`, `textpaste.js`, `server/server.js` modified (`config.js.example` removed) | upstream `master` (compared 2026-11) | MIT | 2015 Andre Drapeau, Keith Morrow | https://github.com/Upload/Up1 | Byte comparison done; see LICENSE_VERIFICATION.md |
| Zepto | `client/deps/zepto.min.js`, `client/js/zepto-1.1.6.js` | 1.1.6 (modules: zepto, event, ajax, deferred, ie, callbacks) | MIT | 2010-2014 Thomas Fuchs | https://github.com/madrobby/zepto/tree/v1.1.6 | Minified file identical to Up1's; `zepto-1.1.6.js` is the standard release, whose module set differs |
| QR code generator | inside `client/js/qr-local.js` | qrcode-terminal 0.12.0 `vendor/QRCode` | MIT | 2009 Kazuhiko Arase | https://github.com/gtanner/qrcode-terminal | All ten modules compared with qrcode-terminal 0.12.0: identical apart from whitespace. Wrapper by Ivy Cyber (AGPL) |
| Stack Sans Text | `client/fonts/StackSansText.woff2` | as used by PrivacySafe Payments | OFL-1.1 | 2025 The Stack Sans Project Authors | https://github.com/DylanYoungKoto/Stack-Sans | License text shipped beside the font |
| PrivacySafe Positive Mnemonic Wordlist | `client/wordlists/psafe-mnemonic-en-v1.txt`, `client/js/wordlist-psafe-en-v1.js` (generated) | psafe-mnemonic-en-v1 | CC0-1.0 | PrivacySafe wordlist contributors | https://github.com/PrivacySafe/privacysafe-mnemonic-wordlist | SHA-256 checked by `client/js/secrets.test.js` |
| express, busboy and dependencies | installed into `server/node_modules` by npm | per `server/package-lock.json` | their own (MIT for express and busboy) | their authors | npm | Not shipped in the repository |
| noble hashes, noble curves, scure base | inside `client/js/payments.js` (built from `client/payments/src`) | 1.4.0, 1.5.0, 1.1.9 | MIT | 2022 Paul Miller (paulmillr.com) | https://github.com/paulmillr | Pinned in `client/payments/package-lock.json`; license header kept in the bundle |
| jsQR (tests only) | `client/payments/node_modules` at test time | 1.4.0 | Apache-2.0 | Cosmo Wolfe | https://github.com/cozmo/jsQR | Decodes payment QR codes in `client/payments/qr-verify.mjs` and `tests/browser/payments_card.py`; never shipped |
| Payment icons | `client/img/pay/*.svg`, inside `client/js/payments.js` | generated | AGPL-3.0-or-later AND OFL-1.1 (glyph outlines from Inter) | Ivy Cyber; 2016-2023 The Inter Project Authors | `client/payments/make-icons.py` | Original marks in each project's color; not official logos |

| ai.robots.txt | `client/robots.txt`, `server/ai-agent-names.json` (upstream license: `third_party/ai.robots.txt/LICENSE`) | supplied snapshot 2026-11-22, eba7fddcfdac4ab9c079322464422c5c41af8f44 | MIT | 2024 ai.robots.txt | https://github.com/ai-robots-txt/ai.robots.txt | Vendored locally; no automatic network updates |

Removed: `client/fonts/UFL.txt` (the Ubuntu Font Licence, with no Ubuntu font present) and `client/img/background.png` (unused).

| Inter | `client/fonts/Inter-*.woff2`, `extension/fonts/Inter-*.woff2` | 4.x, subset (Latin, Greek, Cyrillic, Vietnamese) | OFL-1.1 | 2016-2023 The Inter Project Authors | https://rsms.me/inter/ | Loaded only for letters Stack Sans Text lacks (unicode-range) |

The isolated `server/privacy-pass-lab/` experiment references `@cloudflare/privacypass-ts` 0.9.0 (Apache-2.0, Cloudflare) as an optional development dependency. It is not installed or vendored in this archive, and the integrated optional mode has no generated browser bundle. Default deployments do not load the library. Pin its full transitive dependency tree, review licenses and run interoperability tests before integration. The public test-vector fixture is from RFC 9578 Appendix A.2 (IETF Trust and authors, 2024); see the accompanying BSD-3-Clause notice. No private key from the RFC is included.

The optional local client build references esbuild 0.25.12 (MIT). Its transitive dependencies, bundled licenses and corresponding source must be verified before any built module is distributed.

## Privacy Pass offline implementation references

- `server/privacy-pass-lab/vendor/privacypass-ts-0.9.0/`: supplied Apache-2.0 implementation source, upstream package lock and original copyright notice; byte-identical to the upstream 0.9.0 release. It builds with the pinned dependencies and passes upstream's own test suite and Locker's interoperability tests. The client bundle built from it is not shipped until the release gates pass.
- `server/privacy-pass-lab/VENDOR-SHA256SUMS.txt`: integrity manifest for retained source files. Upstream automation, examples and test fixtures were omitted. No upstream service or CDN is needed.
