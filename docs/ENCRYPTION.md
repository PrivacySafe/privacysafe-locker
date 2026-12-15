# Encryption and file-size defaults

The exact format, key derivation and test vectors are in CRYPTOGRAPHY.md.

| Configuration | Default / policy |
| --- | --- |
| User-facing maximum | 100 MB (binary: 104,857,600 bytes) |
| Plaintext acceptance | Up to 105,906,176 bytes (101 MiB), inclusive (one additional displayed unit) |
| Encrypted upload ceiling | 109,057,704 bytes (distinct from plaintext) |
| New file encryption | Native browser Web Crypto, AES-256-GCM |
| Large file processing | Independently authenticated, versioned file chunks on encryption and decryption |
| Chunk size | 1 MiB (1,048,576 bytes), fixed across hosted clients |
| Old encrypted links | Not supported: AES-CCM links are intentionally rejected (PSF transport prefix required for AES-GCM) |
| Server uploads | Stream to private temporary files; never buffer the complete upload in Node.js |
| Configurable encrypted-file ceiling | Not above 2 GiB (2,147,483,648 bytes) |

## Administrator size settings

Sizes are binary (GB = 1,073,741,824 bytes, MB = 1,048,576 bytes, KB = 1,024 bytes, B = 1 byte), shown in the interface as GB, MB and KB. For MB, KB and B an advertised `N` accepts through `(N+1)*U` bytes inclusive; for GB it accepts `N*1,073,741,824 + 107,374,182` bytes (100 extra MB, not one GB). The encrypted transport limit is separately calculated and must accommodate encryption metadata, authentication tags, the PSF disk wrapper, and multipart/proxy overhead. Do not silently conflate the three limits.

The 2 GiB value is an upper *configuration guard*, not a default or a proven memory-safe upload size. The installer currently calculates the required padded ciphertext ceiling including PLK3 overhead. Do not increase ceilings without matching backend, browser, filesystem, reverse-proxy and mobile tests.

## Large files

Files of 16 MiB and up are encrypted and sent record by record in a segmented session, decrypted record by record as they download, and, where the browser can, saved straight to a file as each record is authenticated; nothing decrypted is published until every record and the exact length have been authenticated (LARGE_FILES.md, D55, D58, D61). Only the PLK3 AES-256-GCM format exists: any other format is refused. The largest file is 1920 MiB (SIZE_LIMITS.md).

Latest byte-precise rounding specification: see `SIZE_LIMITS.md`.

## Size padding

The stored file would otherwise reveal the exact size of what you shared. Before encryption, Locker pads each file or memo to at least 256 KiB, then rounds up to one of eight evenly spaced size classes per doubling (up to 12.5% overhead above the minimum). Metadata is always 4096 bytes before encryption. Data records use a common 1 MiB chunk size. The real size stays inside authenticated encrypted metadata. If the padded ciphertext exceeds the configured ceiling, the client refuses the upload rather than reducing padding. Padding reduces size leakage, not timing or network correlation.

## Optional passphrase

A Locker can also need a passphrase, stretched with scrypt (N = 2^17, r = 8, p = 1, 128 MiB per guess). With link and passphrase, the public ID still comes from the link secret alone and the file key needs both. With passphrase only, the link holds a random locator and salt but no key. See PASSPHRASE.md.

## Quantum resistance

Only symmetric cryptography protects a Locker (AES-256-GCM, HKDF-SHA-512, scrypt), and its key is never sent through a public-key exchange, so a future quantum computer has nothing it can break to read it. See QUANTUM.md.
