# PrivacySafe Locker: DDoS and resource controls

## Threat model

This small, low-traffic encrypted file service prioritizes the confidentiality of
client-side keys, minimizing retained metadata, and predictable availability.
Controls here are designed to reduce application/resource exhaustion, slowloris,
excessive requests, and onion introduction flooding. No access log, uploader-to-
file association, IP history, or user-agent tracking is added by these defenses.

**These protections cannot prevent a volumetric attack that overwhelms the public
uplink, hosting provider, or Tor network.** Use a privacy-respecting upstream
network/hosting response plan; any CDN/reverse-proxy provider can necessarily see
request IPs and timing, and may log or retain them. Never claim otherwise.

## Installed defaults

| Location | Default | Purpose |
|---|---|---|
| Application | 4 concurrent uploads globally | Bound file descriptors and temporary storage |
| Application | 2 concurrent uploads per verified account | Prevent one account monopolizing slots |
| Application | 32 concurrent ciphertext downloads | Prevent excessive simultaneous file sending |
| Application | 512 MiB spare disk headroom | Refuse upload before disk exhaustion |
| Application | Reserve each maximum-size ciphertext in admission calculation | Account for overlapping uploads without storing uploader metadata |
| Application | 15-second headers, 120-second idle, 1800-second request | Reject slow and hanging connections |
| Application | 30 upload attempts/minute per account (existing rule) | Limit authenticated upload abuse |
| nginx public | 20 requests/sec per remote IP, burst 80 | In-memory clearnet request throttling |
| nginx public /up | 6 requests/minute per remote IP, burst 10 | Limit body-upload churn before Node |
| nginx public /api/access | 30 requests/minute per remote IP, burst 20 | Limit repeated challenge/API calls |
| nginx public | 24 active connections per remote IP | Contain connection floods |
| nginx onion | 60 requests/sec per service, burst 100 | Aggregate pressure cap, not IP identity |
| nginx onion | 10 uploads/sec per service, burst 20 | Onion-specific burst control |
| nginx onion | 80 connections per onion site | Small server circuit/resource protection |
| Tor 0.4.8+ | Adaptive onion proof-of-work | Dynamic challenge under load; no JS |
| Tor | 20 intro requests/sec, burst 100 | Introduction point attack protection |
| Tor | PoW queue 30/sec, burst 100 | Bound rendezvous request processing |
| Tor | 200 streams per circuit, close at cap | Bound stream abuse per rendezvous circuit |

The application's in-process guards reset on restart. They are not persistent
account tracking. nginx zones are volatile RAM, keyed by source addresses only
for **clearnet** requests. No IP logs are written. Onion visitors generally
share a proxy address; do not enable per-IP Tor throttling as it punishes all
visitors collectively. Tor's proof-of-work is built into Tor Browser and the Tor
daemon; it is not an application-side fingerprint or CAPTCHA.

On the nginx path, `proxy_request_buffering off` streams uploads straight to
Node rather than writing a complete pre-authentication request body to the
proxy's temporary disk. `proxy_buffering off` avoids cached ciphertext downloads
in nginx temp files. The Locker backend only stores ciphertext.

Apache receives request-body limits and `mod_reqtimeout` slow-request controls.
Basic Apache builds do not include the same nginx per-route burst-rate
limiting; **nginx is preferred for the highest default DDoS protection**.

## Administrator workflow (SSH, no admin web interface)

1. Use `python3 install.py --help` to set caps at initial configuration. Use
   `--tor` to configure an onion service with PoW and intro defenses. The installer
   generates all proxy configurations and a `server.conf` containing `ddos`.
2. After installation, use `privacysafe-locker-admin defense-audit` to view
   effective application quotas and check free disk without inspecting files.
3. Validate: `sudo nginx -t` or `sudo apache2ctl configtest`; for Tor,
   `sudo tor --verify-config -f /etc/tor/torrc`. Test through Tor Browser.
4. Rate/queue limits are tunable and must be calibrated against legitimate
   uploads. Increasing concurrency also increases reserved disk requirements.
5. For spikes, prefer changing **global** rate/concurrency quotas over logging
   or attempting to identify a Tor user.
6. Monitor externally for uptime (avoid probe URLs containing share IDs) or
   inspect aggregate capacity locally. Do not re-enable request logs by default.

Do not disable SSH authentication/fail2ban/host security auditing merely to
remove Locker logs. Host-wide rules could block operators or weaken another
site; the installer does not install invasive global firewall rules by default.

## Limits of the design

- On a multi-process Node deployment, application counters are per process.
  The default single-process service is the intended configuration; scale-out
  requires a shared admission controller without account/file metadata.
- Available space checking is conservative admission control, not an atomic
  filesystem reservation. Other processes can consume disk concurrently. Use
  filesystem quotas or separate volumes to further contain risk.
- The webserver handles incoming encrypted files but cannot evaluate the
  plaintext content or prove an uploader owns the linked file.
- Even with logs disabled, a provider can see transport timing/IP on clearnet,
  and an active node may hold connection information in volatile RAM.
- No configuration prevents all DoS attacks. Keep Tor, Node and nginx/Apache
  security-updated; validate Tor PoW support in the packaged daemon.

## Downloads

nginx allows at most 4 simultaneous downloads per address on `/store/`, and Node allows `max_active_downloads` (32 by default) in total, so a handful of deliberately slow readers can't occupy every download slot. Stalled readers are cut off by `send_timeout` (120 s). Downloads are not bandwidth-throttled, so real recipients get full speed.
