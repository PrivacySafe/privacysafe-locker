<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# File safety after decryption

Locker accepts any file type. Senders choose the file name and type, so the recipient's browser treats both as claims. Every check below runs in the recipient's browser after decryption; nothing is sent anywhere and the server learns nothing new.

- **Download** is always plain bytes (`application/octet-stream`), so a file can never open as a page with Locker's privileges.
- **View in browser** appears only for inert media (images except SVG, audio, video) and text, which opens as plain text. It is removed for programs and for files whose contents contradict their name. SVG, HTML, PDF, documents and everything else are download only. PDFs are never previewed.
- **File names** lose right-to-left overrides, isolates, zero-width and other invisible characters, control characters, path separators and reserved device names. So `photo<RLO>gpj.exe` shows as `photogpj.exe`. The real extension is shown separately (File type: .exe).
- **Programs and scripts** get a warning and no preview: Windows, macOS, GNU/Linux and Android programs and packages, shell and PowerShell scripts, macro-enabled Office files, LibreOffice and browser extensions (`.oxt`, `.xpi`, `.crx`), Flatpak repository files, and web pages (`.html`, `.mht`), which run scripts when opened from disk.
- **Contents that contradict the name** get a warning: the first bytes are compared with the extension, for example a `.jpg` that is really a Windows program, or a `.png` that is really a web page.
- **Macros in documents** get a warning: OpenDocument files with Basic modules or `Scripts/` (Python, JavaScript, BeanShell), and Office files with `vbaProject.bin`, found by reading the ZIP directory without opening or running anything. Such files keep their usual extension, so the extension alone can't tell.

## Libre and open formats

Recognized and checked: OpenDocument text, spreadsheet, presentation, drawing, formula, database, chart, image and master documents, their templates and flat XML versions (`.fodt`, `.fods`, `.fodp`, `.fodg`); EPUB; Ogg (Vorbis, Opus, Speex, Theora); FLAC; WavPack; WebM and Matroska; WebP; AVIF; JPEG XL; PNG and APNG; SVG; OpenRaster; Krita; GIMP; Blender. When a browser gives no type for one of these (common on GNU/Linux), Locker fills it in from the extension at upload so the recipient gets the right preview; the recipient's browser still checks the bytes. Media previews depend on what the recipient's browser can play, with Download as the fallback.

Photo details are removed on the Lock it step from JPEG, PNG and WebP (EXIF and XMP chunks; the color profile stays).

## Abuse reports

Abuse is reported on the operator's own page: `links.abuse` in server.conf (https://ivycyber.com/abuse for Ivy Cyber's hosted Locker; without it, the support address). Recipients see Report this Locker, a link to that page in a new tab (no referrer), with the Locker's code to include. The code is the stored identifier: it can't open the Locker. Locker sends nothing and keeps no report records; there is no report endpoint. Staff take a reported Locker down with `privacysafe-locker-admin disable IDENT`.

Code: `client/js/file-safety.js` (tests in `file-safety.test.js`), `client/js/download.js` (reportControl).
