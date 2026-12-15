<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Access: Access Words or Emojis, no accounts

> **Owner decision (16 November 2026), not open for redesign:** primary access is **four Access Words or four Access Emojis**, chosen from a grid of 32 (words from the PrivacySafe mnemonic wordlist), with an optional independent second check of four Access Words or four Access Emojis. No feedback on individual choices. No usernames, passwords, accounts or conventional sign-in. The limited guessing resistance of a 32-choice grid is met with server-side limits (generic failures, growing pauses, per-address limits), not by changing the design. Service access stays entirely separate from the keys that protect each Locker. Reviews may propose mitigations, but must not treat an alternative design as approved.


Opening a Locker never needs anything but its link. A server can also require access to **create** Lockers (`access.enabled`). There are no accounts, emails, usernames or passwords, and nothing about the person is collected.

## For people using Locker

1. **Invitation.** Paste the one-time invitation you were given. Choose how you'll open access (Words or Emojis) and, if you like, a second check. Locker then shows, once: your access reference (`PSF-XXXX-XXXX-XXXX`), your four Words or Emojis (and the second check's). They're hidden until Show, with Copy.
2. **Opening access** on any device: enter the reference, then pick your four from 32 in each grid. Remembering the reference on a device is optional and off by default. The reference alone never opens anything.
- **If someone else learns the choices**, the person ends access with their revocation code, or support burns it (`privacysafe-locker-admin revoke`) and issues a new invitation. Plans and billing (renewals, cancellations, refunds) are handled by support outside the app.

## For sysadmins: one admin script over SSH

```
privacysafe-locker-admin invite --tier Plus [--invite-ttl 7]   # one-time invitation, shown once; access has no time limit
privacysafe-locker-admin access-status
privacysafe-locker-admin tier-set --tier Pro
privacysafe-locker-admin revoke   # end access at once; nothing kept
privacysafe-locker-admin allowance-reset
privacysafe-locker-admin maintenance
```

Give an invitation to the person privately, however you already talk to them; Locker keeps only a hash of it. Access commands go through the running server and ask for the access code (or read it from standard input); `revoke` asks you to confirm; to replace access, `revoke` it, then `invite`. Nothing is logged. Revoking is permanent: issue a new invitation. There is no web admin interface.

## From a website (WordPress plugin)

A website can give its members access through the standalone WordPress plugin, server to server, through `server/provisioning.js`. It is the website's only way in, and it has no authority over files: exact fields per command, a token kept on Locker only as a hash and accepted nowhere else, and one-time nonces bound to the running Locker process (refused once used, after 2 minutes, or after a restart; nothing stored about them).

- The plugin makes the invitation code itself and sends Locker only its verifier, the tier and a redeem-by time; Locker answers with a management reference that lets the website check, change the tier of, or end that access, and nothing else. If the answer is lost, the plugin abandons the invitation by its verifier and Locker deletes it at once.
- Set up: `privacysafe-locker-admin provision-token` prints the token once and the line for `server.conf` (`provisioning.enabled`, `provisioning.token_sha256`). Run it again to rotate.

Sysadmins keep every SSH command; the plugin adds nothing they can't also do by hand. See SECURITY_INVARIANTS.md.

## How it works

