/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * "Hide or reveal" (experimental), shown among the private tools only when the server enables it,
 * and loaded only when opened. Everything happens on this device: the worker (stego-worker.js) is
 * started on first use and terminated when the person leaves the tool. Revealed content is shown as
 * inert text: links are never made clickable and nothing is opened automatically.
 */
(function (global) {
  'use strict';
  var T = function (k, v) { var s = global.lockerI18n ? global.lockerI18n.t(k) : k; if (v) Object.keys(v).forEach(function (n) { s = s.split('{' + n + '}').join(v[n]); }); return s; };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  var worker = null, seq = 0, pending = {};
  function call(msg, transfer) {
    if (!worker) {
      worker = new Worker('js/stego-worker.js');
      worker.onmessage = function (e) { var p = pending[e.data.id]; if (!p) return; delete pending[e.data.id]; if (e.data.error) p.reject(Error(e.data.error)); else p.resolve(e.data); };
      worker.onerror = function () { var w = worker; worker = null; try { w.terminate(); } catch (_) {} Object.keys(pending).forEach(function (k) { pending[k].reject(Error('stop')); delete pending[k]; }); };   // a fresh worker next time
    }
    return new Promise(function (resolve, reject) { var id = ++seq; pending[id] = {resolve: resolve, reject: reject}; worker.postMessage(Object.assign({id: id}, msg), transfer || []); });
  }
  var liveURL = null;
  function setURL(u) { if (liveURL) { try { URL.revokeObjectURL(liveURL); } catch (_) {} } liveURL = u; return u; }
  function stop() { setURL(null); if (worker) { worker.terminate(); worker = null; } Object.keys(pending).forEach(function (k) { pending[k].reject(Error('stop')); delete pending[k]; }); }
  global.addEventListener('hashchange', stop);
  global.addEventListener('pagehide', stop);

  function b64(bytes) { var s = ''; bytes.forEach(function (b) { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(s) { s = String(s || '').trim().replace(/-/g, '+').replace(/_/g, '/'); if (!/^[A-Za-z0-9+/]{43}$/.test(s)) return null; var bin = atob(s + '='), out = new Uint8Array(32); for (var i = 0; i < 32; i++) out[i] = bin.charCodeAt(i); return out; }
  // A segmented control: real radio buttons (keyboard and screen readers unchanged), drawn as one
  // compact row; the legend is for screen readers, the segments say the rest.
  function segmented(name, legend, opts, onChange, initial) {
    var fs = el('fieldset', 'hr-seg'); fs.appendChild(el('legend', 'sr-only', legend));
    opts.forEach(function (o) {
      var lab = el('label', 'hr-seg-item'), inp = document.createElement('input'); inp.type = 'radio'; inp.name = name; inp.value = o[0]; inp.checked = o[0] === (initial || opts[0][0]);
      inp.addEventListener('change', function () { if (inp.checked) onChange(o[0]); });
      lab.append(inp, el('span', '', o[1])); fs.appendChild(lab);
    });
    return fs;
  }
  function radios(name, legend, opts, onChange) {
    var fs = el('fieldset', 'hr-choice'); fs.appendChild(el('legend', '', legend));
    opts.forEach(function (o, i) {
      var lab = el('label', 'hr-option'), inp = document.createElement('input'); inp.type = 'radio'; inp.name = name; inp.value = o[0]; inp.checked = i === 0;
      inp.addEventListener('change', function () { if (inp.checked) onChange(o[0]); });
      var txt = el('span', ''); txt.appendChild(el('strong', '', o[1])); if (o[2]) txt.appendChild(el('small', '', o[2]));
      lab.append(inp, txt); fs.appendChild(lab);
    });
    return fs;
  }
  function field(id, label, tag, attrs) {
    var w = el('div', 'hr-field'), l = el('label', 'field-label', label); l.htmlFor = id;
    var f = document.createElement(tag || 'input'); f.id = id; f.className = 'field'; Object.keys(attrs || {}).forEach(function (k) { f.setAttribute(k, attrs[k]); });
    w.append(l, f); return {wrap: w, input: f};
  }
  function copyButton(get) {
    var b = el('button', 'btn ghost small', T('copy')); b.type = 'button';
    b.addEventListener('click', function () { var v = get(); if (navigator.clipboard) navigator.clipboard.writeText(v).then(function () { b.textContent = T('copied'); setTimeout(function () { b.textContent = T('copy'); }, 1600); }); });
    return b;
  }

  // Protection: a passphrase (four generated words by default, editable) or a random 256-bit key.
  function protection(prefix, forReveal) {
    var box = el('div', 'hr-protection'), state = {mode: 'passphrase', key: null};
    var pass = field(prefix + '-pass', forReveal ? T('hrSecretLabel') : T('hrPassMode'), 'input', {autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', 'data-private': ''});
    var keyRow = el('div', 'hr-key'); keyRow.hidden = true;
    var keyOut = field(prefix + '-key', T('hrKey'), 'input', {autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', type: 'password', 'data-private': ''});
    var show = el('button', 'btn ghost small', T('spShow')); show.type = 'button'; show.setAttribute('aria-pressed', 'false');
    show.addEventListener('click', function () { var on = keyOut.input.type === 'password'; keyOut.input.type = on ? 'text' : 'password'; show.setAttribute('aria-pressed', String(on)); });
    var keyActions = el('div', 'hr-actions'); keyActions.append(show);
    if (!forReveal) {
      keyOut.input.readOnly = true; keyActions.appendChild(copyButton(function () { return keyOut.input.value; }));
      var again = el('button', 'btn ghost icon-btn hr-new-words'); again.type = 'button'; again.setAttribute('aria-label', T('hrNewWords')); again.title = T('hrNewWords');
      again.innerHTML = '<svg class="ico" aria-hidden="true" focusable="false"><use href="./img/icons.svg#i-rotate"></use></svg>';
      again.addEventListener('click', function () { pass.input.value = global.lockerSecrets ? global.lockerSecrets.passphrase(4, 'space').value : ''; });
      var rowp = el('div', 'hr-pass-row'); pass.wrap.replaceChild(rowp, pass.input); rowp.append(pass.input, again);
      pass.input.value = global.lockerSecrets ? global.lockerSecrets.passphrase(4, 'space').value : '';
    }
    keyRow.append(keyOut.wrap, keyActions);
    var about = el('p', 'small muted hr-about', forReveal ? '' : T('hrPassModeSub'));
    var choose = segmented(prefix + '-mode', T('hrProtection'), [['passphrase', T('hrPassMode')], ['key', T('hrKeyMode')]], function (m) {
      state.mode = m; pass.wrap.hidden = m !== 'passphrase'; keyRow.hidden = m !== 'key';
      if (!forReveal) about.textContent = m === 'key' ? T('hrKeyModeSub') : T('hrPassModeSub');
      if (m === 'key' && !forReveal && !keyOut.input.value) { state.key = crypto.getRandomValues(new Uint8Array(32)); keyOut.input.value = b64(state.key); }
    });
    var head = el('p', 'field-label hr-prot-label', T('hrProtection'));
    box.append(head, choose); if (!forReveal) box.append(about); box.append(pass.wrap, keyRow);
    return {el: box, get: function () {
      if (state.mode === 'key') { var k = forReveal ? unb64(keyOut.input.value) : state.key; if (!k) throw Error(T('hrNothing')); return {mode: 'key', secret: k}; }
      return {mode: 'passphrase', secret: pass.input.value};
    }};
  }
  function status() { var s = el('p', 'hr-status'); s.setAttribute('role', 'status'); s.setAttribute('aria-live', 'polite'); return s; }
  function friendly(err) { var m = String(err && err.message || ''); return m === 'stop' ? '' : m === 'Too large for this carrier' || /too large/i.test(m) && !/image/i.test(m) ? T('hrTooLarge') : m === 'No hidden message found' ? T('hrNothing') : m || T('hrNothing'); }

  function hidePhoto(panel) {
    var file = field('hr-photo', T('hrPhoto'), 'input', {type: 'file', accept: 'image/png,image/jpeg'});
    var msg = field('hr-message', T('hrMessage'), 'textarea', {rows: '4', maxlength: '16000', spellcheck: 'false', 'data-private': ''});
    var prot = protection('hr-hp'), go = el('button', 'btn primary', T('hrHideBtn')); go.type = 'button';
    var said = status(), result = el('div', 'hr-result'); result.hidden = true;
    go.addEventListener('click', function () {
      var f = file.input.files && file.input.files[0]; if (!f) { said.textContent = T('hrPhoto'); file.input.focus(); return; }
      var p; try { p = prot.get(); } catch (e) { said.textContent = friendly(e); return; }
      if (tooLong(msg.input.value, 16337, said)) return;
      go.disabled = true; said.classList.remove('sr-only'); said.textContent = T('hrWorking'); result.hidden = true; result.textContent = '';
      call(Object.assign({action: 'hide-photo', file: f, type: 'text', content: msg.input.value}, p)).then(function (r) {
        var blob = new Blob([r.png], {type: 'image/png'}), url = setURL(URL.createObjectURL(blob));   // the previous result's link is released
        var save = el('a', 'btn primary', T('hrSave')); save.href = url; save.download = (f.name.replace(/\.[^.]+$/, '') || 'photo') + '.png';
        save.addEventListener('click', function () { setTimeout(function () { if (liveURL === url) setURL(null); }, 4000); });
        result.append(el('p', 'hr-ok', T('hrVerified')), save, el('p', 'small muted', T('hrPhotoWarn')));
        // Announced through the status line, shown once (in the result) for sighted readers.
        result.hidden = false; said.textContent = T('hrVerified'); said.classList.add('sr-only'); go.disabled = false; save.focus();
      }, function (e) { said.textContent = friendly(e); go.disabled = false; });
    });
    panel.append(file.wrap, msg.wrap, prot.el, go, said, result);
  }
  function hideText(panel) {
    var cover = field('hr-cover', T('hrCover'), 'textarea', {rows: '3', maxlength: '20000'});
    var msg = field('hr-tmessage', T('hrMessage'), 'textarea', {rows: '3', maxlength: '465', spellcheck: 'false', 'data-private': ''});
    var prot = protection('hr-ht'), go = el('button', 'btn primary', T('hrHideBtn')); go.type = 'button';
    var said = status(), result = el('div', 'hr-result'); result.hidden = true;
    go.addEventListener('click', function () {
      var p; try { p = prot.get(); } catch (e) { said.textContent = friendly(e); return; }
      if (tooLong(msg.input.value, 465, said)) return;
      go.disabled = true; said.classList.remove('sr-only'); said.textContent = T('hrWorking'); result.hidden = true; result.textContent = '';
      call(Object.assign({action: 'seal-text', type: 'text', content: msg.input.value}, p)).then(function (r) {
        var out; try { out = global.lockerStegoText.hide(cover.input.value, new Uint8Array(r.bytes)); } catch (e) { said.textContent = e.message; go.disabled = false; return; }
        var o = field('hr-text-out', T('hrTextResult'), 'textarea', {rows: '3', readonly: ''}); o.input.value = out;
        result.append(o.wrap, copyButton(function () { return out; }), el('p', 'small muted', T('hrTextWarn', {n: String(r.bytes.length * 4)})));
        result.hidden = false; said.textContent = T('hrVerified'); said.classList.add('sr-only'); go.disabled = false;
      }, function (e) { said.textContent = friendly(e); go.disabled = false; });
    });
    panel.append(cover.wrap, msg.wrap, prot.el, go, said, result);
  }
  function reveal(panel) {
    var where = 'photo', file = field('hr-rphoto', T('hrPhoto'), 'input', {type: 'file', accept: 'image/png'});
    var text = field('hr-rtext', T('hrTextResult'), 'textarea', {rows: '3'}); text.wrap.hidden = true;
    var pick = segmented('hr-where', T('hrCarrier'), [['photo', T('hrInPhoto')], ['text', T('hrInText')]], function (w) { where = w; file.wrap.hidden = w !== 'photo'; text.wrap.hidden = w !== 'text'; }); pick.classList.add('hr-seg-sub');
    var prot = protection('hr-rv', true), go = el('button', 'btn primary', T('hrRevealBtn')); go.type = 'button';
    var said = status(), result = el('div', 'hr-result'); result.hidden = true;
    go.addEventListener('click', function () {
      var p; try { p = prot.get(); } catch (e) { said.textContent = friendly(e); return; }
      var msg;
      if (where === 'photo') { var f = file.input.files && file.input.files[0]; if (!f) { said.textContent = T('hrPhoto'); return; } msg = {action: 'reveal-photo', file: f}; }
      else { var bytes; try { bytes = global.lockerStegoText.reveal(text.input.value); } catch (e) { said.textContent = T('hrNothing'); return; } if (!bytes) { said.textContent = T('hrNothing'); return; } msg = {action: 'open-text', bytes: bytes}; }
      go.disabled = true; said.classList.remove('sr-only'); said.textContent = T('hrWorking'); result.hidden = true; result.textContent = '';
      call(Object.assign(msg, p)).then(function (r) {
        // Inert text only: never a link, never HTML, never opened.
        var o = field('hr-revealed', T('hrRevealed'), 'textarea', {rows: '4', readonly: '', 'data-private': ''}); o.input.value = r.content;
        result.append(o.wrap, copyButton(function () { return r.content; }));
        if (/^\s*https?:\/\//i.test(r.content)) result.appendChild(el('p', 'small muted', T('hrLinkNote')));
        result.hidden = false; said.textContent = T('hrRevealed'); said.classList.add('sr-only'); go.disabled = false;
      }, function (e) { said.textContent = friendly(e); go.disabled = false; });
    });
    panel.append(pick, file.wrap, text.wrap, prot.el, go, said, result);
  }
  // Inspect: invisible characters in text; format, size, metadata blocks and trailing data in a photo.
  // Capacity is in UTF-8 bytes (a photo holds up to 16,337, text 465): letters outside basic Latin
  // take 2 to 4 bytes each, so the check is on bytes, before anything is sealed.
  function tooLong(text, max, said) {
    var used = new TextEncoder().encode(String(text || '')).length;
    if (used <= max) return false;
    said.classList.remove('sr-only'); said.textContent = T('hrTooLong', {used: String(used), max: String(max)}); return true;
  }
  function photoReport(bytes) {
    var out = [], b = bytes, u32 = function (o) { return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0; };
    if (b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71) {
      var at = 8, meta = [], end = -1;
      while (at + 12 <= b.length) { var len = u32(at), t = String.fromCharCode(b[at + 4], b[at + 5], b[at + 6], b[at + 7]); if (len > b.length) break;
        if (t === 'IHDR') out.push(T('hrPhotoInfo', {w: String(u32(at + 8)), h: String(u32(at + 12)), fmt: 'PNG'}));
        if (['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME'].indexOf(t) >= 0) meta.push(t);
        at += 12 + len; if (t === 'IEND') { end = at; break; } }
      if (meta.length) out.push(T('hrMeta', {list: meta.join(', ')}));
      if (end > 0 && end < b.length) out.push(T('hrTrailing', {n: String(b.length - end)}));
    } else if (b[0] === 0xFF && b[1] === 0xD8) {
      var i = 2, metaJ = [], eoi = -1;
      while (i + 4 <= b.length && b[i] === 0xFF) { var m = b[i + 1], l = (b[i + 2] << 8) | b[i + 3];
        if (m === 0xD9) { eoi = i + 2; break; }
        if (m >= 0xC0 && m <= 0xC3) out.push(T('hrPhotoInfo', {w: String((b[i + 7] << 8) | b[i + 8]), h: String((b[i + 5] << 8) | b[i + 6]), fmt: 'JPEG'}));
        if (m === 0xE1) metaJ.push(String.fromCharCode.apply(null, b.subarray(i + 4, i + 8)) === 'Exif' ? 'EXIF' : 'XMP');
        if (m === 0xFE) metaJ.push('comment'); if (m === 0xE2) metaJ.push('ICC');
        if (m === 0xDA) { var k = b.length - 2; while (k > i && !(b[k] === 0xFF && b[k + 1] === 0xD9)) k--; eoi = k > i ? k + 2 : -1; break; }
        i += 2 + l; }
      if (metaJ.length) out.push(T('hrMeta', {list: metaJ.filter(function (x, n, a) { return a.indexOf(x) === n; }).join(', ')}));
      if (eoi > 0 && eoi < b.length) out.push(T('hrTrailing', {n: String(b.length - eoi)}));
    }
    return out;
  }
  function inspect(panel) {
    var text = field('hr-itext', T('hrInspectText'), 'textarea', {rows: '3'}), file = field('hr-iphoto', T('hrPhoto'), 'input', {type: 'file', accept: 'image/png,image/jpeg'});
    var go = el('button', 'btn primary', T('hrInspectBtn')); go.type = 'button';
    var said = status(), list = el('ul', 'hr-findings');
    go.addEventListener('click', function () {
      list.textContent = ''; var found = [];
      var r = global.lockerStegoText.inspect(text.input.value);
      var KIND = {locker: 'hrKindLocker', 'zero-width': 'hrKindZero', joiner: 'hrKindJoiner', direction: 'hrKindDirection', tag: 'hrKindTag', variation: 'hrKindVariation', filler: 'hrKindFiller'};
      r.findings.forEach(function (f) { found.push(T(KIND[f.kind]) + ': ' + f.count); });
      var f = file.input.files && file.input.files[0];
      var incomplete = !!r.skipped;
      var done = function () { found.forEach(function (x) { list.appendChild(el('li', '', x)); }); said.textContent = incomplete ? T('hrInspectIncomplete') : found.length ? T('hrInspectFound') : T('hrInspectNone'); };
      if (f && f.size <= 20 * 1024 * 1024 && /^image\/(png|jpeg)$/.test(f.type || '')) f.arrayBuffer().then(function (ab) { found = found.concat(photoReport(new Uint8Array(ab))); done(); }, function () { incomplete = true; done(); });
      else { if (f) incomplete = true; done(); }   // too large or unsupported: not checked, so not "nothing found"
    });
    panel.append(text.wrap, file.wrap, go, said, list);
  }

  function render(container) {
    container.textContent = '';
    var beta = el('p', 'hr-beta', T('hrBetaNote'));   // the title above carries the Beta badge
    container.appendChild(beta);   // beta: said before anything else on the screen
    container.appendChild(el('p', 'lead hr-lead', T('hrLead')));
    var panel = el('div', 'hr-panel'), hideIn = 'photo', mode = 'hide';
    var sub = segmented('hr-hide-in', T('hrCarrier'), [['photo', T('hrInPhoto')], ['text', T('hrInText')]], function (w) { hideIn = w; stop(); show('hide-' + w); });
    sub.classList.add('hr-seg-sub');
    var actions = segmented('hr-mode', T('hrTitle'), [['hide', T('hrHideBtn')], ['reveal', T('hrRevealBtn')], ['inspect', T('hrInspectBtn')]], function (m) {
      mode = m; sub.hidden = m !== 'hide'; stop(); show(m === 'hide' ? 'hide-' + hideIn : m);
    });
    actions.classList.add('hr-seg-main');
    function show(a) { panel.textContent = ''; ({'hide-photo': hidePhoto, 'hide-text': hideText, reveal: reveal, inspect: inspect})[a](panel); }
    container.append(actions, sub, panel, el('p', 'small muted hr-note', T('hrNotUndetectable')));
    // A shortcut (for example from the Done screen) may hand over a message to hide, once.
    var pre = global.lockerStegoPrefill; global.lockerStegoPrefill = null;
    var action = pre && pre.action === 'hide-text' ? 'hide-text' : 'hide-photo';
    if (action === 'hide-text') { hideIn = 'text'; var r = container.querySelector('input[name="hr-hide-in"][value="text"]'); if (r) r.checked = true; }
    show(action);
    if (pre) {
      var msg = document.getElementById(action === 'hide-text' ? 'hr-tmessage' : 'hr-message');
      if (msg && typeof pre.message === 'string') msg.value = pre.message;   // never cut: a message too long for the carrier is reported, not shortened
      var fileIn = document.getElementById('hr-photo');
      if (fileIn && pre.file instanceof Blob && typeof DataTransfer === 'function') {
        // The photo is handed over in memory: placed into the file field as if chosen.
        var name = pre.file.name || 'photo.png', dt = new DataTransfer();
        dt.items.add(pre.file instanceof File ? pre.file : new File([pre.file], name, {type: pre.file.type || 'image/png'}));
        fileIn.files = dt.files;
      }
      // Focus is left to the router, which moves it to the new screen's heading (Locker's pattern for
      // keyboard and screen-reader users after any navigation).
    }
  }
  global.lockerStegoUI = {render: render, stop: stop, _photoReport: photoReport};
})(window);
