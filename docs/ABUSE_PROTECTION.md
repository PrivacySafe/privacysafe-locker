# Abuse and denial-of-service protection

PrivacySafe Locker defends itself against floods, botnets, and abusive automated clients without keeping a history of who visits. The rule it follows: **remember the abuse only for as long as necessary to stop it.** Automatic blocks rest on verified, observed abuse alone; they are temporary, live only in memory, and are forgotten the moment they end. Long-term blocks are always an explicit decision of the system administrator. No setting, deployment, or installation choice changes any of this.

Locker uses short-lived network information to protect the service. Automatically detected abusive IP addresses may be blocked for a while; those records expire and are not kept as visitor logs. Administrators may block IP addresses, networks, and autonomous systems (ASNs) explicitly. Nothing in abuse protection is associated with a Locker, its contents, a key, or an access credential.

## Layers

```text
Internet
  |  kernel (nftables, Locker's own table; only traffic addressed to this server, never forwarded traffic):
  |  administrator and automatic blocks, a new-connection throttle and a connection cap per address
  |  (throttles drop, they never block anyone), and an anonymous service-wide ceiling on new connections
  v
nginx: per-source request and connection limits; administrator blocks (its own copy, so they hold
  without the guard, and timed ones end on nginx's own clock); every refusal of a completed request
  is reported to the guard
  v
nginx edge budget: one service-wide request and connection budget for everything bound for the
  Locker services; when it is used up, 503 with Retry-After, never reported, never a block
  v
Locker services: service-wide request, in-flight, upload-start, download-start, access-request and
  download-bandwidth ceilings; upload rate limits; admission (concurrency, disk, inodes, stored
  Lockers, a service-wide upload budget, clearnet and onion shares); repeated abuse is reported
  v
encrypted storage
```

No layer depends on another to keep working: if the guard stops, the kernel's sets, nginx's limits and its copy of the administrator blocks, and the services' limits all go on, the site stays up, and `abuse-doctor` and `verify-install.py` report the problem. Upstream network saturation (more traffic than the server's link carries) can't be solved on the server; ask your hosting provider about network-level mitigation.

## Privileges

Abuse protection is split so that the part facing the internet has no privileges:

- **The guard** (`privacysafe-locker-guard`, user `locker-guard`) parses abuse events, keeps the short-lived evidence, decides, and answers the administrator. It has **no capabilities and no root**, no network access of its own (`IPAddressDeny=any`), a read-only system, and an exposure score of 1.1 in `systemd-analyze security`.
- **The enforcement helper** (`privacysafe-locker-enforce`, user `locker-enforce`, nftables backend only) is the only part with `CAP_NET_ADMIN`. It reads `abuse.conf` itself, accepts a fixed set of JSON requests on a socket only the guard's user can open (`/run/privacysafe-locker-enforce/enforce.sock`, mode 0660, group `locker-enforce`, whose only member is `locker-guard`), and handles them one at a time: load Locker's table, add automatic blocks (a validated address, 60 seconds to 24 hours, one of the fixed categories, within the service-wide ceiling), remove automatic blocks inside given networks or all of them and confirm they are gone, replace the administrator and trusted sets as a whole and confirm the counts, and report counts. It has no other inputs: no file paths, no table or set names, no nft syntax, no commands.

**The residual privilege, plainly:** `CAP_NET_ADMIN` in the host's network namespace allows far more than editing one nftables table (any firewall rule, routes, interfaces). The kernel does not confine it to Locker's table, and naming a dedicated table doesn't either. What confines the helper is its small, fixed request set, its systemd sandbox (no capability but this one, no network sockets but netlink and its own Unix socket, a read-only system, no devices, a system-call filter), and that all parsing of internet-facing input happens elsewhere, in the unprivileged guard and the web server. With the website-only (HTTP) backend there is no helper and no privilege at all.

nft reads its input only from regular files. The helper writes each batch to a file created with `O_EXCL` in a private folder (`/run/privacysafe-locker-enforce/stage`, 0700) that must be memory-backed: the helper refuses to start if it is not on tmpfs, is a link, or is open to others, and deletes leftovers from a crash at start. The file is deleted as soon as nft has read it. No address ever appears in a program's arguments. These files are never in backups or diagnostic bundles; a process with root on the host could still read memory or the folder while a batch is staged, which no design on that host can rule out.

## The guard's sockets

