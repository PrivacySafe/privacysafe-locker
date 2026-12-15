<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Per-Locker passphrase, and sending the key separately

Every Locker link normally carries its 256-bit key after the `#`. Three ways to split what opens a Locker across separate channels, from the strongest:

1. **Send the key separately** (no passphrase needed): the Done screen gives a link that only names the Locker (`#@` and its opaque ID (57 characters)) and the key on its own, to send over two different apps or channels. The key is random, so nothing can be guessed; someone who intercepts only one of them can't open it. The recipient opens the link, pastes the key (or the full link), and the browser checks that the key belongs to that exact Locker before downloading anything. This was privacysafe.link's default ("Copy Link" and "Copy Password").
2. **Link + passphrase** (the default when a passphrase is added): the link keeps its key and a passphrase is added, so both are needed.
3. **Keyless link**: the link holds no key at all, and a strong passphrase protects the Locker on its own, for links others might see, as privacysafe.link's custom password notes did.

The passphrase options in detail:

| | Link + passphrase (default) | Keyless link |
|---|---|---|
| What opens it | The link and the passphrase together | The passphrase (the link only says which Locker) |
| Link looks like | `#`, the 35-character namespace, `+`, and a 43-character key | `#` and the namespace, `~`, and 44 characters (a locator and salt) |
| The link holds | A 256-bit key | No key: a random locator and a random salt (`#` and the namespace, `~`, and 44 characters) |
| If the link leaks | Still locked: the passphrase is a second factor on top of a 256-bit key | Still locked, but anyone with the link can try guesses offline, so the passphrase carries all the protection |
| Generated passphrase | Four random words or emojis, selectable 4 to 24 | Eight random words (about 88 bits) or 14 random emojis (about 84 bits), selectable up to 24 |
| Shorter or typed by hand | Allowed: the passphrase supplements a 256-bit key | Allowed only with an explicit acknowledgment that weak passphrases can be guessed offline |
| Good for | Extra protection for anything sensitive | Links that may be seen by others: posted, written down, read aloud, or sent over a channel you don't trust, with the passphrase given separately (for example in person) |

## Using it

- **Lock it step:** "Add a passphrase" ("Add extra protection."; off by default), then "Unlock with": **Link + passphrase** ("Both are required.", the default) or **Keyless link** ("Use a strong passphrase. Weak ones can be guessed offline."). A passphrase is filled in: four words or emojis for Link + passphrase, eight words or 14 emojis for a keyless link ("Passphrase length", "Generate words", "Generate emojis"); people can type their own. A keyless link with a shorter or hand-typed passphrase needs the risk acknowledgment before it can be locked.
- **Done screen:** the passphrase has its own card with Show and Copy, below the link and QR code, with a reminder to send it separately. Passphrases and keys are hidden until Show is pressed (against shoulder surfing and screen recording); Copy works without showing them. The share sheet and QR code carry only the link. The warning under the link depends on how the Locker is protected: "Anyone with this link can open your Locker." (a link with its key), "Share the link and passphrase separately." (Link + passphrase), or "Share the passphrase separately. Weak passphrases can be guessed offline." (keyless link, which also says "Retrieving encrypted contents may count as an open." when opens are limited). QR codes say what they hold: "Anyone who scans this can open your Locker.", "A passphrase is also required.", "Contains the link, not the key.", or "Scan to share contact details." for a contact card; Local Transfer's key code says "Contains the key. Keep private." and Nearby's pairing codes "Scan to connect." "Send the key separately" opens the split link and key described above.
- **Secrets:** "Use for my next Locker" holds a generated passphrase or password in the tab's memory for the next Lock it step, then forgets it.
- **Opening:** a link that needs a passphrase is marked in its fragment (`#` and the namespace, then `+` and the key for link and passphrase, or `~` and the locator/salt for passphrase only), so the recipient is asked for the passphrase before anything is downloaded: someone who opens the link without it downloads nothing and doesn't use up a limited open. The mark is only in the fragment, which never reaches the server. Capitals, spaces, dashes and other separators, and emoji variation marks are ignored. Guesses are checked against the copy already downloaded, in the browser, so they never use up an open.

## Cryptography

