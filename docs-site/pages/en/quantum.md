<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Quantum resistance
description: Why Locker's stored file encryption resists quantum attacks, how connections differ and how to choose a passphrase.

Locker uses **quantum-resistant** encryption for stored files. File keys never depend on the public-key cryptography that quantum computers could break.

## Your files: symmetric keys only

Each Locker uses AES-256-GCM. Locker derives its encryption keys with HKDF-SHA-512 from a random 256-bit secret made on your device. That secret never uses a public-key exchange. In standard sharing, it travels after `#` in the link and never reaches the server.

- **Grover's algorithm** speeds up guessing symmetric keys, roughly halving their effective strength. A 256-bit key retains about 128 bits, still far beyond practical attacks.
- **Shor's algorithm** breaks RSA and elliptic-curve key exchange. Locker uses neither for file keys, so stored Lockers do not depend on those algorithms.

## Connections: hybrid key exchange where supported

HTTPS protects the connection to the server. Web certificates prove the server's identity, but are not yet post-quantum. Locker does not rely on lattice-based cryptography for file protection, because of recent attempts to break or weaken it. As [Bruce Schneier](https://www.schneier.com/blog/archives/2026/11/will-ai-break-cryptography-this-week.html) puts it, “the new post-quantum lattice-based algorithms are easier targets.” AES-256-GCM protects your files using a key that never crosses the connection to the server.

See [Strengths of Locker's approach](strengths.html) to learn how its design addresses improving attacks, including faster factoring.

## Where you matter: passphrases

Passphrase length matters, with or without quantum computers. Anyone with a passphrase-only link can try guessing a short passphrase offline. For sensitive files, use the link and a passphrase, or choose a longer generated phrase.

Quantum-resistant, not quantum-proof. Nobody can predict every future research breakthrough.
