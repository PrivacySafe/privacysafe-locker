# PrivacySafe Locker: no third-party services

**Runtime rule:** The Locker server and client do not integrate with Cloudflare,
CDNs, Plausible, hosted analytics, remote fonts, external cryptographic APIs,
server-side email providers, commercial messaging gateways, or social share URL
endpoints. The WebExtension has no content scripts and requests permission only
for the user-selected Locker origin. The browser site uses self-hosted scripts,
styles, fonts (where installed), and `connect-src 'self'`.

The short-link service runs in the **same Locker Node server** and the
recipient-facing link is built on the **same origin** the visitor uses. An onion
visitor stays on their own `.onion` hostname. The server stores only a random
short-code mapping to an opaque ciphertext identifier, never a decryption seed.

Copying a link and generating a QR are performed locally. The optional native
operating-system share sheet opens **only after the user presses Share**; users
then decide whether and how to disclose their link. There are no app-specific
WhatsApp, Telegram, SMS, Signal or email actions. Anyone with the complete
fragment-bearing link can decrypt the file, so users should select destinations
carefully.

The normal website does **not** require the WebExtension; mobile apps are
separate. The WebExtension stores active job state in extension-private session
storage, never in an external service. Link secrets appear only in a fragment
or the locally copied/shared link, never in HTTP request URLs by design.

## Market data (optional, server side)

Crypto & Payments can show what a payment is worth. When the operator adds a CoinGecko key, a separate service (`tools/market-data`, its own user, no access to Locker data) fetches public prices on a fixed schedule and writes one small file that the Locker website serves. Visitors' browsers never contact CoinGecko, and nothing about Locker users or their activity is sent. Without a key nothing is fetched and everything except currency conversion works. See CRYPTO_PAYMENTS.md.

## Boundaries and unavoidable contacts

A web installation still depends on browser, operating-system, DNS and routing
infrastructure; HTTPS certificate issuance via ACME contacts a certificate
authority, while installation of packages and Node dependencies generally
contacts operating-system or software repositories. The optional self-hosted
Tor onion service uses the decentralized Tor network (not a commercial hosted
provider). These are *not* integrated analytics or application hosting
providers, but they are still external network participants. If the operator
requires fully offline installation, packages, certificates and dependencies
must be provisioned in advance. A conventional HTTPS certificate generally
cannot be issued for a public host entirely offline.

The operator must separately configure the host DNS, firewall, resolver,
reverse proxy, SSH logging, backups, filesystem, OS telemetry, and hosting
provider. Turning off application logs cannot prevent observation of traffic
by network intermediaries or the hosting provider. No attribution to the
uploader is persisted with encrypted file records.

## Verification

Run `node --test server/no-third-party.test.js client/js/sharing.test.js`.
Check `connect-src`, `script-src`, and `Referrer-Policy` on deployed HTTPS and
onion pages, and audit egress with a packet capture against the live service.

Encrypted objects missing current private expiry/view metadata are refused and
removed by maintenance.
Decrypted browser object URLs are revoked on navigation, reducing lingering
plaintext exposure and memory pressure. Decrypted filenames are sanitized
before creating download elements.

The generated HTTPS proxy accepts both `example.org` and `www.example.org`
(and requires a valid TLS certificate for both). The installer can obtain both
names through ACME unless the administrator selects the pre-provisioned
certificate mode. An optional secondary short-link hostname, if an admin
explicitly configures one, is still served by this same instance, not an
outside service, and needs its own DNS/TLS configuration. The browser always
*generates* same-origin share links, avoiding cross-domain link leakage.
