<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# What you have to trust

Locker encrypts files in your browser, and the key stays in the part of the link after `#`, which browsers never send to a server. That protects your files from the server's storage, its backups and anyone who copies them.

It does **not** protect you from the server's code. The website's JavaScript is downloaded from the server each time you open it, and that code does the encrypting. A server that was hijacked, or forced by someone, could send altered code to one visitor that leaks their key, and nobody else would notice. This is true of every encryption tool that runs as an ordinary website.

## How to reduce that trust

- **Use the PrivacySafe Locker browser extension.** Its code is installed once from the extension store and doesn't change when the website changes, so the server can't swap it out on a single visit.
- **Run your own Locker.** Then the server is yours.
- **Check the code.** Locker is free software (AGPL-3.0-or-later); the source is public, so anyone can compare it with what a server actually sends. Each release comes with SHA-256 checksums of its packages, and the packages build reproducibly.
- **Use the onion service** where available, which removes the certificate authorities and network providers from the path.

## What Locker does about it

The site sends a strict Content Security Policy: it runs only its own scripts, loads nothing from other sites, and has no inline code. That stops many injection attacks, but it can't stop the server itself from changing its own scripts.
