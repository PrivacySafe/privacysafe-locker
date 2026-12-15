<!-- SPDX-FileCopyrightText: 2026 Ivy Cyber LLC -->
<!-- SPDX-License-Identifier: CC-BY-SA-4.0 -->
# Production verification (operator)

Two procedures for the person who runs the server: the live CoinGecko check and the production privacy check. Both run on the production host after `install.sh`. Neither needs anyone else to see the CoinGecko key, an access code or a visitor's data. Keep the results in a dated text file without IP addresses, access codes or Locker links.

Replace `locker.example` with your domain. `N=/opt/privacysafe-locker-runtime/node/bin/node`, `P=/opt/privacysafe-locker`.

## A. Live CoinGecko check (about 20 minutes, then a day later)

The key goes into one root-only file and nowhere else: not on a command line, in a chat, a ticket, a screenshot or this record.

1. **Key file.** `sudo install -m 0400 -o root -g root /dev/null /etc/privacysafe-locker/coingecko.key`, then `sudoedit /etc/privacysafe-locker/coingecko.key` and type or paste the key.
2. **Subscription and registry.** `sudo $N $P/tools/market-data/verify-live.mjs /etc/privacysafe-locker/coingecko.key`. Expected: exit status 0; it shows the plan and credits and compares CIA and AUDD with CoinGecko's metadata. It prints no secret, so its output can go in the record. A mismatch (status 1) stops here: CIA and AUDD keep their amount restriction until the owner confirms their entries.
3. **Schedule.** `cd $P/tools/market-data && $N updater.mjs --plan`. Expected: the six requests in tools/market-data/README.md, about 3,480 a day and 107,900 in a 31-day month, under the `MD_BUDGET` ceiling.
4. **Turn it on.** In `/etc/privacysafe-locker/market-data.env` set `MD_TRANSPORT=subscription` and `MD_PUBLISH_CONFIRMED=yes` (Ivy Cyber has CoinGecko's written permission for its own subscription). Then `sudo systemctl enable --now privacysafe-locker-market-data`.
5. **Public file.** After two minutes, `curl -s https://locker.example/public-data/market-prices.json | head -c 400`. Expected: prices with a time less than two minutes old; three minutes later the time has moved on. `systemctl is-active privacysafe-locker-market-data` says `active`.
6. **In a browser.** Open a contact card with a Bitcoin payment method, choose an amount in USD. Expected: a converted amount, the attribution "Data by CoinGecko API · Retrieved privately in batches", and in the browser's network panel no request to any CoinGecko address (only `/public-data/market-prices.json` on your own site).
7. **The key is nowhere else.** This reads the key from its file, so it is never typed:
   ```sh
   sudo bash -c 'grep -rIlF -f <(tr -d "[:space:]" < /etc/privacysafe-locker/coingecko.key) /opt/privacysafe-locker /var/lib/privacysafe-locker /var/lib/privacysafe-locker-market /var/log /etc/nginx /etc/apache2 /etc/tor /root /home 2>/dev/null; echo "files with the key: done"'
   sudo bash -c 'p=$(pgrep -u locker-market -f updater.mjs); grep -cF -f <(tr -d "[:space:]" < /etc/privacysafe-locker/coingecko.key) /proc/$p/cmdline /proc/$p/environ'
   ```
   Expected: no file names before the "done" line, and `0` for both process entries.
8. **Who talks to CoinGecko.** `sudo ss -tnpe state established '( dport = :443 )'`. Expected: connections to CoinGecko only from the `node` process of user `locker-market` (uid shown); none from `locker-issuer` or `locker-upload`.
9. **A day later.** CoinGecko's dashboard shows about 3,480 calls for the day (one credit each). `sudo cat /var/lib/privacysafe-locker-market/state.json` shows the month's count rising by the same amount. A count far above that is a fault: stop the service and report it.

What this check does not show: that CoinGecko keeps no logs of the server's own requests (it sees the server's address, the key and the fixed schedule), and that the token metadata is safe to rely on. The three privacy-boundary tests (the same upstream requests whether or not Locker is used; the same price refresh with and without payments; packaging with a synthetic key) run in the release suite, not here.

## B. Production privacy check (about 30 minutes)

