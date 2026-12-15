<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Security
description: Learn how Locker encrypts your data, what access can do and where web app security ends.

## Encryption

- **On your device:** Locker splits files into chunks and encrypts each with **AES-256-GCM**. Standard links derive keys from a fresh 256-bit secret with **HKDF-SHA-512**. Other modes derive keys from their required secrets. Locker detects tampering with any chunk.
- **Passphrases** use **scrypt** (128 MB per guess) on your device.
- **Sizes:** Padding hides the exact size of small files.
- The server checks that uploaded data has the expected encrypted Locker format. It can't read what's inside because it has no key.

## Layers of protection

Several independent layers protect your files, from the random key on your device to the network connection. The diagram below uses green for file protection, blue for the server's limited records and orange for transfers and connections.

## Access is not file access

These four parts stay separate:

| Part | Can | Can never |
|---|---|---|
| The WordPress plugin | Create invitations; check, change the tier of, or end access it created | Upload, open, list or delete Lockers, see links or keys, or see other access |
| The authorization service | Check access and allowances, sign blinded upload tokens | See uploads, Lockers or the tokens it signed |
| The storage service | Accept uploads with an anonymous token, store encrypted data | Receive access codes; receive, make or hold file keys; link access to files |
| Your browser | Make keys, encrypt and decrypt | Use access or invitations as keys |

Anyone with a Locker's address can download its **encrypted** data. Opening it requires the secrets for its sharing mode: the link key, a separate key or a passphrase. Tests attempt to open a Locker with a stolen provisioning token, Access Words, invitations, revocation codes and other Lockers' keys. None succeeds.

## Quantum resistance

See [Quantum resistance](quantum.html) for details. Locker uses symmetric cryptography for stored files (AES-256, HKDF, scrypt, SHA-2). File keys never use public-key exchange. This design helps resist "harvest now, decrypt later" attacks by future quantum computers.

## What no web app can promise

- **Delivered code.** The server operator controls the JavaScript it delivers and could change it to capture what you type on future visits. Public source code can be checked. The [browser extension](extension.html) runs its own bundled code.
- **Recipients** can keep copies of your content or sharing links.
- **Your device:** Malware or compromised browsers can see what you see.

## Report a problem

Use the published GPG key to report security issues privately to security@privacysafe.net.
