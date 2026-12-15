<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Links and URI schemes

Locker makes links from input in a few places, and each allows only the schemes it needs:

| Where | Allowed | Notes |
|---|---|---|
| Contact card rows | `https:` from a fixed template per service; `mailto:` for Email; `tel:` for Phone | The handle is URL-encoded into the template; the person never supplies the link itself (except a website, which must be https) |
| Markdown memos | `https:`, `http:`, `mailto:` | Everything else is shown as plain text |
| Share panel | None: the device's share sheet (on a tap) and Copy | Deliberately no Email or Text buttons: the link is the key, and mail and SMS carry it through providers in the clear. The share sheet lets the person pick an end-to-end encrypted app |
| Pasting a Locker link | This site's own origin (http on .onion, https elsewhere) or the https short-link domain, with exactly a Locker path and a key (`#` and the 35-character namespace plus 43 key characters), a passphrase-only locator (`#` and the namespace, `~`, and 44 characters) a keyless link (`#@` and an opaque ID (57 characters)), a compact short link (`/#` and the 43-character key, or `~` and 44 characters) or a keyless short link (`/s/` and a 16-character code, no fragment), no user name or query | Anything else becomes memo text |
| Server redirects | Only to the Locker's own origin | `?url=`, `target=` and similar parameters are ignored |

## Why web links instead of app schemes

Contact rows use web links (`https://signal.me/...`, `https://t.me/...`, `https://wa.me/...`) rather than app schemes such as `sgnl:`, `tg:`, `xmpp:`, `skype:` or `msteams:`. Web links open the app when it's installed and the website when it isn't, work on every device, and can't be used to probe which apps someone has installed (a page that tries app schemes can learn that from how the browser reacts). `mailto:` and `tel:` on contact cards are the exceptions: every device handles them, they always ask before anything is sent or dialed, and they carry contact details, never a Locker key.

## Tests

`client/js/uri-schemes.test.js` takes a corpus of 330 URI schemes and URL tricks (registered schemes, browser-internal ones such as `javascript:`, `data:`, `blob:`, `view-source:` and `chrome-extension:`, operating system handlers such as `ms-settings:`, app handlers, and redirect parameters) and pushes about 40,000 payloads through every contact field, the Markdown link filter, card import and file-name cleaning: nothing comes out except the schemes above. `server/fuzz.test.js` checks that no query parameter or forged Host header steers a redirect away from the Locker.

New `n1` links include an authenticated namespace prefix before the existing secret or locator. Unnamespaced forms are rejected. See `IDENTIFIER_NAMESPACES.md`.
