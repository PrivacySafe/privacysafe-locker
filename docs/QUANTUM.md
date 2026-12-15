<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Quantum resilience and cryptographic inventory

Quantum resistance is a property of a particular threat model, not a guarantee about the entire product. Use the standard random 256-bit sharing secret for sensitive hosted Lockers. Four words or four emojis are convenient supplemental secrets, not a substitute for a high-entropy key.

Locker follows the PrivacySafe post-quantum readiness guide (5 December 2026). The guide draws on the NSA's advice but reads it as a warning, not an authority: the NSA's mission includes breaking encryption, so its advice is weighed against Germany's BSI, France's ANSSI, NIST's open standards process and open implementations such as OpenSSL and OpenSSH.

1. **Key exchange first.** Traffic recorded today is protected only by the key exchange used when it was sent ("harvest now, decrypt later"). A forged signature needs a quantum computer at the time of the attack, so signatures come second.
2. **Never depend on a single algorithm.** ML-KEM is used only in a hybrid with a classical algorithm, so a connection stays safe unless both fail, including against a weakness an adversary knows and has not disclosed. This is where Locker departs from the NSA's CNSA 2.0, which ends at ML-KEM on its own.
3. **Strength, not endorsement: P-384 over P-256 and anything 25519.** P-384 has about 192-bit classical strength; P-256, X25519 and Ed25519 about 128. The NIST curves' unexplained origins are why P-384 key exchange is used inside a hybrid wherever the other side supports one; classical P-384 alone is only the last fallback.
4. **The highest level on offer.** The P-384 hybrid uses ML-KEM-1024, the highest ML-KEM security level, as the Cryptography Incident Review Group advises.
5. **A hybrid beats a classical algorithm.** Browsers support only the X25519MLKEM768 hybrid, so it stays ahead of classical P-384.
6. **No RSA or elliptic-curve key is quantum-safe at any size.** NIST IR 8547 deprecates them all after 2030 and disallows them after 2035. RSA-4096 is stronger than RSA-2048 today and no safer against a quantum computer.
7. **Short-lived, replaceable keys:** the authorization service's signing keys live at most 5 minutes, and Certbot makes a new certificate key at every renewal.
8. **Remove what is already weak:** TLS before 1.3 is not offered at all.

| Boundary | Mechanism | Limitation |
|---|---|---|
| Hosted file content | PLK3 AES-256-GCM, independent 256-bit random link secret, HKDF-SHA-512 | Trust the client and keep the link secret private. The file key is never part of a key exchange, but the link carries it: someone who records both the link, sent over a channel with classical key exchange, and the download, from a server without post-quantum HTTPS, could open the file once that key exchange falls. Send links over a channel with post-quantum key exchange, and run Locker with OpenSSL 3.5 |
| Hosted passphrase | scrypt N=131072, r=8, p=1, per-Locker salt | A sole short passphrase permits offline guessing |
| HTTPS | TLS 1.3 only, on every virtual host (short links included). Groups written by the installer, explicitly: SecP384r1MLKEM1024 (ML-KEM-1024 with P-384), then X25519MLKEM768 (the only hybrid browsers support), then classical P-384, on OpenSSL 3.5 or later; P-384 only on older OpenSSL. No P-256, no classical X25519 | Post-quantum only with OpenSSL 3.5 or later on the server and a client that offers a hybrid. X25519MLKEM768's classical half is a 256-bit curve (accepted for now, below) |
| Certificates | ECDSA P-384 (Certbot `--key-type ecdsa --elliptic-curve secp384r1`, which also pins every renewal to P-384, with a new key each time), as EFF and Certbot recommend | No post-quantum web certificates exist yet (accepted for now) |
| Anonymous upload authorization (access on) | RFC 9578 blind RSA construction (RFC 9474, RSA-PSS SHA-384) with 4096-bit keys; each issuer key is accepted for at most 5 minutes | Not quantum-safe at any key size. Forging a token would need a quantum computer within a key's 5 minutes. Unlinkability does not depend on RSA being hard: a recorded token can never be linked to its issuance. No standard post-quantum blind signature exists yet (accepted for now) |
| WordPress plugin to Locker | TLS 1.3; the plugin asks for SecP384r1MLKEM1024, X25519MLKEM768, then P-384 when PHP's curl uses OpenSSL 3.5 or later, otherwise P-384 only | The site's PHP must use OpenSSL 3.5 or later for a hybrid |
| Nearby (BETA) | PSNB2 optical pairing, independently random 256-bit contributions from both peers; directional HKDF-SHA-512 and AES-256-GCM v3 records inside WebRTC DTLS | The browser makes its own DTLS certificate (usually ECDSA P-256) and key exchange (accepted for now). The records inside use keys exchanged through the camera codes, which never cross the network. Keep optical codes private; compare eight ordered emojis or their labels; network observers see traffic patterns |
| Camera Codes, words | PSLT1, four to 24 random words; PBKDF2-SHA-256, 600,000 rounds; AES-256-GCM | Offline guessing if ciphertext is recorded; a short phrase is not quantum-resistant on its own |
| Camera Codes, enhanced | PSLT2, separate PSLK2 256-bit random key QR; HKDF-SHA-512 and AES-256-GCM | Anyone capturing both payload and key QR can open it |
| Access | Four selected words or emojis from 32 displayed candidates; optional second challenge; HMAC-authenticated upload capability | Rate-limited online authentication, not a content-encryption key |
| Namespace | HMAC-SHA-256, 128-bit tag; random/derived 128-bit storage locator | Online identifier admission, not a file key |
| Tor onion (optional) | Tor's own protocol | The circuit handshake is X25519 and onion addresses are Ed25519, by protocol (accepted for now). Keep tor and OpenSSL current: Tor 0.4.8.17 or later on OpenSSL 3.5 adds ML-KEM to the links between relays |

