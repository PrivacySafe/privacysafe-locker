<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
# Cryptography

Everything PrivacySafe Locker does with cryptography, for review. Only standard primitives are used: AES-256-GCM, HKDF (SHA-512 on the client, SHA-256 on the server), HMAC-SHA-256, scrypt (RFC 7914) and SHA-256, from Web Crypto, Node or one audited-size JavaScript scrypt. No public-key cryptography protects stored data, so there is nothing for a future quantum computer to break beyond halving symmetric strength (256-bit keys keep about 128 bits). Randomness comes only from `crypto.getRandomValues` and `crypto.randomBytes`; `Math.random` appears only in element IDs and the splash animation.

## Files: PLK3 (client/js/encryption.js)

**Secrets.** Each Locker gets a fresh 256-bit secret in the browser. The link fragment (never sent: after `#`) is `n1-DDDDDDDD-NNNNNNNNNNNNNNNNNNNNNN.` (a namespace: day and 128-bit random value) followed by one of:

| Form | Fragment after the namespace | Key |
|---|---|---|
| Link | 43 base64url characters (the 256-bit secret) | `HKDF-SHA-512(ikm = secret, salt = S, info = "file-encryption AES-256-GCM", 32)` |
| Link + passphrase | `+` and the secret | `HKDF-SHA-512(ikm = secret ‖ scrypt(P, HKDF(secret, S, "passphrase salt", 16)), salt = S, info = "file-encryption AES-256-GCM with passphrase", 32)` |
| Passphrase only | `~`, a 128-bit locator, a 128-bit salt | `HKDF-SHA-512(ikm = scrypt(P, "PrivacySafe Locker passphrase-only salt" ‖ 0x00 ‖ namespace ‖ salt ‖ locator), salt = S, info = "file-encryption AES-256-GCM, passphrase only", 32)` |

`S = "PrivacySafe Locker PLK3 key derivation" ‖ 0x00 ‖ namespace`. `P` is the passphrase normalized (NFKC, lower case, spaces, joiners and common punctuation removed). scrypt: N = 2^17, r = 8, p = 1, 32 bytes (128 MiB per guess). The server's identifier for the Locker is `namespace ‖ base64url(HKDF-SHA-512(secret, S, "public storage identifier", 16))` (the locator in passphrase-only form); it cannot yield the key.

**Container.** Stored with a 4-byte `PSF\0` prefix, then:

```
header (24 bytes) = "PLK3" ‖ chunk size (u32 BE: 1 MiB) ‖ metadata record length (u32) ‖ prefix (8 random bytes) ‖ record count (u32)
record 0          = AES-256-GCM(metadata JSON, padded with spaces to exactly 4096 bytes)
records 1..n      = AES-256-GCM(chunk i of the padded file)
IV(i)  = prefix ‖ u32 BE(i)        AAD(i) = header ‖ u32 BE(i)        tag 128 bits
```

The file is padded with zeros to at least 256 KiB; above that minimum, round upward to one of eight equal steps per power-of-two interval (maximum extra payload padding of 12.5% above the minimum). Padding is never reduced to fit a ceiling; metadata holds the name, type, real size and padded size. Every record authenticates the whole header and its own index, so records cannot be reordered, dropped, duplicated or moved between files, and the total length is checked exactly. Nonces never repeat: the key is unique per Locker and the index unique per record.

