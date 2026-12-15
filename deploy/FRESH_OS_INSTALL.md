# PrivacySafe Locker fresh-host installer (November 2026)

## One command (Ubuntu 24.04 and 26.04 LTS, Debian 13 and unstable, Trisquel 12)

On a fresh server running any of these, from the unpacked release:

```sh
sudo ./install.sh
```

It opens with a menu: guided installation (recommended), advanced installation, a preview that changes nothing, or exit. The guided installation has nine short steps, each explained on screen, with Enter keeping the recommended choice and any invalid answer simply asked again:

1. **Deployment:** TEST (free access, 25 MB uploads, up to 3 days) or PRODUCTION (access-controlled service). Both use the same encryption and privacy protections. With TEST, an optional **Signup form URL**: your own mailing-list page, offered to visitors once per visit as an optional invitation (Enter skips it; Locker never collects email addresses; docs/CONFIGURATION.md), and with one, whether to announce paid plans as coming soon (yes by default; without a signup page nothing is announced).
2. **Service plans:** the plans table (Free, Starter, Plus, Max and Pro: uploads and data per 24 hours, largest upload, longest expiry, and whether each is available, coming soon or not shown), then **1. Use recommended defaults** or **2. Customize service plans**. Customizing opens a menu: each plan (name, availability, uploads or unlimited, data allowance, allowance period, largest upload, default and longest expiry, uploads at once, opens, purchase address), 6 Free-service abuse protection, 7 Global service limits, 8 Review all plans, 9 Restore recommended defaults, 0 Save and continue. Sizes are typed like `25 MiB` or `1 GiB` and durations like `24h` or `3d`. Every value can be changed later with `sudo privacysafe-locker-admin configure` (docs/CONFIGURATION.md, "Service plans").
3. **Website address:** your domain, whether to also answer at the `www` name (recommended for a bare domain such as `example.org`, not for a subdomain such as `locker.example.org`), a DNS check that says whether the name points at this server (it compares with this server's own addresses and, behind NAT, a public address you give; no outside service is asked), an optional **Short link domain** of your own for shorter shared links (for example a two-letter `.to` name; Enter keeps links on the website address; its DNS must point at this server too, and its `www` name is served as well unless you say no), and the web server: Nginx (recommended) or Apache.
4. **HTTPS:** the certificate email (private: given to Let's Encrypt, never shown on the site).
5. **Tor:** an onion service (recommended).
6. **Public contact information:** an optional support email, privacy policy, terms of service and security policy URLs, and abuse reporting address, all public and linked (never copied) from the site and its About page; the support email can serve for abuse reports too.
7. **Abuse protection:** Dedicated server (recommended: the kernel firewall drops blocked sources on ports 80 and 443 of this server, including other websites on those ports; other ports and forwarded traffic are not covered) or Website only (the web server checks each request to Locker's website; nothing else is affected).
8. **Security updates:** daily automatic security updates (recommended), and automatic reboots when an update needs one (off unless you choose them; you then pick the maintenance time, 04:30 by default).
9. **Review and install:** every choice, the plans and the most one person can keep stored at once, and every change the installation makes to the server (the full system update, packages, automatic security updates and reboots, services, the firewall table). Install, change any step without starting over, show the detailed plan, or exit.

Short links are on by default and market prices are off by default; neither is asked in the guided installation. **Advanced installation** adds the storage ceilings, short links, market prices (CoinGecko, another configured provider, or disabled), where nginx and tor come from, the firewall scope (all local addresses on ports 80 and 443, selected addresses on those ports, or, with confirmation, the entire host), automatic blocking, and whether to update every installed package first. Before the review, a preflight checks the system, architecture, required programs, root and systemd, memory, disk and inodes, ports 80 and 443, earlier installations and other sites, host firewalls, DNS, outbound access to the certificate and runtime servers, and whether the kernel firewall is available; failures stop the installation, warnings are shown. At the end, `deploy/verify-install.py` checks that everything works, not only that it runs (HTTPS and TLS, the effective limits and access, no access logs, the privacy audit, Tor, short links, Crypto & Payments, the firewall scope, and abuse protection with a self-test on documentation addresses, including that nginx loaded the current administrator policy and that the expiry timer runs). The completion screen says **Installation complete. All required checks passed. Your Locker service is ready.** only when every required check passed; otherwise it says **Installation requires attention. Some required checks failed. Review the results below.** and lists them. Unattended: `sudo ./install.sh --domain privacysafe.example --email admin@example.org --yes` (every choice has an option: `./install.sh --help`). To see every step first without changing anything, add `--plan`.

The installer keeps its temporary files in private folders made with `mktemp` (mode 0700) and removes them on exit, and restores the terminal's echo if it is interrupted at the hidden key prompt.

**TEST or PRODUCTION.** New installations are **TEST** unless you choose otherwise: free and open to everyone (no invitations, access codes, accounts or payments for access), 25 MB per Locker (26,214,400 bytes before encryption), 24 hours by default and at most 3 days. Crypto & Payments, Nearby (BETA) and every privacy and security protection work exactly as in PRODUCTION; TEST is not weaker, only free. `--production` installs the access-controlled deployment: invitations, Words or Emojis, plans and anonymous upload authorization, 100 MB, up to 7, 14, 21 or 30 days by plan (the recommended Starter, Plus, Max and Pro). On a terminal you're asked which (1 is TEST); `--test` and `--production` choose without asking, `--open` is the older spelling of `--test`, and contradictory choices are refused. An existing installation keeps its deployment: upgrades never switch it (docs/ABUSE_PROTECTION.md, "Switching deployments").

**Abuse protection** is on in both: automatic, expiring blocks of sources that flood the site (kept in kernel memory only, never logged, never longer than 24 hours), administrator IP, network and ASN blocks, and service-wide limits. See docs/ABUSE_PROTECTION.md; `--no-auto-block` turns the automatic blocks off.

Before you start: a fresh server (nothing else on ports 80 and 443), DNS A or AAAA records for the domain and, unless you use `--no-www`, for its `www.` alias, and inbound TCP ports 80 and 443 open.

**Domains.** The main domain is the one address of the site. The alias (`www.privacysafe.example`, or the bare domain if you give `www.privacysafe.example` as the main domain) answers only to redirect there, so browsers see one origin: one set of links and one place for the site's data. The certificate covers both names.

**Onion site.** Locker is also published as a Tor onion service for the whole site (`--no-onion` to skip it). Tor creates the address on the server; the installer prints it at the end, and the clearnet site advertises it to Tor Browser (`Onion-Location`). The address lives in `/var/lib/tor/privacysafe_locker`: back that folder up privately, or a reinstall gets a new address. The onion site has its own loopback-only listener, rate limits and Tor's proof-of-work defenses against floods.

**Short links.** On by default (`--no-short-links` to turn them off). A compact link carries the key only after `#`, which browsers never send to the server; a keyless `/s/` link carries no key, and its key is sent separately. The server stores only a random code and a value derived from the key that can't be turned back into it, each mapped to the Locker's ID and deleted with the Locker (docs/SHORT_LINKS.md). Senders can uncheck Short link for any Locker.

**nginx, hardened.** TLS 1.3 only (very old clients cannot connect), with post-quantum key exchange where the distribution's OpenSSL is 3.5 or later; no session tickets or early data; requests for any other name or the bare IP address are dropped, and TLS for unknown names is refused before any certificate is shown; HTTP redirects straight to the main HTTPS address; HSTS; no access log; per-address rate limits; Locker's own Content-Security-Policy and other page headers, sent once. IPv4-only servers are supported.

**HSTS** is sent for two years with `includeSubDomains` and `preload`: every subdomain of the domain must then work over HTTPS. The domain is not added to browsers' preload lists unless you submit it at hstspreload.org yourself. HTTP redirects to the same name over HTTPS first (a preload rule), and the alias then redirects to the main domain.

**Apache** (`--webserver apache`) gets the same configuration where Apache can: the same TLS, redirects, headers and timeouts, version banners off, and Debian's shared virtual-host access log turned off. Two differences: Apache answers unknown names with an empty refusal instead of refusing the TLS handshake before any certificate, and it has no built-in per-address rate limits (Locker's own limits apply).

**Updates.** The installer first runs `apt-get update` and a full upgrade, so every installed package is at its newest version before Locker goes on. nginx comes from nginx.org and tor from the Tor Project: their signing keys are downloaded over HTTPS and must match the fingerprints nginx and the Tor Project publish, only those keys go into keyrings restricted to their repository, and the packages are pinned there (`--nginx-packages distro` or `--tor-packages distro` keep the distribution's; where nginx.org has no build, such as Debian unstable, the distribution's is used). Apache stays with the distribution, which backports its security fixes; the Apache project publishes no apt repository, and third-party ones are not trusted here. Afterwards, unattended-upgrades installs security updates every day, including those from nginx.org and the Tor Project, and, only if you choose it (`--auto-reboot`, with `--reboot-time HH:MM`, 04:30 by default), reboots at that time when an update needs it. A daily timer (`privacysafe-locker-update.timer`) keeps the Node.js runtime on the newest verified 26.x release, restarting Locker only when it changes, and re-verifies the upstream signing keys. Node.js 26 is supported upstream until April 2029; Locker moves to the next long-term release before then.

**Certificate renewal** runs automatically (Certbot's systemd timer). The standalone method needs port 80, so the web server stops for a few seconds during each renewal and starts again afterwards; the onion site pauses with it.

**Node.js.** The official Node.js runtime is installed in `/opt/privacysafe-locker-runtime`, verified with the Node.js release keys shipped in this release; the distributions' own packages are too old for Locker.

Afterwards:

```sh
sudo privacysafe-locker-admin invite        # PRODUCTION: the first invitation
sudo privacysafe-locker-admin doctor        # health check at any time
sudo privacysafe-locker-admin abuse-doctor  # abuse protection: PASS, WARNING, FAIL, NOT CONFIGURED, NOT APPLICABLE
sudo python3 /opt/privacysafe-locker/deploy/verify-install.py --domain privacysafe.example   # the installer's checks again
```

Settings live in `/opt/privacysafe-locker/roles/issuer/server.conf` and `/opt/privacysafe-locker/roles/upload/server.conf`, one for each service (restart with `sudo systemctl restart privacysafe-locker-issuer privacysafe-locker-upload`); in a TEST deployment, in `/opt/privacysafe-locker/server/server.conf` (`sudo systemctl restart privacysafe-locker`). The services write nothing to the journal by design: if one does not start, `sudo systemctl status privacysafe-locker-upload` shows the exit code, and running it by hand shows the error, for example `cd /opt/privacysafe-locker/roles/upload && sudo -u locker-upload /opt/privacysafe-locker-runtime/node/bin/node /opt/privacysafe-locker/server/server.js`. To choose every setting yourself, use the steps below.

## Restarting and upgrading

**Restarting.** `sudo systemctl restart privacysafe-locker-upload` restarts the issuer too (the issuer's service is part of the upload service's and starts after it), and so does restarting both by name. The issuer makes new keys when it starts (about 40 seconds on a small server); until then uploads wait, while the site and opening Lockers keep working. The upload service keeps spent tokens only in memory, so after it starts it refuses keys published before then: that is what stops a token from being spent twice. If it restarts on its own after a crash, uploads wait for the issuer's next keys, up to about 10 minutes; `sudo systemctl restart privacysafe-locker-upload` ends the wait at once. Restarting only the issuer is always safe.

**Earlier installs** (before 9 December 2026) also created an unused `locker` user and empty folders (`store`, `accounts`, `temporary`, `reservations`, `short-links`) directly in the data folder. They hold nothing and can stay; new installs no longer create them. To remove them, first check they are empty: `sudo find /var/lib/privacysafe-locker/*/ -mindepth 1 -maxdepth 1 -user locker ! -empty` must print nothing. Then delete those five folders with `rmdir` (it refuses a folder that isn't empty) and run `sudo userdel locker`.

**Upgrade** to a newer release, from its unpacked folder:

```sh
sh deploy/upgrade-native.sh            # shows what it will do
sudo sh deploy/upgrade-native.sh --apply
sudo privacysafe-locker-admin doctor
```

It prepares the new code first, then stops the services only to swap the folders (seconds) and starts them again. It reports success only when every service is active and answers: the site, the issuer's keys, and the upload service accepting them. If the swap or any check fails, it puts the old code back, starts the services again and exits with status 1 (status 3 means even that failed; it says what to check). Settings, Lockers, access records, the onion address, the price file and the CoinGecko key are never touched. After a success the old code stays in `/opt/privacysafe-locker.previous`; remove it once you're satisfied (a later upgrade refuses to run while it exists). This script is new: it has been tested on a test system with failures forced at the swap, at the checks and with a broken release, not yet on a production server, so try each upgrade on a staging copy first.

## Generate configuration (no root required)

Run `python3 install.py`. The first question is the deployment: 1 TEST (default, free and open to everyone) or 2 PRODUCTION (access-controlled). Then native or Docker, nginx or Apache, domain, optional contact, Tor option, retention, the longest expiry, file limits, and cron. `--deployment test|production` answers the first question (`--access yes|no` is the older spelling); `--abuse-backend nftables|http` and `--abuse-scope locker-ports|host` choose where blocks are enforced (docs/ABUSE_PROTECTION.md). For an unattended example:

```sh
python3 install.py --non-interactive --mode native --webserver nginx \
  --domain locker.example.org --support-email support@example.org \
  --external-cleanup --output /tmp/locker-install
```

Native mode is the default and recommended on every supported system: it installs the verified official Node.js 26 runtime. **Docker with Node.js 26** is available for TEST deployments (anyone may create Lockers); a PRODUCTION deployment on Docker runs two containers, set up by hand from the generated plan. With Docker, abuse protection enforces blocks at the HTTP level (`--abuse-backend http`): install the guard on the host with `sudo sh deploy/install-guard.sh /path/to/app /path/to/node -` (docs/ABUSE_PROTECTION.md, "Docker").

Ubuntu Docker example (nginx, Certbot, and optional external cron):

```sh
python3 install.py --non-interactive --mode docker --webserver nginx \
  --domain locker.example.org --support-email support@example.org \
  --external-cleanup --output /tmp/locker-ubuntu-docker
python3 deploy/bootstrap-host.py --generated /tmp/locker-ubuntu-docker \
  --cert-email admin@example.org
# On a freshly provisioned host, after reviewing the plan:
# sudo python3 deploy/bootstrap-host.py --generated /tmp/locker-ubuntu-docker \
#   --cert-email admin@example.org --enable-cron --apply
```

## First verify the plan, then explicitly apply

```sh
python3 deploy/bootstrap-host.py --generated /tmp/locker-install \
  --cert-email admin@example.org
sudo python3 deploy/bootstrap-host.py --generated /tmp/locker-install \
  --cert-email admin@example.org --apply
```

The first command makes **no changes**. The second installs appropriate APT packages, verifies the native Node.js version when applicable, requests a Let's Encrypt certificate with Certbot `certonly --standalone`, deploys the application, tests the web server syntax, enables the service, and installs a certificate renewal reload hook. It refuses existing application directories or a pre-existing HTTP listener. A failed certificate request stops deployment rather than installing a broken HTTPS virtual host.

For preexisting valid certificates at `/etc/letsencrypt/live/<domain>/`, use `--certbot skip` (the generated TLS paths must already exist). For external cron: add `--enable-cron` when an optional cron entry was generated. To install the optional Tor package and inspect generated onion templates: add `--enable-tor` (does not silently enable a hidden service).

## TLS and renewal

Certbot standalone uses **HTTP-01 on port 80**. DNS must point to the host, and IPv6 records must be valid if published. nginx and Apache are stopped before initial issuance on an otherwise fresh host. The installer writes a Certbot renewal deploy hook that reloads the selected web server upon successful renewal. After deployment run:

```sh
sudo certbot certificates
sudo certbot renew --dry-run
curl -sSI https://locker.example.org/settings.json
```

The host must continue to answer challenges on port 80. **The generated Certbot renewal pre/post hooks briefly stop and restart the selected web server to free port 80 during standalone renewals**; for an uninterrupted production configuration, switch Certbot renewal to its nginx or Apache plugin or use webroot/DNS-01 after initial setup. The default standalone renewal therefore causes short HTTP/HTTPS downtime. Prefer a compatible webroot or proxy plugin when zero-downtime renewal is required.

## Limitations

What was tested (December 2026): the guided `install.sh` on a terminal, end to end, on a fresh Ubuntu 26.04 LTS system (debootstrap, packages from the Ubuntu archive) booted with **its own systemd as PID 1** (in separate PID and mount namespaces; not a virtual machine), with `--nginx-packages distro --tor-packages distro`. Then `verify-install.py` (28 checks passed), `systemd-analyze security` for the Locker, guard and enforcement-helper units (exposure 1.1 each), the running processes' capabilities (none, except `CAP_NET_ADMIN` for the helper), restarts of the guard and the helper, administrator blocks holding with the guard stopped, and `upgrade-native.sh`, including from a host set up like 14g (it lists the missing nginx lines, changes nothing in nginx, and exits with status 4). The Let's Encrypt request, the nginx.org and Tor Project repositories and the Node.js download were not reachable from the test environment and were replaced by a test certificate, the distribution's packages and the same Node.js build placed in advance. Debian 13 and Trisquel 12 could not be reached and were not tested. A real install on a production host with public DNS and Let's Encrypt has not been run yet. Docker installation uses `docker-compose` from Debian 13, or `docker-compose-v2` from the Ubuntu/Trisquel package repositories; the bootstrap stops if a usable Compose command is unavailable. The Dockerfile uses `node:26-trixie-slim` (Debian 13) and builds with npm from the registry. Node dependencies must be installed on the target; run `npm audit --omit=dev` and full browser encryption/decryption and upload tests before production.

**Do not run the bootstrap on a server already hosting sites.** Existing nginx/Apache services, TLS settings, ports, and data must be migrated manually.
