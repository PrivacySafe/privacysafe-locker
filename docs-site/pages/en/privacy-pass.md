<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Anonymous upload authorization
description: How Locker authorizes uploads without your access credentials ever accompanying your encrypted files.

Where creating Lockers requires access, Locker uses anonymous upload authorization. Your access credentials never accompany your encrypted files: one service checks your access, and a separate service stores your Lockers.

## How it works

- **Getting a token:** Your device proves your access to the authorization service, which checks your allowance, charges it and signs a token for one upload. The signature is blind: the authorization service never sees the token it signed.
- **Uploading:** Your device uploads the encrypted Locker with that token. The storage service checks the token and accepts it once. Your access code, session and other access details never reach it.
- **Looking alike:** Everyone gets tokens in the same few size classes, signed with the same keys, which change every five minutes. A token doesn't say whose it is.
- **Nothing that links them:** Locker keeps no record of which token went to whom or which upload used it. Spent tokens are remembered only in memory until their five minutes end.

## What it protects, and what it doesn't

- **It protects which access an upload came from.** The service that stores your Lockers can't tell, and nothing it keeps links your access to your files.
- **It doesn't hide your network address or timing.** Servers still see connections. Someone who watches the service or your network may match an upload with a token issued just before it. Use Tor to hide your address.
- **Tokens already issued can't be canceled one by one.** Ending access stops new tokens at once. Tokens already issued expire within five minutes. Lockers you've shared are unaffected.
- **It authorizes uploads; it doesn't encrypt your files.** File encryption is separate and uses keys made on your device. The token signatures use 4096-bit RSA, which a large quantum computer could break. That could only let someone upload more than their allowance, never read your files. See [Quantum resistance](quantum.html).

## When it's used

Wherever creating Lockers requires access, every upload uses it. There is no fallback that sends your access with an upload: if Locker can't get a token, the upload stops. Servers that don't require access have nothing to authorize.

## Technical details

Locker implements anonymous upload authorization with the IETF Privacy Pass standards (RFC 9576, RFC 9577 and RFC 9578, with blind RSA signatures from RFC 9474), using 4096-bit keys and an implementation bundled with Locker. Because of the larger keys, its tokens don't work with other Privacy Pass software. See also [What the server keeps](what-the-server-keeps.html).
