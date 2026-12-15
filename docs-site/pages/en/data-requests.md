<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Data requests
description: What a Locker operator can say about data requests, and which other records to check.

This is a technical fact sheet, not legal advice. Check all records you control before responding to a request. Never delete anything you are legally required to keep.

## A statement you can adapt

Check this statement against your deployment before using it. It describes the application's records. Your web server, host, backups and shop may hold other records.

> PrivacySafe Locker encrypts file contents in the sender's browser. In a standard sharing link, the decryption secret follows `#`. Browsers don't send that part in web requests. Other modes require a separate key or passphrase. The server never receives those secrets and can't decrypt stored files. Locker has no accounts. It doesn't collect or store names, email addresses, phone numbers, usernames, passwords or payment details. Where access is required to create Lockers, a one-time invitation sets it up. Access Words or Emojis open it. We keep only a random identifier, plan, sealed verification material and upload balance. Access does not expire, and ended access is deleted completely. The application keeps no record linking a stored file to the access that created it. It stores no IP addresses or upload histories. Encrypted files are deleted automatically when they expire.

## What may exist

- Encrypted Lockers that haven't expired yet, with size, expiry and remaining opens.
- Per-access records (see [Privacy](privacy.html)), unredeemed invitation hashes.
- Where the WordPress plugin is used: keyed fingerprints of management references, deleted with each access; the plugin's requests are never stored (see [What the server keeps](what-the-server-keeps.html)).

## Look elsewhere too

Also check web server and proxy logs (disabled in the supplied templates), hosting records, backups, shell history and your correspondence. For example, you may have a record of how you shared an invitation. A website that provisions access, such as one using the WordPress plugin, keeps its own records of who has current access. Locker holds none of those records.
