<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Opening a Locker, screen by screen
menu: Opening a Locker
description: Learn how to open a Locker, enter a passphrase or key, view and download files, handle file warnings and report a Locker.

Received a Locker link? Open it in any modern browser. No account or app needed.

## Opening the link

Open the link to see **{{ui:openBtn}}**. Your browser doesn't download the encrypted file until you select it. Chat previews can't use up an open. Your browser then downloads and decrypts the Locker on your device. Locker removes the key from the address bar when it opens.

## If it asks for a passphrase

**{{ui:ppNeeded}}**: Ask the sender for the passphrase. Enter it and select **{{ui:ppUnlock}}**. Locker checks it on your device (**{{ui:ppChecking}}**). Capitalization, spaces and dashes don't matter. The encrypted Locker downloads once, on your first attempt. If the passphrase is wrong, Locker displays **{{ui:ppWrong}}**. Further attempts run on your device without another download.

## If it asks for a key

**{{ui:spKeyNeeded}}** means the sender shared the key separately. Paste the key or the complete link. Locker checks that the key belongs to this Locker before downloading anything.

## Seeing what's inside

- **Memos** appear with formatting. Choose **{{ui:vwShowSource}}** under **{{ui:more}}** to read the original text.
- **Photos** fit your screen. **{{ui:vwActual}}** shows every pixel. **{{ui:peRotate}}** rotates the image a quarter turn.
- **Animations** pause if you prefer reduced motion. Select **{{ui:vwPlay}}** to start them.
- **Audio and video** play here if your browser supports the format.
- **PDFs** are decrypted on your device. Download them to use your PDF reader.
- **Contact cards** display the name, photo and contact details, with **{{ui:copy}}** buttons and **{{ui:cardSave}}**.
- Other files show their name and size. Select **{{ui:download}}** to save them.

Select **{{ui:download}}** to save the decrypted file to your device.

## Files that could run code

Programs, scripts and documents with macros are download-only and display a warning. Locker also warns if a file's contents don't match its name, such as a program disguised as a photo. Open these files only if you trust the sender.

## The last open

If this was the final allowed open, Locker displays **{{ui:vnGone}}**.

## If it can't be opened

**{{ui:cantOpen}}** Locker uses the same message in every case, so the link reveals nothing about a Locker that's gone. Ask the sender for a new link.

## Reporting a Locker

**{{ui:reportTitle}}** opens the operator's abuse page in a new tab. Copy the Locker code into your report. Locker itself sends nothing, and the code can't open it. The operator can disable the Locker using that code.
