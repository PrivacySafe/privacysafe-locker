<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Security invariants: service access never means file access

Ivy Cyber sells permission to use PrivacySafe Locker, not access to files. Three functions stay separate:

| Component | May | May never |
|---|---|---|
| A website's WordPress plugin (provisioning token) | Create invitations; check, change the tier of, or end the access it created; cancel or abandon its unsent invitations (server to server, short-lived requests) | Upload, open, list or delete Lockers; see locators, links, keys or files; see or change access made with the admin tool |
| Locker's access system | Allow uploads, enforce allowances and expiry, store ciphertext | Derive, hold or receive file keys; link access to files |
| Locker's encryption (browser, extension) | Make per-Locker keys, encrypt, decrypt with separately supplied secrets | Use any access, invitation or provisioning secret as a key |

A Locker's locator lets anyone fetch its **ciphertext**; that's by design. Plaintext needs the link's secret (and the passphrase, when one is set).

| ID | Invariant | Enforced by | Tested by |
|---|---|---|---|
| ZK-01 | File keys are made in the client, independent of Words, Emojis, invitations, provisioning tokens and allowances. | `client/js/encryption.js` (byte-identical in the extension) | `client/js/file-content-boundary.test.js` (real website and extension workers, both directions); `server/guardrail-wiring.test.js` |
| ZK-02 | Uploads carry only the encrypted container and declared fields; any other field (keys, passphrases, file names, personal details), duplicates or truncated fields fail the upload. | `server/upload-fields.js` wired into `/up`; field size limits | `server/upload-fields.test.js`, `server/http-key-boundary.test.js` (real HTTP) |
| ZK-03 | A grant permits uploads but holds no list of its Lockers and no keys. | No grant-to-file index; allowance records hold balances only | `server/security-http.test.js` (no Locker ID anywhere in access data after a grant uploads) |
| ZK-04 | The provisioning token can only create invitations and manage the access it created (status, tier, expire, cancel, abandon); it works on no other route. | `server/provisioning.js` with `server/service-access-boundary.js` | `server/provisioning.test.js` (stolen token refused everywhere else; exact fields; replays); `integrations/woocommerce-bridge/tests/content-boundary.php` |
| ZK-05 | Stored ciphertext alone can't be decrypted without its secret; wrong keys and altered data are rejected. | HKDF-SHA-512, AES-256-GCM chunks | `file-content-boundary.test.js` (incl. the cross-secret drill), `http-key-boundary.test.js`, `encryption.test.js` |
| ZK-06 | Link fragments never travel in requests, logs or provisioning requests, and aren't kept in browser storage. | Fragment links; `Referrer-Policy: no-referrer` on every answer; key removed from the address bar | `extension/tests/core.test.mjs`, `audit_a11y_privacy.py` (no offsite requests), `provisioning.test.js` (headers on every answer), `tests/browser/retention.py` |
| ZK-07 | Access, invitation and provisioning secrets can't become file keys. | No shared inputs; encryption code never touches access | `server/guardrail-wiring.test.js` (static check), `file-content-boundary.test.js` (wrong-key rejection) |
| ZK-08 | The extension and native wrappers don't leak link secrets. | Extension: minimal permissions, no content scripts, no logging | Extension: `tests/browser/extension_e2e.py` (both directions with the website), RELEASE_CHECKS.md gates. Wrappers: **untested** (not in this repository) |
| ZK-09 | A compromised server can't change the JavaScript it delivers. | **Not guaranteed** by any hosted web app | Open risk; see below |

## What this does not claim

- **Delivered code.** Whoever controls a Locker server controls the JavaScript it serves and could change it to capture secrets typed in future sessions. Encryption protects stored ciphertext whose keys were never exposed; it can't remove that risk. The browser extension and published, reviewable source help; independent build attestation would help more.
- **Fake ciphertext.** The server checks an upload's structure, not that it is real AES-GCM output (it has no key). Someone can upload well-formed junk; it opens for no one.
- **Recipients.** People who received a link or opened a file may keep the plaintext or the link.
- **Records outside Locker.** The website that provides access (for example with the WordPress plugin) keeps its own records, such as which of its users holds which current access; billing is handled there or by support, never by Locker. Hosting, proxies, backups and the operator's own correspondence are separate.

## Executable invariants

Each invariant below is enforced by the named test; `server/invariants-map.test.js` fails if a named test no longer exists. Change an invariant only with a recorded architectural decision.

