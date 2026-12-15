<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Hide or reveal
menu: Hide or reveal
description: Hide an encrypted message in a photo or text, reveal it, or inspect for hidden content. Beta; all on your device.

**{{ui:hrTitle}}** hides short encrypted messages in photos or ordinary text. It's a beta feature under **{{ui:makeSecret}}**, marked **{{ui:hrBeta}}**, unless the operator disables it. Nothing leaves your device.

Locker encrypts the message before hiding it. Anyone who finds the hidden data still needs the passphrase or key.

## Hide a message in a photo

Choose a PNG or JPEG photo. Locker rejects other formats, damaged files and PNGs with a transparent color before decoding. Write your message, choose protection and select **{{ui:hrHideBtn}}**. Locker checks the result before you select **{{ui:hrSave}}**. The new PNG has no camera details or location metadata. Your original stays unchanged.

Shortcuts: **{{ui:hrShortcutLink}}** (Done screen), **{{ui:hrShortcutPhoto}}** (a photo you're sending), **{{ui:hrShortcutSecret}}** (a generated secret, under **{{ui:more}}**), **{{ui:hrHideText}}** (below a memo).

Send the photo **as a file**. Converting, resizing, editing, taking a screenshot or posting it on most social networks destroys the hidden message.

## Choose the protection

- **{{ui:hrPassMode}}:** Four words by default. Someone can try to guess them offline, so use this mode for low-risk messages.
- **{{ui:hrKeyMode}}:** A random 256-bit key. Send the key separately, never with the photo or text.

## Reveal a hidden message

Choose **{{ui:hrReveal}}** and select the photo or text. Enter the passphrase or key. Locker shows links as plain text, not clickable links. If anything is wrong, it only says nothing was found.

## Hide a message in text

Enter the visible text and the hidden message. Select **{{ui:hrHideBtn}}**. Locker adds invisible characters without changing the visible text. Some apps remove these characters and destroy the message.

## Inspect a photo or text

**{{ui:hrInspect}}** checks for invisible characters in text and hidden details or extra data in photos. An empty result doesn't prove that nothing is hidden.

## What it is not

- **Not undetectable.** Analysis can often detect hidden data. Encryption keeps the message private.
- **Not stronger than its secret.** Choose **{{ui:hrKeyMode}}** for sensitive messages.
- **Not for files.** Photos hold up to 16,337 bytes, less for smaller images. Text holds up to 465 bytes. Letters outside basic Latin use more than one byte each. Use a Locker for files.
- **Not a guarantee from Inspect.** Locker reports anything it couldn't check because of size or format. An empty result never proves that nothing is hidden. Inspect doesn't remove hidden content.

Developers: see STEGANOGRAPHY_FORMAT.md.
