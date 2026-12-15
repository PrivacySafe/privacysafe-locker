<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
# Hide or reveal (beta)

Hide a short encrypted message, link or secret inside a photo or ordinary text, and reveal it again. Everything happens on your device: no photo, message, passphrase, key or result is sent anywhere, and the server has no part in it.

## Encryption first, concealment second

Encryption keeps a message from being **read**; steganography tries to keep its **presence** from being noticed. Locker always encrypts first (PSS1: AES-256-GCM, with the same passphrase stretching as Locker passphrases, or a random 256-bit key), then hides the result. If someone finds the hidden data, they still need your passphrase or key.

## What it is not

- **Not undetectable.** Hidden data changes the photo's statistics, and specialized analysis can often tell that something was hidden, even though the image looks the same. The text method uses invisible characters that anyone can find with an inspection tool (Locker's included).
- **Not stronger than its secret.** A four-word passphrase is convenient but can be guessed offline by anyone who extracts the hidden data; four emojis even more easily. For anything sensitive, choose **Enhanced security** (a random 256-bit key) and send the key separately, never in the same photo or message.
- **Not anonymous,** and not a replacement for an ordinary Locker for files.

## What destroys a hidden message

Photos: converting to JPEG, resizing, cropping, filters, screenshots, and most social networks and messaging apps (they recompress images). Send the PNG as a file, unchanged. Text: apps that strip invisible characters, some editors, normalization and copy and paste through some apps. Locker tells you when nothing can be found; it cannot tell you why.

## Size and speed

Photos are limited to 20 MiB and 12 megapixels, and a hidden message to 16 KiB (465 bytes in text). Measured on a desktop computer at the 12-megapixel limit: about 2 seconds to hide, write and check a photo, using up to about 200 MB of memory; a passphrase adds about a second on each side. Phones have not been measured yet, and older phones may need smaller photos.

## Privacy

The finished photo is a new PNG with no camera details or location (only the image itself is written). Locker never adds hidden characters to anything unless you choose "Hide in text". Revealed links are shown as text and never opened automatically.

Format and test vectors: STEGANOGRAPHY_FORMAT.md.

## Limits and claims (reviewed 27 November 2026)

- **Capacity is in UTF-8 bytes:** at most 16,337 content bytes in a photo (PSS1 bucket 16,384 minus 47 bytes of salt, nonce, tag and header; fewer in small photos) and 465 in text (512 ciphertext bytes). The interface checks bytes before sealing.
- **Inputs:** only PNG (own parser: IHDR first, dimensions before inflating, CRC, one run of image data, unknown critical chunks and `tRNS` refused) and JPEG (frame-header dimensions read before decoding; anything without a readable header refused). No other format reaches a decoder.
- **Passphrases:** at least 12 characters after normalization, or four or more words as typed; four emojis alone are refused. The random key (Enhanced security) is recommended.
- **Claims:** the encryption (PSS1, AES-256-GCM) keeps a hidden message private; hiding is not undetectable, transformations destroy it, and Inspect cannot guarantee finding or removing hidden content (it says when a check was incomplete). No independent certification of concealment exists.