| Invariant | Test file | Test |
|---|---|---|
| Service access never grants access to previously shared files | `client/js/file-content-boundary.test.js` | cross-secret drill: no service, access or other-file secret opens a Locker; only its own key does |
| Administrative and commercial authority never grants file decryption | `server/guardrail-wiring.test.js` | ZK-07: the encryption code never touches access, invitations or the shop |
| Provisioning credentials work only for creating invitations | `server/service-access-boundary.test.js` | shop cannot request download, object listing, decryption, deletion or admin operations |
| File keys and plaintext never reach the server | `server/http-key-boundary.test.js` | real upload route never accepts a supplied share secret, duplicate fields or customer email |
| No persistent association between an access grant and a Locker | `server/security-http.test.js` | ZK-03: uploading with a grant leaves no grant-to-file record anywhere in the access data |
| No permanent registry of expired Locker identifiers | `server/identifier-namespace.test.js` | current-day deletion cannot reuse identifier; closed-day marker removed, replay refused |
| Nearby has no signaling server and no relay fallback | `server/hardening.test.js` | Nearby signaling is absent from the server and the beta is on by default (operators can turn it off) |
| No third-party service or outbound connection is required | `server/no-third-party.test.js` | no embedded hosted APIs, analytics, or direct third-party link sharing |
| Cross-site pages cannot change anything or use up a view | `server/security-http.test.js` | a cross-site page cannot use up a view-limited Locker; the real recipient still gets it once |
| The server logs nothing about requests | `server/security-http.test.js` | the server prints nothing about requests: no IDs, tokens, addresses or browser strings, whatever happens |
| Unrecognized formats are refused, never decrypted with weaker rules | `client/js/chunk-crypto.test.js` | files in any other format (such as an old AES-CCM container) are refused without attempting decryption |
| Public components never depend on private material | `server/release-boundary.test.js` | no public file references private material or handoff notes |
| Provisioning replay protection is short-lived and keeps no answers | `server/provisioning.test.js` | disposable access: provisioning requests are short-lived; repeats are refused; no answers are kept |
| No provisioning replay records are written to disk | `server/hardening.test.js` | provisioning keeps no replay records and writes nothing about requests to disk |
| An unsent invitation whose answer was lost is deleted at once, never left to expire | `server/provisioning.test.js` | disposable access: an invitation whose answer was lost is abandoned by its verifier and deleted at once; access is never touched |
| A finished setup capability never issues another session | `server/grants.test.js` | AUD-043: only pending access is confirmed, once; a finished setup capability never issues another session |
| Termination is reported complete only when nothing remains; credentials go first | `server/grants.test.js` | AUD-045: termination never reports complete while records remain; credentials go first; cleanup finishes without keeping secrets |
| Enrollment ends with setup: after confirming, no capability installs recovery or revocation authority | `server/grants.test.js` | AUD-055: after confirming, the old enrollment capability cannot install recovery or revocation authority |
| The revocation code is mandatory before confirming; recovery can be skipped | `server/grants.test.js` | AUD-055: the revocation code is mandatory: setup cannot be confirmed without it; recovery can be skipped |
| Expiring through the website terminates for real, even when a file check fails | `server/grants.test.js` | AUD-056: expiring through the website terminates for real even when existsSync cannot see the grant |
| An unreadable grant is an error, never absent; the management reference stays | `server/grants.test.js` | AUD-056: when the grant cannot be read, expiring is an error and the management index (and the WordPress reference) stays |
| Maintenance never removes or burns live access it cannot inspect | `server/grants.test.js` | AUD-056: maintenance never removes the indexes of live access when it cannot inspect the grant |
| Termination touches only records that name the grant, inside the access-state folders | `server/grants.test.js` | terminal deletion: only records that name the grant, inside the access-state folders, are ever touched |
| Terminated access stays dead after a restart | `server/grants.test.js` | terminal deletion: terminated access stays dead after a restart |
| Failed or interrupted writes leave no credential-bearing file; termination is complete only when none remain | `server/grants.test.js` | AUD-057: an interrupted write (process killed before the rename) is removed by termination, which reports complete only then |
| Termination finds every record of a grant by content; complete only when nothing is left | `server/grants.test.js` | AUD-061: abandoned temporary files in every access folder are removed by termination |
| Setup markers go with termination on every path | `server/grants.test.js` | AUD-062: setup markers go with termination on every path (revocation during setup, admin, WordPress, invitation reuse) |
| A retry after failures (even across a restart) finds every remaining record | `server/grants.test.js` | AUD-063: a restart between a failed and a retried termination changes nothing: the retry finds every record by content |
| Maintenance removes abandoned temporary files of live access, at a synchronous safe boundary | `server/grants.test.js` | AUD-057: maintenance removes abandoned temporary files of live access at a synchronous safe boundary |
| Nothing recreates the records of terminated access | `server/grants.test.js` | AUD-058: stale administrative operations never recreate the records of terminated access |
| Lookup errors are errors, never "invalid code" or "not found" | `server/grants.test.js` | AUD-059: revocation, recovery and reference index read errors are errors (try again), never "invalid" or "not found" |
| Status shows the authoritative tier; tier records hold no dates | `server/grants.test.js` | AUD-060: status reports the authoritative tier after a change; tier records hold no dates |
| No identity is ever derived from an invitation | `server/grants.test.js` | obsolete records are rejected, never reconstructed: invitations without a random grant id, plain-verifier management indexes |
| Secrets typed at the admin tool are never echoed | `server/admin-prompt.test.js` | sensitive CLI prompts do not echo what is typed; piped input still works |
| Every mutable folder belongs to one server | `server/storage-lock.test.js` | every mutable folder is locked: a second server sharing only the access-state folder (different file store) is refused |
| Storage errors are never reported as absent access | `server/provisioning.test.js` | AUD-048: an unreadable management index is unavailable (503), never none; expire reports disabled with cleanup pending honestly |
| Old invitation verifiers never rebuild a terminated identity | `server/grants.test.js` | AUD-044: website invitations get fresh random identities; a repeat is refused; an old verifier never rebuilds a terminated identity |
| One server per storage folder, across namespaces and bind mounts | `server/storage-lock.test.js` | the storage-filesystem lock holds across network namespaces and aliases (no socket involved); a crashed holder leaves nothing stale |
| One server per storage folder in real network and mount namespaces | `server/storage-lock.test.js` | the storage lock holds against a real network namespace and a bind mount at another path; free storage is accepted |
| The admin tool never crashes or bypasses the storage lock when access is off | `server/admin-access-off.test.js` | admin tool with access off: a clear message, no crash; offline only while no server holds the storage |
| An interrupted setup is burned, never resumed or restored | `server/grants.test.js` | AUD-024 (disposable access): a lost answer is never re-delivered; a reused invitation burns the unconfirmed setup |
