<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Self-hosting
description: Install and run your own Locker with nginx or Apache, with or without Tor.

PrivacySafe Locker is 100% Free/Libre and Open Source Software (FLOSS), under the GNU AGPL v3 or later. Run your own server.

## Requirements

You need a fresh server running Ubuntu 24.04 or 26.04 LTS, Debian 13 or Debian unstable, or Trisquel 12. Set DNS records for your domain and its `www.` alias. Open ports 80 and 443 and ensure SSH access. Docker is supported too.

## Install

```bash
sudo ./install.sh
```

Enter your main domain (for example `privacysafe.example`). Choose whether to serve the `www.` alias, which redirects to the main domain. Enter an email address for certificate notices. The installer checks the server before making any changes and stops if a check fails. It installs and verifies everything, then shows the onion address. See `deploy/FRESH_OS_INSTALL.md` in the source for unattended installation and other options. Guided setup takes nine short steps: deployment, service plans, website address and web server, HTTPS, Tor, public contact information, abuse protection, security updates, and a review of every change before anything is installed. Short links are on by default. In step 3 you can give a short domain of your own for even shorter links; it only redirects to your Locker, and onion visitors always get onion links. Market prices are optional and set in advanced settings. At the end it checks that everything works, not only that it runs.

New installations are a free **TEST** deployment, open to everyone: 25 MB per Locker, kept up to 3 days. Choose **PRODUCTION** (`--production`) for access by invitation, tiers and anonymous upload authorization.

## What it sets up

- **Locker** runs as a service account. It stores encrypted Lockers in a randomly named private folder inside the data directory (default `/var/lib/privacysafe-locker`; use `--data-dir` to change it and `--prefix` for the application location). The installer creates the folder once. It is never renamed.
- **nginx or Apache**, hardened with TLS 1.3 only, HSTS, strict security headers and **access logs off**. Unknown hostnames and the bare IP address are refused.
- **A Tor onion site** for the whole of Locker, advertised to Tor Browser.
- **Certificates** from Let's Encrypt, renewed automatically.
- **Updates**: The installer updates every package first. nginx and tor come from their own projects. Security updates install automatically, including updates to Node.js.
- **Cleanup** of expired Lockers.
- **Abuse protection**: short, automatic blocks of sources that flood the site (in memory only, never logged) and blocks you set yourself. See `docs/ABUSE_PROTECTION.md` in the source.

## Configuration

Set retention, file sizes, rate limits, short links, access, plans and the WordPress connection in `server.conf`. This file also sets the help guides' address and linked sites' onion addresses for Tor visitors. See `docs/CONFIGURATION.md` in the source.

Manage the server over SSH with `privacysafe-locker-admin`. See [Administration](administration.html).

## Get the source

Get the source code at [github.com/PrivacySafe/privacysafe-locker](https://github.com/PrivacySafe/privacysafe-locker), licensed under the GNU AGPL v3 or later.

## Nearby (experimental)

Nearby is in beta and enabled by default. To disable it, set `"nearby": {"enabled": false}` in the server configuration and restart the server. Individuals can also switch it off in Local Transfer. Onion services never offer Nearby.
