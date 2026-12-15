<!-- SPDX-FileCopyrightText: 2026 Ivy Cyber LLC -->
<!-- SPDX-License-Identifier: CC-BY-SA-4.0 -->
# Privacy Pass

Unlinkable upload authorization with RFC 9576, 9577 and 9578 (publicly verifiable tokens, blind RSA per RFC 9474), using the vendored, pinned privacypass-ts 0.9.0 (JavaScript only; no native code). Keys are 4096-bit instead of RFC 9578's 2048 (D59; see vendor/privacypass-ts-0.9.0/src/token_types.ts and make-vector.mjs), so this is a Locker-specific profile under the `0x0002` codepoint: tokens do not work with other Privacy Pass software, and the RFC's test vectors do not apply. With access on, the installer always deploys it, with the issuer and upload roles separated (D53, D54); direct authorization exists only for development (LOCKER_DEVELOPMENT=1). Operator documentation: docs/PRIVACY_PASS_DEPLOYMENT.md.

## Current state
- Dependencies: pinned with integrity hashes; `sh prepare-local.sh` builds offline. Browser bundle: `node build-client.mjs` (reproducible), shipped as client/js/privacy-pass-bundle.mjs.
- Classes (D50): `classes(ceiling, perDoubling)` returns real container sizes; `privacy_pass.classes_per_doubling` is 1, 2, 4 or 8 (default 8, every padding class). Benchmark: `node class-scheme-benchmark.mjs 1024`.
- Split roles (D51): `issuer-service.mjs` (access, allowance, signing, publishes `epoch-manifest.json`) and `upload-service.mjs` (separate user, public manifest and its own store only). One manifest per epoch; a conflicting second manifest makes the upload service refuse that epoch.
- Durability: spent tokens stay in memory; the verifier's epoch record (newest epoch and time, nothing about tokens) and the manifest are written to a temporary file, flushed, renamed, and the folder is flushed. A failed write refuses the epoch.
- Optional prefetch (`privacy_pass.prefetch`, off by default): one token held in memory, bound to its size class and origin, never used later than 30 seconds before its epoch ends.
- Key consistency from outside: tools/privacy-pass/consistency.mjs.
- Tests: `npm test` (policy, runtime, verifier, prefetch), `npm run test:interop`, `npm run test:split` (needs root to drop privileges). Browser: `tests/browser/private_token_e2e.py`.

## Limits
Privacy Pass separates authorization from uploads cryptographically. It does not hide network addresses or timing; use Tor for that. Blind RSA is not post-quantum.