- **Stretching:** scrypt (RFC 7914), N = 2^17, r = 8, p = 1: each guess needs 128 MiB of memory, which makes graphics cards and custom cracking hardware far less effective than against PBKDF2. It is implemented in the encryption worker itself (no outside code) and tested against the RFC 7914 test vectors and against Node's built-in scrypt at these settings. Unlocking takes about a second on a desktop and a few seconds on a phone.
- **Normalization:** NFKC, lowercase, and separators and emoji variation marks removed, before stretching.
- **Link and passphrase:** the public storage ID comes from the 256-bit link secret alone (HKDF-SHA-512). The scrypt salt is derived from the link secret (unique per Locker, nothing stored or sent). The file key is HKDF-SHA-512 over the link secret and the stretched passphrase together, under its own label.
- **Passphrase only:** the link holds a random 128-bit locator (which is the public storage ID) and a random 128-bit salt. The scrypt salt is a fixed label plus that salt and locator; the file key is HKDF-SHA-512 over the stretched passphrase, under its own label.
- **Unchanged:** the PLK3 container, chunking, padding and AES-256-GCM authentication. The server can't tell whether a Locker has a passphrase, or which kind: the stored file and the 128-bit ID look the same in every case.

## Compared with privacysafe.link

PrivacySafe Link (the earlier secret-notes service) offered password notes whose links held no key, the use case kept here as Passphrase only. Locker keeps that and fixes what it could do better:

| | privacysafe.link | Locker |
|---|---|---|
| Stretching | scrypt N = 2^17, r = 8, p = 2 | scrypt N = 2^17, r = 8, p = 1 (same 128 MiB memory cost; half the compute, so unlocking stays quick on phones) |
| Salt | One fixed salt for every note, so one guess list attacks them all | A random salt per Locker (passphrase only) or one derived from the link secret (link and passphrase) |
| Server knows a password is used | Yes, a stored flag | No |
| Wrong guess | Shown on screen with the password typed | A plain "doesn't open" message; nothing echoed |
| Link and passphrase as two factors | No | Yes |
| Key and link sent separately | Yes (Copy Link, Copy Password) | Yes (Send the key separately), and the browser checks the key belongs to that Locker |
| Secrets on screen | Shown in full | Hidden until Show is pressed |

## Limits worth knowing

- With a keyless link, anyone who has the link can download the encrypted Locker and try guesses offline, each guess costing one scrypt run (N = 131072, r = 8: 128 MiB). So the generated default is much longer than for Link + passphrase: eight words from a 2,048-word list (about 88 bits) or 14 emojis from a 64-emoji list (about 84 bits). Four words (about 44 bits) or four emojis (24 bits) are fine as a second factor beside a 256-bit key, but not as the only protection; a keyless link with fewer items or a hand-typed passphrase needs an explicit acknowledgment. AES-256 doesn't make a weak passphrase stronger: the passphrase is the weakest link, for quantum attackers too.
- With "Delete after it's opened" set to once, the open is used by the first person who downloads it. For Lockers with a passphrase that means the first person who enters one (right or wrong; further guesses are checked against that downloaded copy). Without a passphrase it is whoever opens the link first, which also makes interception noticeable. The Lock it step says so when one open is chosen.
- The passphrase can't be recovered by anyone. It is never stored or sent: not on the server, not in the link, not in browser storage. The sender's tab keeps it in memory only so their own view and the Done screen work; a reload forgets it.
- A link without its key names the Locker (its public ID), as privacysafe.link's note links did. That reveals nothing the server doesn't already know, and the 256-bit key can't be guessed.
- The browser extension opens passphrase Lockers of both kinds the same way; making them, and links without their key, is done on the website.

## Tests

`client/js/passphrase.test.js` runs the real encryption worker code: RFC 7914 vectors and a Node cross-check at the real settings; both modes open only with the right passphrase and report "needs a passphrase" and "wrong passphrase" distinctly; typing variants open them; per-Locker salts mean the same passphrase never gives the same key; malformed links are refused. `tests/browser/passphrase_flow.py` covers both modes end to end at phone size, including that a passphrase-only link holds no key, that a wrong guess doesn't use up a single open, and axe on the new screens.

New `n1` links include an authenticated namespace prefix before the existing secret or locator. Unnamespaced forms are rejected. See `IDENTIFIER_NAMESPACES.md`.
