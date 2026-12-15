<!-- SPDX-FileCopyrightText: 2026 Ivy Cyber LLC -->
<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
# PrivacySafe Locker - minimum-retention deployment checklist

The application design intentionally does **not** link uploader accounts to
stored ciphertext IDs. That cannot compensate for externally retained logs.

Run locally after a fresh installation or a configuration change:

```sh
privacysafe-locker-admin privacy-audit
privacysafe-locker-admin doctor
```

The read-only `privacy-audit` checks installed settings and warns about
optional telemetry and short-code mappings. It does NOT inspect every host
logging component. An exit code of zero does not certify anonymity.

Step-by-step commands for these checks, and for the live CoinGecko check, are
in PRODUCTION_VERIFICATION.md.

Operator checks (perform and document without recording visitor identifiers):

- Verify proxy HTTP access logs are disabled, including alternate vhosts,
  default server and any separate short-link/Tor ingress.
- Review proxy **error logs**, application service logs, systemd journal,
  firewall, WAF, CDN, load balancer, container and hosting-provider logs.
- Confirm no analytics, third-party scripts, CDN or outgoing cache purge
  service is enabled.
- Audit reverse-proxy and server logs for any secret-fragment or URL query
  strings, and prohibit recording request bodies or auth headers.
- Review support email/ticketing, shell history, CLI screen recordings,
  SSH session logging and backup/snapshot retention.
- Keep enrollment and reset codes out of tickets, shell arguments,
  command histories and clipboard managers where possible.
- Validate dedicated service identity, private 0600 secrets, 0700 account
  directories, HTTPS/TLS, and no publicly exposed temporary uploads.
- Establish a lawful records-preservation review process. Avoid claiming
  no data exists when ancillary systems retain it.
- Rerun browser and HTTP regression tests on supported Node, and examine
  the actual browser Network tab for fragment/key leakage.

**What remains visible even without logs:** during requests the proxy can see
client IPs and account-token headers; ciphertext object size and expiry/view
metadata exist at rest; filesystem birthtimes and prior snapshots can remain.
The server cannot identify a particular uploader from its **persistent
ciphertext records** because there is no uploader-to-file index.

**Trusted web code limitation:** a modified browser client delivered by a
malicious or compromised host could capture a secret before encryption or
following decryption. Consider audited, signed/offline client distribution
for users requiring stronger protection from the service operator itself.
