/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * A small, safe Markdown renderer for Locker memos. It builds DOM nodes directly and
 * never parses HTML, so a memo cannot run script or load anything: raw HTML in a memo
 * is shown as text, images are not loaded, and links are limited to https:, http: and
 * mailto: (opened in a new tab, without a referrer).
 *
 * Supported: # headings, paragraphs, **bold**, *italic* and _italic_, `code`,
 * ``` code blocks, > quotes, - / * / 1. lists, [links](https://...), and --- rules.
 */
(function (root) {
  'use strict';
  function el(doc, tag, text) { var e = doc.createElement(tag); if (text) e.textContent = text; return e; }
  function safeHref(url) {
    try { var u = new URL(url, 'https://invalid.invalid/'); } catch (_) { return null; }
    return /^(https?:|mailto:)$/.test(u.protocol) && !/^https:\/\/invalid\.invalid\//.test(u.href) ? u.href : null;
  }
  // Inline: code spans first (their contents are literal), then links, bold, italic.
  function inline(doc, parent, text) {
    var re = /(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)|\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|__([^_\n]+)__|\*([^*\n]+)\*|(^|[^\w])_([^_\n]+)_(?!\w)/g;
    var last = 0, m;
    while ((m = re.exec(text))) {
      var start = m.index + (m[8] !== undefined ? m[8].length : 0);
      if (start > last) parent.appendChild(doc.createTextNode(text.slice(last, start)));
      if (m[1]) parent.appendChild(el(doc, 'code', m[2]));
      else if (m[3]) {
        var href = safeHref(m[4]);
        if (href) { var a = el(doc, 'a'); a.href = href; a.rel = 'noopener noreferrer nofollow'; a.target = '_blank'; inline(doc, a, m[3]); parent.appendChild(a); }
        else parent.appendChild(doc.createTextNode(m[0]));
      } else if (m[5] || m[6]) { var b = el(doc, 'strong'); inline(doc, b, m[5] || m[6]); parent.appendChild(b); }
      else if (m[7] || m[9]) { var i = el(doc, 'em'); inline(doc, i, m[7] || m[9]); parent.appendChild(i); }
      last = re.lastIndex;
    }
    if (last < text.length) parent.appendChild(doc.createTextNode(text.slice(last)));
  }
  function render(source, doc) {
    doc = doc || root.document;
    var out = doc.createDocumentFragment(), lines = String(source).replace(/\r\n?/g, '\n').split('\n');
    var i = 0, para = [];
    function flush() { if (para.length) { var p = el(doc, 'p'); inline(doc, p, para.join(' ')); out.appendChild(p); para = []; } }
    while (i < lines.length) {
      var line = lines[i], m;
      if (/^\s*$/.test(line)) { flush(); i++; continue; }
      if ((m = /^```\s*([\w-]*)\s*$/.exec(line))) {
        flush(); var code = []; i++;
        while (i < lines.length && !/^```\s*$/.test(lines[i])) code.push(lines[i++]);
        i++; var pre = el(doc, 'pre'); pre.appendChild(el(doc, 'code', code.join('\n'))); out.appendChild(pre); continue;
      }
      if ((m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line))) { flush(); var h = el(doc, 'h' + m[1].length); inline(doc, h, m[2]); out.appendChild(h); i++; continue; }
      if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) { flush(); out.appendChild(el(doc, 'hr')); i++; continue; }
      if (/^\s{0,3}>/.test(line)) {
        flush(); var q = [];
        while (i < lines.length && /^\s{0,3}>/.test(lines[i])) q.push(lines[i++].replace(/^\s{0,3}>\s?/, ''));
        var bq = el(doc, 'blockquote'); bq.appendChild(render(q.join('\n'), doc)); out.appendChild(bq); continue;
      }
      if ((m = /^\s{0,3}([-*+]|\d{1,9}[.)])\s+/.exec(line))) {
        flush(); var ordered = /\d/.test(m[1]), list = el(doc, ordered ? 'ol' : 'ul');
        while (i < lines.length && (m = /^\s{0,3}([-*+]|\d{1,9}[.)])\s+(.*)$/.exec(lines[i])) && /\d/.test(m[1]) === ordered) {
          var li = el(doc, 'li'), task = /^\[([ xX])\]\s+(.*)$/.exec(m[2]);
          if (task) { var box = el(doc, 'span', task[1] === ' ' ? '☐ ' : '☑ '); box.setAttribute('aria-hidden', 'true'); li.appendChild(box); inline(doc, li, task[2]); }
          else inline(doc, li, m[2]);
          list.appendChild(li); i++;
        }
        out.appendChild(list); continue;
      }
      para.push(line.trim()); i++;
    }
    flush();
    return out;
  }
  var api = {render: render, safeHref: safeHref};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.lockerMarkdown = api;
}(typeof self !== 'undefined' ? self : this));
