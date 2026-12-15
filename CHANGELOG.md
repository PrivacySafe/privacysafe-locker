<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Changelog

## 0.3.1 (December 2026): first public release

PrivacySafe Locker shares files, memos and contact cards that expire. Share without worry.

### Sharing
- Files, memos (plain or formatted), photos, video and voice recordings, and contact cards, encrypted on the device before upload (AES-256-GCM, PLK3 format, with mandatory size padding). The key travels after `#` in the link and never reaches the server; optional passphrases, keyless links protected by a strong generated passphrase, and separate-key links.
- Short links on by default: one compact link to share, with the secret only after `#`; the server keeps only an expiring lookup record, never a link or a key, and no third-party shortener, analytics or redirect is involved.
- An optional short-link domain of your own (installer step 3, or `--short-domain`), with its `www` name: shared links become shorter, the domain only redirects to the Locker (the secret after `#` never reaches any server), and onion visitors always keep onion links.
- Lockers expire (24 hours by default, up to the plan's longest expiry: 3 days on Free, 7 on Starter, 14 on Plus, 21 on Max and 30 on Pro, as recommended) or after a set number of opens, including View once, and are then deleted. Recipients are asked for a passphrase before anything downloads.
- Large files up to 1920 MiB, encrypted, sent and received record by record with bounded memory; desktop Chromium browsers can save straight to a file.
- Photo details such as location are removed on the device before sharing; a photo editor blurs, draws, adds text and crops.
- Secrets: passwords, passphrases, word keys, verification codes, recovery phrases and checksums made on the device. Hide or reveal (beta): an encrypted message hidden in a photo or in text.
- Local Transfer: camera codes with no network at all, and Nearby (beta) for direct device-to-device transfers with no signaling server.

### Contact cards with Crypto & Payments
- Contact cards with phone, email, messaging and social profiles, including PrivacySafe and PSF Social with their logos and Nostr (an `npub` public key or a NIP-05 name; private keys are refused).
- Up to 12 payment methods per card across 21 kinds (Bitcoin, Lightning, Ethereum, Solana and Solana tokens, Monero, Zcash and more), each address checked on the device with its network's checksum ("format checked; ownership not verified").
- Payment links and QR codes built on the device; amounts in the coin or a currency, converted on the device and fixed only after confirmation, with the full payment warning beside every way to pay.
- Public market prices from CoinGecko, fetched privately by a separate service in fixed scheduled batches and shared by every page the same way whatever anyone does; devices never contact CoinGecko. Payment details are left out of saved contacts unless chosen.

### Access and privacy
- Creating Lockers can require access; opening never does. No conventional user accounts, usernames, passwords or emails: one-time invitations, Access Words or Emojis, an optional recovery phrase, and a revocation code that ends access at once without affecting shared Lockers. Access is disposable and has no time limit.
- Anonymous upload authorization: access credentials never accompany encrypted uploads. A separate authorization service issues anonymous upload tokens; the storage service accepts them without learning which access an upload came from. Nothing stored links access to files.
- No stored access-to-file associations, no individual sharing histories, no administrative logs, no trackers or analytics, no third-party scripts, fonts or images.
- Quantum-resistant protection of stored content: each Locker's AES-256 key never depends on public-key cryptography. HTTPS is TLS 1.3 only, with post-quantum hybrid key exchange where the server's OpenSSL supports it.
- Your plan and usage: a compact line on the home screen ("Free · 4 of 6 uploads remaining", "Pro · Unlimited uploads") opens **Your plan** with what's left (two progress bars; none for an unlimited upload count), the largest upload, the longest expiry and how the allowance refills; the limits that apply appear beside file selection, the expiry choice and the Lock button, with amber and stronger warnings as an allowance runs low, and the browser extension shows the same limits. Only aggregate amounts are shown: no upload history, timeline or list of Lockers. On a free server the count is an estimate in that browser session; with access, the service's exact count for the person's own session.
- **About Locker** (`/about/`): one public page with the demonstration videos (played from this server, no autoplay, captions, transcripts and downloads), the plan comparison and the FAQ, all made from the server's configuration, and, on PrivacySafe's own service, the PrivacySafe team, ecosystem and newsletter. The home screen links to it (About Locker, and Plans & FAQ for the plan comparison) without losing work in progress; no analytics and no requests to other sites; indexable by search engines, still refused to AI agents.
- Screen security: content is hidden when the page is in the background, and keys and QR codes start hidden.

### Apps and integrations
- Browser extension 0.2.0 for Firefox and Chromium browsers, with its own bundled encryption code, for creating, sharing and opening Lockers (see its changelog).
- WordPress plugin 0.3.1 for selling access and sending invitations (see its changelog).

### Running a server
- One-command install on a fresh Ubuntu 24.04 or 26.04 LTS, Debian 13 or Trisquel 12 server (`sudo ./install.sh`): hardened nginx or Apache, Let's Encrypt certificates, a Tor onion site, the official Node.js 26 runtime (signature-checked), separate authorization, storage and market-data services under their own users, and automatic security updates. `deploy/upgrade-native.sh` upgrades an installation and rolls back by itself if the new version doesn't answer.
- Guided setup: nine short steps (deployment, service plans, website address and web server, HTTPS, Tor, public contact information, abuse protection, security updates, and a review of every change), a preflight check before anything changes, and a verification at the end that everything works, not only that it runs; the completion screen says the service is ready only when every required check passed. Storage ceilings, short links, market prices (CoinGecko, another configured provider, or disabled) and the firewall scope are in advanced settings. Every choice also has an option for unattended installs, and `--plan` previews it all.
- TEST (the default: free and open to everyone, 25 MB, up to 3 days) and PRODUCTION (access-controlled) deployments, with the same encryption and privacy protections. A TEST deployment can offer an optional invitation to the operator's own mailing-list page (Notify me or Continue for free); Locker never collects email addresses.
- Service plans: Free, Starter, Plus, Max and Pro with PrivacySafe's recommended allowances (6, 24, 64, 128 and unlimited uploads; 150 MiB, 1, 4, 10 and 50 GiB per 24 hours; 25 MiB or 100 MiB uploads; 24-hour default and 3, 7, 14, 21 and 30-day longest expiry; 1, 1, 2, 3 and 4 uploads at once). Every name and value, availability (available, coming soon, disabled) and the free-service protection are configurable in the guided and advanced installer and afterward with `sudo privacysafe-locker-admin configure`, which validates with the server's own rules, applies atomically and rolls back by itself if the service doesn't come back with the new plans. Changing a plan never shortens an existing Locker.
- Free-service protection: past 12 uploads or 300 MiB from one network address in 24 hours, new uploads from it pause for 24 hours (never extended, never permanent; reading still works), counted in memory under keys erased within 48 hours; onion visitors are never counted. Storage thresholds pause new uploads at 85% of the disk and `privacysafe-locker-admin doctor` warns from 70%.
- Abuse protection that keeps no visitor history: automatic blocks only on verified abuse, temporary and in memory, forgotten when they end; administrator IP, network and ASN blocks that hold even if the protection service stops, with timed blocks ending on time in the kernel and in nginx even then; service-wide limits against distributed floods, including one shared nginx edge budget that answers 503 and never blocks a visitor. The service that decides has no privileges; one small helper holds the single firewall privilege.
- Administration over SSH with `privacysafe-locker-admin` (invitations, tiers, allowances, revocation, health and privacy checks, abuse protection); no personal data is kept for it.
- Interface and documentation in 17 languages, including right to left, designed for accessibility with keyboard navigation, screen reader support, and light and dark themes.

PrivacySafe Locker is 100% Free/Libre and Open Source Software (FLOSS), licensed under the GNU AGPL v3 or later. Based on Up1 by Andre Drapeau and Keith Morrow (MIT; see LICENSE-Up1.txt).
