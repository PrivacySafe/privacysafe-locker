<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Market data for Crypto & Payments

Contact cards can show what a payment is worth in USD, EUR, GBP, AUD or CAD. Those prices come from one small public file, `/public-data/market-prices.json`, which every visitor's browser reads from your Locker website. A separate service, `privacysafe-locker-market-data`, writes that file once a minute from CoinGecko.

Everything else about Crypto & Payments works without it: addresses, QR codes, payment links and amounts typed in the coin's own unit. Only the currency conversion and the Market information section need prices.

## What CoinGecko sees, and what it doesn't

Two sources are supported: CoinGecko (with your API key) and another configured provider that publishes prices in a supported format (see "Another configured provider" below). This service is the only part of Locker that contacts either one. The service asks for the same fixed catalog on a fixed schedule, whatever anyone does in Locker. CoinGecko sees the service's public asset requests: your API key, your server's address, that catalog and the schedule, not anyone's individual use of Locker. No addresses, contacts, amounts, coin choices, visitor IP addresses, browsers or cookies are sent. Visitors' devices never contact CoinGecko, and there is no fallback that would make them.

The catalog is a set of typed requests in `coingecko.mjs` (`REQUESTS`), built only from Locker's reviewed asset list. There is no general request function: nothing can ask for another coin, mint, address, wallet or parameter, and no wallet or address endpoints are in it. The tests run the service twice for a simulated half hour, once idle and once while the price route is hit with varied client requests, and check that every URL, parameter and header sent upstream is identical.

## Turn it on

**With the installer.** Market prices are optional and off by default. The guided installation doesn't ask about them; choose them in Advanced settings > Market prices: **CoinGecko** (your API key, typed at a hidden prompt, or `--prices coingecko --coingecko-key-file FILE` with a root-owned file of mode 0400 or 0600), **Other configured provider** (its https:// or onion address; `--prices default --price-url ADDRESS`), or **Disabled**. Choosing a provider is the decision to publish its prices on your site: the installer writes the settings below, sets `MD_PUBLISH_CONFIRMED=yes`, and starts the service. There is no separate permission question.

**Provider terms are yours to check.** A provider's terms (what your plan allows you to display or publish, attribution, caching and request limits) apply to your service, not to Locker. Check them for your own subscription before you choose a provider. Pages show "Data by CoinGecko API · Retrieved privately in batches" with CoinGecko prices. By hand, the subscription transport still refuses to start unless `MD_PUBLISH_CONFIRMED=yes`, and pages show no prices without the file.

**By hand:**

1. Put your CoinGecko Pro API key in a file only root can read. Type it into an editor rather than on the command line, so it doesn't land in your shell history:

   ```sh
   sudo install -m 0400 -o root -g root /dev/null /etc/privacysafe-locker/coingecko.key
   sudoedit /etc/privacysafe-locker/coingecko.key
   ```

2. Check the key and the registry once (a few requests from the same catalog; prints no secrets):

   ```sh
   sudo /opt/privacysafe-locker-runtime/node/bin/node /opt/privacysafe-locker/tools/market-data/verify-live.mjs /etc/privacysafe-locker/coingecko.key
   ```

   It confirms the subscription and credits and compares the registry's tokens with CoinGecko's metadata (mints and decimals). It exits with status 1 if anything differs or can't be confirmed. A match is a metadata comparison, not a safety guarantee: payment links include an amount for CIA and AUDD only after the owner marks their entries in `client/payments/src/registry.mjs` verified.

3. In `/etc/privacysafe-locker/market-data.env`, set `MD_TRANSPORT=subscription` and, once you've checked that your plan's terms allow publishing these prices on your site, `MD_PUBLISH_CONFIRMED=yes`.

4. Start the service:

   ```sh
   sudo systemctl enable --now privacysafe-locker-market-data.service
   ```

Within a minute, `https://your-locker/public-data/market-prices.json` shows prices. Contact cards then offer currency conversion.

systemd passes the key to the service with `LoadCredential`, so the `locker-market` user never reads `/etc` directly and no other service can see it. To replace the key, edit the file and run `sudo systemctl restart privacysafe-locker-market-data`. Nothing needs to be rebuilt.

