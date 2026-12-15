<!-- SPDX-FileCopyrightText: 2026 Ivy Cyber LLC -->
<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
# Expiration-bound identifier namespaces (n1)

## Purpose

Eliminate permanent per-object reservation markers without allowing an expired or deleted link to become valid again. This is a protocol change, not a new access or administration model. Existing object lifetime and view limits are unchanged.

## Wire format

`n1-EEEEEEEE-TTTTTTTTTTTTTTTTTTTTTT.` is the public namespace prefix. `E` is the UTC Unix day in eight lowercase hexadecimal digits. `T` is the unpadded base64url encoding of the first 128 bits of HMAC-SHA-256 over a domain-separated day label, keyed with the configured deletion secret (decoded from hex). The namespace is shared by everyone and does not authorize an upload. `GET /api/identifier-namespace` returns this prefix and its closing time in milliseconds; no grant ID, seed, locator or other client identifier is requested. No per-request record is created. Normal HTTPS/onion and access authorization requirements remain.

The 57-character object identifier is the prefix followed by the existing 22-character (128-bit) opaque locator. The fragment is the prefix followed by the existing 256-bit secret or the existing passphrase-only locator/salt format, with the original + or ~ marker where appropriate. New link-key derivation and passphrase salts incorporate the prefix through domain-separated derivation, so swapping a namespace does not preserve a keyed locator or decrypt the ciphertext. The server never receives the secret fragment. This retains the existing PLK3 record format; namespaced fragments are required by every client.

## Two independent clocks

- Upload admission is limited to the current authenticated UTC-day namespace. At the exact day boundary, old identifiers cannot be newly uploaded, even if never previously used. Uploads completing after the boundary fail and must be restarted with a newly generated secret and namespace. No silent re-encryption or retry is attempted.
- A published object's actual expiry is still selected by the sender and enforced by existing private expiry/view metadata, including lifetimes beyond the day boundary. Closing a namespace does **not** expire live files.

During an open namespace, atomic reservations prevent reuse after deletion or an interrupted publication. Once it closes, and the ciphertext is absent, server cleanup removes its reservation (and closed-epoch orphan metadata temporary files). Only namespaced identifiers and fragments are supported. Unnamespaced locators and fragments are refused on upload, download, deletion, reporting and client key derivation. No historical lookup table is required. A valid current namespace can be shared or copied: it is intentionally public, and does not increase guessing entropy or replace access checks.

## Global clock state and fresh installation

One durable file `.namespace-floor-v1` in the private reservation directory records the highest UTC day admitted or pruned. The serving process atomically replaces and fsyncs the floor and directory before issuing a later namespace or deleting earlier reservations. A backwards clock across a day boundary fails closed for issuance, admission and reservation pruning. Keep accurate UTC time; restoring a stale floor, deleting it, rolling back binaries, or restoring a snapshot of deleted ciphertext can invalidate the guarantee. The floor does not protect against malicious operators or all intra-day wall-clock changes. Preserve the highest floor across restart and restoration, and never roll back to experimental prelaunch binaries. If recovery cannot establish the floor's correctness, keep uploads disabled and review a new origin/namespace version before reopening. Rotating the deletion key changes the namespace authenticator and invalidates outstanding deletion capabilities as under the previous design; existing readable objects do not require verification of historical tags.

Use one serving Node writer per storage directory. The server's synchronous publication and namespace pruning are serialized; independent cron and SSH maintenance do not advance the namespace clock or prune reservations. Multi-process or multi-host writers have not been designed or validated. For first launch, use empty private data directories and deploy the server, web client and extension together. Do not import experimental test data. Verify UTC time and directory durability before enabling uploads. No new runtime dependencies are introduced.

## Privacy properties and trade-offs

No permanent per-object reservation is intentionally retained after the namespace closes, the object is removed and cleanup succeeds. A marker may remain for up to the remainder of the UTC day plus cleanup delay, or longer when cleanup fails or is disabled. The floor is constant-size service-wide state and contains no file/grant identifier, count, or IP address. This trades a permanent historical identifier registry for a coarse upload-day disclosure in the new public identifier. Neither timestamp nor tag increases the 128-bit locator's secrecy or the 256-bit key's strength. Infrastructure logs, filesystem journals, snapshots and backups are outside the guarantee. The initial namespace request is ordinary HTTP metadata; it does not transmit a file-specific identifier, and it is not sent by Nearby or Camera Codes.

## Required release validation

Run all server HTTP, browser, extension and nginx tests with pinned dependencies. Include current-day delete/replay, previous/future-day upload rejection, a live multi-day object after namespace closure, clock rollback, floor corruption, abrupt shutdown and recovery, rejection of unnamespaced links, key-only and passphrase-only links, optional aliases, access grants and admin reports/disable. Verify no stale generated documentation or localized privacy claims. Synthetic unit tests are not a substitute for live deployment tests.
