# Administrator settings and limits

In `server/server.conf` (private JSON): `maximum_file_size` is the maximum ciphertext payload in bytes, `lifecycle.retention_seconds` is the retention period (default 86400 = 24 hours), `lifecycle.cleanup_interval_seconds` is the recommended cleanup cadence (default 60 seconds), and `upload_rate_limit.max_requests` and `upload_rate_limit.window_seconds` govern upload attempts. `access.support_email` controls support contact display. This configuration is **not** exposed publicly; `/settings.json` returns only safe display settings. The Settings panel in the web client is read-only, not an administrative control panel.

The server automatically cleans up on startup and every `lifecycle.cleanup_interval_seconds`. Do not retain old cron jobs, which could delete files contrary to the new settings. The optional `node locker-cleanup.js /absolute/path/to/server.conf` is for manual administration. GET `/store/:ident` independently refuses expired files immediately, even before a cleanup run. The cleanup command only deletes expired or oversized opaque Locker objects inside the configured upload directory; it leaves reservation pruning to the single serving Node process. Closed-day and obsolete legacy reservations are removed by the server sweep; see `IDENTIFIER_NAMESPACES.md`. If you used hard-coded cron cleanup jobs with an older version, remove them. Existing stored files with per-object expiry records use their stored expiry. The server deliberately normalizes encrypted file mtimes; rely on the private reservation records for ordinary retention decisions.


The client Settings panel displays the actual configured maximum file size and retention fetched from the server. Static copy was changed to avoid misrepresenting limits. Test the settings UI under both root and recipient-share-link routes and run an ordinary upload/download/decryption browser test before production.

## Deployment: TEST or PRODUCTION

