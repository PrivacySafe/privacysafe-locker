<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
# Terminology

The words people see, used the same way in the app, the extension, the server's messages and the documentation. Translations reuse each language's own labels for these terms (in `client/js/i18n-strings.js`, the access strings fill in `agWords`, `agEmojis` and `refLabel`), so a term never changes between screens.

| Use | Meaning | Never call it |
|---|---|---|
| **Locker** | One shared file, memo or contact card, encrypted, with an expiry | file, upload, share |
| **link** | A Locker's address; in a standard link the part after `#` is its key | URL (in the interface), share code |
| **passphrase** | A secret for one Locker, given separately from the link (with the link, or alone) | password, recovery phrase |
| **access** | Permission to create Lockers on a server that requires it; never opens files | account, login |
| **invitation** | The one-time code that sets up access | voucher, coupon, license |
| **access code** | `PSF-XXXX-XXXX-XXXX`, names an access, not secret on its own | reference (in the interface), ID, username |
| **Access Words** / **Access Emojis** | The four words or emojis picked from a grid of 32, after the access code | choices, PIN, password |
| **recovery phrase** | 24 words shown once at setup; restore access yourself; never stored, never shown again | seed, seed phrase, backup code, passphrase |
| **word key** | A random key written as 12 to 24 words by the Secrets tool, for your own records | recovery phrase, seed phrase, wallet words, BIP-39 (never in user-facing text) |
| **support** | The operator's contact for plans, renewals, refunds and replacing access (support@ivycyber.com for Ivy Cyber) | admin, help desk (in the interface) |
| **abuse page** | Where Lockers are reported (https://ivycyber.com/abuse for Ivy Cyber) | report form, ticket |
| **Hide or reveal** | The optional tool that hides an encrypted message in a photo or text | steganography (in the interface) |
| **KB, MB, GB, TB** | Sizes as shown; calculated in binary (1 MB = 1,048,576 bytes) | KiB, MiB, GiB (in the interface) |

Retired: **revocation code** (accounts are changed by support, never in the app).