## Schedule and credits

```sh
node updater.mjs --plan
```

| Request | How often |
|---|---|
| `/simple/price` (13 coins, 5 currencies, market cap, 24-hour change) | every minute |
| `/onchain/simple/networks/solana/token_price/{CIA}` (`mcap_fdv_fallback=false`) | every minute |
| `/coins/markets` (1-hour change) | every 5 minutes |
| `/onchain/networks/solana/tokens/multi/{CIA}?include=top_pools` (pool 1-hour and 6-hour change) | every 5 minutes |
| `/onchain/networks/solana/tokens/{CIA}/info` (mint and freeze authority, top-10 holder share) | daily |
| `/key` (shared credit balance) | hourly |

That's about 107,900 requests in a 31-day month, assuming one credit per request. `MD_BUDGET` (default 240,000, at most 250,000) is a hard monthly ceiling. Optional requests stop at 90% of it, or when `/key` shows the key's shared allowance below `MD_RESERVE`. A missed minute is skipped, never caught up in a burst, and two cycles never overlap.

The count is written to disk before each request is made, so a crash or restart never forgets one. It never resets early: if the clock goes back, the month doesn't change, and a damaged state file is set aside (`state.json.damaged-<time>`) and the rest of that month counts as spent. Only one updater runs at a time: the lock file is created atomically, and a lock left by a process that has stopped is recovered safely.

## The public file

Small (a few KB), compact JSON, checked against one schema (`client/payments/src/prices.mjs`) before it's written, and replaced atomically. Prices are exact decimal strings, as CoinGecko sent them. Missing values stay missing, never zero. Market cap is never fully diluted value. Changes say where they came from: a 1-hour or 6-hour change from a token's top pool is marked `pool`; a 6-hour change for other coins is calculated from the service's own recorded prices and marked `local`. If a request fails, the previous values stay with their own timestamps, and pages show their age. Pages treat prices up to 2 minutes old as current, warn from 2 to 5 minutes, and don't convert with anything older (12 minutes for the alternative source, below). On-chain token prices that have no source time carry `"tk": "r"` (retrieval time only) and are shown with that label but never used for conversion.

The Locker server serves this file only after checking it against the same schema, and serves only the validated snapshot (re-serialized, so nothing else in the file reaches a page). It opens only a file named `market-prices.json` and never follows a symbolic link. If the file doesn't exist, the route answers 404 and pages stop asking until reloaded.

## Another configured provider

Advanced settings > Market prices offers this as **Other configured provider** (`install.sh --prices default --price-url ADDRESS`): you give its address, and the installer fills in the settings below. Instead of CoinGecko, the service can read another public price API that answers `GET /v3/rates?base=crypto.BTC&quote=fiat.USD` with `{"results": {"<unix seconds>": <price>}}` and needs no key. The privacy model is the same: one fixed catalog on a fixed schedule, one shared public file, conversions on each device, no visitor ever contacting the source. Only one source is used at a time, and values from one are never mixed with the other.

In `/etc/privacysafe-locker/market-data.env`:

```sh
MD_SOURCE=pricedb
MD_TRANSPORT=live
MD_PRICEDB_URL=http://<address>.onion     # or https://<host>
MD_TOR_SOCKS=127.0.0.1:9050               # required for .onion; optional otherwise (then every request goes through Tor)
MD_PRICEDB_FALLBACK_URL=https://<host>    # optional: used when the first address isn't working
MD_PRICEDB_INTERVAL=60                    # optional: seconds between updates, 20 to 300
MD_PUBLISH_CONFIRMED=yes                  # once you've checked that the provider's terms allow publishing
```

**Check it** before and after turning it on (nothing is published; prints no secrets):

```sh
sudo /opt/privacysafe-locker-runtime/node/bin/node /opt/privacysafe-locker/tools/market-data/verify-pricedb.mjs /etc/privacysafe-locker/market-data.env
```

It tries each route on its own (one coin price and one exchange rate, with timings), then runs one full cycle exactly as the service does, checks the result against the public schema and deletes it. It exits with status 1 if the first address doesn't work or no valid file results.

