/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/* A page restored from the back/forward cache must never show a decrypted Locker again.
   Browsers no longer honor unload handlers for this (Chromium blocks them by policy), so:
   hide the page as it is put away, and start it fresh if it is ever restored. The page is
   also sent with Cache-Control: no-store. */
window.addEventListener('pagehide', function (e) {
  if (e.persisted) document.documentElement.style.visibility = 'hidden';
});
window.addEventListener('pageshow', function (e) {
  if (e.persisted) { document.documentElement.style.visibility = 'hidden'; window.location.reload(); }
});
