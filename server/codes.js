/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Forgiving input for the codes people type or paste (from an email, a chat, a note):
 * spaces and line breaks, any case, missing or extra dashes, surrounding quotes or brackets,
 * trailing punctuation, and look-alike characters a code never contains. Each function
 * returns the one canonical form, so whatever arrives matches what was issued.
 */
'use strict';
// Surrounding quotes or brackets, and punctuation a sentence leaves at the end.
function unwrap(s) {
  return String(s || '').replace(/\s+/g, '').replace(/^[<"'\u201C\u201D\u2018\u2019(\[{]+/, '').replace(/[>"'\u201C\u201D\u2018\u2019)\]}.,;:!?]+$/, '');
}
// Base32 (A-Z, 2-7) never contains 0, 1 or 8: they're read as O, I and B.
function base32(s) { return s.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/0/g, 'O').replace(/1/g, 'I').replace(/8/g, 'B').replace(/[^A-Z2-7]/g, ''); }

// Invitations: admin-made XXXX-XXXX-XXXX-XXXX-XXXX (base32), or shop-made 43 characters of
// base64url, which are case-sensitive and may contain - and _, so they're kept exactly.
const SHOP = /^[A-Za-z0-9_-]{43}$/;
function invitation(code) {
  const c = unwrap(code);
  if (SHOP.test(c)) return c;
  const a = base32(c);
  return a.length === 20 ? a.match(/.{4}/g).join('-') : c.toUpperCase();
}
// Access references: PSF-XXXX-XXXX-XXXX (a reference may itself begin with the letters PSF).
function reference(ref) {
  let t = String(ref || '');
  while (/^\s*PSF[\s-]/i.test(t)) t = t.replace(/^\s*PSF[\s-]*/i, '');
  let s = t.toUpperCase().replace(/[^A-Z0-9]/g, '');
  while (/^PSF/.test(s) && s.length > 12) s = s.slice(3);
  s = base32(s).slice(0, 12);
  return 'PSF-' + (s.match(/.{1,4}/g) || []).join('-');
}
// Revocation codes: 64 hex characters; o, i and l (never in hex) are read as 0, 1 and 1.
module.exports = {invitation, reference, unwrap};