- **Invitations:** 100 random bits, stored only as a SHA-256 hash with the tier, the number of days of access and a redeem-by date; claimed once with an atomic rename, then deleted.
- **Choices** are generated on the server (Words from the PrivacySafe wordlist, Emojis from Locker's set), stored sealed (AES-256-GCM, bound to the grant) and checked whole at the end.
- **Fixed candidates:** a grant always shows the same 32 candidates per check, in a new order, so comparing sign-in screens can't single out the true four. An unknown reference gets a stable, convincing fake, so nothing reveals whether a reference exists.
- **Failures** get one generic answer. After five, the grant pauses for 15 minutes, doubling up to a day. Per-address limits apply too (held only as hourly-rotated keyed fingerprints in memory).
- **Strength:** 4 of 32 is about 15.1 bits per check; a second check multiplies that. The pauses and fixed candidates make guessing impractical; use a second check for sensitive work.
- **Sessions** are signed upload tokens kept in the tab only, tied to the access: ending it (revocation code, `revoke` or replacement) stops them at once.
- **Tiers and limits** come from the grant (UPLOAD_ALLOWANCE.md).

## What's stored per grant

`<accounts_dir>/grants/<random id>.json` (owner-only, fixed timestamps): tier, end date, status, the sealed choices, a session marker, and a failure count with any pause. Plus its tier or custom limit (`.limits`) and a refilling allowance balance (`.quota`). No names, emails, contact details, IP addresses, file names, Locker IDs or history. See DATA_REQUESTS.md.

## Plans page

With `plans: {"enabled": true, "shop": "https://..."}` in `server.conf`, the footer links to a Plans page showing the four tiers this server enforces, with shop links. Without it, none appear.

## Tests

`server/grants.test.js`, `server/grant-limits.test.js` and `tests/browser/access_grants_plans.py`.

## Recovery phrase

- **What the person keeps:** 24 words from the PrivacySafe wordlist (2,048 words), encoding 256 random bits and an 8-bit SHA-256 checksum (11 bits per word, Locker's own dictionary). Made in the browser (`client/js/recovery.js`) right after setup, shown once, confirmed by four words at random positions, then wiped from the page.
- **What the server receives:** a verifier, `HKDF-SHA-512(ikm = entropy, salt = "PrivacySafe Locker recovery v1", info = "verifier", 32 bytes)`, base64url. One-way; test vector in `client/js/recovery.test.js`.
- **What the server stores:** `HMAC-SHA-256(server key, "grant-recovery-v1", verifier)` in the grant (`rc`) and an index file named by `HMAC(server key, "grant-recovery-index-v1", verifier)` holding the grant id (`grants/by-recovery/`), so lookup is one read. No identity data; nothing can show the phrase again.
- **Routes:** `POST /api/access/recovery` (signed in; set once, 409 if already set), `POST /api/access/recover` (verifier; the same answer for every failure; returns the reference and a 15-minute single-use recovery token), `POST /api/access/rekey` (token and new kinds; new Access Words or Emojis, other sessions ended). All with the steady response time and per-address limits of the other access routes. `GET /api/access/status` says only whether a phrase is set.
- **Strength:** 256 bits, about 128 against quantum search; only symmetric primitives. Revoked or ended access cannot be recovered.
- **Support:** `access-status` shows only the current state: whether the access exists, its tier and what is left of its allowance. It never shows how the person signs in, whether they made a recovery phrase or revocation code, or anything historical. For example:

  ```
  Access: Active
  Tier: Max
  Uploads remaining: 82
  Upload allowance remaining: 8.4 GB
  ```

  Access codes and invitations are typed without echo at the prompt (or piped on standard input for automation). This keeps them out of terminal scrollback; it cannot protect against a compromised system or privileged session recording. A phrase reported stolen is handled by burning the access and issuing a new invitation.

## Lifetime and ending access

- **No time limit.** Access lasts until it is ended; there is no renewal, suspension or expiry by age. Invitations have their own lifetime (7 days by default, `--invite-ttl`).
- **One termination path.** Self-service revocation, support (`revoke`) and replacement all call `terminate()`: the grant file is renamed out of use first (access is disabled), then the credential-bearing grant record is deleted before everything else (reference, recovery, revocation and management indexes, limits and allowance). A missing file counts as removed; any other failure is reported, so removal is "complete" only when nothing is left, and otherwise a list of file paths (no credentials) remains until maintenance finishes it. No tombstone, history or old-to-new mapping; shared files are untouched. Maintenance finishes interrupted terminations and removes orphaned index entries, never ending access by age.
- **Self-service revocation.** A 256-bit code (`PSR-…`) made in the browser at setup and enrolled with the setup capability (`POST /api/access/revocation`). `POST /api/access/revoke` with its verifier ends access and answers success only once the access is gone; any other code gets one generic answer. No notification, callback or record. Revoking doesn't cancel billing; the success screen offers plain email links to support with generic subjects.
- **Recovery enrollment** is optional and possible only with the setup capability, never from a session.
