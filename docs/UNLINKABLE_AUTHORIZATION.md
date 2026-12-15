<!-- SPDX-FileCopyrightText: 2026 Ivy Cyber LLC -->
<!-- SPDX-License-Identifier: CC-BY-SA-4.0 -->
# Anonymous upload authorization: design

Wherever creating Lockers requires access, uploads are authorized anonymously: the access credentials never accompany an encrypted upload, and authorization and encrypted storage are handled by separate services. This page describes the implemented design. Deployment and operation: PRIVACY_PASS_DEPLOYMENT.md.

## Components

- **Authorization service** (the issuer role, user `locker-issuer`): holds access records and allowances, checks access, charges the allowance and signs blinded token requests. It never receives Locker identifiers, file sizes beyond the requested size class, contents or the final tokens.
- **Storage service** (the upload role, user `locker-upload`): stores encrypted Lockers and accepts an upload only with a valid, unspent token. It never receives the access code, session, invitation, WordPress reference or any other access identifier, and refuses an upload that carries one.
- **Browser client** (website and extension, one shared implementation): makes and unblinds tokens locally with the bundled library; blinding factors never leave the device; tokens are kept only in memory.

The two services run as separate system users with separate data folders that neither can read of the other; the web server routes `/api/access/` and `/api/provision/` to the authorization service and everything else to the storage service, so browsers see one origin. With access on, the server refuses to start unless the roles are separate, and there is no direct-authorization fallback.

## Protocol

The tokens follow the IETF Privacy Pass architecture and HTTP scheme (RFC 9576, RFC 9577) and the publicly verifiable issuance protocol of RFC 9578 (blind RSA, RFC 9474, RSA-PSS with SHA-384), with 4096-bit keys instead of RFC 9578's 2048 (D59). That makes it a Locker-specific profile: tokens don't work with other Privacy Pass software, and RFC 9578's test vectors don't apply (a test confirms they are refused; Locker's tests use a 4096-bit vector made with the bundled library). The implementation is the vendored, pinned `privacypass-ts` 0.9.0, JavaScript only, built locally.

- **Epochs:** keys and the shared challenge change every 5 minutes. A token is valid only in its own epoch and is spent at most once.
- **Common view:** the authorization service publishes one manifest per epoch (keys, challenge context, window); the storage service accepts only that one and refuses the whole epoch if a different one appears. Each browser checks its keys against the digest the storage service publishes before using them. Operators and outsiders can check the same with tools/privacy-pass/consistency.mjs.
- **Size classes:** a token authorizes one upload up to its class (8 classes per doubling, aligned with the padding classes). The whole class is charged when the token is issued; there is no refund, because a refund would link an upload back to an access.
- **Issuance limit:** at most 4 issuances per access per epoch.

## Replay and state

The storage service keeps spent tokens in memory only, for their epoch, bounded and failing closed when full. On disk it keeps only the newest epoch and time it has seen (written durably), so a restart or a clock moved backward cannot revive a spent token: after a restart it accepts only epochs published after it started. No token, issuance or redemption history and no token-to-access association is kept anywhere.

## Revocation

Ending access stops new tokens at once. A token already issued cannot be revoked individually without linking it to an access, so it stays usable until its epoch ends (at most 5 minutes). Lockers already shared are unaffected.

## Two credentials

- **Access session** (`X-Locker-Access`): a short-lived signed session the authorization service issues after a successful Access Words or Emojis check. It goes only to the authorization service, only in that header, and only to ask for upload tokens and manage access. It identifies an access to the authorization service, by design.
- **Upload token** (`Authorization: PrivateToken`): made from a blinded request the authorization service signed without seeing it. It goes only to the storage service, once, with one upload. It carries no access identifier, and the authorization service cannot recognize it.

## What it does not hide

Anonymous upload authorization is a property of what the services receive, verify and store: the storage service cannot tell which access a token came from, the authorization service cannot tell which upload a token was used for, and neither keeps anything that would let them be matched later. It is not network anonymity.

- **Shared connections.** Browsers reach both services at the same web address, and a browser may send the token request and the upload over the same connection, from the same IP address, seconds apart. The release browser test records this and saw one connection carry both. Anyone able to watch traffic at the server itself (the operator, or the hosting provider with access to the machine) could match the two by connection, address and timing. A network observer cannot read inside TLS but sees the address, timing and traffic sizes, which can be enough to match them too. Locker records none of this, and the published code does not observe it.
- **A separate hostname is not separation.** The browser client accepts a separate address for the authorization service, but deployments don't configure one, and on its own it would not separate the requests: when both names resolve to the same server and one certificate covers both, browsers may reuse one HTTP/2 connection for both names (connection coalescing); both requests still arrive from the same address at the same machine; and Tor Browser sends everything for one site over the same circuit. Cookies play no part (Locker sets none, and these requests are made without credentials). Real separation would need separate machines on separate addresses, which this release does not require.
- **Timing and size class.** An issuance followed closely by an upload of the same size class can be matched by timing. Optional prefetch, which moves issuance earlier, stays off by default.
- **Tor** hides the visitor's address from the server and from network observers. It does not separate the token request from the upload, which travel over the same circuit.

What this design does guarantee: no record links an access to a Locker, the token cannot be matched to an issuance from what the services store, and ending access deletes every record of it without touching shared Lockers.

## Tests

`server/privacy-pass-lab` (`npm test`, `npm run test:interop`, `npm run test:split`): token structure, refusal of RFC 2048-bit vectors, replay, expiry, restart and clock rollback, malformed requests refused before any charge, manifest consistency, prefetch lifecycle, and the two roles as separate users. Browser: `tests/browser/private_token_e2e.py` (website), `private_token_extension_e2e.py` (extension) and `private_token_payments_e2e.py`, against a deployment made by the installer.
