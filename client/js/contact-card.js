/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * "Share contact" cards. A card is structured JSON inside an encrypted Locker, never
 * HTML. Every field is checked against a strict per-service pattern when the card is
 * made and again when it is opened, and links are built only from a fixed URL
 * template per service plus the URL-encoded handle. A recipient's browser never
 * follows a URL that came from the card itself, except a website, which must be https.
 *
 * Card format (version 1):
 *   {"v": 1, "name": "...", "note": "...", "photo": "<base64 JPEG>",
 *    "items": [{"s": "email", "v": "..."}, {"s": "telegram", "v": "..."}, ...],
 *    "pay": [{"a": "btc", "v": "bc1...", "l": "Tips"}, ...]}
 * Items are kept in the order the sender chose. Unknown services and invalid values
 * are dropped, never shown. "pay" is the optional Crypto & Payments section, checked
 * by payments.js (address checksums, x402 limits); see client/payments/src/entry.mjs.
 */
(function (root) {
  'use strict';

  var MIME = 'application/vnd.privacysafe.contact+json';
  // The payments core. Without it a card's payment entries can't be checked, so
  // they're dropped rather than shown unchecked.
  function PAY() {
    if (root.lockerPayments) return root.lockerPayments;
    if (typeof module !== 'undefined' && module.exports && typeof require === 'function') { try { return require('./payments.js'); } catch (_) {} }
    return null;
  }
  var LIMITS = {name: 80, note: 280, items: 30, photoBase64: 270000, json: 300000};

  // Same invisible and control characters as file-safety.js, minus line breaks in notes.
  var INVISIBLE = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFEFF\uFFA0\uFFF0-\uFFF8]|\uDB40[\uDC00-\uDDEF]/g;
  function cleanText(value, max, multiline) {
    var s = String(value == null ? '' : value).normalize('NFC').replace(INVISIBLE, '');
    s = multiline ? s.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' ');
    s = s.trim();
    return Array.from(s).slice(0, max).join('');
  }

  function stripUrl(v, prefixes) {
    var s = String(v || '').trim();
    for (var i = 0; i < prefixes.length; i++) {
      var re = new RegExp('^(?:https?://)?(?:www\\.|m\\.|mobile\\.)?' + prefixes[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      if (re.test(s)) { s = s.replace(re, ''); break; }
    }
    return s.replace(/[/?#].*$/, '');
  }
  function at(v) { return String(v || '').trim().replace(/^@/, ''); }
  function digits(v) { var s = String(v || '').trim(); return /^\+?[\d\s().-]{7,24}$/.test(s) ? s.replace(/[^\d]/g, '') : ''; }
  function enc(v) { return encodeURIComponent(v); }

  var DOMAIN = '(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]{2,24}';
  var EMAIL_RE = new RegExp('^[A-Za-z0-9.!#$%&\'*+/=?^_`{|}~-]{1,64}@' + DOMAIN + '$', 'i');

  // icon: an original glyph in img/icons.svg, one per service (no third-party logos
  // are bundled; an operator may swap in official marks under each brand's terms).
  // norm turns what people paste (a profile URL, a leading @) into the canonical
  // handle; re checks it; url builds a link from a fixed template, or null to copy.
  var SERVICES = [
    {id: 'email', label: 'Email', icon: 'mail', input: 'email', ph: 'you@example.org', max: 254,
      norm: function (v) { return String(v || '').trim().replace(/^mailto:/i, ''); },
      re: EMAIL_RE, url: function (v) { return 'mailto:' + v.split('@').map(enc).join('@'); }, show: function (v) { return v; }},
    {id: 'website', label: 'Website', icon: 'globe', input: 'url', ph: 'https://example.org', max: 300,
      norm: function (v) { v = String(v || '').trim(); if (v && !/^[a-z][a-z0-9+.-]*:/i.test(v)) v = 'https://' + v; return v; },
      check: function (v) {
        try {
          var u = new URL(v);
          if (u.protocol !== 'https:' || u.username || u.password || u.port) return false;
          if (!new RegExp('^' + DOMAIN + '$').test(u.hostname)) return false;
          return u.href.length <= 300 && !/[\s"'<>`\\]/.test(u.href);
        } catch (_) { return false; }
      },
      canon: function (v) { return new URL(v).href; },
      url: function (v) { return new URL(v).href; },
      show: function (v) { var u = new URL(v); return (u.hostname.replace(/^www\./, '') + (u.pathname === '/' ? '' : u.pathname) + u.search).slice(0, 80); }},
    // Phone: international form only; tel: links, which the device always confirms before dialing.
    {id: 'phone', label: 'Phone', icon: 'svc-dial', input: 'tel', ph: '+1 555 010 0199', max: 16,
      norm: function (v) { var s = String(v || '').trim().replace(/^tel:/i, ''); var d = digits(s); return d ? '+' + d : ''; },
      re: /^\+[1-9]\d{6,14}$/, url: function (v) { return 'tel:' + v; }, show: function (v) { return v; }},
    {id: 'psafe', label: 'PrivacySafe', icon: 'logo-psafe', ph: 'name@privacysafe.gg', max: 120, highlight: true,
      norm: function (v) { return String(v || '').trim().replace(/\s*@\s*/, '@').toLowerCase(); },
      re: new RegExp('^[a-z0-9](?:[a-z0-9._-]{0,62}[a-z0-9])?@' + DOMAIN + '$'), url: null, show: function (v) { return v; }},
    {id: 'signal', label: 'Signal', icon: 'svc-signal', ph: '+1 555 0100 or name.01', max: 40,
      norm: function (v) { var d = digits(v); return d ? '+' + d : at(v).toLowerCase(); },
      re: /^(?:\+[1-9]\d{6,14}|[a-z_][a-z0-9_]{2,31}\.\d{2,9})$/,
      url: function (v) { return v.charAt(0) === '+' ? 'https://signal.me/#p/' + enc(v) : null; }, show: function (v) { return v; }},
    // Radar (radar.chat): a Signal fork on Signal's network, so the same phone number and username
    // rules, and the same signal.me link, which opens whichever of the two apps the person uses.
    {id: 'radar', label: 'Radar', icon: 'svc-radar', ph: '+1 555 0100 or name.01', max: 40,
      norm: function (v) { var d = digits(v); return d ? '+' + d : at(v).toLowerCase(); },
      re: /^(?:\+[1-9]\d{6,14}|[a-z_][a-z0-9_]{2,31}\.\d{2,9})$/,
      url: function (v) { return v.charAt(0) === '+' ? 'https://signal.me/#p/' + enc(v) : null; }, show: function (v) { return v; }},
    {id: 'whatsapp', label: 'WhatsApp', icon: 'svc-phone', ph: '+1 555 0100', max: 24,
      norm: function (v) { var s = stripUrl(v, ['wa.me/']); var d = digits(s); return d ? '+' + d : ''; },
      re: /^\+[1-9]\d{6,14}$/, url: function (v) { return 'https://wa.me/' + enc(v.slice(1)); }, show: function (v) { return v; }},
    {id: 'telegram', label: 'Telegram', icon: 'send', ph: '@username', max: 33,
      norm: function (v) { return at(stripUrl(v, ['t.me/', 'telegram.me/'])); },
      re: /^[A-Za-z][A-Za-z0-9_]{3,31}$/, url: function (v) { return 'https://t.me/' + enc(v); }, show: function (v) { return '@' + v; }},
    {id: 'discord', label: 'Discord', icon: 'svc-game', ph: 'username', max: 33,
      norm: function (v) { return at(v).toLowerCase(); },
      re: /^(?!.*\.\.)[a-z0-9_.]{2,32}$/, url: null, show: function (v) { return v; }},
    {id: 'matrix', label: 'Matrix', icon: 'svc-nodes', ph: '@name:matrix.org', max: 255,
      norm: function (v) { var s = String(v || '').trim().replace(/^https:\/\/matrix\.to\/#\//i, ''); return s && s.charAt(0) !== '@' ? '@' + s : s; },
      re: new RegExp('^@[a-z0-9._=/+-]{1,200}:' + DOMAIN + '$', 'i'),
      url: function (v) { return 'https://matrix.to/#/' + enc(v); }, show: function (v) { return v; }},
    {id: 'psocial', label: 'PSF Social', icon: 'logo-psocial', ph: '@username', max: 31,
      norm: function (v) { return at(stripUrl(v, ['privacysafe.social/@', 'privacysafe.social/'])).replace(/@privacysafe\.social$/i, ''); },
      re: /^[A-Za-z0-9_]{1,30}$/, url: function (v) { return 'https://privacysafe.social/@' + enc(v); }, show: function (v) { return '@' + v; }},
    // Nostr: a public key (npub, checked with its bech32 checksum; opens a Nostr app) or a NIP-05
    // name (name@domain, shown only). Never a private key (nsec): refused.
    {id: 'nostr', label: 'Nostr', icon: 'svc-nostr', ph: 'npub1… or name@example.org', max: 120,
      norm: function (v) { var s = String(v || '').trim().replace(/^nostr:/i, ''); return /^npub1/i.test(s) ? s.toLowerCase() : s.replace(/^_@/, '').toLowerCase(); },
      check: function (v) { return (/^npub1[02-9ac-hj-np-z]{58}$/.test(v) && bech32ok(v)) || new RegExp('^[a-z0-9._-]{1,64}@' + DOMAIN + '$').test(v); },
      url: function (v) { return /^npub1/.test(v) ? 'nostr:' + v : null; },
      show: function (v) { return /^npub1/.test(v) ? v.slice(0, 12) + '…' + v.slice(-6) : v; }},
    {id: 'bluesky', label: 'Bluesky', icon: 'svc-cloud', ph: 'name.bsky.social', max: 253,
      norm: function (v) { return at(stripUrl(v, ['bsky.app/profile/'])).toLowerCase(); },
      re: new RegExp('^' + DOMAIN + '$'), url: function (v) { return 'https://bsky.app/profile/' + enc(v); }, show: function (v) { return '@' + v; }},
    {id: 'mastodon', label: 'Mastodon', icon: 'svc-fedi', ph: '@name@mastodon.social', max: 120,
      norm: function (v) {
        var s = String(v || '').trim(), m = /^https:\/\/([^/]+)\/@([A-Za-z0-9_]+)\/?$/i.exec(s);
        if (m) return m[2] + '@' + m[1].toLowerCase();
        s = at(s); var i = s.lastIndexOf('@'); return i > 0 ? s.slice(0, i) + '@' + s.slice(i + 1).toLowerCase() : s;
      },
      re: new RegExp('^[A-Za-z0-9_]{1,30}@' + DOMAIN + '$'),
      url: function (v) { var p = v.split('@'); return 'https://' + p[1] + '/@' + enc(p[0]); }, show: function (v) { return '@' + v; }},
    {id: 'threads', label: 'Threads', icon: 'svc-spool', ph: '@username', max: 31,
      norm: function (v) { return at(stripUrl(v, ['threads.net/@', 'threads.com/@'])).toLowerCase(); },
      re: /^(?!.*\.\.)(?!\.)[a-z0-9._]{1,30}(?<!\.)$/, url: function (v) { return 'https://www.threads.net/@' + enc(v); }, show: function (v) { return '@' + v; }},
    {id: 'instagram', label: 'Instagram', icon: 'svc-image', ph: '@username', max: 31,
      norm: function (v) { return at(stripUrl(v, ['instagram.com/'])).toLowerCase(); },
      re: /^(?!.*\.\.)(?!\.)[a-z0-9._]{1,30}(?<!\.)$/, url: function (v) { return 'https://www.instagram.com/' + enc(v) + '/'; }, show: function (v) { return '@' + v; }},
    {id: 'facebook', label: 'Facebook', icon: 'svc-users', ph: 'username', max: 50,
      norm: function (v) { return at(stripUrl(v, ['facebook.com/', 'fb.com/'])); },
      re: /^[A-Za-z0-9.]{5,50}$/, url: function (v) { return 'https://www.facebook.com/' + enc(v); }, show: function (v) { return v; }},
    {id: 'x', label: 'X', icon: 'svc-hash', ph: '@username', max: 16,
      norm: function (v) { return at(stripUrl(v, ['x.com/', 'twitter.com/'])); },
      re: /^[A-Za-z0-9_]{1,15}$/, url: function (v) { return 'https://x.com/' + enc(v); }, show: function (v) { return '@' + v; }},
    {id: 'tiktok', label: 'TikTok', icon: 'svc-note', ph: '@username', max: 25,
      norm: function (v) { return at(stripUrl(v, ['tiktok.com/@'])).toLowerCase(); },
      re: /^(?!.*\.$)[a-z0-9_.]{2,24}$/, url: function (v) { return 'https://www.tiktok.com/@' + enc(v); }, show: function (v) { return '@' + v; }},
    {id: 'youtube', label: 'YouTube', icon: 'svc-film', ph: '@handle', max: 31,
      norm: function (v) { return at(stripUrl(v, ['youtube.com/@'])); },
      re: /^[A-Za-z0-9_.-]{3,30}$/, url: function (v) { return 'https://www.youtube.com/@' + enc(v); }, show: function (v) { return '@' + v; }},
    {id: 'linkedin', label: 'LinkedIn', icon: 'briefcase', ph: 'profile name from linkedin.com/in/…', max: 100,
      norm: function (v) { return at(stripUrl(v, ['linkedin.com/in/'])); },
      re: /^[A-Za-z0-9][A-Za-z0-9-]{2,99}$/, url: function (v) { return 'https://www.linkedin.com/in/' + enc(v) + '/'; }, show: function (v) { return v; }},
    {id: 'snapchat', label: 'Snapchat', icon: 'svc-bolt', ph: 'username', max: 15,
      norm: function (v) { return at(stripUrl(v, ['snapchat.com/add/'])).toLowerCase(); },
      re: /^[a-z][a-z0-9._-]{2,14}$/, url: function (v) { return 'https://www.snapchat.com/add/' + enc(v); }, show: function (v) { return v; }},
    {id: 'reddit', label: 'Reddit', icon: 'svc-forum', ph: 'u/username', max: 22,
      norm: function (v) { return at(stripUrl(String(v || '').trim().replace(/^\/?u\//i, ''), ['reddit.com/user/', 'reddit.com/u/'])); },
      re: /^[A-Za-z0-9_-]{3,20}$/, url: function (v) { return 'https://www.reddit.com/user/' + enc(v) + '/'; }, show: function (v) { return 'u/' + v; }},
    {id: 'github', label: 'GitHub', icon: 'code', ph: 'username', max: 39,
      norm: function (v) { return at(stripUrl(v, ['github.com/'])); },
      re: /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/, url: function (v) { return 'https://github.com/' + enc(v); }, show: function (v) { return v; }},
    {id: 'twitch', label: 'Twitch', icon: 'svc-live', ph: 'username', max: 25,
      norm: function (v) { return at(stripUrl(v, ['twitch.tv/'])).toLowerCase(); },
      re: /^[a-z0-9_]{4,25}$/, url: function (v) { return 'https://www.twitch.tv/' + enc(v); }, show: function (v) { return v; }},
    {id: 'pinterest', label: 'Pinterest', icon: 'pin', ph: 'username', max: 30,
      norm: function (v) { return at(stripUrl(v, ['pinterest.com/'])); },
      re: /^[A-Za-z0-9_]{3,30}$/, url: function (v) { return 'https://www.pinterest.com/' + enc(v) + '/'; }, show: function (v) { return '@' + v; }}
  ];
  // BIP-173 bech32 checksum (Nostr public keys).
  function bech32ok(s) {
    var C = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l', i = s.lastIndexOf('1'), hrp = s.slice(0, i), data = [], g = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3], chk = 1, v, b, k;
    for (k = i + 1; k < s.length; k++) { v = C.indexOf(s.charAt(k)); if (v < 0) return false; data.push(v); }
    var vals = []; for (k = 0; k < hrp.length; k++) vals.push(hrp.charCodeAt(k) >> 5);
    vals.push(0); for (k = 0; k < hrp.length; k++) vals.push(hrp.charCodeAt(k) & 31);
    vals = vals.concat(data);
    for (k = 0; k < vals.length; k++) { b = chk >>> 25; chk = ((chk & 0x1ffffff) << 5) ^ vals[k]; for (var j = 0; j < 5; j++) if ((b >>> j) & 1) chk ^= g[j]; }
    return chk === 1;
  }
  var BY_ID = {};
  SERVICES.forEach(function (s) { BY_ID[s.id] = s; });

  // Returns the canonical value, or null if it isn't valid for that service.
  function check(id, raw) {
    var s = BY_ID[id];
    if (!s || typeof raw !== 'string' || raw.length > s.max * 3) return null;
    var v = cleanText(s.norm(raw), s.max + 40, false);
    if (!v || v.length > s.max) return null;
    if (s.check ? !s.check(v) : !s.re.test(v)) return null;
    return s.canon ? s.canon(v) : v;
  }
  function link(id, value) {
    var s = BY_ID[id]; if (!s || !s.url) return null;
    var u = s.url(value); if (!u) return null;
    // Final guard: only https: and mailto: ever leave this module.
    return /^https:\/\/[^\s"'<>`\\]+$/.test(u) || (id === 'email' && /^mailto:[^\s"'<>`\\]+$/.test(u)) || (id === 'phone' && /^tel:\+[1-9]\d{6,14}$/.test(u)) ||
      (id === 'nostr' && /^nostr:npub1[02-9ac-hj-np-z]{58}$/.test(u)) ? u : null;
  }
  function display(id, value) { return BY_ID[id].show(value); }

  var B64 = /^[A-Za-z0-9+/]+={0,2}$/;
  function validPhoto(b64) {
    if (typeof b64 !== 'string' || !b64 || b64.length > LIMITS.photoBase64 || b64.length % 4 || !B64.test(b64)) return false;
    // JPEG only: FF D8 FF in base64 always starts with "/9j/".
    return b64.slice(0, 4) === '/9j/';
  }

  // Builds a clean card from untrusted input (the editor or a decrypted Locker).
  function normalize(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
    var out = {v: 1, name: cleanText(input.name, LIMITS.name, false), note: cleanText(input.note, LIMITS.note, true), items: []};
    if (validPhoto(input.photo)) out.photo = input.photo;
    var seen = {};
    (Array.isArray(input.items) ? input.items : []).slice(0, LIMITS.items * 2).forEach(function (it) {
      if (!it || typeof it !== 'object' || typeof it.s !== 'string' || !BY_ID.hasOwnProperty(it.s)) return;
      var v = check(it.s, it.v);
      if (v === null || seen[it.s + '\n' + v] || out.items.length >= LIMITS.items) return;
      seen[it.s + '\n' + v] = true;
      out.items.push({s: it.s, v: v});
    });
    var P = PAY(), pay = P && Array.isArray(input.pay) ? P.normalizeList(input.pay) : [];
    if (pay.length) out.pay = pay;
    return out.name || out.items.length || out.pay ? out : null;
  }

  function serialize(card) { return JSON.stringify(normalize(card)); }
  function parse(text) {
    if (typeof text !== 'string' || !text || text.length > LIMITS.json) return null;
    var data; try { data = JSON.parse(text); } catch (_) { return null; }
    if (!data || data.v !== 1) return null;
    return normalize(data);
  }

  // vCard 4.0 (RFC 6350): escaped and folded; service links as SOCIALPROFILE/URL.
  function vesc(s) { return String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;'); }
  function fold(line) {
    var out = [], cur = '', bytes = 0;
    Array.from(line).forEach(function (ch) {
      var n = new TextEncoder().encode(ch).length;
      if (bytes + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; }
      cur += ch; bytes += n;
    });
    out.push(cur);
    return out.join('\r\n ');
  }
  // Payment information goes into an export only when asked for (opts.pay === true),
  // never by default (AUD-079). The scan-to-save QR vCard never includes it.
  function toVCard(card, opts) {
    card = normalize(card); if (!card) return '';
    var L = ['BEGIN:VCARD', 'VERSION:4.0', 'FN:' + vesc(card.name || 'Contact')];
    if (card.name) L.push('N:' + vesc(card.name) + ';;;;');
    if (card.note) L.push('NOTE:' + vesc(card.note));
    if (card.photo) L.push('PHOTO:data:image/jpeg;base64,' + card.photo);
    card.items.forEach(function (it) {
      var s = BY_ID[it.s], u = link(it.s, it.v);
      if (it.s === 'email') L.push('EMAIL:' + vesc(it.v));
      else if (it.s === 'website') L.push('URL:' + vesc(it.v));
      else if (it.s === 'phone') L.push('TEL;TYPE=voice:' + vesc(it.v));
      else if (it.s === 'whatsapp' || ((it.s === 'signal' || it.s === 'radar') && it.v.charAt(0) === '+')) L.push('TEL;TYPE=cell:' + vesc(it.v), 'X-SOCIALPROFILE;TYPE=' + it.s + ':' + vesc(u || it.v));
      else if (it.s === 'psafe') L.push('IMPP;X-SERVICE-TYPE=PrivacySafe:' + vesc(it.v));
      else if (it.s === 'matrix') L.push('IMPP;X-SERVICE-TYPE=Matrix:matrix:u/' + vesc(it.v.slice(1)));
      else L.push('X-SOCIALPROFILE;TYPE=' + it.s + (u ? '' : ';X-USER=' + vesc(it.v)) + ':' + vesc(u || display(it.s, it.v)), (u ? 'URL;TYPE=' + it.s + ':' + vesc(u) : 'NOTE:' + vesc(s.label + ': ' + display(it.s, it.v))));
    });
    if (opts && opts.pay === true) payLines(card).forEach(function (p) { L.push('X-PRIVACYSAFE-PAYMENT;TYPE=' + p.a + ':' + vesc(p.v)); L.push('NOTE:' + vesc(p.text)); });
    L.push('END:VCARD');
    return L.map(fold).join('\r\n') + '\r\n';
  }

  // The text in a "scan to save contact" QR code: vCard 3.0, which phone camera apps
  // read most reliably, with no photo. If the card is too big for a comfortable code,
  // the note goes first, then everything but email, phone, website and handles.
  var QR_BYTES = 900;
  function qrVCard(card) {
    card = normalize(card); if (!card) return null;
    function build(level) {
      var L = ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + vesc(card.name || '') + ';;;;', 'FN:' + vesc(card.name || 'Contact')];
      if (card.note && level === 0) L.push('NOTE:' + vesc(card.note));
      card.items.forEach(function (it) {
        var u = link(it.s, it.v);
        if (it.s === 'email') L.push('EMAIL:' + vesc(it.v));
        else if (it.s === 'website') L.push('URL:' + vesc(it.v));
        else if (it.s === 'phone') L.push('TEL;TYPE=VOICE:' + vesc(it.v));
        else if (it.s === 'whatsapp' || ((it.s === 'signal' || it.s === 'radar') && it.v.charAt(0) === '+')) { if (!L.some(function (x) { return x === 'TEL;TYPE=CELL:' + it.v; })) L.push('TEL;TYPE=CELL:' + vesc(it.v)); }
        else if (it.s === 'psafe') L.push('IMPP;X-SERVICE-TYPE=PrivacySafe:' + vesc(it.v));
        else if (level < 2) L.push('X-SOCIALPROFILE;TYPE=' + it.s + ':' + vesc(u || display(it.s, it.v)));
      });
      L.push('END:VCARD');
      return L.join('\r\n');
    }
    for (var level = 0; level < 3; level++) {
      var text = build(level);
      if (new TextEncoder().encode(text).length <= QR_BYTES) return {text: text, trimmed: level > 0};
    }
    return null;
  }

  function toText(card, opts) {
    card = normalize(card); if (!card) return '';
    var L = [];
    if (card.name) L.push(card.name);
    if (card.note) L.push(card.note);
    if (L.length) L.push('');
    card.items.forEach(function (it) {
      var u = link(it.s, it.v), d = display(it.s, it.v);
      L.push(BY_ID[it.s].label + ': ' + d + (u && it.s !== 'email' && it.s !== 'website' && it.s !== 'phone' ? ' (' + u + ')' : ''));
    });
    var pays = opts && opts.pay === true ? payLines(card) : [];
    if (pays.length) { L.push(''); pays.forEach(function (p) { L.push(p.text); }); }
    return L.join('\n');
  }

  // One line per payment entry: "Bitcoin (Tips): bc1...". XRP adds its destination tag.
  function payLines(card) {
    var P = PAY(); if (!P || !card.pay) return [];
    return card.pay.map(function (e) {
      var d = P.describe(e), name = d.title + (e.l ? ' (' + e.l + ')' : '');
      var v = e.a === 'x402' ? e.v : e.v + (e.t ? ' (destination tag ' + e.t + ')' : '') + (e.m ? ' (token ' + e.m + ')' : '');
      return {a: e.a, v: e.v, text: name + ': ' + v};
    });
  }

  function fileName(card) {
    var n = (card && card.name ? card.name : 'Contact').replace(/[\\/:*?"<>|\u0000-\u001F]/g, '').trim().slice(0, 60) || 'Contact';
    return n + '.vcf';
  }

  var api = {MIME: MIME, LIMITS: LIMITS, SERVICES: SERVICES, service: function (id) { return BY_ID[id] || null; },
    check: check, link: link, display: display, normalize: normalize, serialize: serialize, parse: parse,
    toVCard: toVCard, qrVCard: qrVCard, toText: toText, fileName: fileName, cleanText: cleanText, validPhoto: validPhoto};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.lockerContactCard = api;
}(typeof self !== 'undefined' ? self : this));
