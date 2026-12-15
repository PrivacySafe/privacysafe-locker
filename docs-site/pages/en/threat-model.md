<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: The threat model
description: Who Locker protects you from, what they can see and where protection ends.

Understand who Locker protects you from and the limits of that protection.

## Someone watching the network

This includes your internet provider, Wi-Fi operator or anyone watching the network. **They can see** that you use a Locker server and roughly how much data travels. **They can't see** what you share, thanks to HTTPS and encryption on your device. The link key never reaches the server. Tor can hide the destination from local observers.

## The server operator, or someone who breaks into the server

**They can see** encrypted Lockers, exact encrypted sizes, expiry times and open counts. While handling requests, they can also see IP addresses and times. No disk record links access codes to Lockers. They can delete Lockers or refuse service, but can't decrypt content without keys. **The limit:** The operator controls the JavaScript delivered to your browser and could change it on a later visit. The installed extension and public source help reduce this risk. No web app removes it entirely.

## Nearby transfers

Devices pair through QR codes instead of a server. After pairing, the other device may see your network address, file names and sizes. Networks can see timing and volume. Keep pairing codes private. A VPN may not hide every address. Nearby is not a Tor or I2P transport. Use Tor or camera codes if this matters to you.

## The hosting provider

The host can see what the server operator sees, plus any network records it keeps. Locker disables access logs in its web server settings. Check your hosting provider's settings separately.

## The website that provisions access

The website that provisions access, such as the Ivy Cyber shop or a site using the WordPress plugin, can create invitations. It can check, change the tier of or end only the access it created. It keeps its own records. **It can't** upload, open, list or delete Lockers, or see links or keys. See [WordPress plugin](wordpress-plugin.html).

## Someone who learns your access

Someone with your access code and Access Words or Emojis could use your allowance to create Lockers. **They can't** open any Locker using that access. End access with your revocation code, use your recovery phrase to choose new Access Words or Emojis, or contact support with your access code.

## Someone with a Locker's link

**With a standard link, they can** open that Locker because the link contains the key. Other modes require a passphrase or separate key too. Share links only with the recipient. Consider an open limit or View once. **They can't** use the link to open any other Locker.

## Someone with a passphrase-only link

**They can** download encrypted data and guess the passphrase offline. scrypt makes each guess costly. Eight or more generated words (88 bits for eight words) make guessing impractical. Four words alone do not.

## Someone next to you

**They might** see your screen. Locker hides keys, QR codes and passphrases until you reveal them, and hides them again when you switch apps. For Nearby, compare all eight emojis in person on both screens. A match doesn't establish the other person's identity.

## Someone with your device

Locker stores no contents or file keys. Browsers and operating systems may keep their own data. Your device keeps a delete-only key for Lockers it made, plus your access code if you chose to remember it.

## Someone who uploads something harmful

The server can't read Locker contents. Files that can run code are download-only and display a warning. Anyone can report a Locker on the operator's abuse page using its code. The code can't open the Locker.

## Outside the model

Protection does not cover malware, compromised browsers, system data retention or privileged screen capture. Recipients may save what you send. That's part of sharing.
