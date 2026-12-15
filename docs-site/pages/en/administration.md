<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Administration
description: Manage invitations, access, plans, limits and cleanup with the admin tool over SSH.

There is no web admin interface. Connect over SSH and run the admin tool as the service account:

```bash
privacysafe-locker-admin COMMAND [options]
```

Access commands communicate with the running server. They prompt for the access code instead of accepting it on the command line. The `revoke` command asks for confirmation. Deletion commands preview changes until you add `--execute`. Use `--offline` only when the server is stopped. Commands change current state without logging or keeping a history.

## Invitations and access

| Command | What it does |
|---|---|
| `invite --tier Plus [--invite-ttl 7]` | Creates a one-time invitation. Shown once; only its hash is kept. The resulting access does not expire. |
| `invite-cancel` | Cancel an unused invitation |
| `access-status` | Whether it exists and its plan |
| `tier-set --tier T` | Change the plan without resetting usage |
| `revoke` | Permanently end access and delete its records. Type REVOKE to confirm after verifying the purchase. |
| `maintenance` | Tidy expired invitations and interrupted operations |

## Limits

| Command | What it does |
|---|---|
| `limits-policy` | Show the four plans and the server's limits |
| `limits-show` | Limits in force and what's left |
| `limits-set --uploads N --bytes N --max-file N` | Custom limits for one access |
| `limits-clear` | Back to the plan's limits |
| `allowance-reset` | Full allowance back now |

## Lockers and reports

Locker removes expired items automatically. Use the tool to remove Lockers older than a specified number of days. You can also take down a reported Locker (`disable` with its code). The tool can't identify who created it because that information isn't stored.

## The WordPress plugin

Use `provision-token` to create the token for the [WordPress plugin](wordpress-plugin.html). Locker displays it once. Requests are accepted only for a few minutes and aren't stored.

## Market prices for Crypto & Payments

Contact card currency conversions use public prices. The installer sets up a separate price service. It's disabled by default. To enable it:

1. Store your CoinGecko API key in `/etc/privacysafe-locker/coingecko.key` with root-only read access. Use `sudo install -m 0400 /dev/null` to create that file, then `sudoedit` to edit it. This keeps the key out of your shell history.
2. Run this once: `sudo /opt/privacysafe-locker-runtime/node/bin/node /opt/privacysafe-locker/tools/market-data/verify-live.mjs /etc/privacysafe-locker/coingecko.key`. It checks your plan, credits and public CIA and AUDD token information.
3. Set `MD_TRANSPORT=subscription` in `/etc/privacysafe-locker/market-data.env`. Add `MD_PUBLISH_CONFIRMED=yes` only if CoinGecko has confirmed in writing that you may publish this feed. Then run `sudo systemctl enable --now privacysafe-locker-market-data`.

The service requests a fixed list of assets on a set schedule, about 108,000 requests a month. A hard monthly budget limits usage. It sends no information about your members to CoinGecko. All other Locker features work without it. See `tools/market-data/README.md` for details.

## Maintenance and checks

| Command | What it does |
|---|---|
| `doctor` | Read-only checks of folder permissions, indexes and history files; no customer data |
| `privacy-audit` | Read-only privacy settings check. Does not verify your host, proxy or backups. |
| `defense-audit` | Shows the rate limits and the free space for uploads |
| `temp-cleanup` | Removes unfinished uploads older than 24 hours |
| `purge-older DAYS` | Previews deleting every Locker older than DAYS; add `--execute --confirm-all` to delete them |

Run `privacysafe-locker-admin help` for a full list of commands and options.
