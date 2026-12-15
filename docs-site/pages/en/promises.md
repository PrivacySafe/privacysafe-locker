<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Our security and privacy promises
menu: Our promises
description: Read our security and privacy promises, how we test them and where protection ends.

Each promise explains how we keep and test it. You can inspect the public source code yourself.

## What we promise

### 1. We can't read what you share

Locker encrypts content on your device before upload. **Kept by:** The key stays after `#` in the link or in a separate key or passphrase. It never reaches the server. **Tested by:** We encrypt with the real website and extension code and check that the server's copy contains none of the original.

### 2. Your access never opens files

Invitations, access codes, Access Words or Emojis and plans only let you create Lockers. **Kept by:** Every Locker has a fresh key, unrelated to your access code. **Tested by:** We try a stolen provisioning token, Access Words, an invitation, a revocation code, a public Locker address and another Locker's key. None opens the Locker.

### 3. No conventional accounts or personal profiles

No conventional account: no name, email, phone number, username or password. Your access is an opaque record of your allowance. **Kept by:** One-time invitations and Access Words or Emojis. Billing stays outside Locker. **Tested by:** We check access records for identifying information.

### 4. Anonymous uploads, no stored link between access and files

**Kept by:** Wherever creating Lockers requires access, two separate services do the work. The authorization service checks your access and signs a blinded upload token; it never sees the token, your files or your Lockers. The storage service accepts that anonymous token and never receives your access code, so it can't tell which access an upload came from. The allowance counts usage, not which Lockers you create. **Tested by:** We check that uploads carry only the token, and search access records for every Locker identifier after uploads. None is stored there.

### 5. We keep as little as we can, for as short as we can

Locker deletes expired Lockers and ended access immediately. Operator backups are outside the app. It intentionally keeps no IP addresses, browser details, view histories or administrative logs. Rate limits use temporary in-memory identifiers. Filesystem timestamps may remain, and hosting and proxy logs need separate review. **Tested by:** We check all server output during uploads, downloads and failures for addresses, identifiers and browser strings.

### 6. No third-party tracking or analytics

No analytics, trackers, outside scripts, fonts or images. No referrers sent. **Tested by:** We load every screen and check for outside requests, cookies and leftover storage.

### 7. Locker minimizes browser-side retention

Locker stores no file keys, passphrases or contents. The extension briefly keeps completed sharing links in session storage. Your device keeps a delete-only key (which can't open the Locker) and your settings. Browsers and operating systems may keep their own data. **Tested by:** We search every browser store on both devices for the key, passphrase and contents.

### 8. Secrets start hidden from people nearby

Keys, QR codes and passphrases start hidden. Locker hides them again when you switch apps.

### 9. It's free software you can check

Locker is 100% Free/Libre and Open Source Software (FLOSS), including its tests. It's licensed under the GNU AGPL v3 or later. Anyone can read, run and verify it.

### 10. Nearby does not need a signaling service

Nearby (beta) uses camera codes to pair devices, then sends files directly. It needs no signaling, STUN or TURN server. Devices and networks can still see connection details. Nearby isn't a Tor or I2P transport.

## What no service can promise

- **The code you're sent.** A server controls the JavaScript it delivers and could change it. The [browser extension](extension.html) runs installed code. Public source shows what the server should deliver.
- **Sizes and times.** The server sees encrypted sizes, expiry and request times. Size can hint at content length.
- **Your devices.** Malware or compromised browsers can see what you see.
- **Records outside Locker.** Your network, host and the website you bought from may keep their own records.
- **Network anonymity.** Anonymous upload tokens hide which access an upload came from, not where you connect from. Someone watching the service or your network may match requests by timing. Use Tor to hide your address.

See [The threat model](threat-model.html).
