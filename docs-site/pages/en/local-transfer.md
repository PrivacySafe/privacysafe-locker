<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Local Transfer
description: Send directly to a nearby device, or use camera codes without a network.

Send directly to a device next to you. Nothing goes through the Locker server. Local Transfer sends the original file, including any hidden photo details. Create a Locker to remove supported metadata first.

## Nearby

Nearby (beta) is on by default wherever the server offers it. Switch it off in Local Transfer if you prefer. You need a browser with a QR reader and both devices on the same local network.

1. Sender: Choose **{{ui:ltSend}}** and select up to 16 files (500 MB total). Create pairing codes and show them only to the receiver.
2. Receiver: Choose **{{ui:ltReceive}}**. Scan all pairing codes and show the answer codes to the sender.
3. Sender: Scan the answers. Compare all eight emojis in person. Confirm on both devices only if they match.
4. Accept or decline each file. Save accepted files using **{{ui:ltSave}}** or a chosen folder.

No relay, signaling, STUN or TURN server is involved. Keep pairing codes private. Don't share or record them. Devices and networks can see connection details, which a VPN may not cover. Nearby is unavailable over onion addresses. Locker keeps no transfer history. Without a chosen folder, it holds up to 32 MB per session in memory. It saves files only after they pass verification.

## Camera codes

No network needed. One screen displays QR codes and the other device scans them. Both devices need Locker open.

1. Sender: Choose **{{ui:ltSend}}**, select a file (up to 1 MB) or type text, then select **{{ui:ltStart}}**.
2. Share the **four words** privately. They are never included in the codes.
3. Receiver: Scan all codes, enter the words and save.

Every code is encrypted. A recording needs the secret words to be opened. Four words provide about 44 bits of strength, making offline guesses costly but possible. For stronger protection, use Enhanced security and share its random key QR separately. Anyone who records both can open the file. Scanning codes requires a browser with a QR reader, such as Chrome on Android.
