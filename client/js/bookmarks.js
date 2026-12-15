/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Bookmarks: Lockers kept at hand in this tab for sharing again (a contact card, say), with
 * Copy, Share, QR code and Remove. Memory only: never written to browser storage, never sent
 * anywhere, gone when the tab is closed or reloaded. A bookmark holds the link this page
 * already holds for that Locker (the short link when there is one), and drops off when the
 * Locker expires or is deleted here. Nothing is asked of the server to check them.
 */
(function (global) {
  'use strict';
  var doc = global.document, items = [], button = null, badge = null, dialog = null;
  var IDENT = /^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22}$/;
  function T(k, v) { return global.lockerI18n ? global.lockerI18n.t(k, v) : k; }
  function el(tag, cls, text) { var n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function icon(name) {
    var s = doc.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    var u = doc.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', './img/icons.svg#i-' + name); s.appendChild(u); return s;
  }
  function btn(label, ico, action, style) {
    var b = el('button', 'btn ' + (style || 'ghost small')); b.type = 'button';
    if (ico) b.appendChild(icon(ico)); b.appendChild(doc.createTextNode(label)); b.addEventListener('click', action); return b;
  }
  function find(ident) { for (var i = 0; i < items.length; i++) if (items[i].ident === ident) return i; return -1; }
  function changed() {
    tidy(true);
    if (dialog) dialog.render();   // an open list follows at once
    if (!button) return;
    badge.hidden = !items.length;
    badge.textContent = String(items.length);
    button.setAttribute('aria-label', T('bmOpen', {n: String(items.length)}));
    button.title = T('bmTitle');
  }
  function add(b) {
    if (!b || !IDENT.test(b.ident || '') || typeof b.link !== 'string' || !/^https?:\/\//.test(b.link)) return false;
    var i = find(b.ident), entry = {ident: b.ident, link: b.link, label: String(b.label || T('bmLocker')).slice(0, 80), expires: Number(b.expires) || 0};
    if (i >= 0) items[i] = entry; else items.push(entry);
    changed(); return true;
  }
  function remove(ident) { var i = find(ident); if (i >= 0) { items.splice(i, 1); changed(); } }
  // A Locker known to be used up (its last open happened here) or deleted here: dropped.
  function gone(ident) { remove(ident); }
  function has(ident) { return find(ident) >= 0; }
  // Expired Lockers drop off (checked every minute and whenever the list changes).
  // Still usable: kept here and not past its expiry (checked again before every action).
  function live(b) { return find(b.ident) >= 0 && (!b.expires || b.expires > Date.now()); }
  function tidy(quiet) {
    var now = Date.now(), before = items.length;
    items = items.filter(function (b) { return !b.expires || b.expires > now; });
    if (!quiet && items.length !== before) changed();
    else if (!quiet && dialog) dialog.render();
  }
  function copy(text, said) {
    var done = function () { said.textContent = T('copied'); };
    if (global.navigator.clipboard && global.navigator.clipboard.writeText) global.navigator.clipboard.writeText(text).then(done, function () { said.textContent = T('shSelect'); });
    else said.textContent = T('shSelect');
  }
  // ---------- Export and import (on this device only; nothing is uploaded) ----------
  var ORIGIN_RE = /^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.(?:\+?[A-Za-z0-9_-]{43}|~[A-Za-z0-9_-]{44})$/, PART_RE = /^(?:\+?[A-Za-z0-9_-]{43}|~[A-Za-z0-9_-]{44})$/;
  function asJSON() {
    return JSON.stringify({format: 'privacysafe-locker-bookmarks', v: 1, items: items.map(function (b) { return {name: b.label, link: b.link, id: b.ident, expires: b.expires || null}; })});
  }
  function asText() {
    var lines = ['PrivacySafe Locker bookmarks', T('bmFmtPlainD'), ''];
    items.forEach(function (b) {
      lines.push('Name: ' + b.label.replace(/[\r\n]+/g, ' '), 'Link: ' + b.link, 'ID: ' + b.ident);
      if (b.expires) lines.push('Expires: ' + new Date(b.expires).toISOString());
      lines.push('');
    });
    return lines.join('\n');
  }
  // Reads both export formats (and a plain list of links): entries to check before adding.
  function parse(text) {
    var out = [];
    try {
      var j = JSON.parse(text);
      if (j && j.format === 'privacysafe-locker-bookmarks' && Array.isArray(j.items))
        return j.items.slice(0, 500).map(function (x) { return x && {label: String(x.name || ''), link: String(x.link || ''), ident: String(x.id || ''), expires: Number(x.expires) || 0}; }).filter(Boolean);
    } catch (_) {}
    var cur = null;
    String(text).split(/\r?\n/).slice(0, 5000).forEach(function (line) {
      var m = /^\s*(Name|Link|ID|Expires):\s*(.*?)\s*$/.exec(line);
      if (m) {
        if (m[1] === 'Name' || (m[1] === 'Link' && cur && cur.link)) { cur = {label: '', link: '', ident: '', expires: 0}; out.push(cur); }
        if (!cur) { cur = {label: '', link: '', ident: '', expires: 0}; out.push(cur); }
        if (m[1] === 'Name') cur.label = m[2]; else if (m[1] === 'Link') cur.link = m[2]; else if (m[1] === 'ID') cur.ident = m[2]; else cur.expires = Date.parse(m[2]) || 0;
      } else if (/^\s*https?:\/\/\S+#\S+\s*$/.test(line)) { cur = null; out.push({label: '', link: line.trim(), ident: '', expires: 0}); }
    });
    return out.slice(0, 500);
  }
  // Only links for this Locker, only full or compact links, and only if the link's key really
  // gives the stated ID (checked here with the usual derivation; nothing is asked of the server).
  // Expired entries are skipped.
  function verify(e) {
    return new Promise(function (ok) {
      var u; try { u = new URL(e.link); } catch (_) { return ok(null); }
      var frag = u.hash.slice(1);
      if (u.origin !== global.location.origin || u.search || u.username || u.password || u.pathname !== '/') return ok(null);
      if (e.expires && e.expires <= Date.now()) return ok(null);
      var seed = ORIGIN_RE.test(frag) ? frag : PART_RE.test(frag) && IDENT.test(e.ident) ? e.ident.slice(0, e.ident.indexOf('.') + 1) + frag : '';
      if (!seed || !global.crypt) return ok(null);
      global.crypt.ident(seed).done(function (r) {
        if (!r || !IDENT.test(r.ident) || (e.ident && e.ident !== r.ident)) return ok(null);
        ok({ident: r.ident, link: u.origin + '/#' + frag, label: (e.label || T('bmLocker')).slice(0, 80), expires: e.expires || 0});
      }).fail(function () { ok(null); });
    });
  }
  function importFrom(file, said) {
    var V = global.lockerVault;
    if (!file || file.size > 5 * 1024 * 1024) { said.textContent = T('bmImportNone'); return Promise.resolve(); }
    return (V ? V.header(file) : Promise.resolve(null)).then(function (h) {
      if (h) return V.importEncrypted(file).then(function (r) { return r ? r.blob.text() : null; });
      return file.text();
    }).then(function (text) {
      if (text === null) return;
      return Promise.all(parse(text).map(verify)).then(function (got) {
        var n = 0;
        got.forEach(function (b) { if (b && add(b)) n++; });
        said.textContent = n ? T('bmImported', {n: String(n)}) : T('bmImportNone');
      });
    }).catch(function () { said.textContent = T('bmImportNone'); });
  }
  function exportAs(kind, said) {
    var V = global.lockerVault, stamp = new Date().toISOString().slice(0, 10);
    if (kind === 'plain') { V.save(new Blob([asText()], {type: 'text/plain;charset=utf-8'}), 'privacysafe-locker-bookmarks-' + stamp + '.txt'); said.textContent = T('exSaved', {x: 'privacysafe-locker-bookmarks-' + stamp + '.txt'}); return; }
    var name = 'privacysafe-locker-bookmarks-' + stamp + '.locker';
    V.exportEncrypted(new Blob([asJSON()], {type: 'application/json'}), 'bookmarks.json').then(function (out) {
      if (out) { V.save(out, name); said.textContent = T('exSaved', {x: name}); }
    });
  }
  function openMenu() {
    tidy();
    if (dialog) return;
    var last = doc.activeElement;
    var overlay = el('div', 'confirm-overlay bm-overlay'), card = el('div', 'confirm-card bm-card');
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true');
    var h = el('h2', '', T('bmTitle')); h.id = 'bm-title'; card.setAttribute('aria-labelledby', 'bm-title');
    var note = el('p', 'muted small', T('bmNote')); note.id = 'bm-note'; card.setAttribute('aria-describedby', 'bm-note');
    var said = el('p', 'muted small bm-status'); said.setAttribute('role', 'status');
    var list = el('ul', 'bm-list'), shown = '', empty = el('p', 'muted bm-empty', T('bmEmpty'));
    // Export (encrypted with a passphrase, or plain text) and import: all on this device.
    var tools = el('div', 'bm-tools'), fmt = el('fieldset', 'bm-format');
    fmt.append(el('legend', 'sr-only', T('bmExportTitle')));
    [['enc', 'bmFmtEnc', 'bmFmtEncD'], ['plain', 'bmFmtPlain', 'bmFmtPlainD']].forEach(function (f, i) {
      var lab = el('label', 'export-option'), r = el('input'); r.type = 'radio'; r.name = 'bm-format'; r.value = f[0]; r.checked = !i;
      var txt = el('span', 'export-text'); txt.append(el('strong', '', T(f[1])), el('span', '', T(f[2])));
      lab.append(r, txt); fmt.append(lab);
    });
    var exp = btn(T('bmExport'), 'download', function () { exportAs(fmt.querySelector('input:checked').value, said); }, 'btn primary small');
    var picker = el('input', 'sr-only'); picker.type = 'file'; picker.accept = '.locker,.txt,.json,text/plain,application/json'; picker.tabIndex = -1; picker.setAttribute('aria-hidden', 'true');
    var imp = btn(T('bmImport'), 'upload', function () { picker.click(); });
    picker.addEventListener('change', function () { var f = picker.files && picker.files[0]; picker.value = ''; importFrom(f, said); });
    var expRow = el('div', 'bm-actions'); expRow.append(exp, imp, picker);
    var expBox = el('details', 'bm-export'); expBox.append(el('summary', '', T('bmExportTitle')), fmt);
    tools.append(expBox, expRow);
    // An action on a Locker that expired or went meanwhile does nothing but drop it.
    function guard(b, fn) { return function () { if (live(b)) fn(); else { said.textContent = b.expires && b.expires <= Date.now() ? T('lkExpired') : T('cantOpen'); tidy(); remove(b.ident); } }; }
    function item(b) {
      var li = el('li', 'bm-item');
      var id = 'bm-name-' + Math.random().toString(36).slice(2);
      var lab = el('label', 'sr-only', T('bmName')); lab.htmlFor = id;
      var name = el('input', 'field bm-name'); name.id = id; name.type = 'text'; name.maxLength = 80; name.value = b.label; name.autocomplete = 'off';
      name.addEventListener('input', function () { b.label = name.value.slice(0, 80); });
      var row = el('div', 'bm-actions');
      row.append(btn(T('copy'), 'copy', guard(b, function () { copy(b.link, said); }), 'primary small'));
      if (global.navigator.share) row.append(btn(T('sendIt'), 'share', guard(b, function () { global.navigator.share({text: b.link}).catch(function () {}); })));
      // The QR code is drawn only when asked for, and hidden again (like every QR code here)
      // when the screen is concealed: switching away, locking, screen sharing.
      var qr = el('div', 'bm-qr'); qr.hidden = true; qr.id = 'bm-qr-' + Math.random().toString(36).slice(2);
      var qb = btn(T('qsShowQr'), 'qr', guard(b, function () { setQr(qr.hidden); }));
      function setQr(on) {
        if (on && !qr.firstChild) { try { qr.innerHTML = global.lockerQRCodeSVG(b.link); } catch (_) { qr.textContent = T('shQrNone'); } }   // drawn here from a fixed template
        if (!on) qr.replaceChildren();   // not kept drawn while hidden
        qr.hidden = !on; qb.setAttribute('aria-pressed', String(on)); qb.lastChild.textContent = on ? T('qrHide') : T('qsShowQr');
      }
      qb.setAttribute('aria-pressed', 'false'); qb.setAttribute('aria-controls', qr.id);
      if (global.lockerOnConceal) global.lockerOnConceal(qr, function () { setQr(false); });
      row.append(qb, btn(T('nbRemove'), 'trash', function () { remove(b.ident); }));
      li.append(lab, name);
      if (b.expires && global.lockerOptions && global.lockerOptions.expiresText) li.append(el('p', 'muted small', global.lockerOptions.expiresText(b.expires)));
      li.append(row, qr);
      return li;
    }
    function render() {
      empty.hidden = !!items.length; exp.hidden = !items.length; expBox.hidden = !items.length;
      var now = items.map(function (b) { return b.ident; }).join('|');
      if (now === shown) return;   // unchanged: keep focus and typing where they are
      var focusIn = card.contains(doc.activeElement);
      shown = now; list.replaceChildren.apply(list, items.map(item));
      if (focusIn && !card.contains(doc.activeElement)) (card.querySelector('.bm-name') || closeBtn).focus();
    }
    var closeBtn = btn(T('stClose'), 'close', function () { close(); }, 'ghost small bm-close');
    card.append(h, note, empty, list, tools, said, closeBtn); overlay.append(card);
    var behind = [].filter.call(doc.body.children, function (n) { return n.tagName !== 'SCRIPT'; });
    behind.forEach(function (n) { n.setAttribute('inert', ''); });
    doc.body.appendChild(overlay);
    // While open, expiry is checked every few seconds, so nothing stays actionable past it.
    var timer = global.setInterval(function () { tidy(); }, 5000);
    function close() {
      if (!dialog) return;
      dialog = null; global.clearInterval(timer);
      overlay.remove(); behind.forEach(function (n) { n.removeAttribute('inert'); });
      if (last && last.focus && doc.contains(last)) last.focus(); else if (button && !button.hidden) button.focus();
    }
    dialog = {render: render, close: close};
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    card.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); close(); } });
    render();
    (card.querySelector('.bm-name') || closeBtn).focus();
  }
  function mount() {
    var bar = doc.querySelector('.top-actions'); if (!bar || button) return;
    button = el('button', 'icon-btn bm-open'); button.type = 'button'; button.id = 'locker-bookmarks-open';
    button.append(icon('bookmark'));
    badge = el('span', 'bm-badge'); badge.setAttribute('aria-hidden', 'true'); button.append(badge);
    button.addEventListener('click', openMenu);
    var settings = doc.getElementById('locker-settings-open');
    if (settings) bar.insertBefore(button, settings); else bar.append(button);
    changed();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', mount); else mount();
  global.setInterval(function () { tidy(); }, 60000);
  doc.addEventListener('locker-language', changed);
  global.lockerBookmarks = {add: add, remove: remove, gone: gone, has: has, open: openMenu, count: function () { return items.length; }};
})(window);