**Tested by:** `client/js/plk3-reference.test.js` (an independent decryptor written from this page opens the worker's files in all three forms and refuses any changed byte), `chunk-crypto.test.js`, `passphrase.test.js` (scrypt against both RFC 7914 vectors and Node at full cost), `file-content-boundary.test.js` (no service, shop or access secret can stand in for a file key).

## Access (server/grants.js, server/access.js)

- **Server keys:** `HKDF-SHA-256(ikm = access.secret (32 random bytes), salt = "privacysafe-locker-access-v1", info = label, 32)`, one key per purpose label; HMACs are HMAC-SHA-256 under those keys.
- **Access Words / Emojis:** four of 32 shown per check (C(32,4) = 35,960, about 15 bits); stored as indexes sealed with AES-256-GCM (random IV, AAD = grant id and kind). Weak on its own by design: pauses after five wrong answers (15 minutes, doubling to 24 hours), per-address limits, steady response times, decoys derived per slot so unknown codes look like real ones. A second check adds about 15 bits.
- **Access code:** `PSF-` and 12 base32 characters, an HMAC-derived reference that cannot open anything; found through an index named by a keyed hash (one read).
- **Sessions and tokens:** HMAC-SHA-256 signed, short-lived, bound to a per-grant session marker that changes when the person recovers access; every token needs the access to still exist. Decoys are derived from a random credential generation that changes with the choices, so the whole grid changes after recovery.
- **Revocation code:** 256 random bits made in the browser at setup, shown as `PSR-` and 52 base32 letters. Only `HKDF-SHA-512(code, "PrivacySafe Locker revocation v1", "verifier", 32)` is sent, enrolled with the setup capability; the server keeps `HMAC(verifier)` and an index entry named by another keyed hash. A match ends access through the same terminate() as support; it can't open, recover or touch files. Test vector in `client/js/recovery.test.js`.
- **Access lifetime:** none. Access lasts until terminated; only invitations (7 days by default), setup capabilities (30 minutes), challenges (10 minutes), recovery tokens (5 minutes) and sessions expire.
- **Recovery phrase:** 24 words (256 random bits and an 8-bit SHA-256 checksum, 2,048-word list) made in the browser. Only `HKDF-SHA-512(entropy, "PrivacySafe Locker recovery v1", "verifier", 32)` is sent; the server keeps `HMAC(verifier)` and an index entry named by another keyed hash. Test vectors in `client/js/recovery.test.js`.

## Other constructions

- **Hidden messages (PSS1):** AES-256-GCM, HKDF-SHA-512, scrypt for passphrases; full specification and vectors in STEGANOGRAPHY_FORMAT.md.
- **Provisioning replay protection:** none on disk. Each command needs this process's epoch (16 random bytes, new on every start) and a one-time nonce (32 random bytes) from `/session`; a keyed fingerprint (HMAC-SHA-256) of the nonce is held in memory until it is used or 2 minutes pass on a monotonic clock. Wall-clock changes don't reopen anything, and a restart refuses every earlier nonce. Grant ids and management references are fresh random values (32 bytes), never derived from the invitation.
- **Transport:** HTTPS, TLS 1.3 only, with post-quantum hybrid key exchange (SecP384r1MLKEM1024, or X25519MLKEM768 for browsers) where the server's OpenSSL supports it, otherwise P-384; never P-256 or plain X25519; see QUANTUM.md.
- **Anonymous upload authorization:** blind RSA tokens (the IETF Privacy Pass construction, RFC 9578 and RFC 9474) with 4096-bit keys (D59), issued by the authorization service and redeemed once by the storage service, each key accepted for at most 5 minutes; like every RSA key, not quantum-safe at any size (unlinkability does not depend on it); see PRIVACY_PASS_DEPLOYMENT.md.
- **Nearby and Camera Codes:** see LOCAL_TRANSFER.md and the Camera Code notes in SECURITY_INVARIANTS.md.

## Known limits

- Passphrase-only Lockers and short passphrases can be guessed offline by anyone with the link; four generated words are 44 bits, four emojis 24 bits. The interface says so.
- Access Words and Emojis are about 15 bits per check and rely on online limits.
- The server sees padded size classes, timing and network addresses while connected; see DATA_INVENTORY.md.
- The JavaScript is served by the server, so a compromised server could serve altered code; the browser extension and self-hosting reduce this.

## Lattice-based cryptography

Locker does not rely on lattice-based cryptography, because of recent attempts to break or weaken it. As Bruce Schneier puts it, “the new post-quantum lattice-based algorithms are easier targets” ([Will AI Break Cryptography This Week?](https://www.schneier.com/blog/archives/2026/11/will-ai-break-cryptography-this-week.html)). File contents are encrypted with AES-256-GCM using keys that never cross the network, so their protection does not depend on the connection's key exchange.
