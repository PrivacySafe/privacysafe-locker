<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
# Data inventory

Every category of information PrivacySafe Locker processes, where it lives and for how long. It is derived from the code (file writes in `server/`, browser storage in `client/js/`, the extension and the WordPress plugin) and should be updated with any change that adds, removes or moves data. Server paths are those named under `path` and `access.accounts_dir` in `server.conf`; every server file is written with mode 0600 by the service user, through a temporary file and an atomic rename.

## Server: kept on disk

| Data | Contents | Why | Retention and deletion | Encrypted | Links to other records |
|---|---|---|---|---|---|
| Encrypted Locker (`store/<id>`) | The client-encrypted PLK3 container, padded so its size doesn't reveal content length. File names, contents and keys are encrypted in the browser and never sent | Delivering the share | Until its chosen expiry (at most the plan's longest expiry: recommended 3, 7, 14, 21 or 30 days; never more than 90) or its last allowed open; then the file is removed by the periodic cleanup or on the last open | Yes (by the sender's browser) | Its identifier only |
| Locker metadata (beside each Locker, `reservations/`) | `expires` (to the minute for the default expiry, to the second for a chosen one, rounded down), `views` (limit or null), `opened` (count) | Enforcing expiry and view limits | Erased with the Locker. Deleting the ciphertext and erasing these values are two steps; if a crash or storage error comes between them, every server sweep (each minute by default) erases the values of any Locker whose ciphertext is gone, and removes leftover temporary files of interrupted writes. A live Locker's values are never touched. Only a conclusive state removes anything (expired, used up, missing, empty or malformed); a record that can't be read right now (for example an I/O or permission error) is neither served nor deleted, and is decided at a later sweep. Sweeps do nothing while the storage folders can't be reached | No | Its identifier |
| Identifier reservation (`reservations/`) | An empty file: that an identifier was used in the current namespace day | Preventing identifier reuse during that day | Until the UTC-day namespace closes and cleanup succeeds; no permanent per-object history | No | Its identifier |
| Namespace floor (`reservations/.namespace-floor-v1`) | One number: the highest UTC day admitted | Refusing replayed or rolled-back namespaces | One service-wide value, replaced in place | No | None |
| Upload in progress (`temporary/`) | Encrypted bytes being received | Atomic publication | Removed when published or refused; leftovers removed at startup | Yes (client-encrypted) | None |
| Short links (`short-links/`), on by default | Only for a Locker created with Short link checked (the default; the sender can uncheck it): a random 16-character code and a 22-character lookup value derived in the browser from the link secret (not reversible), each holding only the Locker's ID, and a list of the two named by that ID. No key, link or secret | Short links | Deleted with the Locker (deletion, last open, expiry, the next sweep after a crash); resolving one changes nothing | No | Its identifier |
| Access grant (`accounts/grants/`) | Status, setup deadline (unconfirmed setups only, to the minute; access itself has no time limit), failure count and pause deadline (to the minute, rounded up), session and challenge generation values, and the encrypted check data for Access Words or Emojis; no names, emails, IP addresses or Locker identifiers. A successful sign-in rewrites the record only when it resets failures, so file times don't record ordinary sign-ins | Service access | Until access ends (self-service revocation, or support through the admin tool or WordPress); never by age. An unconfirmed setup: 30 minutes after setup | Check data encrypted | Its access code (shown once to the member) |
| Tier record (`accounts/<id>.limits`) | The current tier and an optional custom limit; nothing else (no dates, previous values or who changed it). Not rewritten when a change leaves it the same | Enforcing the tier and allowance | With the grant | No | Its grant; it is the only record of the tier |
| Upload allowance (`accounts/<id>.quota`) | Sealed current balance in integer units and the number of the shared 15-minute refill epoch it was last brought up to date in; no persistent reservations. Current state, not a usage log: each change replaces the balance, and no earlier balance, upload, token or time is kept. Not rewritten when an upload ends with nothing to give back. Fully refilled balance records are removed when safe | Enforcing the tier allowance | Until full or termination | Yes | Its grant; never to Lockers |
| Invitation (`accounts/grants/invites/`) | Tier and redeem-by time (to the minute, never later than asked); for invitations made through the WordPress plugin also `eh`, a keyed hash of the management reference (so the website can check, change or end that access) | Redeeming an invitation | Deleted when redeemed; expired ones removed by `maintenance` | Keyed hash only | Shop entitlement reference (keyed hash) |
| Provisioning nonces (memory only) | A keyed fingerprint of each one-time nonce, and this process's random epoch | Refusing repeated, expired or pre-restart requests | Until used or 2 minutes on a monotonic clock; gone on restart; never written to disk |
| WordPress site (the plugin, not Locker) | One current opaque management reference per member (user meta); while an operation runs, a per-member lock (a database lock bound to the request, or on databases without one a short-lived option row holding a random token), removed when the operation ends | Administering current access | Until access ends or the association is removed | No | The WordPress user; no tier, invitation secret, history or previous reference is stored |
| Management index (`accounts/grants/by-management/`), WordPress-provisioned access only | Named by a keyed hash of the management reference; holds the invitation verifier and the grant's random id | Letting the website check, change or end that access | Deleted when access ends, when the invitation is canceled or abandoned, or when a status or management request finds that nothing it names exists any more (maintenance also removes any left over) | Keyed hash name | Its grant and invitation |
| Reference, recovery and revocation indexes (`accounts/grants/by-reference/`, `by-recovery/`, `by-revocation/`) | Named by keyed hashes; each holds only the grant's random id | Finding the access from its access code, recovery phrase or revocation code | Deleted with the access; maintenance removes any left over | Keyed hash names | Its grant |
| Setup marker (`accounts/grants/invites/<verifier>.setup`) | The new grant's random id and setup deadline (nothing secret) | Confirming setup once; burning the setup if its invitation is reused | Deleted at confirmation, or within 30 minutes |
| Unfinished-termination marker (`accounts/grants/<id>.json.cleanup`) | Nothing: an empty file meaning only that a termination has not finished | Letting maintenance finish an interrupted termination | Until the termination completes | No | Its grant id (in the file name) |
| Storage lock (`<store>/.locker-storage.lock`) | Empty | The kernel lock that keeps one server per storage folder | Stays, always empty |
| Unconfirmed setup (`accounts/grants/`) | A grant that was set up but not yet confirmed | Finishing setup | At most 30 minutes, or until its invitation is reused; then deleted (never resumed) | Sealed choices | The grant |

| Authorization epoch manifest (issuer's `manifest_dir`), split installs | The current 5-minute epoch's public keys, shared challenge context and window, the same for everyone | Letting the storage service and browsers check that everyone gets the same keys | Replaced every epoch | No (public) | None |
| Verifier state (storage service's `privacy_pass.state_file`) | Two numbers: the newest epoch accepted and the latest time seen. Service-wide, not per access or upload | Refusing replayed tokens after a restart or a clock moved backward | Replaced when a new epoch is accepted | No | None |

| Market-data state (`/var/lib/privacysafe-locker-market/state.json`, market-data service only) | This month's request count, the last prices, up to 7 hours of recorded USD prices per coin (for the 6-hour change), public token facts, the key's remaining credits, error counts by kind | Running the schedule and its budget | Replaced each minute; history over 7 hours dropped | No (public data only) | None: nothing about Locker users |
| Public price file (`<prefix>/public-data/market-prices.json`) | Public market prices and changes | Currency conversion and Market information | Replaced each minute | No (public) | None |

Modification times that would reveal timing are reset to zero where the code controls them (Lockers, their metadata, grants, tier and allowance records, invitations, short links). Filesystem change times (and creation times on filesystems that keep them) are set by the kernel on every write and can't be reset; Locker limits them by not rewriting records that haven't changed.

## Abuse protection: kept on disk (guard, `/var/lib/privacysafe-locker-guard`, 0700)

| Data | Contents | Retention |
|---|---|---|
| Administrator rules (`rules.json`, 0600) | The blocks the administrator made permanent or saved (`--persist`), with their end time, and trusted networks. Only rules in force: no history, no reasons, no old copies | Until removed or expired; replaced atomically |
| ASN dataset (`asn/`) | Public routing data the administrator installed (address ranges and origin ASNs; no organization names) and its date | Until replaced |

Automatic blocks are never written here or anywhere else (docs/ABUSE_PROTECTION.md).

## Abuse protection: memory-backed files (`/run`, tmpfs; gone at reboot)

| Data | Contents | Retention |
|---|---|---|
| Web server copy of the administrator rules (`/run/privacysafe-locker-guard-policy/admin.geo`, `admin.json`, 0640) | The administrator's blocks in force, compiled into ranges (with end times in `admin.json`), so nginx and Apache enforce them without the guard. Never automatic blocks | Rewritten when a rule changes or ends; empty at boot |
| Timed administrator rules not saved to disk (`volatile.json`, 0600) | Timed blocks without `--persist`, with their end time | Until they end or are removed; survive a guard restart, not a reboot |
| Firewall input (`/run/privacysafe-locker-enforce/stage`, 0700) | One batch of nft commands at a time (addresses to add or remove) | Deleted as soon as nft has read it |

## Server: memory only

| Data | Contents | Retention |
|---|---|---|
| Rate counters | Per-address request counts held as hourly-rotated keyed fingerprints, never addresses | At most about an hour; lost on restart |
| Upload and download slots | Counts of active transfers | While the transfer runs |
| Access challenges | Pending challenge state; each challenge is single-use | Minutes |
| Authorization epoch keys (issuer) | The current epoch's private signing keys | The epoch (5 minutes); never written to disk |
| Issuance counts (issuer) | How many tokens each access was issued in the current epoch (at most 4) | Cleared when the epoch ends; lost on restart |
| Spent tokens (storage service) | Fingerprints of tokens already used in the current epoch, bounded and failing closed when full | Until the epoch ends; lost on restart |
| Upload reservations | The bytes held for an upload in progress, per access | While the upload runs |
| Request processing | The server necessarily sees each request (address, headers, timing) while handling it | Not written anywhere |
| Abuse evidence (guard) | Per source, counts of refusals or abuse reports per category for one short window, keyed by an hourly-rotated HMAC of the address, never the address | The window (60 seconds by default); lost on restart |
| Automatic blocks (kernel, helper, guard) | The abusive address, a fixed reason category and the time left: in the kernel's nftables set and, with the same end time, the enforcement helper's memory (or the guard's memory with the HTTP backend); briefly (a tenth of a second) in the guard's queue to the helper | Until the block ends (at most 24 hours) or is removed; never written to disk; lost on reboot |
| Connection throttle meters (kernel) | Per address, a one-minute new-connection rate meter, and live connection counts (removed by the kernel when an address has no connections) | One minute; the count while connections are open |
| Abuse statistics (guard) | Counts per minute (refusals, blocks issued and ended, capacity events) | 15 minutes |
| Defense mode (guard) | NORMAL, ELEVATED or EMERGENCY, with its end time | Until it ends; NORMAL after a restart |
| Free-service upload counters (free deployments only) | Per network address (IPv4, or each IPv6 address), a keyed HMAC of the address with hourly counts of uploads and bytes for the allowance period, and, while one is in force, the end time of a temporary upload restriction. The key changes every 24 hours and each key is erased after 48 hours, so a counter can't be matched to an address afterwards. Onion, loopback and administrator-exempt networks are never counted. At most 50,000 entries | Deleted when the period (24 hours recommended) or the restriction ends; never extended, never written to disk; lost on restart |

## Server: logs and output

The server writes nothing about requests: no addresses, identifiers, tokens or browser details. It prints only a startup line and generic error messages, and the generated systemd unit discards its output. The generated nginx configurations turn access logs, proxy caching and proxy buffering off; the nginx error log may record problems such as failed upstream connections and should be kept minimal by the operator.

## Web client (browser storage)

| Key | Storage | Contents | Retention |
|---|---|---|---|
| `locker-access-token` | sessionStorage | The access session after a successful check (sent only to the authorization service, never with an upload) | The tab's session |
| `locker-grant-ref` | localStorage, only if "Remember my access code" is ticked (off by default) | The access code, never the Words or Emojis | Until removed |
| `delete-<id>`, `expires-<id>`, `short-<id>` | localStorage, on the sender's device | The delete-only key (cannot decrypt), expiry and short code of Lockers made here (`short-<id>` is the 16-character code, followed by `+c` when the server confirmed a compact link; it is read only for that same Locker) | Removed when the Locker expires (checked when the page opens and every minute while it is open), when it is deleted (or the server answers that it is already gone), when its last allowed opening is seen on this device, or with "Forget on this device". Entries without an expiry go 15 days after the upload day in the identifier. The cleanup reads only this browser's storage and never asks the server |
| Bookmarks | Page memory only | The links of Lockers bookmarked in this tab | Until the tab is closed or reloaded, or the Locker expires, is used up or is deleted here; never in browser storage |
| Short-link facts of Lockers opened here | Page memory only | Which Locker a short code or compact link resolved to | Until the tab is closed or reloaded; never in browser storage |
| Exports (bookmarks, contact cards) | A file you save, only when you choose Export | Encrypted (`.locker`, passphrase) or plain, as you choose (LOCAL_EXPORTS.md) | Until you delete the file; never uploaded, never in browser storage |
| `locker-lang`, `locker-theme`, `locker-timezone`, `locker-sounds`, `locker-screen-security` | localStorage | Interface preferences | Until changed |
| `locker-splash-seen` | sessionStorage | That the first-load animation played | The session |
| (none) | About page (`/about/`) | It reads and writes no browser storage and sets no cookies | Nothing kept |
| `locker-free-allowance` | sessionStorage, free deployments | This tab session's Free allowance: uploads and bytes left and the last refill step (no file names, times of uploads or Locker IDs) | The tab's session |
| `locker-upload-restricted` | sessionStorage, free deployments | When a temporary upload restriction the server reported ends, so the notice can say so | The tab's session, or until the restriction ends |
| `locker-probe` | localStorage | A feature test, removed immediately | Seconds |

Upload tokens, keys, passphrases and file contents are never written to browser storage; tokens exist in page memory only until used. Link fragments are read and then removed from the address bar.

## Browser extension

| Data | Storage | Retention |
|---|---|---|
| Access token for a chosen server (`locker-access`) | Extension session storage | The browser session |
| Pending right-click text and job state | Extension session storage with an expiry | Five minutes (alarm-driven removal) |
| Completed sharing links | Extension session storage with an expiry | Five minutes (alarm-driven removal) |

The extension has no persistent identifier, no telemetry and no content scripts; host access is requested per server.

## WordPress plugin (on the website's WordPress site)

Stored as user metadata, current only: the Locker management reference, deleted when the access ends. The tier is read from Locker when needed and never stored in WordPress. The invitation secret exists only in memory while its setup email is sent and is never stored; there is no pending operation, history or log. The plugin sends Locker only the tier, a redeem-by time, a one-time session from Locker (epoch and nonce), and an invitation verifier: never names, emails, addresses, phone numbers, WordPress identifiers or payment details.

## Precision notes

- **Access records:** access has no time limit; when it is ended (revocation code, `revoke`, WordPress expiry or replacement) it is disabled at once, then every record of it is deleted: the grant (credentials first), then everything in the access-state folders that names it (tier and allowance records, index entries, setup marker, invitation claim and any temporary file left by a failed or interrupted write), found by what the records contain. The answer says "complete" only when a fresh look finds nothing left and the affected folders are synced to disk; otherwise it says the access is disabled and cleanup is pending, and a retry or maintenance finishes the deletion. See ACCESS_STATE_INVENTORY.md. An upload still running when access ends is discarded when it finishes: it never recreates an allowance record. A setup never confirmed is deleted within 30 minutes (or as soon as its invitation is reused); it is never resumed. No administrative history is kept.
- **Invitations:** the WordPress plugin sends only a verifier (a hash of the invitation); when a customer redeems, their browser sends the invitation itself to this server, which checks it and signs a short setup token that carries it until setup ends (30 minutes at most, never past the invitation's expiry).
- **File writes:** records that are replaced are written to a temporary file and renamed into place; some are created once (exclusive create). Filesystems and backups may keep traces Locker cannot remove.
- **Sizes:** padding hides exact sizes, not size ranges: a stored Locker reveals its padded size bucket.
- **Addresses:** the server sees each connection's address while handling it; nginx's rate-limit zones hold client addresses in memory (not on disk) while they are counted.
- **Keys:** file keys are made on the sender's device and derived per chunk; they are never sent to the server and are not stored inside the encrypted file.

## Hide or reveal (beta, on the device only)

Photos, messages, passphrases, keys and results stay on the device: processed in a worker in memory, never sent, never stored. The finished carrier is saved only when the person chooses to.

## Revocation code

Per access that set one up: a keyed hash of a one-way verifier, and an index file holding the access's random identifier. Deleted with the access. The code itself is never on the server.

## Recovery phrase

Per access with a phrase: a keyed hash of a one-way verifier of the phrase, and an index file (named by another keyed hash) holding the access's random identifier. Removed with the access. The phrase itself is never on the server.

## Abuse reports

None kept: abuse is reported on the operator's own page (https://ivycyber.com/abuse for Ivy Cyber), outside Locker.

## Never collected

Names, email addresses, phone numbers, user accounts or profiles, passwords, payment details, IP addresses (persisted), browser details (persisted), file names, readable contents, file keys or passphrases, upload or download histories, and any link between an access grant and a Locker.

## Outside the application

DNS, TLS certificates, the hosting provider, virtualization, backups and snapshots (keep them off for Locker data: SELF_HOSTING_GUIDE.md, Backups and recovery), swap and core dumps (disabled for the services by the generated systemd units; `locker-admin privacy-audit` checks the host's swap), the system journal, and network observers are separate from Locker. See docs/METADATA_BOUNDARIES.md and docs/PRODUCTION_VERIFICATION.md for operator guidance.
