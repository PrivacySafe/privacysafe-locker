<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Sharing a Locker
menu: Sharing
description: Choose how to share a Locker: links, short links, QR codes, passphrases, separate keys and View once.

## Share a Locker link

A standard sharing link looks like `https://your-locker/#key`. The part after `#` is the key. Browsers don't send it to the server. Locker removes it from the address bar when opened. **Anyone with the complete link can open that Locker,** so share it only with the intended recipient. Passphrase-only links contain no key.

## Short links

Short links are on by default, unless your operator turned them off. You can turn one off for any Locker. A short link carries only the key after `#`, about half as long as a full link. The server keeps the Locker's random identifier and a value derived from the key that can't be turned back into it. With **{{ui:spSeparately}}**, the link without the key becomes a short `/s/` address.

## QR codes

On the Done screen, select **{{ui:shMoreWays}}** › **{{ui:qrBtn}}** to show the link as a QR code. It stays blurred until you tap it.

## Add a passphrase

Add a second secret and send it separately, in person or through another app. At the Lock it step, open **{{ui:more}}** and choose:

- **Link and passphrase:** Both are required.
- **Passphrase only:** The link contains no key. Anyone with it can download the encrypted Locker and guess the passphrase offline. Use 12 to 24 generated words, or use the link and passphrase together for sensitive files.

Locker uses scrypt to slow each guess. It can't recover your passphrase.

## Send the key separately

**{{ui:shMoreWays}}** › **{{ui:spSeparately}}** gives you a link without the key and the key on its own. Send them through different channels. Neither can open the Locker alone.

## Bookmarks

Select **{{ui:bmAdd}}** to keep a Locker at hand in this tab for sharing again, with Copy, Share, QR code and Remove. Bookmarks stay only in this tab, on this device: they are never sent anywhere and disappear when you close or reload the tab. To keep them, open the bookmarks list and choose **{{ui:bmExport}}**: an encrypted file protected by a passphrase, or plain text that anyone who gets the file can use. **{{ui:bmImport}}** brings them back. Both happen only on your device; nothing is uploaded.

## View once and open limits

Choose **{{ui:loViewOnce}}** or another open limit. An unavailable Locker may have expired, reached its limit or been deleted. Locker doesn't reveal who opened it. On the last open, it prompts the recipient to save a copy.

## Delete a Locker early

Open the Locker on the device that created it. Select **{{ui:vwDelete}}** under **{{ui:more}}**. Choose **{{ui:vwForgetBtn}}** to remove only the delete record.

## Contact cards

Share your name, photo and contact details in an encrypted Locker. Exports (QR code, vCard, PDF and image) are **not encrypted**. The exception is **{{ui:exEnc}}**: it is protected by a passphrase, made on your device, and opens again with Import.
