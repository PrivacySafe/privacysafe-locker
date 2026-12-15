<!-- SPDX-FileCopyrightText: 2026 Ivy Cyber LLC -->
<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
# Metadata boundaries

PrivacySafe Locker minimizes metadata by separating content, service access and payment processing, and by eliminating infrastructure that does not need to see a transfer. It is not metadata-free.

| Data | Hosted Locker | Nearby (BETA) | Camera codes |
| --- | --- | --- | --- |
| File plaintext and decryption key | Not supplied to server by supported client | Not supplied to server | Not supplied to server |
| Filename and MIME label | Encrypted in file container | Filename disclosed to confirmed peer before acceptance | Encrypted in optical payload |
| File size | Server receives exact ciphertext length; approximate plaintext length may be inferred | Peer learns offered size; network can infer traffic volume | Observers may estimate size from frame count |
| Pairing identifier, SDP, ICE candidates and credentials | Not applicable | QR exchange between devices only; no signaling API | Not applicable |
| Object identifier, expiry, view counters | Server retains service state | No hosted object created | No hosted object created |
| Access and payment | Current access records (tier, current allowance, sealed check data), no access-to-file association; the WordPress site maps its members to their current access by design | No new access grant or file allowance use for direct transfer | No new access grant or file allowance use for direct transfer |
| HTTP request addresses, times, browser details | Visible during requests; no intentional persistent application request history | Initial app/settings requests remain visible; no transfer signaling request | Initial app requests remain visible |
| Network observer | Can observe endpoints, timing and traffic volume | Can observe peer endpoints, timing and traffic volume | No network transport of optical payload |
| Local devices | Browser and OS retention outside app control | Memory-only payload capped at 32 MiB per session; explicitly selected staged local file writes where supported; intentional recipient saving is normal sharing | Browser-managed memory and explicit save |

## Supported public wording

- **Hosted sharing:** Files and file names are encrypted on your device. Locker receives encrypted data and the minimum operational metadata needed to deliver and expire it. The application does not intentionally persist a mapping from access grants to uploaded files.
- **Data requests:** Locker deliberately avoids collecting personal information, and it doesn't have the keys to decrypt shared files. Describe the records that do exist (DATA_INVENTORY.md) rather than saying that nothing at all can be handed over.
- **Nearby (BETA):** Pair in person using camera codes. Nearby is designed to exchange connection information and transfer files directly between participating devices, without a Locker signaling service, outside STUN servers, TURN relays or automatic Internet-sharing fallback. Peers and network operators may observe metadata. The initial application request still reaches Locker.
- **Camera codes:** Transfer encrypted file data from screen to camera without a network transport for the payload. The four default words (optional longer phrases) or separate enhanced-mode key QR must be kept private, and the number of optical frames can disclose approximate size.

## Eliminate collection first

- Nearby has no server-side transfer or pairing records. Camera codes have no network payload transport. Neither creates a hosted object or uses an upload allowance.
- New installations disable short links; even when enabled, creating one requires explicit selection for every share, including contact cards. The server stores only a random code and a lookup value derived from the link secret, each mapped to the Locker's ID, and deletes them with the Locker (deletion, last open, expiry). Resolving one never uses up an open. Expired mappings are cleaned even if the feature is disabled. Existing live ones are preserved for re-enablement.
- Abuse-report identifiers and counts are removed when their hosted object is deleted, consumed or cleaned up; no historical report database for absent objects is needed.
- Supplied nginx configurations disable request/response buffering, proxy caches and proxy response temporary files by default. Scheduled cleanup output is discarded instead of accumulated in a timestamped log. The generated services discard their output and disable core dumps and swap for themselves (`LimitCORE=0`, `MemorySwapMax=0`). `locker-admin privacy-audit` checks the host's swap, the services' output and core-dump settings, and the Locker nginx sites' logging and buffering. Upstream proxies, provider retention and actual runtime behavior still need verification.

## Network privacy and platform boundaries

Hosted sharing supports HTTPS and Tor onion access. Tor, correctly configured VPNs and suitable privacy networks can reduce address and destination exposure, depending on routing and the observer. They do not eliminate all traffic timing or volume information. Nearby uses UDP host ICE candidates and does not operate on onion origins. Tor carries TCP streams, not ordinary WebRTC UDP; I2P is not an automatic transport for browser ICE either. A VPN that routes the actual peer traffic can reduce exposure of underlying addresses, but split tunnels, local ICE candidates and peer routing can bypass that protection. Do not claim verified VPN, Tor or I2P protection for Nearby. Use hosted sharing over Tor or Camera codes when direct peer addressing is undesirable. A future native transport could explicitly support onion or overlay routing.

Browser/OS retention, ICE connectivity checks, and third-party camera or screen capture are platform boundaries. Locker minimizes the copies it creates and hides secrets by default, without claiming to control privileged software. Intended recipients saving or redistributing material is ordinary sharing, not a defect in the transport or access system.

## Current protections and remaining engineering decisions

- Hosted ciphertext uses a mandatory minimum of 256 KiB, eight evenly spaced size classes per doubling, fixed 4096-byte encrypted metadata plaintext and common 1 MiB chunks. Padding is not reduced near the encrypted ceiling. The server sees a size class, not the exact original length. Timing, network addresses and shared connections remain correlation channels. Anonymous upload authorization is implemented: separate authorization and storage services, blinded tokens, no identifiable fallback and no stored access-to-file association; see UNLINKABLE_AUTHORIZATION.md for what it does and does not hide.
- New authenticated UTC-day upload namespaces prevent reusing closed identifiers without permanent per-object reservations. Empty markers remain only until namespace closure and successful cleanup. Unnamespaced identifiers and fragments are rejected. A coarse upload day and one service-wide clock watermark remain; see `IDENTIFIER_NAMESPACES.md`.
- Provisioning keeps no responses (access is disposable): requests are short-lived and a repeat is refused; a lost answer is resolved by checking current status, or by abandoning the unsent invitation (Locker deletes it at once by its verifier, never touching access) and making a new one. Interrupted setups are burned, not resumed.
- Backups and snapshots: follow SELF_HOSTING_GUIDE.md (Backups and recovery): no backups or snapshots of Locker data, access records or authorization state; only configuration, through a separate procedure. Verify host-level logging, core-dump handlers, swap and packet captures. Independently distributed verified clients reduce trust in hosted executable code.
