# Dependencies

The server's npm packages are pinned in `server/package-lock.json` and installed with `npm ci --omit=dev --ignore-scripts` (native install and container alike). `npm audit --omit=dev` is run before each release; its result is recorded with the release checks. The browser code bundles two sets of npm packages, both built with the pinned esbuild 0.25.12 and listed in THIRD_PARTY_SOFTWARE.md: the Privacy Pass bundle, and `client/js/payments.js` (`@noble/hashes` 1.4.0, `@noble/curves` 1.5.0, `@scure/base` 1.1.9, pinned in `client/payments/package-lock.json` and installed with `npm ci --ignore-scripts`). `jsqr` 1.4.0 is a test-only dependency there and is never shipped. highlight.js was removed on 26 November 2026. The full HTTP test suite runs against the pinned packages in the release checks.

An audit of npm advisories is not a full vulnerability assessment: embedded assets and the browser code are reviewed separately.
