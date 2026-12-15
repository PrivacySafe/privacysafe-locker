# Zero-knowledge short links, keyless links, bookmarks and local QR codes

**On by default.** A fresh installation offers short links (the guided installer no longer asks; `install.sh --no-short-links`, the Advanced settings question, or `install.py --disable-short-links` turns them off). On the Lock it step, **Short link** is checked by default whenever the server offers short links, and the sender can uncheck it for any Locker, contact cards included. An existing installation keeps its own setting on upgrade: a configuration that says `"short_links": {"enabled": false}` stays off, and only a configuration without the key gets the new default (`server/short-links-default.test.js`). The share panel then shows one link, the compact link, with the secret after `#` only; the full link stays available under the share options. Short links are served by the same Node.js process as PrivacySafe Locker, behind the same reverse proxy, TLS origin and optional self-hosted onion service. There is no outside URL shortener, CDN, redirect service or QR-code generator, and no link analytics: no click counts, click histories or IP address histories.

## The two short forms

A full link is the namespace (35 characters, public, issued by the server) and the link secret (43 characters, 256 random bits; or, for passphrase-only Lockers, `~` and a 44-character locator and salt, which hold no key):

| Form | Shape | Length after the origin | Holds a decryption secret |
|---|---|---|---|
| Full link (unchanged, always works) | `/#n1-…-….<secret>` | 80 | Yes |
| Compact short link | `/#<secret>` | 45 | Yes, after `#` only |
| Keyless short link | `/s/<code>` | 19 | No: the key (the 43-character secret) travels separately |

Measured on complete URLs (protocol and domain included) by `client/js/sharing.test.js` and `tests/browser/short_links.py`: for `https://privacysafe.app` a full link is 103 characters, a compact link 68 and a keyless link 42; on a v3 onion address, 149, 114 and 88. The QR code for a compact link needs a smaller symbol than a full link's.

## How a compact link finds its Locker, without the server learning the key

The browser derives a **lookup value** from the link secret with HKDF-SHA-512: salt `PrivacySafe Locker PLK3 short-link lookup`, label `short-link lookup` (passphrase-only Lockers: the locator and salt as input, label `short-link lookup, passphrase only`), 128 bits. This is a separate, domain-separated derivation: the public storage identifier and the file key use the namespace salt and their own labels, and are unchanged. No new encryption layer, algorithm or dependency is involved, and the server never stores an encrypted or unencrypted copy of any link.

- At upload (only when a short link was chosen), the browser sends the lookup value with the Locker. The server stores two records, each holding only the Locker's ID (which it already has): one named by a random 16-character code, one named by the lookup value. A third file, named by the Locker's ID, lists them so they are deleted at the same moment as the Locker.
- Opening a compact link: nothing is asked of the server until the recipient presses Open (link previews and scanners never reach it). Then the browser derives the lookup value, asks `GET /api/short/<lookup>` for the Locker's ID, rebuilds the full secret from that ID's namespace and the secret in the link, and checks that the secret really gives that ID before downloading anything. An altered or wrong answer stops there ("This short link doesn't match its Locker"); it can't weaken anything, because the key derivation is exactly the full link's.
- Opening a keyless link: `/s/<code>` redirects to `/?s=<code>` on the same origin (never to another host), the page asks for the key, and only after the key is entered does it ask `GET /api/short/<code>` for the Locker's ID and check the key against it the same way. A wrong key is refused before any download. There is no fallback to server-side key retrieval or to a weaker form.

**What a keyless link protects.** It keeps the contents confidential: without the key, nobody can decrypt them. It does not limit access to the ciphertext. Anyone holding the `/s/` address can find the Locker's ID and download the encrypted file, which uses up an allowed open, without ever having the key. For View once or a small open limit, send the full or compact link (or the keyless link and its key) only to the recipient.

**Each Locker's own short link.** What the page knows about short links is kept per Locker: the code and whether a compact link was confirmed belong to that Locker's ID only, so opening or creating one Locker never gives another Locker's share panel a short or compact link that isn't its own. The creating browser remembers `short-<id>` (the code, plus `+c` when the server confirmed the compact link) beside the delete record; a recipient's page keeps these facts in memory only. Leaving a page while a lookup is still waiting cancels it: a late answer is dropped, nothing reopens, and the typed key is cleared.

The lookup value can't be turned back into the secret, and the code is random. Neither is a decryption secret; neither appears with a secret in any request. The secret itself is never in a URL path, query, header or request body (checked on every request in `tests/browser/short_links.py`).

## Lifetime

