<!-- SPDX-FileCopyrightText: 2026 Ivy Cyber LLC -->
<!-- SPDX-License-Identifier: CC-BY-SA-4.0 -->
# Android and portable architecture (binding requirements)

The Android app is developed separately and is not part of this repository; on Android, Locker is used through the website in a browser. This page sets the requirements the app must meet.

Locker will also ship as an Android app built around a WebView. The website, the browser extension and the Android app share one JavaScript implementation of everything security-sensitive: PLK3 encryption and decryption, padding, access, Privacy Pass, sharing links and file checks. Platform code is limited to narrow adapters (on Android: the system file picker and Storage Access Framework). There is no C or C++ code and no second cryptographic implementation.

## Requirements
- Bounded, incremental processing end to end with backpressure; memory must not grow with file size; no reliance on desktop profiles, large or persistent browser storage, or multi-gigabyte in-memory objects; no base64 for file data.
- Decrypted output is published only after every record and the total length authenticate.
- Temporary data, if unavoidable, lives in private app storage, bounded and cleaned after success, cancellation, failure, termination, WebView or renderer loss and low storage; no transfer history.
- WebView: bundled assets on a secure origin; no file URL or universal file access, no mixed content, no ignored certificate errors, no arbitrary navigation; any bridge is origin-restricted with narrow validated operations.
- Transfers that cannot continue when the app is backgrounded are canceled and cleaned up; no persistent resumable-transfer credentials.
- No backups of credentials, sharing secrets or transfer data; nothing sensitive in notifications or logs; no telemetry.
- Anonymous upload authorization works the same in the WebView, with no fallback to direct authorization.

## Status
Uploads: done. Files of 16 MiB and more are encrypted and sent record by record in a segmented session (see LARGE_FILES.md), so the sender never builds the whole encrypted file. Downloads: done up to the destination. Files of 16 MiB and more are decrypted record by record as they arrive, and the encrypted file is never held whole; the decrypted file is published only after every record and the exact length authenticate, and is held in browser storage until saved. Writing records straight to a destination as they are verified is done on desktop Chromium browsers with File System Access (the file is put in place only at the end; see LARGE_FILES.md). The page side takes any writer with write, close and abort, so the Android adapter only has to provide those over the Storage Access Framework, writing to a temporary document and publishing it at close. The APK, its adapter and device verification are outstanding.
