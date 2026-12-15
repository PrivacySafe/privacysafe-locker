<!-- SPDX-FileCopyrightText: 2026 Ivy Cyber LLC -->
<!-- SPDX-License-Identifier: CC-BY-SA-4.0 -->
# Anonymous upload authorization: deployment

With access turned on, `install.py` always sets up anonymous upload authorization (implemented with the IETF Privacy Pass standards), natively (two systemd services) or with Docker (two containers, `docker-compose.privacy-pass.yml`). Uploads are authorized with anonymous tokens (RFC 9576 to 9578, blind RSA), so the service that stores a Locker cannot tell which access it came from.

## Two services
| | Authorization service (issuer, `locker-issuer`) | Storage service (upload, `locker-upload`) |
|---|---|---|
| Access records and allowances | yes | no |
| Signing keys | yes (memory only, new each 5-minute epoch) | no |
| Public epoch manifest | writes | reads |
| Encrypted Lockers | no | yes |
| Listens on | 127.0.0.1:8081 | 127.0.0.1:8080 |

Each runs as its own user with its own data folder (mode 0700); each systemd unit hides the other's folder. The web server sends `/api/access/`, `/api/provision/` (WordPress) and `/.well-known/private-token-issuer-directory` to the issuer and everything else to the upload service, so browsers, the extension and future apps see one origin. The upload service refuses to start as root, with any access configuration, or when it can read the issuer's data, and accepts only epochs published after it started.

## Behavior
- Classes follow every padding class (8 per doubling); a token is charged for its class, never refunded.
- A token lasts at most one 5-minute epoch and is single-use. Each access can get 4 per epoch. Ending access stops new tokens at once; Lockers already shared are unaffected.
- If anonymous authorization fails, the upload stops with a generic error. There is no direct-authorization option: with access on, the server refuses to start without the authorization and storage services in separate roles.

## Optional token prefetch (off by default)
`"privacy_pass": {"prefetch": true}` in the upload service's `server.conf` lets the browser get its token when someone picks a file, while they are still choosing options, instead of at the moment they press Lock. Issuance and upload are then further apart in time, which makes them harder to match by timing. Limits: one token at a time, held only in memory for the open page, bound to that one upload operation, to the access session that paid for it, to the origin, to the size class of the chosen file, and never used later than 30 seconds before its epoch ends (by the issuer's clock). Canceling, choosing another file, signing out or in with other access, leaving the screen or the page, and starting the upload all end the operation: a request still in flight is aborted, and if its answer arrives anyway it is discarded, never stored (regression tests cover cancellation during issuance). A refused prefetched token is replaced once with a fresh one.

Allowance: a token the issuer has issued is charged even if it is never used, and a request canceled while the issuer is already signing may still be charged. That is a product decision for the operator; keep prefetch off unless that cost is accepted. Restart the upload service (with the issuer) after changing it.

## Key consistency
Every visitor in one 5-minute epoch must get the same keys, or a key could single out one visitor. What Locker does, and what each check shows:

| Level | How | Shows |
|---|---|---|
| Local agreement | The issuer publishes one manifest per epoch; the upload service accepts only that one and refuses the whole epoch if a second, different one appears. Each browser checks that its keys match the digest at `/api/upload/epoch` before using them. | Issuer and upload service agree, for this browser's view. |
| Consistency over time | `node tools/privacy-pass/consistency.mjs --minutes 15 https://YOUR-HOST/`: one digest per epoch, 5-minute epochs moving only forward in the order observed, never served outside their own time. The release suite runs this for 6 minutes on its test deployment. | One observer saw no change of keys within an epoch. |
| Several perspectives | Give it more than one address, for example the clearnet and the onion address. | Those addresses gave the same keys for the same epoch. |
| Independent perspectives | Run it on computers on different networks, ideally by different people, with `--label NAME --save FILE`, then `node tools/privacy-pass/consistency.mjs --compare FILE FILE ...`. | Those observers got the same keys. |
| Trusted common view | Not provided by these checks: it would need observers the operator cannot recognize or single out, publishing what they saw (for example a public log of digests that browsers check). | |
| Against a dishonest operator | Not achieved by any of the above: an operator who changes the server code can show different keys to someone nobody observed. This is the same trust as for the JavaScript the server sends, which is why the source is published for review. | |

Missing, malformed or unavailable evidence is never a pass: the monitor exits with status 1 unless every sample from both services was valid and consistent, and its summary says which levels were reached. It sends no credentials and stores nothing unless `--save` is given (the saved file holds only public digests and times).

## State on disk
Spent tokens are kept only in the upload service's memory, for their epoch. On disk it keeps `privacy-pass-verifier.json` in its data folder (mode 0600): two numbers, the newest epoch and the latest time it has seen, nothing about tokens or people. Every change is written to a temporary file, flushed to disk, renamed into place, and the folder is flushed too, so a power cut cannot bring back an older value. If the record cannot be written, the service refuses that epoch's tokens instead of accepting them unrecorded. After a restart it accepts only epochs published after it started, so a token spent before a crash cannot be spent again, even if the clock goes backward. The issuer's epoch manifest is written the same way.

## Cryptography
Anonymous upload authorization uses the RFC 9578 blind RSA construction with 4096-bit keys instead of the standard's 2048 (D59), following the NSA's CNSA guidance against RSA-2048; tokens are therefore not interoperable with other Privacy Pass software, which Locker does not need. Locker keeps the RFC 9578 type `0x0002` token layout but with 4096-bit keys, which RFC 9578 does not define for that type, so this is a Locker-specific profile, not a conforming implementation, and the RFC's published test vectors do not apply (a test confirms they are refused). The tests use a 4096-bit vector made with the bundled library (`make-vector.mjs`), which checks consistency, not independent correctness. No post-quantum anonymous-token scheme is standardized. Two different properties are at stake. Unlinkability (the privacy) does not depend on RSA being hard: a blind signature reveals nothing about which access requested it, even to an attacker with unlimited computing power, including a quantum computer. Unforgeability (the allowance) does depend on RSA: someone able to break RSA-4096 within one epoch (a large quantum computer could) could mint tokens and upload more than allowed. Keys exist only in memory and are replaced every five minutes. No RSA key is quantum-safe at any size: RSA-4096 is stronger than RSA-2048 against today's computers, not against a quantum one, and NIST IR 8547 deprecates RSA after 2030 and disallows it after 2035. Locker moves Privacy Pass to a post-quantum blind signature once one is standardized; until then the installer lists it among the cryptography accepted for now (QUANTUM.md).

## Limits
Anonymous upload authorization separates authorization from storage cryptographically. It does not hide network addresses or timing from someone watching both services; use Tor for that.