Short-link records are deleted with their Locker: on deletion, on the last allowed open, on expiry, and when a crash left the ciphertext gone (the next sweep). `cleanup()` removes anything left over. Resolving a short link never opens the Locker or uses up an allowed open, and neither do link previews, QR codes, bookmarking or a wrong key.

Storage errors never delete anything. Records are removed only for a conclusive reason: their Locker is expired, used up, deleted or unreadably malformed, or the record itself is malformed. A record or Locker that can't be read right now (an I/O or permission error, a folder that isn't reachable) is kept, isn't served (the server answers 503, "try again"), and is decided at a later sweep; sweeps do nothing at all while the storage folders can't be reached. Tested in `server/storage-errors.test.js`. An upload that fails or is interrupted leaves no records. Nothing is kept about short links after their Locker is gone, beyond the empty identifier reservation every Locker has until its upload day ends.

## Bookmarks

A Bookmark button on the share panel keeps a Locker at hand in that tab, with Copy, Share, QR code and Remove. Bookmarks live in page memory only: never in browser storage, never sent anywhere, gone on reload or when the tab closes, and dropped when their Locker expires or is deleted here. A bookmark holds the link the page already holds (the compact link when there is one). A Locker that is used up, expired or deleted can't be bookmarked, and an open bookmarks list updates as that happens. Bookmark QR codes are drawn only when asked for and hidden with the rest of the screen.

Because bookmarks are temporary, the bookmarks list offers **Export** and **Import**, entirely on the device: an encrypted `.locker` file protected by a passphrase (recommended), or plain text that anyone who gets it can use. Import accepts only links for this origin whose secret really gives the stated Locker ID, and skips expired entries (LOCAL_EXPORTS.md).

## Browser extension

The extension opens compact (`/#<secret>`) and keyless (`/?s=<code>`, `/s/<code>`) links with its own bundled copy of the same code: it derives the lookup value, asks the Locker's own origin for the ID (`credentials: omit`, `no-store`, no referrer, redirects refused), rebuilds the full secret and checks that it gives that ID before downloading. A keyless link asks for the key first. Creating from the extension asks for a short link the same way the website does and offers the compact link only when the server confirmed it. Older links of the form `/s/<code>#<secret>` still open as full links; nothing produces them any more.

## Onion and a short-link domain of your own

By default, short links are built on the Locker's own address. An operator who owns a shorter domain (for example a two-letter `.to` name) can give it to the installer: step 2 of the guided installation asks for an optional **Short link domain** (Enter skips it), or `install.sh --short-domain example.net` (`install.py --short-domain`). Its A (and AAAA) records must point at the same server; the installer checks DNS, gets one certificate for it and, unless you choose otherwise, its `www` name (`--no-short-www`), and adds a small virtual host for nginx or Apache. That host does only three things: `/` redirects (301) to the Locker's own address, `/s/<code>` goes to the same Node.js service, which redirects to the Locker with the code, and everything else is refused with 404. It serves no files and keeps no access log.

On the public HTTPS site, the website and the extension then make compact links as `https://<short domain>/#<secret>` and keyless links as `https://<short domain>/s/<code>`; full links stay on the Locker's address. Opening a compact link sends a request for `/` alone: browsers never send the part after `#`, and they keep it across the redirect (RFC 9110, section 10.2.2), so the secret arrives in the recipient's browser on the Locker's page and no server, the short domain's included, ever sees it. `deploy/test_short_domain_webservers.py` checks this with real nginx, real Apache and Chromium.

On the onion site, links are always built on the onion address: an onion visitor never gets a short-domain link, `/s/<code>` redirects relatively, staying on the onion origin, and the onion configuration never names the short domain. Leave the short domain out and every link stays on the Locker's own address, as before. Change it later by running the installer again or by editing `short_links.domain` (and the web server site) and restarting; existing links on the old domain stop working once its DNS or site is gone, while full links keep working.

## Operations

Do not expose the registry (`short_links` folder) through the web server, a file browser or backups. The installer puts it in the storage service's own data folder (`/var/lib/privacysafe-locker/<instance>/upload/short-links`, owner `locker-upload`, mode 700, records 600), which systemd makes inaccessible to the authorization service, outside every web root (the generated nginx and Apache configurations serve no files from disk), and inside the data folder that must never be backed up (SELF_HOSTING_GUIDE.md, Backups and recovery). `privacysafe-locker-admin privacy-audit` notes when short links are on. Verify in Chromium, Firefox, Safari, Brave and Tor Browser before production: compact links open after Open, keyless links ask for the key, and nothing leaves the origin.
