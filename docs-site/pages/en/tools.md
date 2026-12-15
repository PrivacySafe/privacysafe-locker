<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Memos, photos, recordings and secrets
menu: Tools
description: Write formatted memos, edit photos, record voice and video, and generate secrets on your device.

## Memos

Write a memo on the home screen or choose **{{ui:formattedMemo}}** for headings, lists, links and a preview. Locker encrypts memos like files and displays them with formatting for the recipient.

## Photos

Take a photo or choose one. Before locking it, use **{{ui:peEdit}}** to:

- **Hide:** Use a brush or box to blur (the default), pixelate or fill an area. **{{ui:peFaces}}** appears if your browser supports face detection. Use **{{ui:peFill}}** to hide sensitive text. Blur and pixelation can sometimes be reversed.
- **{{ui:peDraw}}** in six colors, add **{{ui:peText}}**, or use **{{ui:peCrop}}**, **{{ui:peAdjust}}**, **{{ui:peRotate}}** and **{{ui:peFlip}}**.

Locker applies your edits to a new image. With **{{ui:loMetaPhoto}}** enabled by default, it tries to remove supported metadata from JPEG, PNG and WebP photos. It also tries to remove supported location metadata from MP4, MOV, M4A and 3GP recordings before encryption. It can't remove every detail from every format. If removal fails or the format isn't supported, Locker asks before sending the original. Check the visible content for identifying details too.

## Voice and video

Record voice memos and videos directly in the browser. The camera and microphone are on only while the recorder is open. The high-frequency guard listens for hidden tones above 17.8 kHz, which some tracking beacons use. It stops recording if it detects a tone, but can't identify its source. Detection doesn't prove tracking. The guard stops recording rather than removing tones from saved files.

## Secrets

Use **{{ui:makeSecret}}** to create passwords, passphrases, verification codes, word keys and checksums on your device. It can also read a PrivacySafe pixel art code. Nothing leaves your device unless you share it in a Locker. Results stay blurred until you tap them.

Choose a secret type. Select **{{ui:back}}** to return to the list. Your result appears first, with options to show, hide or generate another. Adjust the secret under **{{ui:settings}}**.

Passphrases and word keys use the [PrivacySafe Positive Mnemonic Wordlist](https://github.com/PrivacySafe/privacysafe-mnemonic-wordlist). It contains 2,048 friendly, work-safe words. [PrivacySafe Bot](https://privacysafe.bot) inspired the Secrets tools.

A verification code helps confirm that a Locker reached the intended recipient. Share the code in a Locker and compare it on a call. It only helps identify the person if you already know their voice or face. Where available, use **{{ui:hrTitle}}** to hide an encrypted message in a photo or text (see [Hide or reveal](hide-or-reveal.html)).
