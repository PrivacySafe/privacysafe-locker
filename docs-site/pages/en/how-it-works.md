<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: How Locker works
description: See how Locker encrypts, delivers and deletes your content, and what each part of the service can see.

| Part | Where | Does | Never sees |
|---|---|---|---|
| **Your browser** (or the extension) | Your device | Makes the key, encrypts, decrypts, strips photo details | Nothing leaves it unencrypted |
| **The authorization service** (when access is required) | The service | Checks access codes and the allowance, signs blinded upload tokens | Your Lockers, keys, contents, the tokens it signed |
| **The storage service** | The service | Accepts uploads with an anonymous token, stores encrypted Lockers, counts opens, deletes them | Your access code, keys, passphrases, file names, contents |
| **The market-data service** (optional) | The service | Fetches the same public prices for everyone on a fixed schedule | Anything about you or your payments |
| **The recipient** | Their device | Opens the link and decrypts | Anything you didn't send |

## The life of a Locker

### 1. You choose what to share

Choose a file, photo, memo, recording or contact card. Locker removes supported hidden photo details, such as location, on your device first. If removal fails, it asks before sending the original.

### 2. Your device makes a key

Locker creates a new random **256-bit secret** for each Locker. It contains nothing about you or your access code.

### 3. Your device encrypts

The secret produces a **public identifier** (the Locker's server-side name) and a **file key**. Locker pads the file to hide its exact size and encrypts it with AES-256-GCM, including its name and type. See [How the encryption works](encryption.html).

### 4. Only encrypted data is uploaded

Locker uploads only the identifier, encrypted data and settings for expiry, opens and short links. The server rejects uploads containing a key, passphrase or file name. Where access is required, your device first gets an anonymous upload token from the authorization service and uploads with it instead of your access code.

### 5. You share the link

In a standard link, the key follows `#`. Browsers don't send that part to the server. Passphrase-only and separate-key Lockers also require the other secret.

### 6. They open it

The recipient's browser downloads the encrypted data, checks it and decrypts it on their device.

### 7. It's deleted

Locker deletes the data at expiry or after the last allowed open. No recycle bin or in-app backup.

## What a server operator can do

The operator can see encrypted Lockers, their rounded sizes and expiry times, and can delete them. They can't read the contents or find a stored record of who created them or which access code was used. See [Our promises](promises.html) and [The threat model](threat-model.html).
