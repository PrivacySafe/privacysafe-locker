<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: File safety
description: Learn about file previews, download-only files and warnings for programs, disguised files and macros.

Locker accepts any file type. Since the sender chooses the name and type, the recipient's browser checks them rather than trusting them. Every check below runs on the recipient's device after decryption. Nothing is sent, and the server learns nothing new.

## Viewing and downloading

- **{{ui:download}}** saves the file as plain bytes. It can't open as a page with Locker's permissions.
- **Viewing in the page** is limited to photos (not SVG), audio, video and plain text.
- **Download only:** SVG, web pages, PDFs, documents and all other file types. Locker never previews PDFs.

## File names

Locker removes invisible characters and direction controls that could disguise a file name. It also removes control characters, folder separators and reserved device names. A name that appears to end in `photo.jpg` but actually ends in `.exe` is displayed as it is. Locker shows the file type separately.

## Warnings

- **Programs and scripts** are download-only and display a warning. This covers Windows, macOS, GNU/Linux and Android programs and installers, shell and PowerShell scripts, Office macros, browser and LibreOffice extensions, and saved web pages that run scripts from disk.
- **Contents that don't match the name** display a warning. Locker checks the file's first bytes against its name. It catches common disguises, but not every possible one. For example, it can identify a `.jpg` that is really a Windows program or a `.png` that is really a web page.
- **Documents with macros** display a warning. Locker checks the file's table of contents for OpenDocument scripts and Office macros without opening or running them. These files may use ordinary document names, so the name alone isn't enough.

Only open such files if you trust the sender.

## Open formats

Locker also checks open and libre formats: OpenDocument (text, spreadsheets, presentations, drawings and more), EPUB, Ogg, FLAC, WebM and Matroska, WebP, AVIF, JPEG XL, PNG, SVG, OpenRaster, Krita, GIMP and Blender files. Audio and video previews depend on the browser. **{{ui:download}}** lets you save any of these formats.

## Reporting a Locker

**{{ui:reportTitle}}** opens the operator's abuse page in a new tab (https://ivycyber.com/abuse for Ivy Cyber's Locker). It shows the Locker code to include in your report. The code can't open the Locker. Locker itself sends and stores no report. The operator can use the code to take down the Locker.
