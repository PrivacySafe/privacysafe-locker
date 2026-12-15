<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# License verification

What was checked, how, and what is still open. This is an engineering record, not legal advice.

## Decisions

- **The project is AGPL-3.0-or-later.** `LICENSE` and `COPYING` are the unmodified GNU AGPL v3 text (identical to `LICENSES/AGPL-3.0-or-later.txt`, the text used by PrivacySafe Payments). `server/package.json` says `AGPL-3.0-or-later`.
- **Up1's MIT license is kept, not replaced.** Up1's notice is in `LICENSE-Up1.txt` and quoted in full in `NOTICE`. Unchanged Up1 files stay `MIT`. Files PrivacySafe changed are `MIT AND AGPL-3.0-or-later`, with both copyright lines, because MIT permits relicensing modifications while requiring the notice to stay.
- **Files written for Ivy Cyber are AGPL-3.0-or-later.** Several were labeled `MIT` in the handoff (`metrics.js`, `short-links.js`). They were written for Ivy Cyber, which holds the copyright, so Ivy Cyber can license them as it chooses; they are now AGPL like the rest of PrivacySafe's code. If any of them came from an outside contributor under MIT, revert that file to `MIT` and record the author.
- **Third-party code keeps its own license** and is never relabelled AGPL (`REUSE.toml`).

## Evidence

| Check | Method | Result |
|---|---|---|
| Which files are Up1's | Upstream `Upload/Up1` fetched from GitHub, files compared byte for byte | 3 client files unchanged; encryption and loadencryption substantially replaced; `main.js`, `home.js`, `download.js`, `textpaste.js` and `server/server.js` changed; everything else added by PrivacySafe |
| QR generator origin | qrcode-terminal 0.12.0 from npm; each module in `qr-local.js` compared with `vendor/QRCode/*.js` | 10 of 10 identical (one differs in whitespace only) |
| SJCL removal | Audit the distributed JavaScript and LibreJS labels | SJCL is no longer distributed or executed; AES-GCM uses native Web Crypto |
| Every file has a license and copyright | `reuse lint` (REUSE 3.3) | Compliant |
| Every script has a LibreJS label | Browser run of the full flow (create, upload, open, share, image preview, memo) recording every script and worker request, compared with `weblabels.html` | 20 scripts loaded, 20 labeled, 0 missing |

## Open items

1. **SJCL removed.** The previous custom library and AES-CCM code paths are no longer distributed. Old links are intentionally unsupported.
2. **Zepto build** (highlight.js 9.18.1 was removed on 2026-11-26: known advisories, and it ran on decrypted text; text is now shown plainly). The unminified files shipped are the standard releases, which don't exactly match the custom builds Up1 minified (different Zepto modules; highlight.js core without its 34 languages). Same fix: build from vendored source.
3. **Contributor provenance.** Confirm no file was contributed by someone other than Ivy Cyber under terms that prevent AGPL licensing.
4. **Logos and favicons** are marked as Ivy Cyber AGPL, matching PrivacySafe Payments; trademark rights are reserved separately (`TRADEMARKS.md`).

