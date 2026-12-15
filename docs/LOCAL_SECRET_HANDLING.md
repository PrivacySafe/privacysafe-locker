<!-- SPDX-FileCopyrightText: 2026 Ivy Cyber LLC -->
<!-- SPDX-License-Identifier: CC-BY-SA-4.0 -->
# Local secret handling

Secrets are generated locally. Clipboard reads and writes require a deliberate user action. Do not implement a background clipboard reader or automatically overwrite the system clipboard on a timer: the browser cannot reliably establish that the clipboard still contains the value it wrote, and reading it would expose unrelated content. Clipboard history and synchronization remain outside Locker's control.

Leaving the secret generator or replacing its view clears decoded secret and checksum references and conceals generated results on the next render. Superseded image and mnemonic completions cannot update the current view. Image code reading rejects inputs above 20 MiB and decoded dimensions above 12 million pixels or 16384 pixels on either axis before canvas allocation. Browser image decoders may allocate memory before dimensions are known. Temporary URLs are revoked and canvas backing storage is released where possible. JavaScript cannot guarantee physical memory erasure.

The extension rejects redirects on its JSON, namespace and download fetches; it uses optional host permissions and does not request clipboard permissions. Direct-mode XMLHttpRequest upload behavior remains subject to browser redirect handling and is an outstanding verification item. No remote secret-strength or AI service is used. The existing local CSP and no-hotlinks checks remain required. No new vault, PDF processing, remote service or native code is added.

The anonymous upload token library (privacypass-ts) is built from local, pinned TypeScript source; its browser bundle ships prebuilt in the client and the extension. Native test code is not shipped.