`deployment` is `"test"` (free and open to everyone: no access, no issuer service, `upload_authorization` `direct`) or `"production"` (access-controlled: invitations, tiers and anonymous upload authorization). The installer writes it; the server refuses a configuration that contradicts it (for example `"test"` with access on). A configuration without it is an older install and keeps its behavior. The installer derives the size and expiry settings from the service plans the server enforces (below): on TEST, the Free plan (25 MB exactly: `display_file_size` with `"exact": true`, so `maximum_plaintext_file_size` is 26,214,400; 24 hours by default and at most 3 days, `lifecycle.max_retention_seconds` 259,200) and a service-wide budget of 2 GiB of new ciphertext in any 10 minutes (`ddos.upload_bytes_per_10_minutes`); on PRODUCTION, the available paid plans (100 MB with one unit of rounding; at most 30 days, Pro's longest expiry, as the service-wide ceiling). Every value can be changed within its limits; the recommended plans are only where the installer starts.

## Service plans

`service_plans` holds the plans: `plans` with the stable internal IDs `free`, `starter`, `plus`, `max` and `pro` (display names are free text, so a plan can be renamed without breaking grants), `free_abuse` (the free service's per-address secondary threshold), and `paid_plans_announcement`. Each plan has exactly these keys:

| Key | Meaning | Recommended (Free / Starter / Plus / Max / Pro) |
|---|---|---|
| `name` | Display name, plain text, up to 40 characters | Free / Starter / Plus / Max / Pro |
| `availability` | `available`, `coming_soon` or `disabled` | TEST: Free available, paid coming soon; PRODUCTION: paid available, Free disabled |
| `uploads` | Uploads per allowance period, or `"unlimited"` | 6 / 24 / 64 / 128 / unlimited |
| `upload_allowance_bytes` | Encrypted bytes per allowance period | 150 MiB / 1 GiB / 4 GiB / 10 GiB / 50 GiB |
| `allowance_period_seconds` | Refill period, whole quarter hours, 1 hour to 30 days | 86,400 (24 hours) |
| `max_upload_bytes` | Largest single upload | 25 MiB / 100 MiB for every paid plan |
| `default_retention_seconds` | Preselected expiry | 86,400 (24 hours) for all five |
| `max_retention_seconds` | Longest expiry a sender may choose, up to 90 days | 3 / 7 / 14 / 21 / 30 days |
| `concurrent_uploads` | Uploads at once per person | 1 / 1 / 2 / 3 / 4 |
| `default_views`, `max_views`, `unlimited_views` | Opens: default (`"unlimited"` or a number), the most a sender may set (up to 9,999), and whether unlimited is allowed | unlimited, 9,999, true |
| `purchase_url` | Optional https:// page for the plan (paid plans), or null | null |

The server checks every rule at start (`server/service-plans.js`) and refuses a configuration that breaks one; the installer and `privacysafe-locker-admin configure` use the same rules (`deploy/service_plans.py`, tested against the server's). A configuration without `service_plans` (an older install) gets the recommended plans for its deployment. Only the public view reaches browsers through `/settings.json` (`plans`: names, allowances, sizes, expiries, opens, availability, the announcement and the signup address): never the abuse thresholds or exempt networks.

The plans' sizes are clipped to the server's own `maximum_file_size` and its expiries to `lifecycle.max_retention_seconds`, so a plan never promises more than the server accepts; raise those (installer `--max-size` and `--max-retention-days`, 1 to 90) when a plan needs more. Changing a plan never shortens a Locker that already exists, and access grants keep their plan (with its new allowances) and any custom limits.

`paid_plans_announcement` (free deployments): show the paid plans as **Coming soon** in Plans & FAQ and with the mailing-list invitation. The installer asks "Announce paid plans as coming soon?" after a signup page is given (default yes) and otherwise leaves it off, so an independent server shows no one else's plans; `--announce-paid-plans` or `--no-announce-paid-plans` (`install.py --paid-plans-announcement yes|no`) set it unattended.

Where to change them:

- **Guided installer**, step 2 "Service plans": 1 Use recommended defaults, 2 Customize service plans. The customize menu lists the five plans (each: edit name, availability, uploads or unlimited, data allowance, allowance period, largest upload, default and longest expiry, uploads at once, opens, purchase address; or restore its recommended values), 6 Free-service abuse protection, 7 Global service limits, 8 Review all plans, 9 Restore recommended defaults and 0 Save and continue. Sizes are typed like `25 MiB`, `150 MB` or `1 GiB` (binary units) and durations like `12h`, `24h` or `3d`; a malformed answer is asked again. The review step shows the plans table and the most one person can keep stored at once; "Change" can return to step 2.
- **Advanced installer**: the same step, plus storage ceilings and the rest of the advanced settings.
- **Unattended**: `install.sh --service-plans FILE` (made with `python3 deploy/service_plans.py edit FILE`; the file may also carry `ddos` global limits). The older `--max-size`, `--retention-hours` and `--max-retention-days` change the plans the server enforces.
- **After installation**: `sudo privacysafe-locker-admin configure` opens the same editor; `--show` prints the configured and running plans; `--file FILE --yes` applies a file; `--defaults --yes` restores PrivacySafe's recommended plans. It validates with the server's own rules, writes every service configuration atomically (owner and mode kept), restarts the services and checks that the running server offers the new plans; if any step fails it puts the previous configuration back and restarts with it.

### Global service limits

They take precedence over every plan. In `ddos`: `max_active_uploads` (uploads at once across the whole service, default 8), `max_active_downloads` (32), `max_upload_starts_per_minute` (240), `max_requests_per_second` (1,000), and the storage thresholds as percentages of the storage filesystem in use: `storage_warning_percent` 70 and `storage_elevated_percent` 80 (reported by `privacysafe-locker-admin doctor`), `storage_restrict_percent` 85 and `storage_emergency_percent` 90 (new uploads wait with "Locker is busy. Try again shortly." until space is freed; reading and deleting always continue). Capacity-test before raising any of them.

The upload limit applies to new uploads only. Stored Lockers are judged against the format's absolute ceiling (2 GiB plus the 4-byte prefix), so lowering the limit never deletes or hides existing, valid Lockers.

## Abuse protection and service-wide limits

`abuse_protection.events_socket` is where the Locker services report abuse to the local guard and read its defense mode (docs/ABUSE_PROTECTION.md; the guard's own settings are in `/etc/privacysafe-locker/abuse.conf`). In `ddos`, besides the concurrency and timeout settings: `max_store_bytes` (all stored ciphertext together; 0 = only the free-disk reserve), `max_stored_objects` (default 100,000), `min_free_inodes_percent` (default 5), `upload_bytes_per_10_minutes` (0 = off) `transport_share_percent` (default 75: neither clearnet nor onion visitors can take more than this share of upload or download slots), and the service-wide request ceilings: `max_requests_per_second` (default 1,000), `max_inflight_requests` (512), `max_upload_starts_per_minute` (240), `max_download_starts_per_minute` (2,400), `max_authorization_requests_per_minute` (1,200, access and provisioning) and `max_download_bytes_per_second` (52,428,800, all downloads together; 0 turns any of these off). A refusal is a 503 and an aggregate count, never anything about a visitor. These count and sum; they keep nothing about anyone. The installer sets the storage ceilings with `--max-store-gb` and `--max-stored-lockers`.

### nginx edge budget

nginx passes every request bound for the Locker services through one service-wide budget before it reaches them (docs/ABUSE_PROTECTION.md, Service-wide limits). Installer flags: `--edge-rate` (requests per second, default 1,000, 10 to 100,000), `--edge-burst` (default 2,000) and `--edge-connections` (requests at once, default 1,024, 16 to 100,000). The budget is keyed on a constant, never on a visitor; a refusal is a 503 with `Retry-After` and is never reported to the guard. Apache has no equivalent; the Node services' own ceilings above apply with either web server.

### Upload rate: which limit a visitor meets

Two per-visitor upload limits exist. nginx allows 6 upload requests per minute per address with a burst of 10 (`install.py --public-upload-rate`), and the Locker service's own `upload_rate_limit` (default 30 per minute) sits behind it as a backstop for deployments without nginx. With the generated nginx site, nginx's limit is always the one a visitor meets first, so the Settings panel does not show an upload rate: showing the Node value would overstate what a visitor can do. Change nginx's rate with `--public-upload-rate` at installation.

## Short links

On by default: `"short_links": {"enabled": true, "domain": "<the Locker's host>"}`. With a short-link domain of your own (installer step 2, or `--short-domain`): `"domain": "<that domain>"`, plus `"www": true` when its `www` name is served too; browsers on the public site then make short links on that domain, onion visitors never do (docs/SHORT_LINKS.md). A configuration without the key gets the same default at start. Turn them off with `install.py --disable-short-links` (`install.sh --no-short-links`, or the Advanced settings question) or `"enabled": false`. The secret always stays after `#` and never reaches the server; the server keeps only short-lived records that point to a Locker's public ID and are deleted with it (docs/SHORT_LINKS.md).

## Mailing-list invitation (free deployments, optional)

`"mailing_list": {"enabled": true, "url": "https://example.org/locker-updates/"}` offers visitors of a free (TEST) deployment an optional invitation to the operator's own signup page: "Get PrivacySafe updates. Be notified when paid plans launch." with **Notify me** and **Continue for free**. It appears in place of the access screen, at most once per browser session, only on the home screen before anything is written or chosen (never to a recipient opening a Locker, never during other work), and Settings keeps a **Get updates** link. Off by default; it is never shown on a PRODUCTION deployment or anywhere access is needed (the access screen stays), and it is suppressed when `enabled` is false or the address is missing.

Locker never collects, receives or stores an email address. **Notify me** is a plain link to the configured page, opened in a new tab with no opener and no referrer; nothing is fetched from that site before a visitor chooses it, and no visitor-specific value is added to the address (a fixed parameter such as `?product=locker`, the same for everyone, is fine). The only state is one `sessionStorage` flag in the visitor's tab so it isn't shown again; nothing about the invitation is sent to the server. The address must be `https://` with a host name and no user name or password, at most 2,048 characters; anything else is refused at start. The subscription itself, its consent, confirmation and privacy notice belong to the operator's separate page and mailing-list service, not to Locker.

Installer: guided setup asks "Signup form URL (optional):" when TEST is chosen (Enter skips it); unattended, `--mailing-list-url URL`. To change or turn it off later, edit `mailing_list` in `server.conf` and restart (`sudo systemctl restart privacysafe-locker`); upgrades keep it. Independent installations never point anywhere unless their administrator sets an address.

## Market prices (advanced, optional)

Crypto & Payments work without market prices. The guided installer does not ask about them; Advanced settings > Market prices offers **CoinGecko** (a Pro API key, typed hidden or given with `--coingecko-key-file`, a root-owned file with mode 0400 or 0600; the installer copies it to `/etc/privacysafe-locker/coingecko.key`, root only), **Other configured provider** (an https:// or onion address of a provider that publishes the same price file), or **Disabled** (the default). Non-interactively: `--prices coingecko --coingecko-key-file FILE`, `--prices default --price-url URL`, or `--prices none`. The key is sent only in a request header from the separate market-data service, never to browsers, and never appears in logs or in the public price file (tools/market-data/README.md).

## Expiry, time zone and view limits

`lifecycle.retention_seconds` is the default expiry (24 hours). People can choose an expiry up to their plan's longest expiry, and never past `lifecycle.max_retention_seconds` (up to 7,776,000 seconds, 90 days; the installer sets it from the plans). The choices are built from the plan in effect, with its default preselected. `lifecycle.timezone` (an IANA name such as `America/New_York`) is the time zone the expiry picker starts in; people can pick another, and that choice stays in their browser. View limits run from 1 to 9,999; the encrypted file is deleted straight after its last permitted download.


## Displayed limits and automatic round-up (GB, MB, KB, B)

The public displayed size is configured using `display_file_size: {"value": 100, "unit": "MB"}`. With `"exact": true` (TEST deployments), the displayed size is the plaintext limit itself, with no round-up: 25 MB accepts exactly 26,214,400 bytes before encryption. The server can't see plaintext sizes: it enforces the matching ciphertext ceiling (the padded size class plus format overhead), and the browser and the extension refuse a larger file before encrypting it. Valid units are **binary** `GB` (1,073,741,824 bytes), `MB` (1,048,576 bytes), `KB` (1,024 bytes), and `B` (1 byte), shown in the interface as GB, MB and KB. **100 MB** is the default displayed label. The backend accepts plaintext through the next integer unit **inclusive**: `value * unit_in_bytes + margin`, where margin is 100 MB for GB and otherwise one displayed unit. Thus 100.999999 MB, 64.999999 KB, or (in the integer byte case) 65 bytes can all be uploaded under corresponding 64-unit settings. It is impossible to have fractional stored bytes, so byte-scale round-up intentionally accepts one additional whole byte.

Ciphertext has a **separate** maximum of **maximum accepted plaintext + one
additional rounding increment + authenticated encryption overhead**. For GB,
that increment is a tenth of a GB (107,374,182 bytes); for MB/KB/B, it is one respective binary
unit. Maximum encryption overhead is calculated as 24 bytes for the PLK3
header, up to 4096 metadata bytes, a 16-byte metadata tag, and 16 bytes for
each 1 MiB chunk. Example: 1 GB displayed -> 1.1 GB plaintext accepted ->
1.2 GB **plus actual format overhead** encrypted-upload allowance. A 64 B
setting accepts 65 B plaintext and a 66 B base encrypted allowance **plus
format overhead**. The reverse proxy receives a separate multipart framing
allowance. The four-byte on-disk `PSF\0` prefix is added by the server and is
not included in the incoming multipart file payload.

The installer exposes `--max-size N --max-unit GB|MB|KB|B`. Examples: `--max-size 1 --max-unit GB`, `--max-size 64 --max-unit MB`, `--max-size 512 --max-unit KB`, `--max-size 1024 --max-unit B`. The installer calculates all backend and proxy limits together. Changing the limit by hand requires updating the display object, plaintext bytes, ciphertext bytes, and proxy ceiling coherently. Settings are checked on startup. Do not rename MB to MiB: they are not equivalent.

New uploads use authenticated 1 MiB-chunk AES-256-GCM encryption and older AES-CCM links are intentionally unsupported.

For an advertised **1 GB**, the maximum accepted plaintext is exactly **1,181,116,006 bytes** (1 GiB plus a tenth), not 2 GB. The installer independently allows **1,288,512,356 bytes** of ciphertext (including PLK3 overhead), and calculates a larger proxy request limit. GB is configuration-only until real lower-memory browser and end-to-end deployment testing is complete. Values producing a ciphertext ceiling above 2 GiB are rejected; GB-scale browser uploads are not production-validated.


Latest byte-precise rounding specification: see `SIZE_LIMITS.md`.


## Paths

`path` names every folder the server uses. All must be distinct, none may be nested inside another or inside `client`, and none may be a symbolic link; the server refuses to start otherwise. `store` and `temp` must be on the same filesystem (publishing is an atomic rename).

| Key | Contents |
|---|---|
| `store` | Published encrypted Lockers (served only through `GET /store/<id>`, never from disk by nginx) |
| `temp` | Uploads in progress |
| `reservations` | Identifier reservations for the current namespace day |
| `short_links` | Short-link codes, when short links are enabled |
| `client` | The web client (read-only) |

`market_data.file` (optional) is the public price file written by the market-data service (`tools/market-data`), served as `/public-data/market-prices.json` (at most 64 KiB, checked as JSON, one shared ETag, cached 30 seconds). It must be outside every private folder. Without it that address answers 404 and currency conversion is off. The installer sets it to `<prefix>/public-data/market-prices.json`.

`access.accounts_dir` holds access grants. The installer places all private folders in one randomly named folder inside `--data-dir`, created once and never renamed. The old key `path.i` is refused.

## Cross-site requests

The server refuses state-changing requests (`POST` and similar) and downloads (`GET /store/<id>`, which can use up a view) that a browser marks as coming from another site: `Sec-Fetch-Site` must be `same-origin` or `none`, or, on browsers without it, `Origin` must be this server's origin (`public_origin`, the onion address, or the request host). Requests with neither header are not browser cross-site requests (for example, the shop's provisioning calls) and rely on their own credentials. This is protection against cross-site requests, not authentication.

## About page

`/about/` is Locker's public About page: what Locker is, the demonstration videos, the plan comparison, the FAQ and, where turned on, the PrivacySafe team, ecosystem and newsletter. The home screen links to it (**About Locker**, and **Plans & FAQ** for the plan comparison at `/about/#plans`); the page's **Open Locker** returns to the app. When something is in progress in the app (text written, a file chosen, an upload running, a Locker open), the links open the page in a new tab so nothing is lost; nothing from the app goes with them.

The server renders the page from this configuration (`server/about-page.js`), so every plan name, number, period, availability, price, purchase page, policy link and the onion address is the one the service enforces. It reads only public settings, never a grant, balance, session or abuse threshold, runs no analytics and makes no request to another site; it works the same over the onion service. Settings:

```json
"about": {"enabled": true, "privacysafe": false}
```

`privacysafe: true` shows the PrivacySafe team, ecosystem and newsletter sections and the social links (PrivacySafe's own deployments; installer `--about-privacysafe`). Off by default, so an independent server never advertises anyone else's products. `enabled: false` turns the page off (404). The paid-plans announcement and **Notify me** follow `service_plans.paid_plans_announcement` and `mailing_list` (above); a plan's **Get** button appears only for an available plan with a `purchase_url`, and its `price` (plain text such as "$5 a month") only for an available plan.

Search engines may index the About page and `/sitemap.xml` (robots.txt allows `/about/` for general crawlers, and the server adds its `Sitemap:` line; the rest of the service stays `noindex`). `/llms.txt` is a plain summary for language-model agents, made from this configuration: what Locker is, the About page, the plans, the documentation and policies, and a warning never to open, fetch or share Locker links. AI agents may read robots.txt and llms.txt and are refused everywhere else (AI_EXCLUSION.md). The videos are in `client/about/media/` with `videos.json` (title, description, size, duration and dimensions taken from the files), posters and WebVTT captions. With the generated nginx site, nginx serves them from disk with limits of their own (at most 64 at once for everyone, 2 per address, 1 MB/s each after the first 2 MB), so promotional traffic never uses the Locker service's transfer slots or edge budget; with Apache, the Locker service serves them, at most 24 at once.

## Operator links

The footer's **Privacy & Terms** and **Report Abuse**, and the About page's policy links, belong to whoever runs the server. Set them in `links` (installer: `--privacy-url`, `--terms-url`, `--security-url`, `--abuse-url`; the guided installer asks in step 6):

```json
"links": {"privacy": "https://example.org/privacy", "terms": "https://example.org/terms", "security": "https://example.org/security", "abuse": "mailto:abuse@example.org"}
```

Locker links to these pages and never copies or embeds them. `privacy`, `terms` and `security` must be https: pages; `abuse` may be https: or mailto:. Without `abuse`, Report Abuse and Report this Locker use the support address (`access.support_email`). For Ivy Cyber's hosted Locker, `abuse` is https://ivycyber.com/abuse.

## Hide or reveal (beta)

**Hide or reveal** appears among the private tools, marked Beta: hiding an encrypted message in a photo or in text, revealing it, and inspecting files and text for hidden content. Everything runs in the visitor's browser; the server only serves the code. On by default and marked Beta in the interface. Set `"steganography": {"enabled": false}` to turn it off; when off, the tool and its code are not loaded at all. See docs/STEGANOGRAPHY.md.

## Access request limit

`"access": {"attempts_per_hour": 180}` sets how many access requests (sign-in, invitations, setup, recovery) one network address may make in an hour; the default is 180. Raise it where many customers share one address (for example behind a carrier NAT) or on a test server; 10 to 100,000.

## Privacy Pass token prefetch

With access turned on, `"privacy_pass": {"prefetch": true}` in the upload service's `server.conf` lets the browser get its anonymous upload token when a file is chosen instead of when Lock is pressed. Off by default. An unused or canceled prefetched token can still count against the allowance, so turn it on only if that is acceptable. See docs/PRIVACY_PASS_DEPLOYMENT.md.

## Help guides and onion links

`"links": {"help": "https://privacysafe.app/docs/locker/"}` sets where the help links go (https only; that is the default). For visitors who come over this server's onion site, `"onion_links"` maps the operator's other sites to their onion addresses, so those links stay on Tor's onion network:

```json
"onion_links": {
  "https://ivycyber.com": "http://<56 characters>.onion",
  "https://privacysafe.app": "http://<56 characters>.onion"
}
```

Keys are bare https origins and values v3 onion origins; every link to a mapped origin keeps its path (`https://privacysafe.app/docs/locker/access.html` becomes `http://<onion>/docs/locker/access.html`). Nothing is hardcoded: when an onion address changes, edit this setting and restart. The map is sent only to visitors on this server's onion site; anything malformed is left out.
