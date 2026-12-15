<!-- SPDX-FileCopyrightText: 2026 Ivy Cyber LLC -->
<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
# Responding to data requests: what a Locker server holds

A technical fact sheet for the reviewed, unmodified application, not legal advice. Before answering a request, check every source actually under your control (hosting, proxies, backups, shell history), and don't destroy anything under a valid preservation obligation. An operator controls the JavaScript a hosted web app delivers and could in principle change it in future sessions, so don't claim no operator action could ever expose plaintext.

## Suggested statement (verify against your deployment first)

> PrivacySafe Locker encrypts file contents in the sender's browser. The decryption key is in the link's fragment, which browsers never send to the server, so we cannot decrypt stored files. The service has no accounts: no names, email addresses, phone numbers, usernames, passwords or payment details are collected or stored. Access to create Lockers, where required, comes from a one-time invitation and is opened with Words or Emojis; we hold only a random grant identifier, its current tier, sealed verification material and a refilling upload balance. No record links a stored file to the access that created it, and no IP addresses or upload histories are kept by the application. Encrypted files are deleted automatically when they expire.

## What the application holds

- **Encrypted files** that haven't expired yet, under opaque identifiers (new identifiers include a coarse UTC upload day), with their size, expiry, remaining opens . Short-link records, if enabled and chosen, map a random code and a lookup value derived from the link secret (not reversible) only to those identifiers.
- **Per access grant** (only where access is required): a random identifier, tier, status, sealed Words or Emojis, a keyed hash of the revocation code, a session marker, a failure count and pause, any custom limit, and an allowance balance (bytes and uploads left, shared 15-minute refill epoch). No history, no file links.
- **Unredeemed invitations:** a hash (or the WordPress plugin's verifier), tier and redeem-by date, and for plugin invitations a random grant id and a keyed hash of the management reference; deleted on use, cancellation, abandonment or expiry.
- **WordPress plugin requests:** none are stored. A one-time nonce is held in memory for at most 2 minutes, and no answer is ever kept.
- **In memory only, never written:** per-address rate counters as hourly-rotated keyed fingerprints; Nearby pairing messages (deleted within minutes).

Some application-controlled timestamps are reset where possible. Filesystem creation/change times, journals, storage snapshots and network observations may still reveal timing. During live uploads the current server can observe access and object submission together. It does not maintain that association. Administrative interfaces do not expose individual allowance balances. The WordPress site independently holds existing customer information and a current management association; its email infrastructure can retain messages.

## What it does not hold

Names, emails, phone numbers, accounts, passwords, payment records, IP addresses, user agents, file names, file contents in readable form, decryption keys, passphrases, upload or download history, or any link between a grant and a file.

## Outside the application (check these)

Web server and proxy logs (the shipped nginx and Apache templates turn access logs off), hosting provider records, Tor relays, backups, the operator's own correspondence (for example how an invitation was handed over), and shell history.
