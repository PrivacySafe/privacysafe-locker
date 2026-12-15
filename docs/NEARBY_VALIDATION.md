<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Nearby beta: performance and compatibility validation

## Reproduce the local baseline

Run `node tools/benchmark-nearby.mjs 8 5` from the source root. Arguments: MB (binary, as shown), simulated one-way delivery delay in milliseconds, optional path to the earlier `local-transfer.js` for comparison. Run each case in a fresh process. No external requests or telemetry. Results are synthetic, not WebRTC, LAN, desktop-browser or mobile benchmarks. Both peers and synthetic files share a process; RSS is sampled and is not a browser memory estimate. See the output of the command above for the actual single-run samples. Repeat at least five times for stable distributions.

## Real-browser and device tests

Run `python tests/browser/nearby_queue_transport.py` with local Chromium, and `BASE=https://YOUR-TEST-HOST/ CHROMIUM=/path/to/chromium AXE=/path/to/local/axe.min.js python tests/browser/nearby.py | python tools/judge-browser.py` against a beta-enabled test deployment. The first uses real WebRTC but copies SDP directly; the second exercises the app UI with simulated camera QR reads. Neither proves physical camera interoperability. The axe script must be provided locally, not fetched by the app. Do not ship browser test flags or instrumentation as production settings.

Use a separate beta test deployment and synthetic files. Test GNU/Linux, Windows and macOS (Chromium/Chrome, Firefox, Safari where available), Android (Chrome and Firefox), and iOS (Safari). First check the real `BarcodeDetector` QR capability and permission behavior. If absent, record unsupported, do not silently bypass the requirement. Run actual two-device camera tests in both directions, including desktop-to-mobile and mobile-to-mobile; same-device emulation is not evidence of physical device interoperability.

For each supported pair, transfer 1, 8, 64, 250 and 500 MB (binary); include empty files, 16-file queues and a 500 MB combined queue. Record elapsed seconds, verified payload MB/s, sender/receiver peak process memory separately using local OS tools, browser versions, device model/RAM, network type and negotiated chunk size. Do not record real file names, real pairing codes, SDP, addresses or user identifiers. Compare against the previous beta using the same hardware and conditions. Repeat five times; record median and worst case, failures and memory pressure. Check that oversized selections are rejected before pairing, every file requires acceptance, cancellation clears temporary links, and no unexpected HTTP signaling request or external STUN/TURN traffic occurs. Use packet capture only on authorized isolated test networks with synthetic files. Test both receive modes. The memory-only mode has a cumulative 32 MiB payload budget; larger files require supported staged local saving. Test destination cancellation, existing-file replacement confirmation, full disk, permission errors, interrupted writes and cancellation during commit. Measure actual browser and OS memory separately.

## WCAG 2.2 AA gate

The queue uses native buttons, filename-specific accessible names, disabled boundary controls, restored keyboard focus after editing, a named native progress element, status messages, 44 CSS px controls and wrapping rows. These are implementation choices, not a conformance statement. Test keyboard-only editing, focus order/visibility, focus not obscured, 200% zoom and 320 CSS px reflow, both themes, forced colors, touch targets, screen-reader announcements, RTL, long names and all 17 languages. Test QR pairing, camera permission denial, timed steps, cancellation, visible and nonvisual verification instructions; compare all eight emoji in person. Verify that status announcements do not overwhelm a screen reader. Use axe plus manual NVDA/Firefox, VoiceOver/Safari and TalkBack/Chrome checks. Visual comparison and camera-dependent workflows may present accessibility barriers; record them, do not claim AA until addressed.

## Receiver benchmark (synthetic)

Run `node tools/benchmark-nearby-receiver.mjs stream 64` or `stream 500`. For the old memory-only comparison run `node tools/benchmark-nearby-receiver.mjs memory 64 /path/to/previous/local-transfer.js`. Uses an in-process mock channel and local disk staging, not a browser file picker, physical network, or real mobile device. See the output of the command above for single-run samples.

## Packet-capture gate

On a controlled test network with synthetic payloads, record baseline app loading, then capture both peer interfaces and the Locker ingress during pairing and transfer. Verify that no pairing-related HTTP requests or external STUN/TURN traffic occurs; peer UDP ICE checks are expected. Repeat for success, reject, cancel and reconnect. Inspect DNS/mDNS, IPv4/IPv6 and candidate behavior, with and without an explicitly routed VPN. Do not use Tor/I2P claims for Nearby. Retain only aggregate counts and sanitized findings; discard raw captures containing temporary connection credentials after review. No physical-device or packet-capture result is claimed in this revision.

## Accessible pairing

Compare the ordered eight emoji names as an equivalent to visual symbols; use a local screen reader with speech privacy configured by the user. Access Words have English language markup and Access Emojis have explicit unique English names and pressed-state controls. Confirm keyboard and screen-reader parity with NVDA, VoiceOver, TalkBack and Orca where available. Do not add automatic speech, remote speech APIs, or an automatic comparison bypass. Test actual camera positioning and assistance workflows, not just the text comparison.
