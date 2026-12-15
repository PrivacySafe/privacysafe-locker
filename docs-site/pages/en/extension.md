<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Browser extension
description: Send and open Lockers from your browser toolbar with the extension's own installed code.

The extension is optional. You can do everything on the Locker website. The extension has one advantage: it runs its own installed code. Changes to the website can't change how it encrypts. You still need to trust its code and updates from your browser's store.

## Connect

1. Click the PrivacySafe Locker icon in your toolbar.
2. Enter your Locker's address (HTTPS or Tor .onion) and select **{{ui:exConnect}}**. Your browser asks permission for that server only.
3. If the server requires access, enter your access code and Access Words or Emojis. Set up new invitations on the website first.

## Send and open

The extension sends original files without removing hidden photo details. To have Locker try removing them, send photos from the website.

Switch between the two tasks using the buttons at the top:

- **{{ui:exCreate}}:** Write a memo or choose a file, then select **{{ui:exEncryptUpload}}**. See the expiry and open limit beside **{{ui:change}}**, where you can adjust them. Copy the complete link.
- **{{ui:exOpenTitle}}:** Paste a complete link and choose **{{ui:exDecrypt}}**. Then select **Save** or **{{ui:exDiscard}}**.

Close the popup during a transfer and reopen it to check progress.

Contact cards are website only. The extension can't make one, and it saves a contact card it opens as a data file instead of showing it, without its links, payment methods or payment warnings. Open contact card links on the website.

## Send from any page

Right-click selected text, a link or a page and choose **{{ui:exMenuSend}}**. Locker puts the text or link address in the memo box. Check it, then encrypt and share. The extension receives only what you right-clicked, and only when you choose this action. It keeps that information in browser-managed session storage until Locker opens it or five minutes pass. The extension can't read other pages on its own.

## Privacy

The extension requests storage, a background page, its right-click menu, local expiration alarms and permission for each server you connect to. It has no content scripts and can't see your other tabs. It sends data only to your chosen Locker. The browser keeps your upload session in session storage. The last sharing link expires after five minutes. Locker also clears it when you start another upload, disconnect or close the browser.

Use the extension in the same 17 languages as the website.
