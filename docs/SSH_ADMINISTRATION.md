<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
# PrivacySafe Locker: SSH-only administration

There is no web admin interface. Administrators connect over SSH and run one tool, as the service
account: `privacysafe-locker-admin COMMAND [options]` (or `node server/locker-admin.js CONFIG COMMAND`).
Run `privacysafe-locker-admin help` for the full list; `man privacysafe-locker-admin` has the details.

## Access is disposable

Support doesn't repair access; it burns and replaces it. When access is lost, compromised, damaged
or left half set up, `revoke` ends it (everything for it is deleted), then `invite` prints a fresh invitation.
No history, previous reference or old-to-new mapping is kept, and previously shared Lockers are never
touched. Self-service revocation by the person is independent of support and WordPress: it doesn't
notify anyone, cancel billing or create new access.

## What administrators can see

Only what support needs now: whether an access exists (and is set up), its current tier. Not who the person is, how they sign in (Access Words or Emojis, a second check), whether
they made a recovery phrase or revocation code, whether they are paused after wrong tries, or what
they did before. Access commands go through the running server and ask for the access code on a
prompt (never on the command line). Nothing is logged.

| Command | What it does |
|---|---|
| `invite [--tier T] [--invite-ttl DAYS]` | A one-time invitation (shown once; only a hash is kept) |
| `invite-cancel` | Cancel an unused invitation |
| `access-status` | Whether the access exists and its tier |
| `tier-set --tier T` | Change the tier |
| `allowance-reset` | Give the full allowance back now |
| `revoke` | End the access at once and delete everything for it (asks you to type REVOKE) |
| `provision-token` | A new token for the WordPress plugin (shown once) and its hash for `server.conf` |
| `maintenance` | Tidy expired invitations and interrupted operations |

Wrong guesses pause sign-in for a while; the pause ends by itself and support neither sees nor lifts
it. If someone can't get in, replace their access.

## Interrupted operations

An interrupted setup is deleted, never resumed: an unconfirmed setup lives at most 30 minutes, and
reusing its invitation deletes it. The person asks support for a fresh invitation. An interrupted
termination is finished by `maintenance` and never restores access. WordPress requests are accepted
only with a one-time nonce from the running server and are never stored; if an answer is lost, the plugin checks the current status.

## Lockers and abuse

There is no uploader-to-file attribution: administrators can't find or delete one person's Lockers.
Ending access never affects Lockers already shared. `disable IDENT` takes down one Locker reported
on your abuse page (preview first; `--execute` deletes it). `purge-older DAYS` previews removing every
Locker older than DAYS (`--execute --confirm-all` to delete); expired Lockers are removed automatically.

## Checks

`status` (counts and settings), `doctor` (permissions, indexes, no history files), `privacy-audit`
and `defense-audit` are read-only and show no customer data. `temp-cleanup` removes unfinished uploads
older than 24 hours.

## The SSH connection itself

Administration happens over SSH, so the server's SSH settings matter as much as its HTTPS ones. Locker doesn't change them; set them as the PrivacySafe post-quantum readiness guide recommends:

- **Key exchange: a post-quantum hybrid first.** Where your OpenSSH offers it (`ssh -Q kex`), put `mlkem1024nistp384-sha384` first (RHEL 10.2 and later). Otherwise, on OpenSSH 10 (Ubuntu 26.04, Debian 13): `KexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512,ecdh-sha2-nistp384,curve25519-sha256`, with P-384 as the classical fallback ahead of X25519. Set the same order for every administrator's own `ssh` client.
- **Ciphers and MACs:** `Ciphers aes256-gcm@openssh.com,chacha20-poly1305@openssh.com,aes128-gcm@openssh.com` and `MACs hmac-sha2-512-etm@openssh.com,hmac-sha2-256-etm@openssh.com`: no CBC, MD5 or SHA-1.
- **Host keys:** add an ECDSA P-384 host key (`ssh-keygen -t ecdsa -b 384`) alongside the existing ones; no DSA, and no RSA below 3072 bits or `ssh-rsa` (SHA-1) signatures.

Test with `sshd -t` and keep one session open while you reload sshd. A server whose OpenSSH has no post-quantum key exchange leaves recorded administration sessions open to "harvest now, decrypt later": upgrade it. See also [QUANTUM.md](QUANTUM.md).

## Limitations

One server per storage folder (the server takes a storage lock). Don't share a data directory
between hosts or uncoordinated containers. Keep `server.conf` private (owner root, group locker,
mode 0640).

With access turned off, the server runs no admin socket: storage commands such as `maintenance` run with `--offline` while the server is stopped, and the storage lock refuses them while any server holds the storage, even from another container or network namespace.