## Accepted for now, with a warning

These have no stronger option today. Locker uses the best one available, and the installer lists them every time in its plan's "Post-quantum readiness" section, so "as good as it can be" is never read as "safe":

- **Browsers** support only the X25519MLKEM768 hybrid. It stays second, after the P-384 hybrid, so browsers never fall back to classical key exchange.
- **The web PKI** has no post-quantum certificates yet. P-384 certificates are the strongest available.
- **Anonymous upload authorization** uses RSA-4096 blind signatures (the IETF Privacy Pass construction) until a post-quantum blind signature is standardized. Each key lives at most 5 minutes, and unlinkability holds whatever happens later.
- **Nearby (WebRTC)**: the browser chooses its own DTLS certificate and key exchange; no server setting changes them.
- **Tor**: X25519 circuits and Ed25519 onion addresses, by protocol.

## What the installer does

- Writes the key exchange groups explicitly into every nginx and Apache virtual host, never with OpenSSL's `DEFAULT` keyword (with it, OpenSSL 3.5.0 to 3.5.5 could fail to pick the hybrid: CVE-2026-2673).
- Offers TLS 1.3 only, with session tickets and 0-RTT off.
- Requests ECDSA P-384 certificates.
- Writes a "Post-quantum readiness" section into the plan: `check` lines for what is in place, a `WARN` with what to do when the server's OpenSSL has no ML-KEM, and the accepted list above. It also prints that warning when it finishes.

Get OpenSSL 3.5 or later: Ubuntu 26.04 LTS and Debian 13 ship it. Ubuntu 24.04 and systems built on it, such as Trisquel 12, ship OpenSSL 3.0, so their HTTPS key exchange is classical P-384 only, open to "harvest now, decrypt later". Until such a server can be upgraded, a TLS terminator on OpenSSL 3.5 in front of it can give the public side post-quantum key exchange. Run the installer again after upgrading so the groups are written for the new OpenSSL.

The SSH connection administrators use deserves the same care: see [SSH-only administration](SSH_ADMINISTRATION.md).

## Memorable secrets

Generated hosted passphrases and private-tool phrases/codes start at four items, with optional lengths up to 24. Camera Codes starts at four words. All random words use the same 2,048-word PrivacySafe vocabulary. Generated emoji passphrases, verification codes and Nearby comparisons use the same 64-symbol Access Emoji catalog and corresponding text labels. The access mechanism itself has not changed: four picks, optional second check (Words or Emojis). Nearby's eight-item comparison is not memorized and remains mandatory.

