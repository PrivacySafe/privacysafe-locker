# Export and import on your device

Some things in PrivacySafe Locker are deliberately temporary and live only on your device: bookmarks exist in one tab's memory, and a contact card you're editing stays in the page. Export lets you keep them; Import brings them back. Both run entirely in your browser. Nothing is uploaded, no request of any kind is made while exporting or importing (checked by `tests/browser/exports.py`), and nothing is written to browser storage. The server never sees an export, its passphrase or its contents, so zero knowledge is unchanged.

## What can be exported

| What | Encrypted (recommended) | Not encrypted |
|---|---|---|
| Bookmarks (the bookmarks list: Export) | `.locker` file, protected by a passphrase | Plain text (`.txt`): name, link, ID and expiry of each bookmark |
| Contact cards (Save contact: Export) | **Encrypted file** (`.locker`): the ZIP archive of every format, protected by a passphrase | ZIP, Markdown, web page, PDF, vCard, PNG (CONTACT_CARDS.md) |

A plain export of bookmarks holds working links: **anyone who gets the file can open every Locker in it**, and the app says so before saving. Unencrypted contact exports hold whatever the card shows. Pick the encrypted file unless you need to read the export without Locker.

## The encrypted file

An encrypted export is an ordinary passphrase-only Locker (CRYPTOGRAPHY.md, "Passphrase only") that never leaves the device:

```
PrivacySafe-Locker-encrypted-export-1
n1-00000000-LocalExportLocalExport.~<44 characters: a random locator and salt>
<the same PLK3 envelope as an uploaded Locker: AES-256-GCM, key from scrypt and HKDF-SHA-512>
```

- The first line names the format. The second is the passphrase-only seed, which holds **no key**: a fixed local namespace (it never names a server or a day) and a fresh random 128-bit locator and 128-bit salt. Everything after it is ciphertext from the same worker, code and parameters as a passphrase-only Locker (scrypt N = 2^17, r = 8, p = 1). No new algorithm, format or dependency is involved.
- **The passphrase:** eight words generated on the device (about 88 bits), shown once, with a button for new words and a box you tick after saving them; or your own, at least 20 characters. A file can be guessed against offline, so short passphrases are refused. Locker can't recover a lost passphrase.
- A wrong passphrase and a changed byte look the same: the file doesn't open, and nothing in it is used.
- The file is made in memory and saved through the browser's normal download. Locker can't delete it afterwards; delete it yourself when you no longer need it. Passphrase fields are hidden when the screen is concealed.

## Import checks

- **Bookmarks:** every entry is checked before it is added, and entries that fail are skipped. A link must be on this Locker's own origin (no other server, path, query or credentials), not past its expiry, and its secret must really give the Locker's ID (the same check as opening it). A compact link is accepted only with the ID the export writes beside it. Imported bookmarks are, like all bookmarks, kept in this tab's memory only. At most 500 per file.
- **Contact cards:** `.zip`, `.md` or `.locker`. A `.locker` file asks for its passphrase and then imports the ZIP inside it exactly as an unencrypted ZIP would (photo re-encoded, every field validated).
- Import never contacts the server, not even to check whether a Locker still exists. An imported bookmark for a Locker that has since been deleted or used up shows that state when you try it.

## Code

`client/js/local-vault.js` (the encrypted file, passphrase dialogs), `client/js/bookmarks.js` (bookmark formats and checks), `client/js/contact-export.js` (contact formats), `client/js/loadencryption.js` (`encryptLocal`). Tests: `tests/browser/exports.py`.