- `events.sock` in `/run/privacysafe-locker-guard` (mode 0660, group `locker-guard-events`, which the web server's user and the Locker service users join; this folder holds nothing else, so a container may mount it): nginx reports requests it refused for a per-source limit (the TCP peer address and a category, nothing else), the Locker services report repeated abuse they see, and with the HTTP backend the web server asks about each request. A bounded HTTP endpoint that answers at once; no event waits for the firewall.
- `admin.sock` in `/run/privacysafe-locker-guard-admin` (folder 0700, socket 0600): administrator commands, from `privacysafe-locker-admin`, which runs them as `locker-guard`.

## Automatic blocks

**Verified evidence only.** A source address in a packet is not proof that the source sent it. So the kernel never blocks anyone on its own: excess new connections from one address are dropped for the moment (a throttle with a one-minute meter), and SYN floods are handled by the kernel's SYN cookies (`abuse-doctor` checks they are on). A block needs evidence about **completed** connections: refusals of finished requests by nginx, and abuse the Locker services see. A completed TCP handshake shows the peer receives replies, so the address is not forged.

**Evidence.** For each source, the guard counts refusals and abuse reports per category over a short window (60 seconds by default). Its evidence table is keyed by an HMAC of the address with a random key that exists only in memory and is replaced every hour, so the address itself is not kept as evidence. Counters reset with each window: nothing accumulates into a reputation, and one event (one failed upload, one 404, one 429, one malformed request) never blocks anyone. A decision needs at least 10 seconds of evidence (a full severe count excepted), so a short burst alone blocks no one.

| Category | Reported by | Evidence for a block (per minute) | Block |
|---|---|---|---|
| `request-flood` | nginx: per-source request limit | 120 refusals (1,200 or that pace: severe) | 5 min (severe: 1 h) |
| `download-flood` | nginx: `/store/` limits | 120 (1,200) | 5 min (1 h) |
| `connection-flood` | nginx: per-source connection limit | 60 (600) | 5 min (1 h) |
| `upload-flood` | nginx: upload limits; the application's upload rate limit | 30 (300) | 15 min (1 h) |
| `authorization-flood` | nginx: access endpoints; the application: refused upload authorization | 60 (600) | 15 min (1 h) |
| `protocol-abuse` | the application: malformed uploads | 60 (600) | 5 min (15 min) |
| `resource-exhaustion` | the application: oversized uploads after refusal | 10 (100) | 15 min (1 h) |
| `slow-connection-abuse` | reserved; no reporter yet (nginx's timeouts close slow clients) | | |

**Levels.** 5 minutes, 15 minutes, 1 hour, 6 hours, and 24 hours. The strength of the evidence in one window picks the level (the "severe" column): with the defaults the longest automatic block is 1 hour, and no setting allows more than 24 hours. Traffic from a source while it is blocked is never evidence (a person's retries and forged packets look alike there), so a block is never extended or raised, and the kernel and HTTP backends behave the same way. A source that resumes after its block ends is judged afresh, from nothing: there is no memory that it was ever blocked.

**Forgetting.** When a block runs out, the kernel (or, with the HTTP backend, the guard) deletes its entry. A restart or reboot clears every automatic block; that is intended. There is no expired-block table, no hash or filter of past addresses.

**Shared addresses.** Thresholds are far above what a person, a household, a university, or a carrier-grade NAT produces, and blocks are short. IPv6 blocks cover exactly the abusive address, never a /64 or any wider prefix, and there is no automatic network or ASN blocking: those are administrator decisions only. Tor, VPN, hosting, and data-center addresses are treated like any other: blocked only for their own observed abuse.

**Trusted proxy boundary.** The guard learns addresses only from nginx (its own TCP peer, `$remote_addr`) and from the Locker services, which honor `X-Forwarded-For` only from the local proxy, which overwrites it with the TCP peer. A visitor's own `X-Forwarded-For`, `X-Real-IP`, or `Forwarded` header can't name anyone else (tested in `tests/abuse/nginx_events.py`). IPv4-mapped IPv6 addresses are the same as IPv4.

**Bounded under load.** Decisions go to the helper through a queue of at most 8,192 addresses (one entry per address, so repeats collapse), sent in batches every tenth of a second, one request at a time: a flood of events becomes a few requests and at most one `nft` process at a time, never one per event (`tests/abuse/kernel_netns.py`: 3,000 sources in under 2 seconds, one nft process at most). When the queue is full, new decisions are dropped and counted (`enforcement_backlog`); the kernel throttles and service-wide limits keep working. Queued decisions older than a minute are dropped, so the queue is never a record.

**Capacity.** At most 65,536 automatic blocks at once, IPv4 and IPv6 together (`maximum_active_automatic_blocks`). The helper keeps the total under it; each family's kernel set is also capped at that size as a backstop. Kernel memory, measured: 65,536 entries with their reason take about 8.5 MB of slab memory (about 130 bytes each); the one-minute throttle meters (`maximum_tracked_sources`, 65,536 per family) are of the same order when full. A flood of new sources can never evict an existing block: when the ceiling is reached, new decisions are refused and counted (`block_capacity`).

## Administrator blocks

```sh
sudo privacysafe-locker-admin block-ip --duration 1h            # asks for the address (not shown)
sudo privacysafe-locker-admin block-ip 192.0.2.100 --duration 1h
sudo privacysafe-locker-admin unblock-ip 192.0.2.100
sudo privacysafe-locker-admin block-ip 2001:db8::100 --duration 1h
sudo privacysafe-locker-admin block-network 192.0.2.0/24 --duration 24h
sudo privacysafe-locker-admin unblock-network 192.0.2.0/24
sudo privacysafe-locker-admin block-asn AS64496 --duration 24h   # shows a preview first
sudo privacysafe-locker-admin block-asn AS64496 --permanent
sudo privacysafe-locker-admin unblock-asn AS64496 [--clear-automatic]
sudo privacysafe-locker-admin trust-network 198.51.100.0/28      # never blocked (narrow networks only)
sudo privacysafe-locker-admin clear-automatic [CIDR]
```

(All addresses and ASNs above are documentation examples.) Every block needs `--duration` or, explicitly, `--permanent`; there is no default. Timed rules are kept in memory (`/run/privacysafe-locker-guard-policy`): they survive a guard restart, not a reboot, unless you add `--persist`. Permanent rules are always saved. The saved file, `/var/lib/privacysafe-locker-guard/rules.json` (0600), holds only the rules in force now: it is replaced atomically, never copied, with no `.bak` or old versions, and a rule whose time passed while the guard was stopped is dropped at start, not restored. No reason text is asked for or stored.

**Requested and effective.** Each command reports what each enforcement layer confirmed: the kernel set (counted back by the helper) and the web server's copy. If a layer could not be confirmed, the command says `NOT APPLIED` and exits with status 1; the rule stays recorded and `abuse-doctor` reports the difference.

**Compiled, and enforced without the guard.** The rules in force are compiled into disjoint ranges with their end times and searched by bisection (well under a millisecond per check with thousands of rules), rebuilt only when a rule, the trusted networks, or the ASN dataset changes, or a timed rule ends; a lookup checks each range's own end time, so an ended rule never applies, even before the next rebuild. The same compiled rules are written for the web server in the memory-backed policy folder (`/run/privacysafe-locker-guard-policy`), and only explicit administrator rules are ever written there, never automatic blocks:

- `admin.geo` gives each address range an id: `p` for a permanent rule, or an id for its end time. `admin.map` matches that id only while nginx's own clock (`$msec`) is before the end time. So a timed block ends on time **inside the running nginx**, with no reload, even if the guard is stopped or a reload failed. A systemd path unit reloads nginx when the files change, after `nginx -t`.
- In the kernel, each administrator set element carries its own timeout, so the kernel ends a timed block by itself.
- `admin.json` holds the same rules with their end times for the Apache helper, which checks the end time at every lookup.
- An expiry timer (`privacysafe-locker-guard-expire.timer`, every 30 seconds, as the unprivileged `locker-guard` user) removes ended rules from the policy files and from the saved rules when the guard is not running, so an ended rule never lingers on disk or comes back at the guard's next start. While the guard runs, it does this itself.

**Failure policy:** with the guard stopped, administrator blocks hold (kernel set and web server copy) and timed ones still end on time (kernel timeouts, nginx's map, the Apache helper's end-time check, and the expiry timer for the files); automatic decisions pause, and nginx's own limits still apply. If `nginx -t` fails after a change, nginx keeps the configuration it already has, whose timed blocks still end on time, and the reload unit fails so `systemctl --failed` shows it.

**Four states, reported separately.** `abuse-status` shows, for administrator blocks: **requested** (the rules the administrator set), **generated** (the generation written to the policy files), **loaded** (the generation nginx last accepted, recorded by the reload unit in the root-owned `/run/privacysafe-locker-policy-state/nginx` as one overwritten line: `loaded`, `failed`, or `inactive`, the generation, and the time), and **effective** (what the kernel confirmed). `abuse-doctor` reports `FAIL` when the last reload failed and a `WARNING` when nginx has not yet loaded the current generation; `verify-install.py` checks that the loaded generation equals the generated one.

**Removing blocks.** What each removal takes with it:

| Command | Removes |
|---|---|
| `unblock-ip ADDR` | The rule, any automatic block of that address, its throttle meter, and its evidence |
| `unblock-network CIDR` | The rule, every automatic block inside it, and all evidence (evidence is keyed by an HMAC that can't be matched to a network, so the whole short-lived table is cleared; there is no reverse index from HMACs to addresses) |
| `unblock-asn ASN` | The rule only: independently justified automatic blocks inside its networks stay |
| `unblock-asn ASN --clear-automatic` | The rule, every automatic block inside its networks, and all evidence |
| `clear-automatic [CIDR]` | Automatic blocks (all, or inside CIDR) and the evidence; administrator rules stay |

Every removal first cancels queued decisions inside its range, then runs behind any batch already sent, so nothing queued before it can recreate the block. It is confirmed by reading the kernel back (`Confirmed removed from every enforcement layer`, or `NOT CONFIRMED` and exit status 1). Removing one address inside a broader rule says which rule still blocks it.

**Typing addresses privately.** Without the address on the command line, you're asked for it and it isn't shown, so it stays out of shell history, process lists, and sudo logs; it can also be piped on standard input. Locker keeps no command history. It can't control your terminal's scrollback, session recording, or the host's audit logs.

**Safety.** Loopback, link-local, and unspecified addresses are refused (local services and Tor use them); so is anything that includes the server's own address, a network broader than a /8 (IPv4) or a /16 (IPv6) without `--allow-broad`, and every address at once in any case. Blocking the address of your current SSH session needs `--force`. Trusted networks stay reachable even inside a blocked range, but still count against the connection cap and the service-wide ceiling; a trust rule can't override upstream firewalls or capacity limits.

## ASN blocks and routing data

ASN blocks need a local routing dataset; a visitor's address is never looked up anywhere. Install one you trust:

```sh
cat asn-ipv4.csv asn-ipv6.csv | sudo privacysafe-locker-admin asn-dataset install --source-date 2026-06-17
sudo privacysafe-locker-admin asn-dataset install < ip2asn-combined.tsv.gz --source-date 2026-12-14
sudo privacysafe-locker-admin asn-dataset preview AS64496
```

Accepted formats: range CSV (ip-location-db `asn-ipv4.csv` and `asn-ipv6.csv`, from RouteViews and DB-IP, CC BY 4.0), ip2asn TSV (iptoasn.com, from RouteViews; gzip is fine), RIPE RIS `riswhois` dumps, CAIDA RouteViews prefix-to-AS (`pfx2as`), or plain `prefix ASN` lines. A dataset is checked as a whole before it replaces the current one (size, entry count, unreadable lines); a bad file is refused and the last good dataset stays in force. An ASN's networks follow routing: a more specific prefix announced by another network inside one of its prefixes is left out, and prefixes announced by several origins are included and reported in the preview, with the number of IPv4 addresses and IPv6 blocks, the dataset's age, and any trusted networks it overlaps. If the dataset is missing or doesn't contain the ASN, the block is refused, and an existing ASN block that no longer resolves is reported as **not enforced** by `abuse-status` and `abuse-doctor`, never widened.

**Size and speed, measured with real routing data** (ip-location-db, 515,158 ranges: 411,961 IPv4 and 103,197 IPv6): installing takes about 3 seconds with a peak of about 270 MB in the guard (its limit is 512 MB); the installed copy is 8.7 MB (typed arrays) and loads in milliseconds; the guard uses about 120 MB afterwards. Resolving a large ASN takes a few milliseconds, and checks against the compiled rules take well under a microsecond each. Organization names are not kept. Datasets with overlapping announcements (riswhois, pfx2as) are tested with synthetic data only.

Updates: set `"asn_update_url"` (https only) in `/etc/privacysafe-locker/abuse.conf` and run `privacysafe-locker-admin asn-dataset update`, or enable the weekly timer (`systemctl enable --now privacysafe-locker-asn-update.timer`; installed, not enabled). The download is a plain request for public data, independent of any visitor, refused if it redirects or is too large, and validated like a file installed by hand. `abuse-doctor` warns when the dataset is older than 30 days.

## Defense modes

```sh
sudo privacysafe-locker-admin defense-mode elevated --duration 1h
sudo privacysafe-locker-admin defense-mode emergency --duration 30m
sudo privacysafe-locker-admin defense-mode normal
```

- **NORMAL:** the defaults above.
- **ELEVATED:** half the evidence needed for automatic blocks, half the kernel throttle rates, half the upload and download concurrency.
- **EMERGENCY:** a quarter of the evidence and rates, and new Lockers are paused (`503`, "try again later"); downloads and existing Lockers are unaffected.

Both end by themselves after their duration (at most 24 hours); a guard restart returns to NORMAL. No mode weakens encryption, logs anything, or calls an outside service. There is no automatic switching between modes.

## Service-wide limits

A botnet that spreads a flood over thousands of addresses, each under every per-source limit, meets limits that don't depend on who is asking. A refusal by one of them is a `503` for whoever asks at that moment and an aggregate count (`global_limit_refusals`, `uploads_refused`, `capacity_events`); it never names, reports, or blocks a visitor.

- The kernel's ceiling on new connections to Locker's ports from everyone together (2,000 per second, burst 4,000).
- The Locker services (every request reaches them through nginx, HTTP/2 included, with either backend): at most 1,000 requests per second and 512 in flight; 240 upload starts and 2,400 download starts per minute; 1,200 access and provisioning requests per minute; and 50 MiB per second of downloads together (a stream waits for its share, it never fails). All configurable in `ddos` (docs/CONFIGURATION.md).
- Admission: concurrent uploads (8 across the service; each plan also has its own uploads at once) and downloads (32), with neither clearnet nor onion allowed more than 75% of the slots; free disk (512 MiB plus room for every upload in progress); free inodes (5%); the number of stored Lockers (100,000) and optionally the total stored ciphertext. These totals are counted once at start, updated at once when a Locker is stored or deleted, and reconciled every minute by an asynchronous walk that never holds the event loop; if they can't be read, new uploads are refused while a ceiling is set. In TEST deployments, at most 2 GiB of new ciphertext in any 10 minutes, charged at admission from the declared size (an upload can't send more than it declared, and a request without a size is refused, so abandoned or repeated sessions only use up budget).
- Temporary files: one per upload in progress, so their number and size are bounded by the upload slots and the disk reserve; a segmented upload holds its slot for its whole session and an idle session is aborted after two minutes, deleting its file.
- Timeouts for headers, bodies, idle connections, and each upload (sized to the upload at a minimum rate), in nginx and in the services.
- **nginx's edge budget** (nginx only): every request bound for the Locker services (uploads, downloads, short links, access and authorization, pages) passes one shared budget on its way to them: 1,000 requests per second with a burst of 2,000, and 1,024 requests at once by default (`install.py --edge-rate`, `--edge-burst`, `--edge-connections`). It is keyed on a constant, never on a visitor. When it is used up, nginx answers `503` with `Retry-After: 5`; that refusal is not about any one visitor, so it is never reported to the guard and never leads to a block (tested in `tests/abuse/nginx_events.py`). The per-visitor limits come first and are reported as before. Requests through the onion service keep their own service-wide onion budget instead.

- The About page's videos (`/about/media/`): with nginx, served from disk apart from the Locker service, with their own service-wide limit (64 at once), 2 per address and 1 MB/s each after the first 2 MB, so a surge of visitors to the promotional videos never takes upload or download slots; the Locker service serves them only without nginx, at most 24 at once.
- Storage thresholds of the storage filesystem in use: 70% (warning) and 80% (elevated) are reported by `privacysafe-locker-admin doctor`; at 85% (restrict) and 90% (emergency) new uploads wait ("Locker is busy. Try again shortly.") until expiries free space (`ddos.storage_*_percent`).

When a limit is reached, new uploads are refused politely; valid Lockers are never evicted, and downloads go on. Capacity pressure is never treated as evidence against the visitors who happen to be connected.

## Free-service protection (free deployments)

A free (TEST) Locker has no accounts, so its Free allowance (6 uploads and 150 MiB per 24 hours, recommended) is kept by each browser session. The server adds a secondary threshold of its own, generous enough that ordinary use never meets it: 12 uploads or 300 MiB per network address in any 24 hours (`service_plans.free_abuse`: `uploads`, `bytes`, `period_seconds`). An address past it gets a temporary upload restriction of 24 hours (`block_seconds`): uploads are refused with "Too many uploads. Try again in 24 hours." and the app shows "Uploads temporarily restricted". Opening, reading and deleting Lockers still work. The restriction is never extended by further attempts and is never permanent; it and the address's counts are forgotten when it ends.

- Counted in memory only, keyed by an HMAC of the address (each IPv6 address on its own); the key changes every 24 hours and each key is erased 48 hours after it was made, so an old counter can't be matched to an address. Nothing is written to disk or logs, and a restart forgets everything. Hourly buckets keep the window rolling without per-upload times.
- An upload is charged when it is admitted and refunded when it fails, so a failed upload does not count.
- Visitors through the onion service (by the onion host name, which only the local Tor service's loopback site passes on; the public site's catch-all server refuses any host name but the Locker's own, so a clearnet visitor can't claim it), loopback and link-local addresses, and the networks in `free_abuse.exempt` (for example an office or a test network; the administrator's own choice) are never counted.
- Memory is bounded (50,000 entries); when full, new addresses are refused with "Locker is busy. Try again shortly." until entries expire, and nothing is evicted early.
- Administrators: `privacysafe-locker-admin uploads-restricted` (how many addresses are restricted right now: a count, never the addresses) and `privacysafe-locker-admin uploads-unrestrict --address IP` or `--all`. Neither writes a history.
- Configure it in the installer (step 2, Customize service plans, 6 Free-service abuse protection) or with `privacysafe-locker-admin configure`.

The guard's automatic blocks (above) are a different thing: they answer observed abuse of the web server, and the free threshold never reports to the guard.

## Tor

Onion visitors reach nginx through the local Tor daemon on loopback, so they have no individual addresses. Loopback is never blocked, and onion traffic is never reported to the guard. The onion service has its own defenses: Tor's introduction-point rate limits and adaptive proof-of-work (on by default), per-circuit stream limits, nginx's service-wide onion request and upload limits, and the services' transport shares and service-wide ceilings, so a flood over Tor can't take every slot from clearnet visitors, and the other way round.

## Backends and scope

| | Dedicated server (nftables; default for native installs) | Website only (HTTP level; shared servers, Docker) |
|---|---|---|
| Where blocks are enforced | The kernel, before TLS or nginx; nginx also enforces administrator blocks | nginx (`auth_request` to the guard for automatic blocks, its geo copy for administrator blocks) or Apache (`RewriteMap`) |
| Connection floods | Throttled in the kernel per address; SYN cookies | nginx's per-source limits only |
| Service-wide connection ceiling | Yes | No (nginx and application limits) |
| Privileged component | The enforcement helper (`CAP_NET_ADMIN`) | None |

**Scope.** The table, `inet privacysafe_locker`, is Locker's own: the installer never flushes or replaces the host's firewall rules, UFW, or firewalld. It hooks prerouting (before NAT, so a published container port is covered) and matches only traffic addressed to this server (`fib daddr type local`): a host that routes or forwards traffic for others is never affected. By default it covers Locker's ports (80 and 443) on every local address; on a server with several addresses, list Locker's in `destination_addresses` (installer: `--abuse-address`), so other services on other addresses, even on the same ports, are untouched. Tested in `tests/abuse/kernel_netns.py`: another port, another local address on the same port, and forwarded traffic all pass a blocked source. If other websites share Locker's address and ports, choose website-only protection, which acts only on Locker's own virtual host. `scope: host` (every port of this host) is an explicit advanced choice that asks for confirmation, never a default. In the guided installer, Advanced settings > Firewall scope offers: all local addresses, ports 80 and 443 (recommended); selected addresses, ports 80 and 443 (an invalid address is asked again and never widens the scope); or the entire host. Non-interactively, an invalid `--abuse-address` stops the installer, and `--abuse-scope host` together with `--abuse-address` is refused.

**Apache.** Apache has no per-source request limits and no edge budget of its own, so with Apache the guard's evidence comes from the Locker services' reports (and, with the dedicated backend, the kernel enforces); nginx is the recommended web server; the guided installer offers Apache in step 2 and notes this in advanced settings. Administrator blocks hold without the guard: the RewriteMap helper reads the compiled `admin.json` itself and asks the guard only about automatic blocks, failing open for those alone.

With the website-only backend, if the guard can't answer, requests go ahead for automatic blocks only (nginx's own limits still apply) and `abuse-doctor` reports it: a guard failure never takes the site down, and administrator blocks keep holding.

**Docker.** The application container gets no network administration rights. The guard runs in a container of its own from the same image (`docker compose --profile abuse-protection up -d`; `deploy/bootstrap-host.py` does this), with no network at all, no capabilities, a read-only file system, and its administrator socket inside the container (`docker compose exec guard node /app/server/abuse/cli.js abuse-status`). The host's events folder is the only thing the Locker container shares with it (`group_add` with the host's `locker-guard-events` group, from `deploy/.env`); the host's nginx reads the policy folder. Keep the container's port published on loopback only, behind the host's nginx, so nothing reaches Locker around those limits. **Docker limits:** Docker deployments are not covered by this release's fresh-server tests, and the systemd units (the expiry timer, the reload unit that records what nginx loaded) belong to the host. With the host's nginx and the generated site, nginx's map still ends timed blocks on time; the files are pruned when the guard container runs.

## Status, statistics, and diagnostics

```sh
sudo privacysafe-locker-admin abuse-status   # backends, helper, mode, counts; requested vs effective; no addresses
sudo privacysafe-locker-admin abuse-stats    # aggregate counts for the last 15 minutes
sudo privacysafe-locker-admin abuse-doctor   # each check PASS, WARNING, FAIL, NOT CONFIGURED or NOT APPLICABLE
sudo privacysafe-locker-admin abuse-list     # the explicit operation that shows addresses currently blocked
sudo python3 /opt/privacysafe-locker/deploy/verify-install.py --domain locker.example.org
```

`abuse-doctor` inspects rather than assumes: the helper answers; the table is loaded; its rules match only local traffic and the configured ports and addresses (read back from the kernel); every automatic entry has a timeout (each entry checked); no logging rules; capacity; the administrator rules confirmed in the kernel and written for the web server; SYN cookies; the connection-tracking table; staging in memory; the enforcement queue; with the HTTP backend, that the web server actually asks the guard (requests seen in the last 15 minutes); the ASN dataset (not applicable without ASN rules; a failure if an ASN rule can't be resolved); and that the guard itself runs without root or capabilities. `verify-install.py` adds a self-test with documentation addresses (198.51.100.77 and 192.0.2.77, reserved and never used on the internet): an administrator block, confirmed in the kernel and the web server copy and then removed, and an automatic block from synthetic events, confirmed with its expiry and then removed. It never blocks a real visitor or your own address.

Statistics are counts per minute for the last 15 minutes, in memory. The kernel's counters count packets, not addresses. There is no dashboard, no per-address timeline, and no remote monitoring.

## Configuration

`/etc/privacysafe-locker/abuse.conf` (JSON, every setting optional): `backend` (`nftables` or `http`), `scope` (`locker` or `host`; `locker-ports` from 14g means `locker`), `ports`, `destination_addresses`, `automatic_blocking`, `levels_seconds` (five durations, each at most 24 hours), `kernel` (`new_connections_per_second`, `burst`, `max_connections_per_address`, `global_new_connections_per_second`, `global_burst`; the retired `escalate_per_second` and `escalate_burst` are accepted and ignored), `thresholds` (per category: `window_seconds`, `events`, `level`, `severe_events`, `severe_level`), `maximum_active_automatic_blocks`, `maximum_tracked_sources`, `maximum_admin_rules`, `asn_max_age_days`, `asn_min_entries`, `asn_update_url`. Unknown or unsafe values are refused and the services do not start. There is deliberately no setting to keep automatic blocks, expired addresses, or visitor logs, and none to move the helper's staging folder to disk. Restart both after a change: `sudo systemctl restart privacysafe-locker-enforce privacysafe-locker-guard`.

The Locker services' side is in their `server.conf`: `abuse_protection.events_socket`, and in `ddos` the service-wide limits above (docs/CONFIGURATION.md).

## Failure handling

| If | Then |
|---|---|
| The guard stops or crashes | systemd restarts it within seconds; meanwhile administrator blocks hold (kernel and web server copy) and timed ones end on time, kernel blocks keep expiring on their own, the expiry timer prunes ended rules from the files, nginx and the services keep their own limits, and nginx answers refusals with a plain 429 |
| A reload of nginx fails | nginx keeps the configuration it has, whose timed blocks still end on time; the reload unit fails, `abuse-status` shows `failed` for the web server, and `abuse-doctor` reports `FAIL` |
| The helper stops or crashes | systemd restarts it; the kernel table and its timeouts stay in force; the guard reconnects and sends the administrator rules and mode again; meanwhile decisions wait in the bounded queue or are counted as dropped |
| nftables is missing or refuses the rules | `abuse-status` reports `nftables: NOT ACTIVE` and why, and administrator commands report `NOT APPLIED`; nothing claims protection that isn't there |
| A blocklist, the queue, or the evidence table is full | Existing blocks stay; new sources aren't tracked or blocked until room frees up, and the pressure is counted; service-wide limits still apply |
| The ASN dataset is missing, stale, or a bad update | The last good dataset stays; unresolved ASN blocks are reported as not enforced; nothing is widened |
| The host reboots | Automatic blocks and memory-only timed rules are gone (by design); saved administrator rules come back, minus any that expired meanwhile; the policy folder is recreated empty at boot and filled when the guard starts |
| The clock jumps | Automatic blocks and the service-wide limits use monotonic time; saved rules use absolute times and are checked at start and at every lookup |

## Privacy

- No component logs visitor addresses: nginx's access log is off and its error log goes to `/dev/null`; the guard, the helper, and the Locker services discard their output; nothing writes request histories.
- Automatic blocks and their evidence exist only in memory (the kernel, the helper, the guard) and are never written to disk, logs, or backups. The guard's state folder holds only the administrator's saved rules and the ASN dataset; keep it, like all Locker data, out of backups (SELF_HOSTING_GUIDE.md).
- The services have core dumps off and swap disabled for the process (`LimitCORE=0`, `MemorySwapMax=0`). The installer doesn't change system-wide swap, hibernation, or crash reporting: check those on the host (`privacy-audit` reports unencrypted swap). Virtual-machine snapshots and provider monitoring are outside Locker's control.
- Deleting an address from a blocklist removes Locker's own copies (the block, its throttle meter, its evidence, any queued decision). The operating system may still hold it briefly in connection tracking and socket state; Locker can't promise erasure from every byte of memory, and doesn't.
- Nothing about abuse protection is linked to a Locker, a file, a key, an access credential, a payment address, or a browser. What the Locker services tell the guard is a source address and a fixed category, or an aggregate count (`tests/browser/zero_knowledge.py` checks this).

## Upgrading

`deploy/upgrade-native.sh --apply` moves a host that has abuse protection to the current services (the unprivileged guard and, with nftables, the helper), keeping `abuse.conf`. A host without it gets it only when you choose: `--abuse-backend nftables` (a dedicated server) or `--abuse-backend http` (a shared one); the default, `later`, installs nothing and says what to do. The web server configuration is never rewritten. What it lacks is listed, and the script exits with status 4 ("the upgrade itself succeeded; action required"). The lines to add to an nginx site from before 14i (a site from 14h has the `geo` block already: replace it):

```nginx
# http context (the top of the site file), after "upstream locker_guard":
geo $locker_admin_rule {
    default "";
    include /run/privacysafe-locker-guard-policy/admin.geo;
}
map "$locker_admin_rule:$msec" $locker_admin_block {
    default 0;
    include /run/privacysafe-locker-guard-policy/admin.map;
}
# first line of each Locker server block (ports 80 and 443, and the www redirect):
    if ($locker_admin_block) { return 403; }
```

A 14h site keeps blocking with its old `geo` block (the new ids are not `0`), but its timed blocks then end only at the next reload, which the expiry timer triggers within about 30 seconds. Add the edge budget too: the `locker_edge` zones, the `locker_edge_app` and `locker_edge_issuer` upstreams and their two servers, and `proxy_pass http://locker_edge_app;` (or `locker_edge_issuer`) in the public locations; copy them from `deploy/webservers/nginx.conf.template` or a newly generated site. Then `sudo nginx -t && sudo systemctl reload nginx`. A site from before 14g also lacks the guard's events upstream and the `@locker_refused` locations.

## Switching deployments

TEST (free, open) and PRODUCTION (access-controlled) are chosen at installation; upgrades never switch them. Switching is a reinstallation of the services with the other deployment (`install.sh --test` or `--production` on a fresh server, or `install.py` and `apply-native.sh` by hand), keeping the data folder:

- Existing Lockers stay valid and keep their own expiry: lowering the upload limit never deletes or hides an existing Locker (stored objects are judged against the format's absolute ceiling, not the current upload limit).
- PRODUCTION to TEST: access codes stop mattering (anyone may upload); the issuer service and its data can be removed afterwards, which ends every access permanently. TEST to PRODUCTION: nobody has access until you invite them; nothing expired or revoked comes back.
- Retention changes apply to new Lockers only.

## Testing

`server/abuse/*.test.js` (rules, the decision queue, the helper against a model of the kernel sets, compiled lookups, the web server's policy files and their end-time patterns (a property test), the expiry program, the reload script with a passing, a failing, and a stopped web server, unblock semantics, the CLI, policy, ASN formats and the installed copy, the Apache helper), `tests/abuse/kernel_netns.py` (the real nftables backend with the helper in network namespaces: connection and forged-source SYN floods throttled but never blocked, verified blocks, no escalation while blocked, kernel expiry, confirmed removal, administrator and trusted networks, scope against another port, another local address and forwarded traffic, 3,000 sources through the queue, connection-count cleanup, nothing on disk), `tests/abuse/nginx_events.py` (the generated nginx configuration, guard, helper, and Locker end to end for both backends, forged headers, onion traffic, the edge budget answering 503 without blocking anyone, administrator blocks holding with the guard stopped, a timed block ending on time with the guard stopped and no reload, the expiry timer's cleanup, no address on disk), `tests/abuse/asn-bench.js` (real routing data), and `tests/abuse/bench.py` (local measurements). A fresh Ubuntu 26.04 system with its own systemd ran the guided installer, `verify-install.py`, `systemd-analyze security`, restarts, and upgrades. Results are in the internal test records.
