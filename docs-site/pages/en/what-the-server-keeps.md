<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: What the server keeps
description: See which records Locker keeps, how long it keeps them and what it never logs.

Locker's first rule is simple: **information that is never collected can't be lost, stolen or handed over.** Rather than anonymizing or encrypting unnecessary records about you, Locker avoids creating them. Your files are encrypted on your device. The server keeps only what it needs to deliver and delete them.

## Never received, or never kept

The server never receives plain file names, file contents, file keys or passphrases. They are encrypted or kept after `#` in the link, which browsers don't send to the server. Locker asks for no names, email addresses or phone numbers. It has no accounts or profiles and keeps no upload or download history. It stores no IP addresses or browser details. It keeps no record linking access codes to the Lockers they created.

## Kept, and for how long

- **The encrypted Locker**, until expiry (14 days at most) or the last allowed open. Locker then deletes it. Padding hides the exact original size.
- **Its expiry and open count**, deleted with the Locker.
- **An anti-reuse marker** for each identifier, until the upload day ends.
- **Rate counters**, kept only in memory as keyed fingerprints that change hourly. Never written to disk.
- **Access records**, only where access is required: a random identifier, the tier, the current upload allowance (not a history of uploads) and sealed check data for your Access Words or Emojis. Deleted when access ends. Nothing in them names you or links to your Lockers.
- **Provisioning records** (for access created through the WordPress plugin): a keyed fingerprint of the access management reference, deleted when access ends. Requests are accepted only for a few minutes and never written to disk.
- **Revocation and recovery fingerprints:** keyed, one-way fingerprints that can't be converted back into your codes. Deleted when access ends.

## No request logs

The server logs no request addresses, identifiers, tokens or browser details. The supplied nginx configurations disable access logs, proxy caching and proxy buffering. The service unit discards server output and disables core dumps and swap for the service. Administrative commands only change current state. They keep no history.

## What is outside Locker

The server sees connections while processing requests. Your network, hosting provider, backups, snapshots, DNS and network observers are outside Locker. Tor or a trustworthy VPN can reduce network exposure. File creation and change times may remain on the server's disk.

For a detailed list of records and connections, see the [data inventory](https://github.com/PrivacySafe/privacysafe-locker/blob/main/docs/DATA_INVENTORY.md) and [network connection inventory](https://github.com/PrivacySafe/privacysafe-locker/blob/main/docs/NETWORK_INVENTORY.md).
