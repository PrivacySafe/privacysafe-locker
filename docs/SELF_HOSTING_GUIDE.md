<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
# Self-hosting PrivacySafe Locker

Everything needed to run your own Locker, independently of Ivy Cyber. The software makes no call to Ivy Cyber services: no licensing, activation, update or telemetry check (see docs/NETWORK_INVENTORY.md). Ivy Cyber's hosted service and shop are separate commercial offerings; the software is Free/Libre and Open Source Software under the AGPL-3.0-or-later.

## 1. Get and check the source

Download the release archive or clone the repository, and verify the maintainers' signature if one is published. You need GNU/Linux, Node.js 26.14.0 or later with npm, Python 3, and nginx (recommended) or Apache.

## 2. Generate a configuration

```sh
python3 install.py --mode native --webserver nginx --domain locker.example.org \
  --prefix /opt/privacysafe-locker --data-dir /var/lib/privacysafe-locker \
  --support-email support@example.org --non-interactive
```

Useful options: `--privacy-url` and `--abuse-url` (your own policy and abuse contact for the footer; see docs/CONFIGURATION.md), `--access no` (open service, no access required), `--enable-short-links` with optional `--short-domain`, `--tor` with `--onion-host`, `--retention-hours`, `--max-size`, and the DoS limits (`python3 install.py --help`). The output in `deploy/generated/` contains `config/server.conf` (secrets; keep private), `config/install-paths.env`, the systemd unit, the nginx configurations and `INSTALL-PLAN.md`. Private data goes in a randomly named folder inside `--data-dir`, created once and never renamed.

## 3. Install

```sh
sh deploy/apply-native.sh deploy/generated            # dry run: shows every path
sudo sh deploy/apply-native.sh deploy/generated --apply
```

This creates the `locker` service user, installs the application (owned by root, read-only to the service), installs the pinned packages with `npm ci --omit=dev --ignore-scripts`, creates the data folders (mode 0700), installs `server.conf` (root:locker, 0640) and enables the systemd service. It refuses to overwrite an existing installation. Then install the generated nginx configuration, obtain certificates (or use `deploy/bootstrap-host.py` on a fresh host), and run `nginx -t`. Docker: `--mode docker`, then `deploy/docker-compose.yml`.

## 4. Provide access

New installations are TEST deployments: free and open to everyone, with no access to manage (deploy/FRESH_OS_INSTALL.md). In a PRODUCTION deployment (`--production`), access is required: members redeem an invitation and choose Access Words or Emojis. As the service user, over SSH:

```sh
node server/locker-admin.js server/server.conf invite --tier Plus --days 30   # printed once
node server/locker-admin.js server/server.conf access-status
```

Tiers are Starter, Plus, Max and Pro (`tier-set`, `limits-*`). End access with `revoke` (or the person's own revocation code); access otherwise has no time limit.

## 5. Operate

- Expired Lockers, closed identifier namespaces, short links and old provisioning records are removed by the server itself; an optional cron entry is generated.
- `doctor`, `privacy-audit` and `defense-audit` check the installation; `disable` takes down a Locker reported on your abuse page (`--abuse-url`).
- Keep one server process per data folder.
- The generated services discard their output and disable core dumps and swap for themselves. Turn the host's swap off or encrypt it: `privacy-audit` warns about unencrypted swap.
- Keep backups and snapshots off for Locker data (below).

### Backups and recovery

Locker is built so that what it deletes stays deleted. A backup or snapshot would keep shared Lockers past their expiry, metadata the server has erased, access that has since ended and retired authorization keys, and restoring one would bring them back. So:

- **No backups or snapshots of the server's data.** Turn off the hosting provider's automatic backups and snapshots for this server (or at least for the disk that holds `/var/lib/privacysafe-locker`), and don't take manual snapshots while Locker runs. If a provider can't exclude the data, treat its copies as holding everything on the disk for as long as they're kept, and say so in your privacy terms.
- **Never copy** the abuse protection state (`/var/lib/privacysafe-locker-guard`: administrator rules and routing data; automatic blocks are never on disk) or the data folder (`/var/lib/privacysafe-locker`: Lockers and their metadata, identifier reservations, access records, allowances, invitations and indexes), the authorization state (epoch manifests and verifier state), the upload temporary folder or swap.
- **Back up configuration only, separately and by hand**: after each change, copy just these to encrypted storage that only you control:
  - the installer command you used (domain, email and options), to reinstall the same way;
  - the market-data settings and API key (`/etc/privacysafe-locker/market-data.env`, `coingecko.key`), if you use market prices, or keep the key in a password manager;
  - the onion service keys (`/var/lib/tor/privacysafe_locker/`), only if you want to keep the same onion address.
  Server secrets (`delete_key`, `access.secret`, provisioning tokens) are not needed: a new install makes new ones.
- **Recovery is a fresh install** with that configuration: new secrets, an empty data folder, no Lockers and no access. Issue a new provisioning token for the website (`provision-token`). Members get new invitations from the website (its status check finds the old access gone and removes the old association) or from support, and senders share again. This is deliberate: a recovery can't bring back an expired Locker, ended access or retired authorization keys. The TLS certificate is issued again by the installer.

### Market prices for Crypto & Payments (optional)

The installer creates the `locker-market` user, the `<prefix>/public-data` folder, `/etc/privacysafe-locker/market-data.env` and `privacysafe-locker-market-data.service`, and leaves the service off. To turn it on, put your CoinGecko key in `/etc/privacysafe-locker/coingecko.key` (root, mode 0400), run `verify-live.mjs` once, set `MD_TRANSPORT=subscription` and enable the service. `tools/market-data/README.md` has the steps, the request schedule (about 108,000 a month) and the budget settings. Everything except currency conversion works without it.

## 6. Rotate secrets

- `delete_key`: changing it invalidates existing delete-only keys (senders can no longer delete early); Lockers still expire normally.
- `access.secret`: changing it invalidates existing grants and invitations (members redeem new invitations); stored Lockers are unaffected because access never touches file keys.
- Provisioning token: issue a new one with `provision-token`, update the shop, then remove the old hash from `server.conf`.
Restart the service after editing `server.conf`.

## 7. Diagnose

`systemctl status privacysafe-locker-issuer privacysafe-locker-upload` (with access off: `privacysafe-locker`), `sudo privacysafe-locker-admin doctor`, `nginx -t`, and `curl -s https://locker.example.org/settings.json`. The server deliberately logs nothing about requests; reproduce problems with test data.

## 8. Uninstall

```sh
sudo systemctl disable --now privacysafe-locker-issuer privacysafe-locker-upload privacysafe-locker privacysafe-locker-update.timer
sudo rm -f /etc/systemd/system/privacysafe-locker*.service /etc/systemd/system/privacysafe-locker-update.timer && sudo systemctl daemon-reload
sudo rm -rf /opt/privacysafe-locker /var/lib/privacysafe-locker   # deletes all Lockers and access data
sudo userdel locker
```

Remove the nginx site and certificates if no longer needed. Deleting files does not securely erase storage media; backups and snapshots are separate.
