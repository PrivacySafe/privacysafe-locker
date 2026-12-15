/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Encrypted exports, made and opened entirely on this device (bookmarks, contact cards).
 * Nothing is uploaded or sent anywhere; no server, ours included, ever sees the file or its
 * passphrase. The file is a passphrase-only Locker in the usual PLK3 format (AES-256-GCM, the
 * key stretched from the passphrase with scrypt and this file's own random salt), so no new
 * cryptography is involved. Its first line names the format and holds the public locator and
 * salt; it holds no key. A passphrase can be guessed offline, so eight generated words (about
 * 88 bits) are the default and anything typed must be at least 20 characters.
 */
(function (global) {
  'use strict';
  var doc = global.document, MAGIC = 'PrivacySafe-Locker-encrypted-export-1';
  var SEED = /^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.~[A-Za-z0-9_-]{44}$/, MIN = 20, WORDS = 8;
  function T(k, v) { return global.lockerI18n ? global.lockerI18n.t(k, v) : k; }
  function el(tag, cls, text) { var n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function icon(name) {
    var s = doc.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    var u = doc.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', './img/icons.svg#i-' + name); s.appendChild(u); return s;
  }
  function btn(cls, label, ico) { var b = el('button', cls); b.type = 'button'; if (ico) b.appendChild(icon(ico)); b.appendChild(el('span', '', label)); return b; }
  function words() {
    var S = global.lockerSecrets, W = global.psafeWordlist, out = [];
    if (!S || !W) return '';
    for (var i = 0; i < WORDS; i++) out.push(W.words[S.randomInt(2048)]);
    return out.join(' ');
  }
  function strong(p) { var n = String(p || '').normalize('NFKC').replace(/\s+/g, ' ').trim(); return n.length >= MIN; }
  function promised(d) { return new Promise(function (ok, no) { d.done(ok).fail(function (e) { no(e || Error('crypto')); }); }); }

  // Blob -> encrypted .locker Blob.
  function encrypt(blob, name, passphrase) {
    if (!strong(passphrase)) return Promise.reject(Error('weak'));
    return promised(global.crypt.encryptLocal(blob, name, passphrase)).then(function (r) {
      if (!r || !SEED.test(r.seed || '') || !(r.encrypted instanceof Blob)) throw Error('crypto');
      // The same envelope as an uploaded Locker ("PSF" and a zero byte, then PLK3).
      return new Blob([MAGIC + '\n' + r.seed + '\n', new Uint8Array([80, 83, 70, 0]), r.encrypted], {type: 'application/octet-stream'});
    });
  }
  // Is this one of our encrypted exports? Reads only its first line.
  function header(file) {
    if (!(file instanceof Blob) || file.size < 120 || file.size > 120 * 1024 * 1024) return Promise.resolve(null);
    return file.slice(0, 160).text().then(function (t) {
      var lines = t.split('\n');
      if (lines[0] !== MAGIC || !SEED.test(lines[1] || '')) return null;
      return {seed: lines[1], start: MAGIC.length + 1 + lines[1].length + 1};
    }, function () { return null; });
  }
  // Encrypted .locker -> {blob, name}; rejects Error('wrong') for a wrong passphrase.
  function decrypt(file, passphrase) {
    return header(file).then(function (h) {
      if (!h) throw Error('format');
      return promised(global.crypt.decrypt(file.slice(h.start), h.seed, passphrase)).then(function (r) {
        if (!r || !(r.decrypted instanceof Blob)) throw Error('crypto');
        return {blob: r.decrypted, name: String(r.header && r.header.name || 'export'), type: String(r.header && r.header.mime || '')};
      }, function (e) { throw Error(/PASSPHRASE/.test(String(e && e.message || e)) ? 'wrong' : 'crypto'); });
    });
  }

  // A small dialog in the app's own style; resolves with what `body` produces, or null if canceled.
  function dialog(title, lead, body) {
    return new Promise(function (resolve) {
      var last = doc.activeElement, overlay = el('div', 'confirm-overlay vault-overlay'), card = el('div', 'confirm-card vault-card');
      card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true');
      var id = 'vault-' + Math.random().toString(36).slice(2), h = el('h2', '', title); h.id = id + '-t'; card.setAttribute('aria-labelledby', h.id);
      var p = el('p', 'muted small', lead); p.id = id + '-d'; card.setAttribute('aria-describedby', p.id);
      card.append(h, p); overlay.append(card);
      var behind = [].filter.call(doc.body.children, function (n) { return n.tagName !== 'SCRIPT'; });
      behind.forEach(function (n) { n.setAttribute('inert', ''); });
      doc.body.appendChild(overlay);
      function close(v) { overlay.remove(); behind.forEach(function (n) { n.removeAttribute('inert'); }); if (last && last.focus && doc.contains(last)) last.focus(); resolve(v); }
      card.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); close(null); } });
      body(card, close, id);
    });
  }
  function passField(card, id, value) {
    var lab = el('label', 'field-label', T('ppLabel')); lab.htmlFor = id + '-p';
    var input = el('input', 'field'); input.id = id + '-p'; input.type = 'password'; input.autocomplete = 'off'; input.spellcheck = false; input.maxLength = 512;
    input.setAttribute('autocapitalize', 'off'); input.setAttribute('autocorrect', 'off'); input.setAttribute('writingsuggestions', 'false'); input.value = value || '';
    var show = btn('btn ghost small', T('spShow'), 'eye'); show.setAttribute('aria-pressed', 'false'); show.setAttribute('aria-controls', input.id);
    show.addEventListener('click', function () { var on = input.type === 'password'; input.type = on ? 'text' : 'password'; show.setAttribute('aria-pressed', String(on)); show.lastChild.textContent = on ? T('spHide') : T('spShow'); });
    var row = el('div', 'pass-row'); row.append(input, show);
    card.append(lab, row);
    // Hidden again whenever the screen is concealed (switching away, locking, screen sharing).
    if (global.lockerOnConceal) global.lockerOnConceal(input, function () { input.type = 'password'; show.setAttribute('aria-pressed', 'false'); show.lastChild.textContent = T('spShow'); });
    return input;
  }
  // Ask for a new passphrase (eight generated words, or the person's own) and encrypt.
  function exportEncrypted(blob, name) {
    return dialog(T('vxTitle'), T('vxLead'), function (card, close, id) {
      var input = passField(card, id, words());
      var again = btn('btn ghost small', T('ppNewWords'), 'key'), copyB = btn('btn ghost small', T('copy'), 'copy');
      var tools = el('div', 'vault-tools'); tools.append(again, copyB); card.append(tools);
      var ackRow = el('label', 'checkbox vault-ack'), ack = el('input'); ack.type = 'checkbox'; ackRow.append(ack, el('span', '', T('vxSaved')));
      var said = el('p', 'muted small'); said.setAttribute('role', 'status');
      var go = btn('btn primary', T('vxGo'), 'lock'), cancel = btn('btn ghost', T('cancel'));
      var row = el('div', 'sheet-buttons'); row.append(go, cancel); card.append(ackRow, said, row);
      again.addEventListener('click', function () { input.value = words(); ack.checked = false; said.textContent = ''; });
      copyB.addEventListener('click', function () { if (global.navigator.clipboard) global.navigator.clipboard.writeText(input.value).then(function () { said.textContent = T('copied'); }, function () {}); });
      input.addEventListener('input', function () { ack.checked = false; });
      cancel.addEventListener('click', function () { input.value = ''; close(null); });
      go.addEventListener('click', function () {
        if (!strong(input.value)) { said.textContent = T('vxWeak'); input.focus(); return; }
        if (!ack.checked) { said.textContent = T('vxSaveFirst'); ack.focus(); return; }
        go.disabled = true; said.textContent = T('exWorking');
        var pass = input.value;
        encrypt(blob, name, pass).then(function (out) { pass = null; input.value = ''; close(out); }, function () { pass = null; go.disabled = false; said.textContent = T('exFailed'); });
      });
      input.focus();
    });
  }
  // Ask for the passphrase of an encrypted file and open it here; resolves {blob, name} or null.
  function importEncrypted(file) {
    return dialog(T('vxOpenTitle'), T('vxOpenLead'), function (card, close, id) {
      var input = passField(card, id, '');
      var said = el('p', 'muted small'); said.setAttribute('role', 'status');
      var go = btn('btn primary', T('ppUnlock'), 'key'), cancel = btn('btn ghost', T('cancel'));
      var row = el('div', 'sheet-buttons'); row.append(go, cancel); card.append(said, row);
      cancel.addEventListener('click', function () { input.value = ''; close(null); });
      function tryIt() {
        if (!input.value.trim()) { input.focus(); return; }
        go.disabled = true; said.textContent = T('ppChecking');
        decrypt(file, input.value).then(function (r) { input.value = ''; close(r); }, function (e) {
          go.disabled = false; said.textContent = e && e.message === 'wrong' ? T('ppWrong') : T('imFailedAny'); input.select();
        });
      }
      go.addEventListener('click', tryIt);
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); tryIt(); } });
      input.focus();
    });
  }
  function save(blob, name) {
    var a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; a.rel = 'noopener';
    doc.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
  }
  global.lockerVault = {MAGIC: MAGIC, MIN: MIN, encrypt: encrypt, decrypt: decrypt, header: header, exportEncrypted: exportEncrypted, importEncrypted: importEncrypted, save: save, strong: strong};
})(window);
