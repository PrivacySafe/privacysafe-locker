<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Privacy
description: See what the server retains, what your browser keeps and how Locker helps protect your screen.

Locker is **ethereal**: every Locker expires and is deleted. It's also **zero knowledge**: the server holds encrypted data without the keys to read it.

## What the server holds

- **Encrypted Lockers** until expiry, under random identifiers. The server keeps their size, expiry and remaining opens. Identifiers include the upload day. Deleted Lockers leave an empty marker until that day's cleanup.
- **Per access code** (where required): a random identifier, plan, sealed Access Words or Emojis, upload balance and keyed one-way fingerprints of any recovery phrase and revocation code. No expiration date, no history and no record linking access to any Locker. Ended access is deleted completely.
- **In memory only:** temporary per-address rate counters using fingerprints that change hourly.
- **Short links** (on by default): a mapping from a short code to a Locker's identifier, never its key.

Some filesystem timestamps may remain.

## What it never holds

The application doesn't retain names, payment details, IP addresses, browser details, upload or download histories, or mappings between access codes and Lockers. The supported app never sends file names, contents or keys. The server sees request details while handling connections. You still need to trust your host's recordkeeping and the code the server delivers. To protect the service, a source that floods it may be blocked for a while: that record stays in memory only, ends within 24 hours, and is never kept as a log. Administrators can also block addresses, networks and network operators (ASNs) themselves.

## What your browser keeps

Your browser keeps a delete-only key for Lockers made on this device. It can't open them. It also keeps language and settings, plus your access code if you choose to remember it. Your session lasts for the tab. Locker stores no contents, file keys or passphrases. The extension briefly keeps finished links in session storage. Browsers and operating systems may retain their own data.

## People nearby

Locker hides keys, QR codes and passphrases until you select **Show**. It hides them again when you switch apps. Copy without revealing them. **{{ui:ssLabel}}** hides everything when you switch apps. See [AI assistants and screen capture](ai-assistants.html).

## Outside the application

Your network, host, proxies and backups are outside Locker. The supplied nginx settings disable access logs and proxy caching. Tor or a VPN can reduce network exposure, but not eliminate traffic analysis. Nearby isn't a Tor or I2P transport. The Ivy Cyber shop keeps its own billing records. For your privacy, access and billing are managed separately. Revoking access doesn’t cancel billing. Contact support to cancel billing or request replacement access. Locker never tells support or billing that access ended. See [Data requests](data-requests.html).
