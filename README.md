<!--
SPDX-FileCopyrightText: 2024-2026 Ivy Cyber LLC

SPDX-License-Identifier: AGPL-3.0-or-later
-->
<div align="center">

  <a href="https://privacysafe.locker">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="branding/privacysafe-locker-logo-on-dark.svg" />
      <img src="branding/privacysafe-locker-logo-on-light.svg" width="420" alt="PrivacySafe Locker" />
    </picture>
  </a>
  
  # PrivacySafe Locker: Private Files &amp; Memos
</div>

**Documentation:** <https://privacysafe.app/docs/locker/> (built from `docs-site/`).

**Privacy and Security:** the overview and FAQ is `privacy-and-security.html` in the documentation ([source](docs-site/pages/en/privacy-and-security.md)).

PrivacySafe Locker shares files and memos that expire. Everything is encrypted in your browser (AES-256-GCM) before upload, and the server never receives a key. It keeps as little as it can: encrypted data under random identifiers, sizes, expiry and open limits, and nothing linking files to whoever uploaded them. See [docs/PRIVACY.md](docs/PRIVACY.md).

## Features

- **Expiring files and memos:** 24 hours by default, up to the plan's longest expiry (recommended: Free 3 days, Starter 7, Plus 14, Max 21, Pro 30), or after a set number of opens.
- **Zero-knowledge, end-to-end encrypted sharing:** only someone with the link (and any passphrase) can open a Locker; the server never has a key.
- **Quantum-resistant stored content:** each Locker is encrypted with its own AES-256 key, which never depends on public-key cryptography.
- **Anonymous uploads:** where creating Lockers requires access, your access credentials never accompany your encrypted files. One service authorizes uploads with anonymous upload tokens; a separate service stores the encrypted Lockers and can't tell which access an upload came from. Nothing stored links access to files. (Your network address is a separate matter: use Tor to hide it.)
- **Your data is yours:** the people running the server can't open it.
- **Recover your own access:** a 24-word recovery phrase, shown once and never stored.
- **Secrets:** passwords, passphrases, word keys, verification codes and checksums, made on your device.
- **Hide or reveal (optional):** hide an encrypted message in a photo or text.
- **Local Transfer:** camera codes with no network, or Nearby (beta) device to device.
- **Contact cards with Crypto & Payments:** encrypted payment details, QR codes and conversions calculated on your device; public prices come from CoinGecko in shared scheduled batches, never from your device.
- **No trackers or analytics**, and 100% Free/Libre and Open Source Software (FLOSS).
- **Designed for accessibility:** keyboard navigation, screen reader support, light and dark themes, and 17 languages including right-to-left.

Creating Lockers can require an access code (a one-time invitation, then four Access Words or Emojis). Opening a Locker never does. No conventional accounts, emails or passwords, and access is disposable: ending it never affects Lockers already shared. See [docs/ACCESS.md](docs/ACCESS.md).

## Try it

[privacysafe.locker](https://privacysafe.locker), or over Tor: `ohcaaq74kscfpdamfkvafdz24gmyo27debz64vjltvx34pze6meb5rqd.onion`. Check the policies of any public server yourself.

## Self-hosting

On a fresh Ubuntu 24.04 or 26.04 LTS server: `sudo ./install.sh` (a guided installation in nine short steps, then a check that everything works). New installations are a free **TEST** deployment, open to everyone (the Free plan: 6 uploads and 150 MB per 24 hours, 25 MB uploads, up to 3 days); `--production` installs the access-controlled deployment (invitations, plans, anonymous upload authorization, 100 MB uploads, up to 7, 14, 21 or 30 days by plan). Every plan value is configurable in the installer and afterward with `sudo privacysafe-locker-admin configure` ([docs/UPLOAD_ALLOWANCE.md](docs/UPLOAD_ALLOWANCE.md)). Both include abuse protection: temporary, automatic blocks of flooding sources (memory only, never logged) and administrator IP, network and ASN blocks ([docs/ABUSE_PROTECTION.md](docs/ABUSE_PROTECTION.md)). Other systems, or every setting by hand: `python3 install.py`, then `deploy/bootstrap-host.py`. See [deploy/FRESH_OS_INSTALL.md](deploy/FRESH_OS_INSTALL.md).

```bash
git clone https://github.com/PrivacySafe/privacysafe-locker/
cd privacysafe-locker
cp server/server.conf.example server/server.conf
# Set delete_key and access.secret (openssl rand -hex 32), and data folders outside any web root.
cd server && npm ci --omit=dev --ignore-scripts && node server.js
```

Administration is over SSH only (`privacysafe-locker-admin`): invitations, access codes, plans, abuse blocks, cleanup and audits. See [docs/SSH_ADMINISTRATION.md](docs/SSH_ADMINISTRATION.md) and [docs/CONFIGURATION.md](docs/CONFIGURATION.md). Sizes are binary and shown as MB (default 100 MB): [docs/SIZE_LIMITS.md](docs/SIZE_LIMITS.md). Denial-of-service defenses: [docs/DDOS_AND_PRIVACY.md](docs/DDOS_AND_PRIVACY.md). No third-party services: [docs/NO_THIRD_PARTY_SERVICES.md](docs/NO_THIRD_PARTY_SERVICES.md).

The optional browser extension is a separate repository, `privacysafe-locker-extension`; the website works fully without it. Locker uses its own PLK3 format, so Up1 clients (upclient, ShareX) can't upload to it.

## Security

The cryptography is specified in [docs/CRYPTOGRAPHY.md](docs/CRYPTOGRAPHY.md), with an independent cross-check in the tests. What the release checks cover: [docs/RELEASE_CHECKS.md](docs/RELEASE_CHECKS.md). Report vulnerabilities as described in [SECURITY.md](SECURITY.md).

## Contributing

Fork, remix and send pull requests. Never send anyone's sensitive information by message or email. Report abuse at <https://ivycyber.com/abuse>.

## Contributing and policies

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), [CONTRIBUTOR_GUIDELINES.md](CONTRIBUTOR_GUIDELINES.md), [AI_POLICY.md](AI_POLICY.md) and [VALUES.md](VALUES.md). Report sensitive security issues using the instructions in [SECURITY.md](SECURITY.md) rather than a public issue. Provenance: [CONTRIBUTORS.md](CONTRIBUTORS.md). File headers: [SPDX-HEADERS.md](SPDX-HEADERS.md).

PrivacySafe® is a registered trademark. Free software licenses do not grant trademark rights; see [TRADEMARKS.md](TRADEMARKS.md).

[PrivacySafe](https://privacysafe.app) · [GitHub](https://github.com/PrivacySafe) · [Contact](mailto:hello@privacysafe.net)

## License

© 2024-2026 [Ivy Cyber LLC](https://ivycyber.com). Free software under the [GNU AGPL, version 3 or later](LICENSE): if you run a modified version on a server, offer its source to your users.

Based on [Up1](https://github.com/Upload/Up1) by Andre Drapeau and Keith Morrow (MIT; see `LICENSE-Up1.txt`). Third-party components keep their own licenses: see `NOTICE`, `THIRD_PARTY_SOFTWARE.md` and the in-app [JavaScript license information](client/weblabels.html). Every file carries its license (`reuse lint`). PrivacySafe® is a registered trademark (`TRADEMARKS.md`).
