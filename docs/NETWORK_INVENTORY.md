<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
# Network connection inventory

Every intentional network connection made by each component. Anything not listed here is unexpected; `server/no-third-party.test.js` and the invariant tests check the main points automatically.

## At runtime

In a PRODUCTION deployment (access on), Locker runs as two services with separate users and data: the **issuer** (access, allowances, Privacy Pass signing; `/api/access/`, `/api/provision/`, `/.well-known/private-token-issuer-directory`) and the **upload service** (encrypted Lockers; everything else). The web server sends each path to its service, so browsers see one origin. Uploads carry an anonymous Privacy Pass token, never the access credential; there is no direct-authorization fallback. Without access (`--open`), one service does both and no token is needed.

| Component | Destination | Purpose | What is sent |
|---|---|---|---|
| Web client | Its own Locker origin only | `GET /settings.json`, `GET /api/identifier-namespace`, `GET /store/<id>`, `POST /del`, `GET /s/<code>`, `GET /api/short/<code or lookup value>` (short links only, after Open or after the key is entered; never a link secret); its own scripts, styles, fonts, images and sounds | Never keys, passphrases or link fragments |
| Web client, access (issuer) | Its own origin: `/api/access/*` (sign-in, setup, recovery, revocation) and `GET/POST /api/access/upload-token` | Proving access and getting a blinded Privacy Pass token for one size class | Access challenge answers and a blinded token request. The issuer never sees the token or the Locker it is used for |
| Web client, uploads (upload service) | Its own origin: `GET /api/upload/epoch`, `POST /up` or `/up/begin`, `/up/segment`, `/up/finish` | Checking the published key digest, then uploading the encrypted container | The anonymous token (`Authorization: PrivateToken`) and the ciphertext size. Never the access code, session or any access identifier |
| Web client | Links the person chooses to follow (help, licenses, contact-card services, wallets) | Navigation only | Nothing until clicked |
| About page (`/about/`) | Its own origin only: the page, `about.css`, `page.js`, `lightbox.js`, its images, the font, and videos, posters and captions only when a video is played or downloaded (nothing is preloaded) | Information, demonstrations, plans and FAQ | Nothing about the visitor: no analytics, no cookies, no storage, no request to any other site. Links (Notify me, policies, social profiles, share targets) open in a new tab with no referrer, only when clicked. The share control sends only the page's canonical address |
| Web client | Its own origin: `GET /public-data/market-prices.json` | Shared market prices for Crypto & Payments. Every page fetches it at start and then every 60 seconds while visible, paused while hidden, whether or not payments are used; payment code only reads the copy it already has and never starts a request | Nothing: no cookies, no referrer, the same request for everyone |
| Issuer and upload services | None (outbound) | They only listen on loopback behind the web server and make no outbound requests | Nothing |
| Market-data service (optional, off until the operator adds a key; own user `locker-market`) | `https://pro-api.coingecko.com/api/v3` only, fixed paths, no redirects; or, if the operator chooses the alternative source, only the URLs in `MD_PRICEDB_URL` (an onion address through the local Tor SOCKS port) and, when that isn't working, `MD_PRICEDB_FALLBACK_URL` (through Tor too; without Tor only if `MD_PRICEDB_DIRECT=yes`). With `MD_BACKUP_SOURCE=pricedb`, CoinGecko stays the source and those URLs are contacted only while CoinGecko's price request keeps failing. An answer counts as working only if it carries usable prices (at least half the catalog, current): an HTTP success with an empty or stale answer neither ends a failure run nor counts as a route recovering. With Tor configured and `MD_PRICEDB_DIRECT` unset, every route goes through Tor; there is no direct fallback | Public prices for the fixed list of 13 coins and the CIA token, in fixed batches on a fixed schedule (tools/market-data/README.md) | CoinGecko: the operator's API key (header only) and the fixed catalog. Alternative source: the fixed catalog only, no key. Nothing about Locker users, and nothing that changes with their activity |
| Browser extension | The Locker server the person chooses (the field starts at the PrivacySafe service; any server works) | `GET /settings.json`, `GET /api/identifier-namespace`, `/api/access/*`, upload token and upload routes, `GET /store/<id>` | As the web client (its own bundled encryption and Privacy Pass code) |
| WordPress plugin | The configured Locker's provisioning endpoint | Creating invitations, authenticated with its own scoped token | Tier, redeem-by time, invitation verifier or management reference, and a one-time session (epoch and nonce); never names, emails, WordPress identifiers or payment details |
| Nearby (beta, on by default) | The other device directly (WebRTC) | Encrypted transfer | Pairing details travel by camera codes; no signaling, STUN or TURN server; Locker infrastructure is not contacted |
| Hide or reveal (beta) | None | Everything is local | Nothing |
| Camera Codes | None | Screen to camera | No network transfer |
| Tor ingress (optional) | The local Tor daemon to nginx on loopback | Onion access | As the web client |
| Abuse protection guard (`privacysafe-locker-guard`, own user `locker-guard`, no capabilities) | None: no network connections (systemd `IPAddressDeny=any`; local sockets, and netlink only to read this server's own addresses) | Receives refusal events from nginx and abuse reports from the Locker services over a local socket; sends block decisions to the enforcement helper over another | The source address and a fixed reason category; never sent anywhere, never logged |
| Enforcement helper (`privacysafe-locker-enforce`, own user `locker-enforce`, `CAP_NET_ADMIN`; nftables backend only) | None: no network connections (`IPAddressDeny=any`; its own Unix socket and the kernel's netlink) | Manages Locker's own nftables table on the guard's validated requests | Addresses to block or unblock, with a time and a category; never sent anywhere, never logged |
| Web server and Locker services, to the guard | Its local events socket (`/run/privacysafe-locker-guard/events.sock`) | A request refused for a per-source limit; repeated upload abuse; the defense mode | The TCP peer address and a category; nothing about the request, a Locker or a key. Loopback (onion) traffic is never reported |
| ASN dataset updates (off unless the administrator sets `asn_update_url`) | The address the administrator configures | Routing data for ASN blocks | Nothing about visitors: a plain download, independent of any request |

## Host maintenance installed by install.sh (not the application)

| Job | Destination | Purpose |
|---|---|---|
| unattended-upgrades (daily) | The distribution's mirrors, nginx.org and the Tor Project's repository when used | Security updates |
| `privacysafe-locker-update.timer` (daily) | nodejs.org (signed checksum list and the release), nginx.org and the Tor Project (their signing keys) | Keeps the Node.js runtime on the newest verified 26.x release; re-verifies upstream signing keys |
| Certbot timer | Let's Encrypt | Certificate renewal |
| Tor | The Tor network | Onion service |

None of these carries anything about Locker's visitors or their activity.

## At build and installation time (not at runtime)

| Tool | Destination | Purpose |
|---|---|---|
| `npm ci` in `server/` | The npm registry | Installs the pinned versions in `package-lock.json` (no install scripts run with `--ignore-scripts`) |
| `deploy/bootstrap-host.py` (run by `install.sh`) | The distribution's package mirrors; nginx.org and the Tor Project (signing keys and packages, unless the distribution's are chosen); nodejs.org (the official runtime, signature-checked); Let's Encrypt (Certbot) | Packages, the Node.js runtime and the TLS certificate |
| `server/privacy-pass-lab/prepare-local.sh --fetch` | The npm registry | The pinned Privacy Pass library and its dependencies, checked against their integrity hashes |
| Tor, when installed | The Tor network | Onion service |
| Documentation build | None | Uses the local Python Markdown package |

## Never

Analytics, telemetry, error reporting, update checks by the application or the browser code (the host maintenance jobs above are the server's), remote fonts or scripts, CDNs, third-party CAPTCHA, external AI services, licensing or entitlement checks against Ivy Cyber, or any mandatory call to Ivy Cyber services.

## Hosted transport

The web and extension upload transport rejects redirects and omits cookies and referrers. Web access requests, owner downloads and delete requests also reject redirects. Cleartext HTTP is allowed only for v3 onion origins and loopback development. The Privacy Pass issuer directory and challenge are public and shared by everyone in an epoch; the authenticated issuance request (to the issuer) and the anonymous upload (to the upload service) are separate HTTP requests to separate services. Anonymous upload authorization is not network anonymity. Both services share one web address, and a browser may send the issuance request and the upload over the same connection from the same address; someone who can watch traffic at the server, or the network, may match an upload to an issuance by connection, timing, size class or address (UNLINKABLE_AUTHORIZATION.md, What it does not hide). Use Tor to hide your address from the server and the network.
