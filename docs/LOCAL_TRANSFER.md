<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Local Transfer

Two ways to share with a nearby device, on one screen (home: Local Transfer, route `#local`):

- **Nearby (BETA)**: QR-paired direct WebRTC, on by default where the server offers it, marked beta in the interface.
- **Camera codes** (default): encrypted file data moves screen to camera, not over a network.

## Nearby

Nearby is on by default: the server offers it unless the operator sets `"nearby": {"enabled": false}`, and the Local Transfer screen shows it switched on, labeled beta, with a switch anyone can turn off. It is never offered on an onion address, and only local-network ICE candidates (private IPv4, link-local, `.local`, ULA and link-local IPv6) are ever accepted. The preference is not saved. No link enables it automatically. Both devices must have a compatible camera and browser QR reader (`BarcodeDetector`). Nearby is unavailable on onion origins.

1. On the sender, choose up to 16 files (500 MB total) or text. Add, move or remove files before creating pairing codes; the queue order is fixed once pairing begins. Reveal the codes only to the intended recipient.
2. On the receiver, select Receive, start the camera and scan all the offer frames. Reveal the answer frames to the sender.
3. On the sender, select Scan answer and scan all the response frames. On the receiver, confirm that the sender has scanned the answer.
4. Compare **all eight emojis** or their ordered text labels on both devices in person. Screen readers can read the same sequence; no speech service or additional secret is used. The 48-bit comparison string is derived from the session identifier and complete role-ordered offer and answer, including DTLS fingerprints and both random 256-bit optical contributions. Both devices must confirm before any file metadata is sent. This authenticates the intended connection if the users actually compare the displays, not a person's legal identity.
5. The recipient accepts or declines each file individually. The sender transmits accepted files sequentially in acknowledged chunks. Exact byte counts and a SHA-256 digest of ordered chunk hashes are verified before the explicitly selected local destination is committed or a Save link appears. No automatic downloads.

**No signaling infrastructure:** The client does not make a signaling request. SDP, ICE candidates, DTLS fingerprints, ICE credentials the two random key contributions and the random session identifier are exchanged in bounded, non-URL QR frames. There are no rooms, signaling tokens, polling endpoints, external STUN servers or TURN relays. The old server routes are removed; nginx rejects legacy requests. No automatic fallback to Internet sharing. A fresh peer connection is created per session. Pairing state expires after five minutes. Only data-channel SDP with bounded local/private or mDNS UDP host candidates is accepted; unsupported descriptions fail closed. This experimental restriction may exclude working browser/network combinations.

**Independent encryption:** Nearby v3 encrypts every control and binary record using directional AES-256-GCM keys derived from both private optical contributions and the full transcript. This adds protection independent of DTLS, conditional on the optical secrets remaining private. See `QUANTUM.md`.

**Metadata boundary:** Locker receives no pairing information or file payload. The pairing codes are not encrypted; they contain network addresses or mDNS names, connection credentials and certificate fingerprints. Keep them out of screenshots, recordings and untrusted cameras. The direct peer can observe address information, accepted file names and sizes, contents, and timing. Network operators can observe endpoints, traffic volume and timing. A browser can perform ICE connectivity checks; disabling external STUN/TURN does not disable the ICE protocol's peer-to-peer STUN checks or guarantee an exclusively LAN route. Routed private networks and browser behavior remain outside Locker's control. A correctly routed VPN may mitigate underlying address exposure, but Nearby is not a Tor or I2P transport. Tor onion access to hosted Locker and Camera codes are alternatives where direct peer addressing is undesirable. The Locker server still serves the client and settings; the usual request metadata may be visible during that activity. A compromised delivered client could violate these boundaries.

**Queue limits:** One file at a time, up to four chunks (16 to 64 KiB each) in flight, with one exact cumulative acknowledgment per batch (maximum 256 KiB outstanding payload). The sender waits for the full batch acknowledgment before sending another batch. The receiver bounds asynchronous receive work and validates every chunk. Protocol v3 does not interoperate with earlier beta clients; update both devices. Speed and current-file ETA use locally observed bytes and elapsed time, not telemetry or an estimate of the full queue. The recipient can explicitly choose a local destination where the browser supports File System Access. Writes are staged and the destination is committed only after the final manifest check; abort is attempted on failure or cancellation before commit. This is intentional saving, not transfer history. The memory-only alternative retains at most 32 MiB of payload cumulatively per session, not a 32 MiB process-RSS guarantee. Larger files require a compatible local-save browser or another sharing method. Cancel, error and navigation revoke temporary object URLs. The browser may retain staged data, and cancellation after a verified commit starts cannot guarantee reversal. Transfer idle timeout: two minutes; absolute queue lifetime: one hour. Browsers and operating systems may retain data outside application control.

## Camera codes

Share a file (up to 1 MB) or text directly with a nearby device: one screen shows a cycling series of QR codes, the other device's camera reads them. Nothing goes over the internet and nothing reaches the Locker server. Route: `#local` (home screen: Local Transfer).

## How it protects the contents

Plain optical transfer is readable by any camera pointed at the screen. Local Transfer encrypts first:

- The sender's browser draws four random words by default (optionally 4 to 24 words) from the PrivacySafe wordlist (about 44 bits) and stretches them with PBKDF2-SHA-256 (600,000 rounds, random salt) into an AES-256-GCM key.
- In ordinary mode every payload QR carries ciphertext, salt and nonce, never the words or plaintext. In enhanced mode a separately revealed key QR carries a random 256-bit secret, which is not in the payload frames.
- The words are shown on the sender's screen hidden until Show (and hidden again when the page goes to the background); the sender tells them to the receiver, out loud or another way.
- The receiver types the words; AES-GCM authentication rejects wrong words and any damaged or altered code.

**Limits:** someone who records the codes and also learns the words can open the file; four words provide about 44 bits and recorded codes permit offline guessing (each guess costs 600,000 rounds), so they are a short secret, so treat them like the file. The receiver must trust the sending device.

**Enhanced security:** Select the separate-key QR option before starting. The recipient scans all encrypted payload frames, then the sender explicitly switches to the private key QR. The recipient scans it and the client derives the AES-256-GCM key using HKDF-SHA-512. Anyone who captures both the encrypted payload and the key QR can decrypt it. No secret is sent to Locker. This mode avoids low-entropy word guessing.

## Using it

- **Send:** choose a file or type text, tap Start, show the screen to the receiver's camera, tell them the words.
- **Receive:** tap Start camera (opt-in), point it at the sending screen. Codes are collected in any order; the camera stops by itself when all are in. Enter the words, then Save. Everything stays in memory until saved.

Reading codes uses the browser's built-in QR reader (`BarcodeDetector`), available in Chrome on Android and some desktop platforms. Browsers without it say so instead of failing. Locker writes its own QR codes (`qr-local.js`) and adds no outside code.

## Tests

`tests/browser/local_transfer.py`: the codes shown are recorded and replayed to the receiver in shuffled order through a stand-in reader with the fake camera; checks that no code contains the words or plain text, wrong words fail, the received file is byte-identical, the camera stops, browsers without a reader are told so, and axe finds no violations.
