<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Strengths of Locker's approach
description: How Locker's design protects files as computing power and cryptographic attacks improve.

Locker is designed to protect stored files against advances in computing, including machine learning and future quantum computers.

## Your keys stay with you

Locker encrypts files and memos on your device before uploading. In standard links, the key follows `#` and never reaches the server. The server can't decrypt the stored content, even if someone obtains its copy. See [What the server keeps](what-the-server-keeps.html).

## Nothing for factoring to break

RSA attacks are getting faster. In September 2026, an AI assistant directed up to 2,048 GPUs to factor RSA-896, a 270-digit challenge number. That happened 16 days after the previous record, which ended a six-year gap. Neither result threatens 2048-bit keys or uses a new algorithm. They demonstrate how AI can lower the cost of existing attacks.

Locker does not use RSA for file encryption. Files, memos and access protection use AES-256-GCM, HKDF, PBKDF2 and SHA-2. Faster factoring does not directly break those symmetric protections.

## Ready for quantum computers

- **Shor's algorithm** would break RSA and elliptic curves. Locker uses neither for file keys.
- **Grover's algorithm** roughly halves the effective strength of symmetric keys. A 256-bit key retains about 128 bits, far beyond practical attacks.
- **Connections** use HTTPS. AES-256-GCM encrypts files on your device before they travel. Their content protection does not depend on the connection's key exchange.

See [Quantum resistance](quantum.html) for details. Like the rest of the web, Locker still uses certificates and software signatures based on RSA or elliptic curves until post-quantum versions become available. The installer keeps them current. Quantum-resistant, not quantum-proof.