**If the onion address isn't working.** With `MD_PRICEDB_FALLBACK_URL` set, a cycle whose first address fails (no connection, Tor refused, timeout or a 5xx answer, after one retry on a fresh connection) sends the same requests to the fallback instead, still through Tor, so the source sees a Tor exit and not your server. The next cycles stay on the fallback for 10 minutes, then try the first address again. A 4xx answer isn't treated as an outage. Leaving Tor is a separate choice: `MD_PRICEDB_DIRECT=yes` adds the fallback without Tor as a last resort, which shows your server's address to the source. It's off by default. The state file (`state.json`) records which route the last cycle used (`route`) and how often each was used (`routes`).

**Batches and how often.** This API answers one coin and one currency per request; it has no request for several coins at once. Each cycle is still one fixed batch: the same requests in the same order, sent one after another over a single kept-alive connection (one Tor stream), never more or fewer because of anything a visitor does. Because a cycle is quick, you can update more often with `MD_PRICEDB_INTERVAL` (20 to 300 seconds). Pages still read the shared file every 60 seconds whatever the setting (that schedule is part of what keeps visitors private); a shorter interval means the price they read is newer. Exchange rates are always requested about every 5 minutes.

An onion address needs Tor running on the server (`tor` package, SOCKS on 127.0.0.1:9050); the service connects by name through it and never looks the address up itself. Plain `http` is refused for anything but an onion address. The service still loads the `coingecko` credential, so keep that file in place (it may be empty). Then `sudo systemctl restart privacysafe-locker-market-data`.

What it asks for (`node updater.mjs --plan` with these settings): each of the 13 coins in US dollars every interval, and the dollar's exchange rate to EUR, GBP, AUD and CAD every 5 minutes: about 616,000 requests a month at 60 seconds, 1.2 million at 30, 1.8 million at 20. Prices in those four currencies are worked out from the dollar price with the source's own exchange rate, in exact decimal arithmetic; a rate older than two hours isn't used, so those currencies then show no price. This source gives no market cap, 1-hour or 24-hour change, pool data or token facts, and no price for the CIA token, so those show as unavailable. The 6-hour change is still calculated locally and labeled as such.

The file says `"source": "PriceDB"`. Pages then show "Prices are retrieved in shared batches, independently of your activity." without the CoinGecko credit, because CoinGecko isn't the source, and "How prices stay private" says how often this source publishes new prices (from the file's `batch`). This source publishes its prices in batches about every 10 minutes, so they are usually several minutes old: pages use them for payment amounts up to 12 minutes old, instead of CoinGecko's 5-minute limit. The file's `batch` records how often new prices arrive, measured from the source's own update times. Updating more often than every 60 seconds gains little for that reason.

**As CoinGecko's backup.** Keep CoinGecko as the source and add `MD_BACKUP_SOURCE=pricedb` (with the `MD_PRICEDB_*` and `MD_TOR_SOCKS` settings above). The alternative source is then contacted only after CoinGecko's price request has failed two cycles in a row (an outage, a refused key or a spent budget), and its file is published until CoinGecko answers again with usable prices. An answer counts only if it carries usable prices (dollar prices for at least half the catalog, the newest within the 5-minute limit): an HTTP success with an empty or stale answer is a failure, for CoinGecko and for each route of the alternative source alike, which then moves to its next route (never to a direct connection unless `MD_PRICEDB_DIRECT=yes`). It keeps its own state file (`state.json.backup`), so values from the two sources are never mixed. While CoinGecko works, nothing is sent to the backup.

## Community update

```sh
node format-update.mjs /opt/privacysafe-locker/public-data/market-prices.json
```

Prints the CIA community update from the public file, in the approved template, for you to review and post. It makes no requests and posts nothing.

## x402

`MD_TRANSPORT=x402` is refused: its budget is zero, and the service never pays or signs anything. Paying for market data with x402 is not implemented.

## Tests

```sh
node --test updater.test.mjs
```

The tests use fixtures and a synthetic key, and check that the key appears only in the request header, never in a URL, error or file.

The full live check and the production privacy check, step by step: docs/PRODUCTION_VERIFICATION.md.
