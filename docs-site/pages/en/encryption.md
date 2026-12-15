<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: How the encryption works
menu: How the encryption works
description: Explore Locker's encryption, link secrets, key derivation, PLK3 format, padding and passphrases.

You don't need these details to use Locker. They're here for anyone who wants to check how it works. The encryption code is in `client/js/encryption.js`. The extension uses an identical copy, verified by a test. AES-256-GCM, HKDF and SHA-2 use your browser's **Web Crypto**. Locker implements scrypt (RFC 7914), which Web Crypto does not provide. No third-party crypto library is used.

## The link secret

Locker creates a fresh **256-bit secret** with the system's secure random generator. It uses a 43-character base64url value after `#` and a UTC-day namespace prefix:

```
https://your-locker/#n1-<day>-<tag>.<43-character-secret>
```

Browsers don't send the part after `#` in web requests, so it doesn't reach the server or its logs. History, extensions, the clipboard and apps where you paste it may still retain it. Locker removes it from the address bar when opened. Copies elsewhere remain.

## Two values from one secret

**HKDF-SHA-512**, salt "PrivacySafe Locker PLK3 key derivation" plus a NUL and the namespace, with a different label per output:

| Output | Label | Size | Used for |
|---|---|---|---|
| Public storage identifier | "public storage identifier" | 128 bits | Naming the Locker on the server |
| File key | "file-encryption AES-256-GCM" | 256 bits | Encrypting and decrypting |

The identifier doesn't reveal the key.

## The file format (PLK3)

1. A **24-byte header**: `PLK3`, the record size (1 MB), the metadata length, an 8-byte random **nonce prefix**, and the record count.
2. **Encrypted metadata**: name, type, real size, padded size.
3. **Encrypted records**: the padded file in 1 MB pieces.

Each is encrypted with **AES-256-GCM**:

- **Nonce:** the 8-byte prefix plus the record number. Keys are unique per Locker, so a nonce never repeats under a key.
- **Authenticated data:** the header plus the record number. Changing, reordering, removing or adding records, or editing the header, fails decryption.
- **Tag:** 128 bits per record.

Records support streaming large files and detect damage at the first invalid record. See CRYPTOGRAPHY.md in the source for the full specification, verified by an independent decryptor.

## Hiding sizes

**File size:** Locker pads files with zeros to at least 256 KiB, then to one of eight size classes per doubling (up to 12.5% overhead above the minimum). Padding is encrypted and authenticated. It's never reduced to fit a limit. **Metadata:** always 4,096 bytes before encryption. Data records use 1 MiB chunks.

## Passphrases

Stretched with **scrypt** (N = 2^17, r = 8, p = 1; 128 MB per guess).

- **Link and passphrase:** The link secret supplies the scrypt salt (label "passphrase salt"). Locker derives the key from both secrets (label "file-encryption AES-256-GCM with passphrase"). The recipient enters the passphrase before downloading.
- **Passphrase only:** The link contains a random locator and salt, but no key. Protection depends entirely on the passphrase. Four words or emojis alone offer weak protection against offline guessing. You must acknowledge this risk to use the mode. Prefer link and passphrase.

Locker ignores capitalization, spaces and punctuation in passphrases. It never stores or sends them.

## Sending the key separately

Share a link without its secret and the 43-character secret separately. The recipient's browser checks that the key matches the Locker before downloading.

## Short links

A short code points to the public identifier. The secret stays after `#` through the redirect and never reaches the server.

## On the recipient's side

The recipient's browser derives the key, downloads the Locker and checks the header and every record. It shows or saves the file only after all checks pass. Files that can run code are download-only, never opened in the page.

## Why it resists quantum computers

Only symmetric cryptography protects stored Lockers (AES-256-GCM, HKDF-SHA-512, scrypt, SHA-2). File keys never use public-key exchange, which quantum computers could break. Grover's algorithm leaves AES-256 with about 128 bits of strength. This protects stored files against "record now, decrypt later" attacks. HTTPS or Tor protects the connection separately. A weak passphrase is still weak.

## Local Transfer

**Nearby (beta):** WebRTC (DTLS) and AES-256-GCM records for each direction use keys derived from private pairing codes. Both people confirm eight matching emojis before any file details are sent. Network addresses may be visible. **Camera codes:** AES-256-GCM uses a key derived from the words (four by default, up to 24) with PBKDF2-SHA-256 (600,000 rounds). Recorded codes allow offline guessing. Enhanced mode uses a separate private 256-bit key QR code. See [Local Transfer](local-transfer.html).