Four independently sampled words have 44 bits of nominal randomness; four independently sampled emojis from 64 have 24 bits. Normalization or user-chosen patterns can reduce effective entropy. Twelve random words have 132 nominal bits; 24 have 264 nominal bits before normalization. The 24-word recovery mnemonic format encodes 256 bits plus checksum, distinct from independently sampled passphrases. Password generation keeps its original entropy floor. Passphrase-only sharing requires explicit acknowledgment of offline guessing; prefer link plus passphrase, especially for four-item secrets. KDFs increase guessing cost but do not add entropy. Even a good short secret cannot be called quantum-proof.

## Nearby protocol

Both participants exchange independently generated 32-byte secrets in raw optical offer/answer frames, together with their bounded SDP. Derive independent nonextractable AES-GCM transmit and receive keys from both contributions, a SHA-512 hash of the entire role-ordered transcript and distinct HKDF labels. Each reliable ordered record has an implicit monotonic nonce, unique per directional key; its encrypted type distinguishes control and binary data. Verification messages, offers, names, sizes, acknowledgments and payload chunks are encrypted. Authentication failure, replay, sequence change, plaintext input or excess queued work terminates the connection. The four-chunk bound and direct-save policy remain. No network fallback, external STUN/TURN or signaling service. This protects against a future break of DTLS key exchange if an adversary recorded the network but did not obtain the optical secret material. It does not protect someone who captures the pairing codes or controls either device. The short authentication string is a human comparison, not a 256-bit authenticator. Fresh-install protocol only; both peers must use v3.

## nginx

Both HTTPS virtual hosts set `ssl_ecdh_curve` to the installer's groups (above), offer TLS 1.3 only, and disable session tickets and 0-RTT. Production should run OpenSSL 3.5 or later (Debian 13, Ubuntu 26.04) so the post-quantum groups are offered. `python3 deploy/test_nginx_ai_edge.py` exercises default negotiation with OpenSSL s_client against both virtual hosts and reports whether a hybrid actually negotiated. Older supported libraries fall back to classical P-384; do not claim hybrid negotiation unless verified. The loopback test is not a production network test.

## Hybrids, not lattice-based cryptography alone

Locker never relies on lattice-based cryptography alone. ML-KEM appears only in hybrid TLS key exchange, where the connection stays safe unless both the lattice-based half and the classical P-384 (or X25519) half fail, as Germany's BSI and France's ANSSI recommend during the transition. Locker does not yet use ML-KEM on its own, the end point of the NSA's CNSA 2.0, because of recent attempts to break or weaken lattice-based schemes; as Bruce Schneier puts it, "the new post-quantum lattice-based algorithms are easier targets" ([Will AI Break Cryptography This Week?](https://www.schneier.com/blog/archives/2026/11/will-ai-break-cryptography-this-week.html)). File contents are encrypted with AES-256-GCM using keys that never cross the network, so their protection does not depend on the connection's key exchange at all.

A quantum attack on some of the structured lattice problems behind ML-KEM and ML-DSA was published on 30 November 2026. The Cryptography Incident Review Group found it poses no practical threat at the key sizes in use (its scale is "galactic"), and recommends hybrids that combine schemes with different mathematical foundations: in Locker's hybrids, the classical half is that different foundation ([CIRG statement](https://cirg.org/statements/1/)).

## Dates that matter

| Date | What |
|---|---|
| 27 October 2026 | NIST IR 8547 final: every quantum-vulnerable algorithm (RSA, ECDSA, EdDSA, DH, ECDH, at every size) deprecated after 2030, disallowed after 2035 |
| 1 January 2027 | CNSA 2.0 required in new National Security System acquisitions |
| 31 December 2030 | Federal high-value systems: post-quantum key establishment |
| After 2035 | NIST disallows quantum-vulnerable algorithms; anonymous upload authorization must have moved to a post-quantum blind signature by then |

## Design rules

Do not add bespoke ML-KEM; use maintained, reviewed implementations or browser-native support. No claims that Tor, I2P or every TLS session is quantum-resistant. Symmetric content encryption stays independent of the transport.
