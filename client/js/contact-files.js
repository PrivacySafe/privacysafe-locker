/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Contact card exports and imports, made entirely in the browser (no libraries, no
 * network). Nothing here runs scripts or loads anything remote:
 *
 *   names(card)              file names: "Alex Rivera.md", "Alex Rivera photo.jpg", ...
 *   toMarkdown(card, files)  editable text that fills the editor again (fromMarkdown)
 *   fromMarkdown(text)       {card, photo, skipped}; every value checked again
 *   toHTML(card, files)      a standalone page: no scripts, its own strict CSP
 *   zip(entries)             a ZIP (stored) with a fixed date, so it records no time
 *   unzip(bytes)             reads stored or deflated ZIPs, with size limits
 *   pdf(jpeg, w, h, links)   a one-page US Letter PDF of the card image, links clickable
 *
 * Exported files carry no creation dates, software names or device details.
 */
(function (root) {
  'use strict';
  // Looked up when used, so script load order doesn't matter in the browser.
  var Cmod = null;
  function cc() { return Cmod || (Cmod = typeof module !== 'undefined' && module.exports ? require('./contact-card.js') : root.lockerContactCard); }
  var enc = new TextEncoder();

  function safeBase(name) {
    var n = String(name || '').normalize('NFC').replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
      .replace(/[\\/:*?"<>|#%&{}$!'`@+=]/g, '').replace(/\s+/g, ' ').trim().replace(/^\.+/, '');
    n = Array.from(n).slice(0, 60).join('').trim();
    return n || 'Contact card';
  }
  function names(card) {
    var b = safeBase(card && card.name);
    return {base: b, folder: b + ' contact card', md: b + '.md', html: b + '.html', vcf: b + '.vcf', pdf: b + '.pdf', png: b + '.png',
      zip: b + ' contact card.zip', photo: b + ' photo.jpg', qr: b + ' QR code.png'};
  }
  function url(file) { return encodeURIComponent(file).replace(/%2F/g, '/'); }

  // ---------- Markdown ----------
  var EN_LABEL = {email: 'Email', website: 'Website', phone: 'Phone', psafe: 'PrivacySafe'};
  function label(id) { return EN_LABEL[id] || cc().service(id).label; }
  function mdEscape(s) { return String(s).replace(/([\\`*_\[\]<>|])/g, '\\$1'); }
  function mdLine(s) { s = mdEscape(s); return /^\s*[-+#>]/.test(s) ? s.replace(/^(\s*)/, '$1\\') : s.replace(/^(\s*\d+)([.)])/, '$1\\$2'); }
  function mdUnescape(s) { return String(s).replace(/\\([\\`*_\[\]<>|#+\-.()!>])/g, '$1'); }

  function toMarkdown(card, files) {
    card = cc().normalize(card); files = files || {};
    var L = ['---', 'privacysafe-contact: 1', '---', ''];
    L.push('# ' + mdEscape(card.name || 'Contact card'), '');
    if (files.photo && card.photo) L.push('![Photo](' + url(files.photo) + ')', '');
    if (card.note) {
      card.note.split('\n\n').forEach(function (para) { L.push(para.split('\n').map(mdLine).join('  \n'), ''); });
    }
    card.items.forEach(function (it) {
      var u = cc().link(it.s, it.v), shown = cc().display(it.s, it.v);
      var value = u && it.s !== 'email' ? '[' + mdEscape(shown) + '](' + u.replace(/[()\s]/g, function (c) { return encodeURIComponent(c); }) + ')' : mdEscape(it.v);
      L.push('- **' + label(it.s) + ':** ' + value);
    });
    if (files.qr) L.push('', '![QR code to save this contact](' + url(files.qr) + ')');
    L.push('');
    return L.join('\n');
  }

  var SYNONYMS = {'e-mail': 'email', mail: 'email', tel: 'phone', telephone: 'phone', mobile: 'phone', cell: 'phone', web: 'website', site: 'website', homepage: 'website', url: 'website', twitter: 'x',
    privacysafe: 'psafe', 'privacysafe handle': 'psafe', 'privacysafe.social': 'psocial', 'privacysafe social': 'psocial', 'psf social': 'psocial', 'radar.chat': 'radar', 'radar chat': 'radar', fb: 'facebook', yt: 'youtube'};
  function serviceFor(lab) {
    var k = String(lab || '').trim().toLowerCase();
    if (SYNONYMS[k]) return SYNONYMS[k];
    for (var i = 0; i < cc().SERVICES.length; i++) {
      var s = cc().SERVICES[i];
      if (s.id === k || s.label.toLowerCase() === k || label(s.id).toLowerCase() === k) return s.id;
    }
    return null;
  }

  // Reads markdown written by toMarkdown, and simple hand-written lists like
  // "- Telegram: @name". Returns {card, photo: file name or null, skipped: n} or null.
  function fromMarkdown(text) {
    if (typeof text !== 'string' || text.length > 200000) return null;
    var lines = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
    if (lines[0] === '---') { var end = lines.indexOf('---', 1); if (end > 0 && end < 20) lines = lines.slice(end + 1); }
    var name = '', note = [], items = [], photo = null, skipped = 0, seenHeading = false, seenList = false;
    lines.forEach(function (raw) {
      var line = raw.replace(/\s+$/, '');
      var h = /^#\s+(.+)$/.exec(line);
      if (h && !seenHeading) { name = mdUnescape(h[1]); seenHeading = true; return; }
      var img = /^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/.exec(line);
      if (img) { if (!photo && !/qr/i.test(img[1])) { try { photo = decodeURIComponent(img[2]); } catch (_) { photo = img[2]; } } return; }
      var li = /^\s*[-*+]\s+(?:\*\*)?([^:*\\]{1,40}?)(?::\*\*|\*\*:|:)\s*(.+)$/.exec(line);
      if (li) {
        seenList = true;
        var id = serviceFor(li[1]);
        var value = li[2].trim(), m = /^\[(.*)\]\((\S+)\)$/.exec(value);
        var tries = m ? [m[2], mdUnescape(m[1])] : [mdUnescape(value.replace(/^`|`$/g, ''))];
        var ok = null;
        if (id) for (var t = 0; t < tries.length && ok === null; t++) ok = cc().check(id, tries[t]);
        if (ok === null) { skipped++; return; }
        items.push({s: id, v: ok});
        return;
      }
      if (/^\s*[-*+]\s+/.test(line)) { skipped++; seenList = true; return; }
      if (seenHeading && !seenList) note.push(line);
    });
    var noteText = note.join('\n').replace(/^\n+|\n+$/g, '').split('\n').map(mdUnescape).join('\n');
    var card = cc().normalize({name: name, note: noteText, items: items});
    if (!card) return null;
    return {card: card, photo: photo, skipped: skipped};
  }

  // ---------- HTML ----------
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  var CSS = 'body{margin:0;background:#1A1916;color:#FAF9F5;font:16px/1.5 "Stack Sans Text",Inter,"Liberation Sans","DejaVu Sans","Noto Sans",sans-serif}' +
    'main{max-width:460px;margin:0 auto;padding:40px 20px;text-align:center}img.photo{width:112px;height:112px;border-radius:50%;object-fit:cover;border:2px solid rgba(255,255,255,.16)}' +
    'h1{margin:12px 0 4px;font-size:28px;line-height:1.15}p.note{margin:0 0 8px;color:#C2C0B6;white-space:pre-line}ul{list-style:none;margin:16px 0;padding:0;display:grid;gap:10px}' +
    '.row{display:flex;align-items:center;gap:14px;min-height:64px;padding:9px 16px;border-radius:24px;background:#262624;border:1px solid rgba(255,255,255,.09);color:inherit;text-decoration:none;text-align:left}' +
    'a.row:hover{background:#2A2926}.row strong{display:block}.row span{color:#A6A49B;overflow-wrap:anywhere}.hl{background:linear-gradient(90deg,#EF2008,#FF6428);color:#150601;border-color:transparent}.hl span{color:#2A0C03;font-weight:600}' +
    '.qr{margin:24px auto 0;width:220px}.qr img{width:220px;height:220px;border-radius:14px;background:#fff}.qr p,.foot{color:#A6A49B;font-size:14px}' +
    '.save{display:inline-block;margin-top:8px;padding:12px 22px;border-radius:999px;background:linear-gradient(90deg,#EF2008,#FF6428);color:#150601;font-weight:700;text-decoration:none}' +
    '@media print{body{background:#fff;color:#000}.row{background:#fff;border-color:#bbb}.row span,p.note{color:#333}.save{display:none}}';
  function toHTML(card, files, opts) {
    card = cc().normalize(card); files = files || {}; opts = opts || {};
    var lang = /^[a-zA-Z-]{2,10}$/.test(opts.lang || '') ? opts.lang : 'en', dir = opts.dir === 'rtl' ? 'rtl' : 'ltr';
    var o = ['<!DOCTYPE html>', '<html lang="' + lang + '" dir="' + dir + '">', '<head>', '<meta charset="utf-8">',
      // No scripts can run in this file, even if someone edits it later.
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src \'self\' file: data:">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">', '<meta name="referrer" content="no-referrer">',
      '<title>' + esc(card.name || 'Contact card') + '</title>', '<style>' + CSS + '</style>', '</head>', '<body>', '<main>'];
    if (files.photo && card.photo) o.push('<img class="photo" src="' + esc(url(files.photo)) + '" alt="">');
    o.push('<h1>' + esc(card.name || 'Contact card') + '</h1>');
    if (card.note) o.push('<p class="note">' + esc(card.note) + '</p>');
    o.push('<ul>');
    card.items.forEach(function (it) {
      var u = cc().link(it.s, it.v), lab = it.s === 'psafe' ? (opts.myHandle || 'PrivacySafe') : (opts.labels && opts.labels[it.s]) || label(it.s);
      var inner = '<div><strong>' + esc(lab) + '</strong><span>' + esc(cc().display(it.s, it.v)) + '</span></div>';
      if (u && it.s !== 'psafe') o.push('<li><a class="row" href="' + esc(u) + '" rel="noopener noreferrer nofollow"' + (it.s === 'email' || it.s === 'phone' ? '' : ' target="_blank"') + '>' + inner + '</a></li>');
      else o.push('<li><div class="row' + (it.s === 'psafe' ? ' hl' : '') + '">' + inner + '</div></li>');
    });
    o.push('</ul>');
    var vcf = cc().toVCard(card, {pay: opts.pay === true});
    if (vcf) o.push('<a class="save" download="' + esc(names(card).vcf) + '" href="data:text/vcard;charset=utf-8,' + esc(encodeURIComponent(vcf)) + '">' + esc(opts.saveLabel || 'Save contact (vCard)') + '</a>');
    if (files.qr) o.push('<div class="qr"><img src="' + esc(url(files.qr)) + '" alt="' + esc(opts.scanLabel || 'Scan to save contact') + '"><p>' + esc(opts.scanLabel || 'Scan to save contact') + '</p></div>');
    o.push('</main>', '</body>', '</html>', '');
    return o.join('\n');
  }

  // ---------- ZIP ----------
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; }());
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function bytesOf(x) { return x instanceof Uint8Array ? x : typeof x === 'string' ? enc.encode(x) : new Uint8Array(x); }
  // entries: [{name, data}] (data: string or bytes; a name ending in "/" is a folder).
  // Stored, not compressed (JPEGs don't shrink), UTF-8 names, date fixed at 1980-01-01.
  function zip(entries) {
    var parts = [], central = [], offset = 0;
    function u16(v) { return [v & 255, (v >>> 8) & 255]; }
    function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    entries.forEach(function (e) {
      var name = enc.encode(e.name), data = /\/$/.test(e.name) ? new Uint8Array(0) : bytesOf(e.data), crc = crc32(data);
      var common = [].concat(u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      var local = new Uint8Array([].concat(u32(0x04034B50), common));
      parts.push(local, name, data);
      central.push(new Uint8Array([].concat(u32(0x02014B50), u16(20), common, u16(0), u16(0), u16(0), u32(/\/$/.test(e.name) ? 16 : 0), u32(offset))), name);
      offset += local.length + name.length + data.length;
    });
    var cdSize = central.reduce(function (a, p) { return a + p.length; }, 0);
    var endRec = new Uint8Array([].concat(u32(0x06054B50), u16(0), u16(0), u16(entries.length), u16(entries.length), u32(cdSize), u32(offset), u16(0)));
    var all = parts.concat(central, [endRec]), total = all.reduce(function (a, p) { return a + p.length; }, 0), out = new Uint8Array(total), o = 0;
    all.forEach(function (p) { out.set(p, o); o += p.length; });
    return out;
  }

  // Reads a ZIP's directory: [{name, size, read()}]. read() resolves to bytes, refusing
  // anything over limit (protects against archives that expand enormously).
  function unzip(bytes, limit) {
    var b = bytesOf(bytes), u16 = function (o) { return b[o] | (b[o + 1] << 8); };
    var u32 = function (o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; };
    limit = limit || 20 * 1024 * 1024;
    var e = -1;
    for (var i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (u32(i) === 0x06054B50) { e = i; break; }
    if (e < 0) throw Error('Not a ZIP file');
    var count = u16(e + 10), at = u32(e + 16), list = [];
    if (count > 2000 || at >= b.length) throw Error('Unsupported ZIP file');
    for (var n = 0; n < count; n++) {
      if (at + 46 > b.length || u32(at) !== 0x02014B50) throw Error('Damaged ZIP file');
      var flags = u16(at + 8), method = u16(at + 10), csize = u32(at + 20), usize = u32(at + 24), nlen = u16(at + 28), xlen = u16(at + 30), clen = u16(at + 32), loc = u32(at + 42);
      var name = new TextDecoder(flags & 0x0800 ? 'utf-8' : 'latin1').decode(b.subarray(at + 46, at + 46 + nlen));
      at += 46 + nlen + xlen + clen;
      if (/\/$/.test(name) || flags & 1) continue;
      list.push((function (name, method, csize, usize, loc) {
        return {name: name, size: usize, read: function () {
          if (usize > limit || csize > limit || loc + 30 > b.length || u32(loc) !== 0x04034B50) return Promise.reject(Error('Entry too large or damaged'));
          var start = loc + 30 + u16(loc + 26) + u16(loc + 28), data = b.subarray(start, start + csize);
          if (data.length !== csize) return Promise.reject(Error('Damaged ZIP file'));
          if (method === 0) return Promise.resolve(data.slice());
          if (method !== 8 || typeof DecompressionStream === 'undefined') return Promise.reject(Error('Unsupported compression'));
          var reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), chunks = [], got = 0;
          return (function pump() {
            return reader.read().then(function (r) {
              if (r.done) { var out = new Uint8Array(got), o = 0; chunks.forEach(function (c) { out.set(c, o); o += c.length; }); return out; }
              got += r.value.length;
              if (got > limit) { reader.cancel(); throw Error('Entry too large'); }
              chunks.push(r.value); return pump();
            });
          }());
        }};
      }(name, method, csize, usize, loc)));
    }
    return list;
  }

  // ---------- PDF ----------
  // One US Letter page showing the card image (JPEG, embedded as is), scaled to fit,
  // with link areas over each row so the links stay clickable. No dates or producer.
  function pdf(jpeg, w, h, links, title) {
    var PW = 612, PH = 792, M = 36, scale = Math.min((PW - 2 * M) / w, (PH - 2 * M) / h);
    var dw = w * scale, dh = h * scale, x0 = (PW - dw) / 2, y0 = PH - M - dh;
    function pstr(s) { return '(' + String(s).replace(/[\\()]/g, '\\$&').replace(/[^\x20-\x7E]/g, '') + ')'; }
    function utf16(s) { var hex = 'FEFF'; for (var i = 0; i < s.length; i++) hex += ('000' + s.charCodeAt(i).toString(16).toUpperCase()).slice(-4); return '<' + hex + '>'; }
    var annots = (links || []).filter(function (l) { return /^(https:|mailto:)/.test(l.url); }).map(function (l) {
      var x1 = x0 + l.x * scale, y1 = y0 + (h - l.y - l.h) * scale, x2 = x1 + l.w * scale, y2 = y1 + l.h * scale;
      return '<< /Type /Annot /Subtype /Link /Rect [' + [x1, y1, x2, y2].map(function (v) { return v.toFixed(2); }).join(' ') + '] /Border [0 0 0] /A << /S /URI /URI ' + pstr(l.url) + ' >> >>';
    });
    var content = 'q ' + dw.toFixed(2) + ' 0 0 ' + dh.toFixed(2) + ' ' + x0.toFixed(2) + ' ' + y0.toFixed(2) + ' cm /Im0 Do Q';
    var objs = [];
    objs.push('<< /Type /Catalog /Pages 2 0 R >>');
    objs.push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    var firstAnnot = 7;
    objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R' +
      (annots.length ? ' /Annots [' + annots.map(function (_, i) { return (firstAnnot + i) + ' 0 R'; }).join(' ') + ']' : '') + ' >>');
    objs.push(null); // 4: image, binary
    objs.push('<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream');
    objs.push('<< /Title ' + utf16(String(title || 'Contact card').slice(0, 100)) + ' >>');
    annots.forEach(function (a) { objs.push(a); });
    var chunks = [], offsets = [], pos = 0;
    function add(x) { var b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); pos += b.length; }
    add('%PDF-1.4\n'); add(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
    objs.forEach(function (o, i) {
      offsets.push(pos);
      if (i === 3) {
        add('4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + w + ' /Height ' + h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n');
        add(jpeg); add('\nendstream\nendobj\n');
      } else add((i + 1) + ' 0 obj\n' + o + '\nendobj\n');
    });
    var xref = pos, x = 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    offsets.forEach(function (o) { x += ('000000000' + o).slice(-10) + ' 00000 n \n'; });
    add(x + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R /Info 6 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    var out = new Uint8Array(pos), p = 0; chunks.forEach(function (c) { out.set(c, p); p += c.length; });
    return out;
  }

  var api = {names: names, toMarkdown: toMarkdown, fromMarkdown: fromMarkdown, toHTML: toHTML, zip: zip, unzip: unzip, pdf: pdf, crc32: crc32, esc: esc};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.lockerContactFiles = api;
}(typeof self !== 'undefined' ? self : this));
