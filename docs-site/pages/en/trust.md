<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: What you have to trust
description: What encryption protects, why web apps require trust and how to reduce that trust.

## What encryption protects

Locker encrypts files on your device before uploading. Standard links carry the key after `#`, which browsers don't send in web requests. Other modes need a separate key or passphrase. Someone who copies stored encrypted data still can't read it without the required secret.

## The one thing you still trust

Encryption can't protect you from the code that performs it. Your browser downloads website code from the server each time you open Locker. A compromised or coerced server could send changed code to a single visitor that exposes their key without anyone else noticing. This applies to all encryption tools that run as ordinary websites, not just Locker.

## How to reduce that trust

- **Use the browser extension.** Installed code doesn't change when the website changes. A server can't swap it out for a single visit. See [Browser extension](extension.html).
- **Run your own Locker.** You control the server. See [Self-hosting](self-hosting.html).
- **Check the code.** Locker is 100% Free/Libre and Open Source Software (FLOSS), under the GNU AGPL v3 or later. Anyone can compare the public source with the code a server delivers. Each release comes with SHA-256 checksums of its packages.
- **Use the onion address** where available. It avoids public DNS lookups and certificate authorities for that address. Your network provider carries encrypted traffic but can't see which Locker server you're using.

## What Locker does about it

A strict security policy protects every page. It runs only Locker's own scripts, loads nothing from other sites and has no inline code. This prevents many code-injection attacks, but not a server deliberately changing its own scripts. See [The threat model](threat-model.html).
