/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Sharing a Locker: the full link and (if one was made) the short link, a QR code with
 * the PrivacySafe lock in the center, and optional user-initiated native sharing.
 * No third-party messaging or share-URL services are integrated. Sharing is
 * initiated only by the user; the QR code is drawn in the browser.
 */
(function (global) {
  'use strict';
  var SEED = /^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.(?:\+?[A-Za-z0-9_-]{43}|~[A-Za-z0-9_-]{44})$/, IDENT = /^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22}$/, CODE = /^[A-Za-z0-9_-]{16}$/;
  var doc = global.document;
  var O = function () { return global.lockerOptions; };
  function T(k, v) { return global.lockerI18n ? global.lockerI18n.t(k, v) : k; }

  function el(tag, cls, text) { var n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function icon(name) { return O() ? O().icon(name) : el('span'); }
  function button(label, ico, action, style) {
    var b = el('button', 'btn ' + (style || 'ghost small'));
    b.type = 'button';
    if (ico) b.appendChild(icon(ico));
    b.appendChild(doc.createTextNode(label));
    b.addEventListener('click', action);
    return b;
  }
  // Short-link facts, kept per Locker ID and only for that Locker: its code (the keyless
  // /s/ link) and whether the server confirmed a compact link for it. In page memory, so it
  // works with browser storage off; the Locker's creator also keeps the code (and the
  // confirmation, never a secret) in browser storage beside its delete key, as before.
  // A recipient's facts come only from a short link that resolved to this very Locker.
  var known = {}, IDENT = /^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22}$/;
  function shortInfo(ident) {
    if (!IDENT.test(ident || '')) return {code: '', compact: false};
    var k = known[ident] || {}, code = CODE.test(k.code || '') ? k.code : '', compact = k.compact === true;
    try {
      var m = /^([A-Za-z0-9_-]{16})(\+c)?$/.exec(global.localStorage.getItem('short-' + ident) || '');
      if (m) { if (!code) code = m[1]; if (m[2]) compact = true; }
    } catch (_) {}
    return {code: code, compact: compact};
  }
  function shortCode(ident) { return shortInfo(ident).code; }
  var lockerShort = {
    // remember: the creator's own Locker (also kept in browser storage when available).
    set: function (ident, info, remember) {
      if (!IDENT.test(ident || '')) return;
      var k = known[ident] || {code: '', compact: false};
      if (info && CODE.test(info.code || '')) k.code = info.code;
      if (info && info.compact === true) k.compact = true;
      known[ident] = k;
      if (remember && k.code) try { global.localStorage.setItem('short-' + ident, k.code + (k.compact ? '+c' : '')); } catch (_) {}
    },
    get: shortInfo,
    forget: function (ident) { delete known[ident]; }
  };
  // A secret (a key or passphrase) is hidden until Show is pressed, against shoulder
  // surfing and screen recording; Copy works without showing it.
  // Show or hide as an eye icon: its word becomes its accessible name (still toggled by
  // the code that updates the button's last child).
  function iconOnly(btn) { var t = btn.lastChild; if (t && t.nodeType === 3) { var sp = el('span', 'sr-only', t.textContent); btn.replaceChild(sp, t); } btn.title = btn.lastChild.textContent; return btn; }
  function secretRow(label, value, status) {
    var id = 'share-' + Math.random().toString(36).slice(2);
    var row = el('div', 'share-link');
    var lab = el('label', 'field-label', label); lab.htmlFor = id;
    var field = el('input', 'field'); field.id = id; field.type = 'password'; field.readOnly = true; field.value = value;
    field.setAttribute('autocomplete', 'off'); field.spellcheck = false;
    var show = button(T('spShow'), 'eye', function () {
      var on = field.type === 'password'; field.type = on ? 'text' : 'password';
      show.setAttribute('aria-pressed', String(on)); show.lastChild.textContent = on ? T('spHide') : T('spShow');
    }, 'ghost small');
    show.setAttribute('aria-pressed', 'false'); show.setAttribute('aria-controls', id); iconOnly(show);
    row.append(lab, el('div', 'share-link-row share-secret-row'));
    row.lastChild.append(field, show, button(T('copy'), 'copy', function () { copyText(value, status, T('copied')); }, 'primary small'));
    if (global.lockerOnConceal) global.lockerOnConceal(field, function () { if (field.type === 'text') show.click(); });
    return row;
  }
  // full: the namespace and the link secret. With a short link (made when the Locker was
  // locked): the compact link, which is the link secret alone (the server maps a value derived
  // from it to the Locker), and a keyless link /s/CODE whose key travels separately. Without
  // one, the keyless link names the Locker instead (#@ID). Full links are always on the
  // current origin. Short links use the server's short-link domain when it has one and this is
  // the public https site: that domain only redirects "/" to this site, and the browser keeps
  // the fragment, which no server ever sees. On the .onion site every link stays on the onion.
  var HOST = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
  function shortOrigin() {
    var origin = global.location.origin, s = O() && O().settings ? O().settings() : null;
    var d = s && s.short_links && s.short_links.domain, m = /^https:\/\/([^/:]+)$/.exec(origin);
    if (typeof d !== 'string' || !HOST.test(d) || /\.onion$/.test(d) || !m || /\.onion$/i.test(m[1])) return origin;
    return 'https://' + d;
  }
  function links(ident, seed) {
    var origin = global.location.origin, part = seed.slice(seed.indexOf('.') + 1);
    var info = shortInfo(ident), full = origin + '/#' + seed, code = info.code, short0 = shortOrigin();
    // Only a compact link the server confirmed for this Locker (or that just opened it).
    var short = info.compact ? short0 + '/#' + part : '';
    return {full: full, short: short, best: short || full, keyless: code ? short0 + '/s/' + code : origin + '/#@' + ident, key: part};
  }
  function copyText(text, status, done) {
    function fallback() {
      var t = el('textarea'); t.value = text; t.setAttribute('readonly', ''); t.className = 'sr-only';
      doc.body.appendChild(t); t.select();
      var ok = false; try { ok = doc.execCommand('copy'); } catch (_) {}
      t.remove(); status.textContent = ok ? done : T('shSelect');
    }
    if (global.navigator.clipboard && global.navigator.clipboard.writeText) {
      global.navigator.clipboard.writeText(text).then(function () { status.textContent = done; }, fallback);
    } else fallback();
  }
  // A link that carries its key shows the key as dots until Show is pressed, so people
  // nearby can't read it; the address stays visible, and Copy always copies the real link.
  // Links with no secret in them (keyless or passphrase-only links) are shown as they are.
  function linkRow(label, value, status) {
    var id = 'share-' + Math.random().toString(36).slice(2);
    var row = el('div', 'share-link');
    var lab = el('label', 'field-label', label); lab.htmlFor = id;
    var field = el('input', 'field'); field.id = id; field.type = 'text'; field.readOnly = true;
    var m = /#((?:n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.)?\+?[A-Za-z0-9_-]{43})$/.exec(value), masked = m ? value.slice(0, m.index + 1) + '\u2022'.repeat(10) : null;
    field.value = masked || value;
    field.dataset.link = value;   // the full link, for Copy and for tests; never announced
    field.addEventListener('focus', function () { field.select(); });
    row.append(lab, el('div', 'share-link-row' + (masked ? ' share-secret-row' : '')));
    row.lastChild.append(field);
    if (masked) {
      var show = button(T('spShow'), 'eye', function () {
        var on = field.value === masked; field.value = on ? value : masked;
        show.setAttribute('aria-pressed', String(on)); show.lastChild.textContent = on ? T('spHide') : T('spShow');
        var use = show.querySelector('use'); if (use) use.setAttribute('href', './img/icons.svg#i-' + (on ? 'eye-off' : 'eye'));
      }, 'ghost small');
      show.setAttribute('aria-pressed', 'false'); show.setAttribute('aria-controls', id); iconOnly(show);
      row.lastChild.append(show);
      if (global.lockerOnConceal) global.lockerOnConceal(field, function () { if (field.value !== masked) show.click(); });
    }
    row.lastChild.append(button(T('copy'), 'copy', function () { copyText(value, status, T('copied')); if (window.lockerSound) window.lockerSound.play('confirm'); }, 'primary small'));
    return row;
  }
  function svgToPng(svg, px) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(new Blob([svg.replace(/^<svg /, '<svg width="' + px + '" height="' + px + '" ')], {type: 'image/svg+xml'}));
      var img = new Image();
      img.onload = function () {
        var c = el('canvas'); c.width = c.height = px;
        var g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, px, px);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? resolve(b) : reject(Error('no image')); }, 'image/png');
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(Error('no image')); };
      img.src = url;
    });
  }
  // hidden: the QR code holds the whole link, key included, so it stays behind
  // "Show QR code" unless asked (contact cards show theirs: it's made to be shared).
  function qrBlock(link, status, hidden, caption) {
    var box = el('div', 'share-qr');
    var markup;
    try { markup = global.lockerQRCodeSVG(link); } catch (_) { box.append(el('p', 'muted', T('shQrNone'))); return box; }
    var holder = el('div', 'share-qr-code'); holder.innerHTML = markup;   // generated locally from a fixed template
    if (global.lockerQRVerify) global.lockerQRVerify(markup, link, function () { markup = global.lockerQRCodeSVG(link, {logo: false}); holder.innerHTML = markup; });
    var actions = el('div', 'share-qr-actions');
    actions.append(button(T('copyQr'), 'copy', function () {
      if (!global.ClipboardItem || !global.navigator.clipboard || !global.navigator.clipboard.write) { status.textContent = T('shQrUse'); return; }
      // Safari needs the promise passed straight into ClipboardItem.
      global.navigator.clipboard.write([new global.ClipboardItem({'image/png': svgToPng(markup, 720)})])
        .then(function () { status.textContent = T('shQrCopied'); }, function () { status.textContent = T('shQrUse'); });
    }), button(T('saveQr'), 'download', function () {
      svgToPng(markup, 1024).then(function (png) {
        var a = el('a'); a.href = URL.createObjectURL(png); a.download = 'privacysafe-locker-qr.png';
        doc.body.appendChild(a); a.click(); a.remove();
        global.setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
        status.textContent = T('shQrSaved');
      }, function () { status.textContent = T('shImgFail'); });
    }));
    box.append(holder, actions);
    // What this code holds, said plainly (it depends on the link: see show()).
    if (caption) box.append(el('p', 'muted small share-qr-caption', caption));
    if (hidden) {
      // Shown blurred where it belongs: one tap on it, or the eye button, brings it into
      // focus; Copy QR and Save QR work either way.
      box.classList.add('is-blurred');
      holder.id = 'share-qr-' + Math.random().toString(36).slice(2);
      var tap = el('button', 'share-qr-tap'); tap.type = 'button';
      tap.append(icon('eye'), el('span', '', T('qsShowQr')));
      var eye = button(T('qsShowQr'), 'eye', function () { setShown(box.classList.contains('is-blurred')); }, 'ghost small share-qr-eye');
      eye.setAttribute('aria-controls', holder.id);
      function setShown(on) {
        box.classList.toggle('is-blurred', !on); tap.hidden = on;
        eye.setAttribute('aria-pressed', String(on)); eye.lastChild.textContent = on ? T('qrHide') : T('qsShowQr');
        var use = eye.querySelector('use'); if (use) use.setAttribute('href', './img/icons.svg#i-' + (on ? 'eye-off' : 'eye'));
        var img = holder.querySelector('svg'); if (img) img.setAttribute('aria-hidden', String(!on));   // only the image, never the button
      }
      tap.addEventListener('click', function () { setShown(true); eye.focus(); });
      holder.append(tap); actions.prepend(eye); setShown(false);
      if (global.lockerOnConceal) global.lockerOnConceal(box, function () { setShown(false); });
    }
    return box;
  }
  function limits(meta) {
    var bits = [];
    if (meta && meta.expires && O()) bits.push(['clock', O().expiresText ? O().expiresText(meta.expires) : T('shExpires', {x: O().formatWhen(meta.expires)})]);
    if (meta && meta.viewsLeft !== null && meta.viewsLeft !== undefined)
      bits.push(['eye', meta.viewsLeft === 0 ? T('shLast') : meta.viewsLeft === 1 ? T('shOneMore') : T('shNMore', {n: String(meta.viewsLeft)})]);
    if (!bits.length) return null;
    var ul = el('ul', 'share-limits');
    bits.forEach(function (b) { var li = el('li'); li.append(icon(b[0]), doc.createTextNode(b[1])); ul.append(li); });
    return ul;
  }

  function show(area, ident, owner, meta, opts) {
    opts = opts || {};
    if (!area || !IDENT.test(ident)) return;
    var seed = global.lockerApp && global.lockerApp.currentSeed ? global.lockerApp.currentSeed : global.location.hash.slice(1);
    if (!SEED.test(seed)) return;
    var l = links(ident, seed);
    area.textContent = '';
    var section = el('section', 'locker-share card');
    var h = el('h2', '', owner ? T('exReadyShare') : T('shareTitle'));
    h.id = 'share-title'; section.setAttribute('aria-labelledby', 'share-title');
    var status = el('p', 'locker-share-status'); status.setAttribute('role', 'status');
    var body = el('div', 'share-body');
    // Optional native share sheet only after an explicit user gesture. There
    // are no built-in third-party share links or network calls. Copy and local
    // QR remain available without any application integration.
    var shareText = (opts.contact ? T('shMyCard') : T('shOpenMy')) + ' ' + l.best;
    var main = el('div', 'share-main');
    if (global.navigator.share) {
      main.append(button(T('sendIt'), 'share', function () {
        // Deliberately hand the link to the device ONLY when the user asks.
        // The destination is chosen and controlled by the user, not Locker.
        global.navigator.share({text: shareText}).catch(function () {});
      }, 'primary share-primary'));
    }
    // Without a share sheet, the Copy button beside the link is the main action. There
    // are deliberately no Email or Text buttons: the link is the key, and those would
    // send it through mail and phone providers in the clear. The share sheet lets the
    // person choose an end-to-end encrypted app instead.
    var left = el('div', 'share-links');
    // The compact short link is the one link to share (the secret stays in its fragment); the
    // full link is an alternative, under "More ways to share" for the sender.
    if (l.short) left.append(linkRow(T('shortLink'), l.short, status));
    var mainRow = linkRow(l.short ? T('fullLink') : T('link'), l.full, status);
    if (l.short && owner) mainRow.classList.add('share-full');
    // A contact card's share panel has no "More ways to share": its full link waits behind More.
    if (l.short && owner && opts.contact) {
      var moreLinks = el('details', 'share-more-links'); var ms = el('summary', 'btn ghost small', T('more'));
      moreLinks.append(ms, mainRow); left.append(moreLinks);
    } else left.append(mainRow);
    // A lone link needs no visible "Link" label (screen readers still hear it); with a short
    // link too, "Short link" and "Full link" tell them apart, so those stay.
    if (!l.short) { var ml = mainRow.querySelector('.field-label'); if (ml) ml.classList.add('sr-only'); }
    // What the link alone does depends on how the Locker is protected: say exactly that.
    var keyless = /^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.~/.test(seed), withPass = /^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.\+/.test(seed);
    left.append(el('p', 'muted small share-warning', keyless ? T('ppOnlyLinkNote') : withPass ? T('anyonePass') : T('anyone')));
    // A keyless link still fetches the encrypted contents: with limited opens, that can use one.
    if (keyless && meta && meta.viewsLeft !== null && meta.viewsLeft !== undefined) left.append(el('p', 'muted small', T('shKeylessOpens')));
    var lim = limits(meta); if (lim) left.append(lim);
    // The QR code is one option among several, so it waits behind a single button
    // (progressive disclosure; mobile UI guidelines). Still blurred until tapped once
    // open, because it holds the key. Contact cards are made to be shared: theirs is open.
    var qrMore = el('details', 'share-qr-more'); qrMore.open = !!opts.contact;
    var qrSum = el('summary', 'btn ghost small'); qrSum.append(icon('qr'), el('span', '', T('qrBtn')));
    qrMore.append(qrSum, qrBlock(l.best, status, !opts.contact, opts.contact ? T('qrContact') : keyless ? T('qrKeyless') : withPass ? T('qrPassAlso') : T('qrAnyone')));
    body.append(left, qrMore);
    // Hide or reveal (when this server offers it): open the tool with the link ready to hide in a
    // photo. The link is handed over in memory only (never in the address bar or storage) and
    // cleared as soon as the tool takes it.
    if (owner && global.lockerStego && !opts.contact) {
      var hide = el('button', 'btn ghost small share-hide'); hide.type = 'button'; hide.append(icon('eye'), el('span', '', T('hrShortcutLink')));
      hide.addEventListener('click', function () { global.lockerStegoPrefill = {action: 'hide-photo', message: l.best}; location.hash = 'secret/hide'; });
      body.append(hide);
    }
    // Bookmark: keep this Locker at hand in this tab (memory only) to share it again.
    // Not for a Locker that has just been opened for the last time, or has already expired.
    if (global.lockerBookmarks && !(meta && (meta.viewsLeft === 0 || (meta.expires && meta.expires <= Date.now())))) {
      var bm = button(T('bmAdd'), 'bookmark', function () {
        var on = !global.lockerBookmarks.has(ident);
        if (on) global.lockerBookmarks.add({ident: ident, link: l.best, label: opts.contact ? T('bmContact') : T('bmLocker'), expires: meta && meta.expires});
        else global.lockerBookmarks.remove(ident);
        mark();
        // Say where it lives: this tab only, gone on reload, unless exported.
        status.textContent = on ? T('bmAddedNote') : '';
      }, 'ghost small share-bookmark');
      var mark = function () { var on = global.lockerBookmarks.has(ident); bm.setAttribute('aria-pressed', String(on)); bm.lastChild.textContent = on ? T('bmAdded') : T('bmAdd'); };
      mark(); body.append(bm);
    }
    section.append(h);
    if (main.childNodes.length) section.append(main);
    section.append(body);
    // The passphrase gets its own card, never joined to the link: the share sheet and the
    // QR code carry the link only, so the two can travel separately.
    if (owner && opts.passphrase) {
      var pass = el('div', 'share-pass');
      pass.append(el('h3', '', T('ppLabel')), secretRow(T('ppLabel'), opts.passphrase, status), el('p', 'muted small', T('ppSendSeparately')));
      var lab = pass.querySelector('.field-label'); if (lab) lab.classList.add('sr-only');
      section.append(pass);
    }
    // Send the key separately (as privacysafe.link did): a link that only names the Locker,
    // and the key on its own, for two different apps or channels. Intercepting one of them
    // isn't enough. Not for passphrase-only Lockers, whose links hold no key anyway.
    if (owner && /^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.\+?[A-Za-z0-9_-]{43}$/.test(seed)) {
      var split = el('details', 'share-split');
      var splitSum = el('summary', 'btn ghost small'); splitSum.append(icon('key'), el('span', '', T('spSeparately')));
      split.append(splitSum, el('p', 'muted small', T('spSeparatelySub')),
        linkRow(T('spLinkNoKey'), l.keyless, status), secretRow(T('spKey'), l.key, status));
      section.append(split);
    }
    section.append(status);
    if (owner) area.appendChild(section);
    else {
      // Recipients see their file (or card) first; sharing it on is one tap away.
      var more = el('details', 'share-details'); more.append(el('summary', 'btn ghost small', T('shareOrQr')), section);
      area.appendChild(more);
    }
  }
  global.lockerShare = {show: show, links: links};
  global.lockerShort = lockerShort;
})(window);
