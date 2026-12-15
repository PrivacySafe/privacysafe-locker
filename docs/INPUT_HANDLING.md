<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Input handling

Every field asks only for what it needs and is checked for exactly that. Checks run in the browser for clear messages and again on the server for anything the server receives. Content that people send to each other (memos, files, recordings) is encrypted before upload, so the server never sees it and can't check it; the recipient's browser checks it after decryption instead (see FILE_SAFETY.md). Text is always shown with DOM text nodes, never as HTML, except Markdown memos, which go through a renderer that allows only safe elements and `https:`, `http:` and `mailto:` links.

| Input | What's allowed | Where it's checked |
|---|---|---|
| Memo text | Any text, kept exactly as written (it's the person's message), up to the server's size limit | Encrypted before upload; shown as text, or as safe Markdown |
| Formatted memo title | Up to 120 characters; becomes a file name, so right-to-left overrides, invisible and control characters, path separators and reserved names are removed | Browser before encryption; recipient again |
| File names | Same cleaning as titles, up to 180 characters, real extension kept | Sender's browser before encryption; recipient's browser after decryption |
| File type | Treated as a claim: strict `type/subtype` form or plain bytes; previews only for inert media | Recipient's browser |
| Expiry, date, time, time zone | Presets, or a date picker limited to today through the server's maximum, at least a minute ahead; time zones from the browser's own list | Browser; server enforces its own limits |
| Times it can be opened | Whole number from 1 to the server's maximum | Browser and server |
| Contact card fields | Name up to 80 characters, note up to 280, then one strict pattern per service (email, https website, international phone numbers, handles); links built only from fixed templates | Editor, and again when a card is opened (JSON only, never HTML) |
| Contact photo | JPEG, PNG, WebP, GIF, AVIF, JPEG XL or HEIC up to 15 MB in; re-drawn on a canvas to a 320 px JPEG (no metadata); SVG refused | Browser |
| Imported card (.zip, .md) | Up to 60 MB; ZIP entries limited in count and expanded size; every value re-checked like typed input | Browser |
| Access reference | PSF reference with 12 base32 characters; normalized before lookup | Browser and server |
| Invitation | Invitation: 20 base32 characters or a 43-character shop code | Browser normalizes; server checks |
| Emoji answers | Only from the server's own set | Server |
| Link after `#` | Exactly a 35-character namespace followed by a 43-character key, a passphrase-only locator (namespace plus `~` and 44 characters), or a keyless link (`@` and an opaque ID (57 characters)); anything else shows "This Locker can't be opened" | Browser |
| Key for a keyless link | A 35-character namespace followed by a 43-character key, or a full link from which the key is taken; it must derive the Locker's own ID before anything is downloaded | Browser |
| Passphrase | Up to 200 characters; typed hidden with Show; capitals, separators and emoji variation marks ignored | Browser only (never sent) |
| Short link path | Fixed-length code pattern (16 characters) | Server |
| Short-link resolution (`/api/short/<id>`) | A 16-character code or 22-character lookup value; anything else is 404 | Server |
| Upload field `short_lookup` | Exactly 22 base64url characters, only with `short=1`; otherwise the upload is refused | Server |
| Language | One of the 17 built-in codes | Browser |
| Photo editor, recorder, generator controls | Range sliders, buttons and lists with fixed bounds | Browser |

## Tests

- `server/fuzz.test.js` sends hostile input to every route (wrong types, prototype-pollution keys, 500-deep nesting, oversized and malformed bodies, path traversal, header injection, odd methods) and requires a deliberate refusal every time: no server error, no stack trace, no cookie, no changed prototype, and the server still answering afterwards.
- `client/js/contact-card.test.js` tries script, `javascript:` and markup injection in every contact field; `client/js/file-safety.test.js` covers file names and types; `client/js/contact-files.test.js` covers imports and exports.
- `tests/browser/audit_a11y_privacy.py` opens hostile links (script, markup, path tricks, over-long keys) and requires that nothing runs and the page refuses them; `tests/browser/contact_camera_safety.py` uploads a hand-made malicious card and disguised files.

See LINKS_AND_SCHEMES.md for which link schemes each place allows.

New `n1` links include an authenticated namespace prefix before the existing secret or locator. Unnamespaced forms are rejected. See `IDENTIFIER_NAMESPACES.md`.
