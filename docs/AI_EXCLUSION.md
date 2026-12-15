<!-- SPDX-FileCopyrightText: 2026 Ivy Cyber LLC -->
<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
# AI agent exclusion

Enabled by default and independent of screen privacy settings. No new visitor identifiers, network calls, tracking or external CAPTCHA services. The supplied ai.robots.txt snapshot (2026-11-22, eba7fddcfdac4ab9c079322464422c5c41af8f44) contributes 210 unique case-sensitive entries, including one policy-only token and case variants. Its MIT notice is in LICENSES/ai.robots.txt-MIT.txt. The server matches actual agent names case-insensitively at product boundaries. Known agents receive HTTP 403 before routing, file view counts, grant checks or uploads. The exclusion policy itself remains accessible. The wildcard robots group asks every crawler to stay out, and X-Robots-Tag requests no indexing, following, snippets, archives, caching or AI use. Some directives are vendor-specific or voluntary; none is authorization. Update the two bundled lists together after reviewing upstream changes, testing legitimate user agents and preserving attribution. Do not fetch updates at runtime.

The HTTP Permissions Policy denies browser AI language-model, summarizer, writer, rewriter, proofreader, translator and language-detector features where supported. The page and extension also hide the corresponding JavaScript globals on a best-effort basis. Text entry fields request no writing suggestions, spellcheck, autocomplete, autocorrection, translation or third-party grammar tools. These requests are independent of the optional screen veil. They do not guarantee that the browser or OS honors them.

The public About page (`/about/`) and `/sitemap.xml` are the only exception to `noindex`: robots.txt allows general search crawlers there, and their responses carry `X-Robots-Tag: noai, noimageai`. AI agents are refused there too. Agents may read two files: `robots.txt` (the policy) and `/llms.txt`, a plain summary of the service from its configuration that tells them where the public information is and that Locker links are private and must not be opened; nginx and the Locker service let both through.

Limitations: a client can claim a normal User-Agent or omit it; recognized names may produce false positives. Privileged browser/OS software, screen capture, accessibility interfaces and malicious client code are beyond the application's authority. No attempt is made to disable accessibility, inspect installed extensions, reject Tor, identify headless browsers or block legitimate command-line integrations categorically. Do not advertise complete AI-proofing. These deployment policies do not amend or restrict the source code's FLOSS licenses.

The reverse proxies pass requests to the server, including robots.txt on the optional short hostname. Operators with additional ingress, caches or static hosting must ensure that content cannot bypass the application middleware; apply equivalent blocking there or route through Locker. Review privacy-safe configuration before activating. For the separately hosted public documentation, choose its own crawler policy rather than changing the entire Ivy Cyber domain. Test actual nginx/Apache/Tor deployment and browsers, including screen readers and the WordPress provisioning bridge.

## Nearby

Nearby (beta, on by default) pairs devices with camera codes and then sends files directly over WebRTC. There is no signaling, STUN or TURN server, and Locker's servers are not contacted, so nothing about pairing or transfers passes through Locker. See LOCAL_TRANSFER.md.

## nginx defense in depth

The installer renders case-insensitive literal product-boundary rules from the
same bundled agent list into HTTP-context nginx maps. Main, short-link and onion
virtual hosts reject recognized agents at the edge, including before HTTP-to-HTTPS
redirects (robots.txt is exempt). Node's independent rejection stays enabled.
No IP reputation services, additional logging or browser fingerprinting are used.
CSP and browser AI Permissions Policy are explicitly configured at the edge;
opaque downloads retain the stricter sandbox CSP and exclusion headers. The
included nginx examples are generated snapshots; prefer install.py for deployment.
