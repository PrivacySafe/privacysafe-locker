<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
# PSS1: the hidden-message format

The compact authenticated message that "Hide or reveal" (beta) hides in a photo or in text. It is independent of the carrier and separate from PLK3, the hosted-file format, which it does not change. Implementation: `client/js/stego-core.js`; tests and vectors: `client/js/stego.test.js`.

## Layout

```
payload = salt (16) || nonce (12) || ciphertext || tag (16)        total length in BUCKETS
BUCKETS = 128, 256, 512, 1024, 2048, 4096, 8192, 16384 bytes        (text carrier: up to 512)
plain   = type (1) || length (2, big-endian) || UTF-8 content || zero padding
type    = 1 text, 2 link, 3 secret
```

No magic number, version or length is stored: every embedded byte is salt, nonce or AES-GCM output, so the format itself gives a detector nothing to recognize. The reader tries each bucket length against the authentication tag (the key is derived once, because the salt comes first). Padding must be zero; any other value is refused.

## Keys

- **Passphrase:** normalized as Locker passphrases are (NFKC, lower case, spaces, joiners and punctuation removed); at least 12 characters after normalization (four generated words or emojis by default, up to 24). `base = scrypt(normalized, "PrivacySafe Locker PSS1 passphrase salt" || 0x00 || salt, N = 2^17, r = 8, p = 1, 32 bytes)`.
- **Key (enhanced security):** a random 256-bit key, `base = key`. It is never stored in the carrier; share it separately.
- `key = HKDF-SHA-512(ikm = base, salt = salt, info = "PrivacySafe Locker PSS1 key|" + mode + "|" + carrier, 32 bytes)`, where mode is `passphrase` or `key` and carrier is `png` or `text`.

## Encryption

AES-256-GCM with a random 96-bit nonce, a 128-bit tag, and `AAD = "PSS1|" + mode + "|" + carrier + "|" + total length`. Version, mode, carrier and length are therefore authenticated: a payload made for one carrier or mode, or cut to another length, fails. Nothing is released before the tag verifies, and every failure gives the same answer ("No hidden message found").

## Test vectors

Salt = 16 bytes of 0x07, nonce = 12 bytes of 0x09, total = 128.

1. Key mode, key = bytes 0x00..0x1F, carrier `png`, type text, content `Meet at the north entrance at 6:30.`

```
07070707070707070707070707070707090909090909090909090909278ff3ab
7099124cef3a66026dc6fd4aaff1bbe803408c5f86e6443eef04c870f412560f
720c68f9945b249a43643705ad653a7bb7d0c1adcb8fdcfa18cce9f82169a594
68b4c09412897d465168f5fa7aa86421efd95f781569e3efb68701ad0ab9bfee
```

2. Passphrase mode, passphrase `Correct Horse Battery-Staple` (normalized `correcthorsebatterystaple`), carrier `text`, type link, content `https://locker.example.org/#n1-…` (UTF-8)

```
0707070707070707070707070707070709090909090909090909090902f3246d
82e90367516beb38cba1b88e70478f31c1e6d9666dfb5e78ebf3815086f2a562
50a22ea9a5f928aed3e8fdd0d444219d685a99c9e3ed6c91d3eae0b331b78a5a
10b32a96177dec73bb72326b708db3cdd103e7c1032fe206eb98b06b6c638c30
```

Both are reproduced byte for byte by an independent implementation using Node's scrypt, HKDF and AES-GCM in the test suite.

## Carriers

- **PNG** (`client/js/stego-png.js`): one bit per red, green and blue value of fully opaque pixels, by LSB matching (a random change of one level), in an order spread evenly over the image. The written file holds only IHDR, IDAT and IEND. Input: 8-bit RGB or RGBA PNG, or a photo the browser can decode; at most 20 MiB and 12 megapixels. Output is always PNG.
- **Text** (`client/js/stego-text.js`): two bits per character, using U+2061, U+2062, U+2063 and U+2064, placed after the first grapheme cluster of the visible text; at most 512 bytes.
