<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Share contact

"Share contact" (home screen tile, route `#contact`) makes a link-in-bio style card: an optional photo, a name, a note, and the ways people can reach you. It is encrypted and shared like any other Locker, with the same expiry, number of opens, short link, QR code and Open screen.

## Services

Email, website, phone (international form, a `tel:` link that the device confirms before dialing), PrivacySafe handle, Signal, Radar (radar.chat; a phone number or a username such as `name.01`, as on Signal), WhatsApp, Telegram, Discord, Matrix, PrivacySafe.Social, Bluesky, Mastodon, Threads, Instagram, Facebook, X, TikTok, YouTube, LinkedIn, Snapchat, Reddit, GitHub, Twitch and Pinterest. People can paste a profile link or type a handle with or without `@`; Locker keeps only the handle. Empty fields are left out. Rows are reordered by dragging the handle (mouse, pen or finger) or with the arrow keys, Home and End on the handle, with a screen reader announcement.

Icons are generic glyphs from `client/img/icons.svg`. No third-party brand artwork is bundled, except the Radar logo, supplied for this use (branding/README.md). An operator who wants official marks should take them from each platform's brand kit under its terms.

## Format and safety

- The card is JSON (`application/vnd.privacysafe.contact+json`) inside the encrypted Locker, never HTML. See `client/js/contact-card.js` for the format.
- Every value is checked against a strict pattern for its service when the card is made and again when it is opened. Unknown services, invalid values and duplicates are dropped, never shown.
- Links are built only from a fixed template per service plus the URL-encoded handle. Only `https:` and `mailto:` links are produced; a website must be https, with no user name, password or port. Discord, Signal user names and the PrivacySafe handle are copy only.
- The recipient's page builds the card from DOM text nodes; no `innerHTML`. Outbound links carry `rel="noopener noreferrer nofollow"` and no referrer.
- The photo is decoded in the browser, cropped to a square, drawn to a 320 px canvas and saved as a new JPEG. That drops every byte of the original's metadata (location, camera, dates). SVG is refused. The stored photo must be base64 JPEG under about 200 KB, and it is shown only as a `blob:` image after its first bytes are checked again.
- **Crypto & Payments** (`pay` in the card JSON): up to 12 payment methods, each checked on the device by `client/js/payments.js` with the network's own checksum when the card is made and again when it's opened. Entries that fail are dropped. They're included in Copy all and the vCard (`X-PRIVACYSAFE-PAYMENT`), never in the scan-to-save QR code. See CRYPTO_PAYMENTS.md.
- Copy all copies plain text. Save contact downloads a vCard 4.0 file (escaped and folded per RFC 6350).
- Tests: `client/js/contact-card.test.js` (every service, script, `javascript:` and markup injection in every field) and `tests/browser/contact_camera_safety.py` (a hand-made malicious card uploaded directly, bypassing the editor).

## Editing

The editor starts with PrivacySafe.Social and Email. **+** opens a picker of every service, each with its own icon; added rows can be dragged (or moved with the arrow keys) into any order. A photo or a saved card (.zip or .md) can be dropped anywhere on the editor.

The round photo is a button. It opens: Add or Change photo, Take photo (front camera), **Generate**, and Remove photo. Generate draws a picture in the browser from the name (or the email), like Gravatar but with no account, no cloud and no request anywhere (`client/js/contact-avatar.js`); **Another** moves to the next design (initials, a mirrored pattern, or rings). The same name always gives the same picture. Remove photo deletes it from the card completely.

Contact cards can use an explicitly requested short link where the operator enables short links, and their share panel starts open for recipients.

## QR code, Export and Import

Under Save contact: **Copy all**, **QR code** and **Export**.

- **QR code** shows a "scan to save contact" code: a vCard 3.0 (no photo) that phone cameras add straight to contacts. It encodes UTF-8, so names in any script work. Exports use this code, not the Locker link, because a Locker link stops working when the Locker expires. If a card is too big for a comfortable code, the note is left out first, then everything but email, phone, website and handles, and a line says so.
- **Export** saves to the device only: ZIP archive (everything in one folder: the card as Markdown, web page, vCard, PDF and PNG, plus the photo as JPG and the QR code as PNG, lossless so it scans reliably), Markdown, Web page, PDF document (US Letter, links clickable), PNG image, or **Encrypted file** (the ZIP archive inside a `.locker` file protected by a passphrase, made on the device: LOCAL_EXPORTS.md). Every format but Encrypted file is unencrypted. Markdown and Web page ask first whether to save the photo and QR code as JPG files beside them. When several files are saved, the browser may ask once; each file also gets its own button, and phones can use Share files.
- **Import a saved card** (top of the editor) reads a .zip, .md or .locker from Export (a .locker file asks for its passphrase first). Markdown fills every field but the photo; a ZIP brings the photo too, re-encoded through a canvas like any photo. Hand-written lists such as "- Telegram: @name" work too; lines that can't be read are counted and left out.

Exported files carry no dates, software names or device details. The web page has no scripts and its own strict Content Security Policy. Code: `contact-files.js` (formats, tested in Node), `contact-export.js` (drawing, the Export sheet, Import).
