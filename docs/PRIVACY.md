<!-- SPDX-FileCopyrightText: 2026 Ivy Cyber LLC -->
<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
# PrivacySafe Locker: content confidentiality and metadata minimization

**PrivacySafe Locker is designed to be zero-knowledge of file plaintext and file
keys, not literally zero-metadata.** File encryption/decryption uses browser-side
AES-256-GCM. The 256-bit secret is delivered in the link fragment (`#...`), which
normal HTTP requests do not send to the server. The server is not given the key
and cannot decrypt honestly generated Locker files.

## What this application stores

- Opaque object identifier and **ciphertext**, plus the ciphertext length.
- Private per-object expiration time, optional view limit and current view count,
  for enforcing expiration and limited views. A deleted object may leave an empty
  reservation only until its UTC-day upload namespace closes and cleanup runs.
  New identifiers disclose the coarse UTC day of upload; there is one durable
  service-wide namespace clock watermark, not a per-user or per-upload log.
  Legacy identifiers are read-only and their obsolete reservations are removed.
- Optional short-link records **only when short links are explicitly enabled
  and chosen for a Locker**: a random code and a lookup value derived from the
  link secret (which can't be turned back into it), each mapped only to the
  Locker's ID, deleted with the Locker. No decryption key or link is stored.
- When access is required: random grant identifiers with sealed Words or Emojis (no names or emails),
  AES-256-GCM encrypted emoji assignments, challenge grids, failed attempts,
  temporary pauses after wrong tries and one-time code verifiers. Access grant identifiers are not
  connected to uploaded object IDs in persistent application data.
- Filesystem metadata such as ciphertext size, inode details and filesystem
  creation time. Modifying file timestamps does **not** eliminate filesystem
  birthtimes, storage-provider metadata, or backups.

## What this application intentionally does not persist

- Plaintext file contents, plaintext file names or MIME labels: those are
  protected inside the encrypted file format, not stored as application fields.
- The decryption secret or full share URL with the fragment.
- An uploader-to-file/access-to-object mapping, or per-file uploader IDs.
- Access IP addresses, user agents, network request histories, recipient names,
  or per-view access times in application files. Rate limiting temporarily
  holds IP identifiers in process memory; they are not written to the
  application data directory.
- A history of blocked addresses. PrivacySafe Locker uses short-lived network
  information to protect the service against abuse and denial-of-service
  attacks. Automatically detected abusive IP addresses may be temporarily
  blocked; those records live only in memory, expire (within 24 hours at most),
  and are not retained as visitor logs. System administrators may explicitly
  configure IP address, network, and autonomous system blocks, which are kept
  only while in force. Abuse protection records are never associated with
  shared files, encryption keys, access credentials, or individual Lockers
  (docs/ABUSE_PROTECTION.md).
- Persistent session cookies. Client-side session authorization tokens are
  kept in the current browser tab; a server-side HMAC verifies them.

## Limits on those claims

Because this is a web application, an operator who can replace the served JavaScript
could cause **future browser sessions** to reveal plaintext or share secrets.
Client-side encryption protects against passive server storage inspection and
normal server operations; it is not a proof that a malicious or compromised
web-app operator could never capture data. Reproducible, independently
verified client builds or a separately distributed, signed/offline client can
reduce this trust requirement.

The application sees the client's network address and access authorization
*while a request is being processed*. With the upload authorization header
and an upload in the same request, the running server can theoretically relate
them **at that moment** even though it does not save an association. A
compromised server or active observer could record that information.

Web-server **error logs**, load balancers, DNS providers, external analytics,
CDNs, cloud hosting, host audit logs, backups, support email, shell history,
and browser/local-system histories can hold more information. The supplied
nginx and Apache templates disable routine access logs, but installed system
configuration must be independently verified. External CDN caching can disclose
opaque object IDs to third parties; no CDN integration is provided. The app
does not include metrics or analytics; an operator of a free deployment may offer an optional link to their own mailing-list page, which Locker never contacts and through which it never collects or receives an email address (the visitor's choice to subscribe happens on that separate site, under its own privacy notice); bundled same-server short links are on by default (operators can turn them off, and senders can uncheck them for any Locker). They map a random code and a derived lookup value only to opaque object identifiers (docs/SHORT_LINKS.md).

The service knows that an encrypted object exists, its opaque identifier,
its ciphertext size, expiration and any view limit. It cannot truthfully
claim to have *no* metadata. Operators know how they handed out invitations.

The browser may keep its own deletion capability and short-code in local
storage; those are client-side, not server-side. Copies of secrets may remain
in browser sync, clipboard or recipient devices.

## Operational requirements for privacy claims

1. Use the trusted client application served via HTTPS/Tor as appropriate;
   disallow unreviewed JavaScript, external content injection, and script XSS.
2. Keep all file encryption and decryption client-side; serve untrusted uploads
   only as binary attachments with `nosniff` and a sandbox CSP.
3. Do not add analytics, remote JavaScript, or a third-party CDN. The bundled
   short-link registry is local and does not identify the uploader.
4. Disable proxy access logs; review **error** logs, host logging, telemetry,
   storage snapshots, encrypted swap, crash dumps, and backup retention.
5. Enforce regular ciphertext expiry and temporary-file cleanup. Avoid
   retaining logs of CLI commands or copying secret codes into tickets.
6. Run `privacysafe-locker-admin privacy-audit` from SSH and review the
   accompanying manual host checklist before making public claims.
7. Respond to lawful process based on records actually held, not assurances
   that might be untrue on a given deployment.

See [Responding to data requests](DATA_REQUESTS.md) for carefully scoped wording.

## Verified in the browser and on disk

`tests/browser/audit_a11y_privacy.py` checks these on every release, across 23 screens (home, memo, voice, video, camera, secrets, contact editor and its sheets, export, lock step, photo editor, passphrase options, the Done screen with the passphrase card and the key sent separately, open screen, unlock and key prompts, recipient views):

- **No request leaves the site.** Every request goes to the Locker's own address. The Content Security Policy allows nothing else, and the test fails on any outside request.
- **WebRTC is turned off** on every Locker page (`client/js/lockdown.js`, loaded first), because it is the one way a page can reach the network that the Content Security Policy doesn't cover, and it can reveal IP addresses. Locker never uses it.
- **No cookies.** A recipient's browser keeps nothing at all. A sender's browser keeps only what lets them manage their own Lockers (the delete key, short code and expiry for each), removed when the Locker expires; signing in uses one value in session storage that ends with the tab.
- **On the server's disk:** encrypted, padded Lockers (owner-only permissions, timestamps fixed at 1970), expiry and open counts where chosen, short codes that each point to a Locker ID, and abuse-report counts by Locker ID. No IP addresses, browser details, names, file names or contents appear anywhere in Locker's data; the test searches every file for them. The only addresses Locker ever saves are blocks an administrator explicitly makes permanent, in the abuse protection service's own folder (docs/ABUSE_PROTECTION.md).
- **Browser features are locked down** with Permissions-Policy: the camera and microphone only for Locker's own capture tools, the clipboard and share sheet only on a tap, and everything else off (location, sensors, USB, serial, HID, Bluetooth, MIDI, screen capture, passkeys, payment, and ad and tracking APIs). DNS prefetching is off.
- **Sharing is always opt-in:** nothing is shared, copied, exported or reported without a tap, and the device's share sheet only opens when asked.

## Tor Browser

Locker works in Tor Browser, including over its .onion address: links (full and short) always stay on the address the person is using, every font and script is served by Locker itself, and nothing needs a clearnet service. Tor Browser blocks pages from reading images back from a canvas (a fingerprinting defense), and Locker detects that once (`lockerCanReadCanvas` in `client/js/lockdown.js`) instead of producing blank files: photo editing, contact photos, generated pictures, the desktop viewfinder, PNG, PDF and ZIP exports and Read a code are not offered there, with a one-line explanation. Memos, files, voice memos, video, Markdown and web page exports keep working. `tests/browser/tor_canvas_block.py` simulates the block.

## Memory

Decrypted files, previews, photos and recordings live only in the tab's memory. Their temporary addresses (blob URLs) are released when they are no longer shown: when a Locker view closes, when the Lock it step ends, and when a recording or photo sheet closes.

## Browser history

When a Locker opens, its key is removed from the address bar, and the tab title always stays "PrivacySafe Locker", so no file or contact name is written into browser history (which browsers often sync to the cloud). A web page can't erase the visit the browser itself recorded when the link was first opened, so for sensitive Lockers open links in a private window or in Tor Browser, which keep no history.

## Sign-in records

When access is required, each grant has a few small owner-only files under a random identifier (see ACCESS.md): no names, emails or history.

## Location in photos and videos

On the Lock it step, "Remove location and camera details" is on by default. It works on the file's bytes in the browser, before encryption: JPEG, PNG and WebP photos lose their EXIF, XMP and similar data, and MP4, MOV, M4A and 3GP videos and recordings have their recording location (ISO 6709 coordinates and 3GPP `loci` boxes) blanked in place, without touching the audio or video. HEIC, HEIF and TIFF photos can carry a location Locker can't remove in place, so the step says so and offers Edit photo, which saves a clean copy (where the browser can open the photo). Voice memos, videos and photos captured in Locker carry no location to begin with.

## People nearby

Keys, passphrases and secrets are hidden on screen until Show is pressed, against shoulder surfing and screen recording, and Copy works without showing them:

- the link on the Done screen shows its key as dots (the address stays visible);
- the QR code, which holds the whole link, is shown blurred until tapped or the eye button is pressed (contact cards show theirs, since they're made to be shared);
- the passphrase field on the Lock it step, the passphrase card, the separately sent key, and the unlock and key prompts are hidden with Show beside them, plus Copy or Paste where useful;
- generated passwords, passphrases, recovery phrases and codes in Secrets are blurred until Show secrets (checksums aren't secret and stay visible);
- the access choices shown at setup wait behind Show.

`tests/browser/shoulder_surfing.py` checks all of this.

Anything revealed is hidden again as soon as the page goes to the background, because phones snapshot the screen for the app switcher at that moment.

## What depends on the deployment

Everything above describes Locker's own code. Whoever runs a Locker server, their hosting provider, any reverse proxy in front of it, and network operators can still see connection details such as IP addresses. The nginx and Apache templates turn web server logging off, and SSH_ADMINISTRATION.md lists what to check on a live server; a privacy promise about a particular server holds only if its operator has checked those.

## Nearby

QR-paired WebRTC (Nearby, a beta) is on by default where the server offers it, and anyone can switch it off. Unlike hosted Lockers, Nearby is designed to send neither file data nor pairing or signaling information to the Locker service. The two devices exchange connection descriptions optically. There are no signaling rooms, STUN servers or TURN relays configured, and no server-sharing fallback. The initial application and settings requests remain ordinary HTTP requests. Direct peers, cameras, browsers, operating systems and network operators may observe metadata (including addresses, timings and transfer size). Nearby cannot guarantee LAN-only routing and is unavailable on onion origins. See [Local Transfer](LOCAL_TRANSFER.md) for the full trust boundary.

See [Metadata boundaries](METADATA_BOUNDARIES.md) for a mode-by-mode disclosure and further minimization options.
