<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Glossary
description: Key terms used in Locker.

| Term | Meaning |
|---|---|
| **Locker** | Something you shared (a file, memo or contact card), encrypted, with an expiry. |
| **Link** | The address of a Locker. In a standard link, the part after `#` is its key; a passphrase-only link holds no key, and a key sent separately travels on its own. |
| **Key** | The secret that decrypts a Locker. Never sent to the server. |
| **Passphrase** | A secret for one Locker, given to the recipient separately from the link: needed together with the link, or alone (passphrase-only). Not your recovery phrase. |
| **Short link** | A shorter address that leads to the same Locker; the key still stays after `#`. |
| **View once** | A Locker that opens once and is then deleted. |
| **Access** | Permission to create Lockers on a server that requires it. Never opens files. |
| **Invitation** | A one-time code or setup link that sets up access; unused, it expires (7 days by default). |
| **Revocation code** | A code shown once at setup (`PSR-…`). It can only end your access, at once and permanently; it can't open anything. Revoking doesn't cancel billing. |
| **Access code** | `PSF-XXXX-XXXX-XXXX`: names your access, isn't secret, can't open anything alone. |
| **Access Words or Emojis** | The four words or emojis you pick from a grid of 32, after your access code, to open your access. |
| **Recovery phrase** | Optional: 24 words shown once if you choose to make one when you set up access. Restores your access yourself if you lose your access code or your Access Words or Emojis. Never stored by Locker; never shown again. Not a passphrase for any Locker. |
| **{{ui:tabRecovery}}** | A random key written as 12 to 24 words, made by the Secrets tool for your own records, with a built-in check that catches a mistyped word. Not your recovery phrase. |
| **Plan** | Starter, Plus, Max or Pro: how much you can upload. |
| **Nearby** | Local Transfer directly between two devices, paired by QR codes (beta). |
| **Camera codes** | Local Transfer by QR codes, with no network. |
| **Ethereal** | Nothing is kept longer than needed: Lockers expire. |
| **Zero knowledge** | The server can't read what you share. |
