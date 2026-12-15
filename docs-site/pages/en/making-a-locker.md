<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Making a Locker, screen by screen
menu: Making a Locker
description: Explore the home screen, Lock it step and Done screen.

Explore each screen and its options. For a quick introduction, see [Get started](get-started.html).

## The home screen

| Tile | What it does |
|---|---|
| **{{ui:tileMemo}}** | Type or paste a memo, or drop a file, then **{{ui:lockIt}}** |
| **{{ui:tileFile}}** | Any file, up to the size in **{{ui:settings}}** |
| **{{ui:recStart}}** | **{{ui:capVideo}}** or **{{ui:capVoice}}** (and **{{ui:capPhoto}}** where supported) |
| **{{ui:tileContact}}** | A contact card |
| **{{ui:tileSecret}}** | Passwords, passphrases, codes and checksums ([Tools](tools.html)) |
| **{{ui:ltTitle}}** | Send to a device next to you ([Local Transfer](local-transfer.html)) |

You can also drop a file onto the page or select **{{ui:paste}}**. Use **{{ui:formattedMemo}}** for headings, lists and a preview. Locker saves no drafts. Your browser asks before you leave unsent work. If the server requires an access code, you'll be asked to open your access ([Access](access.html)).

## Voice memos and videos

Use **{{ui:recStart}}** to record a voice memo or video in your browser. Choose a voice while recording. **{{ui:vcLower}}**, **{{ui:vcHigher}}** and **{{ui:vcRobot}}** disguise your voice. **{{ui:vcRadio}}**, **{{ui:vcChipmunk}}**, **{{ui:vcGiant}}** and **{{ui:vcCave}}** are for fun. Locker records only the changed voice. If the disguise can't start, nothing is recorded. Disguises make recognition harder, not impossible. Recording stops when you switch apps.

## The Lock it step

You'll see your selected content and a quick summary. Select **{{ui:change}}** for all options.

### Expires

Choose a time period or select **{{ui:loChoose}}** for an exact date and time (with **{{ui:loZone}}**). The server's maximum applies.

### Times it can be opened

Allow any number of opens or set a limit within the server's maximum. An unavailable Locker may have expired, reached its limit or been deleted. It never says who opened it.

### View once

**{{ui:loViewOnce}}** opens once and then deletes itself. You can also choose 2, 3, 5 or 10 opens.

### Short link

**{{ui:loShort}}** creates a shorter link. The key still follows `#`. See [Sharing](sharing.html#short-links).

### Hidden photo and file details

**{{ui:loMetaPhoto}}** is on by default. It removes location and camera details from supported photos. If it can't, Locker asks before sending the original, still encrypted. Check the visible image too.

### Add a passphrase

With **{{ui:ppAdd}}**, recipients need both the link *and* the passphrase. Generate one using **{{ui:ppNewWords}}** or **{{ui:ppEmoji}}**. Choose:

- **{{ui:ppModeBoth}}** (strongest), or
- **{{ui:ppModeOnly}}** (the link contains no key; use a long passphrase to resist offline guessing).

Share the passphrase separately. Locker can't recover it.

Select **{{ui:lockIt}}**. Your device encrypts the content and uploads only encrypted data.

## The Done screen

- **The link,** hidden until you select **{{ui:spShow}}**. Select **{{ui:copy}}** to copy it without revealing it.
- **{{ui:sendIt}}** opens your phone's share menu.
- **{{ui:shMoreWays}}**: **{{ui:qrBtn}}**, **{{ui:spSeparately}}** to share the link and key through different apps, and an option to hide the link in a photo.
- **{{ui:more}}**: **{{ui:mmPreview}}**, **{{ui:download}}**, **{{ui:deleteNow}}** and other options.
- Expiry time and remaining opens.

Locker hides secrets again when you switch apps.

## After you leave

This device keeps the delete-only key so you can use **{{ui:deleteNow}}** later. Select **{{ui:vwForgetBtn}}** to remove that record. Locker keeps no link, decryption key or contents.