1. **Built-in checks.** `sudo privacysafe-locker-admin privacy-audit`, `sudo privacysafe-locker-admin doctor` and `sudo privacysafe-locker-admin abuse-doctor` (abuse protection: the nftables table loaded and scoped, entries expiring, no logging statements, ASN data if you use ASN blocks). Expected: no WARNING lines. `privacy-audit` also reads the host: unencrypted swap, the Locker services' output and core-dump settings, and whether the Locker nginx sites log requests or buffer uploads. A clean result still doesn't cover the provider, proxies in front or backups.
2. **Request logs.** nginx: `sudo nginx -T 2>/dev/null | grep -nE 'access_log|log_format'`. Expected: every `access_log` is `off`. Apache: `sudo apachectl -S` and `sudo grep -rn CustomLog /etc/apache2/sites-enabled /etc/apache2/conf-enabled`; expected: none. Then send a marker and look for it everywhere:
   ```sh
   M=zzcheck$(date +%s); curl -s -o /dev/null "https://locker.example/$M?q=$M"
   sudo grep -rlF "$M" /var/log /var/lib /opt/privacysafe-locker 2>/dev/null; sudo journalctl --since -10min | grep -cF "$M"
   ```
   Expected: no file names and `0`. Repeat over the onion address with Tor Browser (open `http://<onion>/$M` by hand) and search again.
3. **Reverse proxies and CDNs.** `dig +short locker.example` must be this server's own address, and `curl -sI https://locker.example/ | grep -iE '^(via|x-cache|cf-|x-served-by|x-amz|x-forwarded)'` must print nothing. If a provider load balancer, firewall or DDoS service sits in front, get its logging and retention settings in writing.
4. **Service isolation.**
   ```sh
   systemd-analyze security privacysafe-locker-issuer privacysafe-locker-upload privacysafe-locker-market-data
   sudo find /var/lib/privacysafe-locker -maxdepth 2 -printf '%u %m %p\n'
   sudo -u locker-upload ls /var/lib/privacysafe-locker/*/issuer
   ```
   Expected: each data folder owned by its own service user with mode 700; the last command fails with "Permission denied". Record the exposure scores.
5. **Temporary files.** Lock and open one test file, then `sudo find /tmp /var/tmp -user locker-upload -o -user locker-issuer -o -user locker-market` (expected: nothing; each service has a private /tmp) and `sudo privacysafe-locker-admin status`. After a finished upload the upload service's `temp` folder holds nothing older than the upload in progress; `sudo privacysafe-locker-admin temp-cleanup` reports what is left over.
6. **Infrastructure retention.** Write down, for this host: provider snapshots and backups (expected: off; see SELF_HOSTING_GUIDE.md, Backups and recovery); the provider's console, flow and firewall logs; `journalctl --disk-usage` and `MaxRetentionSec` in `/etc/systemd/journald.conf`; swap (`swapon --show`: none or encrypted); core dumps (`cat /proc/sys/kernel/core_pattern`; `coredumpctl list` empty); SSH session logging; shell history of administrators. Each of these can keep data the application never stores.
7. **Outbound traffic.** For ten minutes while idle, then ten minutes while creating and opening Lockers:
   ```sh
   sudo timeout 600 tcpdump -nn -i any -q 'tcp[tcpflags] & tcp-syn != 0 and tcp[tcpflags] & tcp-ack == 0 and not dst net 127.0.0.0/8' 2>/dev/null | awk '{print $5}' | sort | uniq -c
   ```
   Expected in both runs: only CoinGecko (about two new connections a minute or fewer, the same in both runs), Tor relays (tor), and occasionally the package mirrors, Let's Encrypt and nodejs.org (updates). Nothing that appears only while Locker is used.
8. **Nothing confidential in CoinGecko requests.** Steps A3 and B7 together: the request list is fixed in the code (`updater.mjs --plan`), and the rate of connections to CoinGecko is the same idle and in use. TLS hides the request content from tcpdump; the fixed catalog and its tests are what show no visitor data can be in it.
9. **In the browser.** With the network panel open, create a Locker, open it in another browser, and open a contact card. Expected: requests only to your own site; the part of a link after `#` never appears in a request; no third-party address.

10. **Records after ending access and expiry (synthetic data only, before launch while no one else uses the server).** `sudo touch /tmp/marker`, make a test invitation, set it up, lock one test file with a 1-minute expiry, end the access with `sudo privacysafe-locker-admin revoke`, wait two minutes, then `sudo find /var/lib/privacysafe-locker -type f -cnewer /tmp/marker -size +0`. Expected: only the authorization epoch manifest and verifier state (replaced every 5 minutes); no access record, allowance, index, Locker or Locker metadata. Empty identifier reservations remain until the upload day ends. Delete `/tmp/marker` afterwards and keep only pass or fail.

Record pass or fail for each step. A step not done is recorded as not done, not as passed.
