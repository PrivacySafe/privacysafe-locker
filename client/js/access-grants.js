/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Access with Words or Emojis (servers in "grants" mode): no accounts, emails or
 * passwords. Open access with a non-secret reference plus four Words or Emojis chosen
 * from 32; or redeem an invitation from the shop. Account changes go through support.
 * The server checks the whole choice at the end and never says which part was wrong.
 * Remembering the reference on this device is opt-in.
 */
(function () {
  function formatRef(v) {
    // Access references: PSF-XXXX-XXXX-XXXX. Accepts the code however it was copied (with or
    // without PSF-, any case, spaces or dashes) and fixes 0, 1 and 8, which
    // references never contain, to O, I and B.
    var t = String(v || '');
  // Every leading prefix goes, including a pasted PSF- after the one already in the field.
  while (/^\s*PSF[\s-]/i.test(t)) t = t.replace(/^\s*PSF[\s-]*/i, '');
  var s = t.toUpperCase().replace(/[^A-Z0-9]/g, '');
    while (/^PSF/.test(s) && s.length > 12) s = s.slice(3);
    s = s.replace(/0/g, 'O').replace(/1/g, 'I').replace(/8/g, 'B').replace(/[^A-Z2-7]/g, '').slice(0, 12);
    return 'PSF-' + (s.match(/.{1,4}/g) || []).join('-');
  }
  function refField(input) {
    // PSF- is filled in and stays; what's typed or pasted is formatted as it goes.
    if (!input.value) input.value = 'PSF-';
    input.addEventListener('input', function () { var f = formatRef(input.value); if (f !== input.value) { input.value = f; try { input.setSelectionRange(f.length, f.length); } catch (_) {} } });
    input.addEventListener('keydown', function (e) { if (e.key === 'Backspace' && input.value === 'PSF-') e.preventDefault(); });
  }
  'use strict';
  function T(k, v) { return window.lockerI18n ? window.lockerI18n.t(k, v) : k; }
  var EMOJI_NAMES = {"🐶": "dog", "🐱": "cat", "🐘": "elephant", "🐰": "rabbit", "🐧": "penguin", "🐢": "turtle", "🐙": "octopus", "🦋": "butterfly", "🦊": "fox", "🐔": "chicken", "🐸": "frog", "🐬": "dolphin", "🦀": "crab", "🐼": "panda", "🐞": "ladybug", "🐵": "monkey", "🦖": "dinosaur", "🐝": "bee", "🐍": "snake", "🍎": "apple", "🍌": "banana", "🍓": "strawberry", "🍉": "watermelon", "🍕": "pizza", "🎂": "cake", "🍦": "ice cream", "🍿": "popcorn", "🥕": "carrot", "🌽": "corn", "🍇": "grapes", "🍍": "pineapple", "🍒": "cherries", "🍔": "hamburger", "🥚": "egg", "🌻": "sunflower", "🌳": "tree", "🍄": "mushroom", "🌈": "rainbow", "🌞": "sun", "🌙": "moon", "☘️": "three-leaf clover", "🚀": "rocket", "🚲": "bicycle", "🚗": "car", "🚂": "train", "🚁": "helicopter", "🔑": "key", "🔒": "lock", "🔨": "hammer", "🎸": "guitar", "🏀": "basketball", "💡": "light bulb", "🤖": "robot", "👻": "ghost", "💻": "laptop", "📱": "smartphone", "👑": "crown", "🎲": "dice", "🎩": "top hat", "💎": "diamond", "🧩": "puzzle piece", "📷": "camera", "🎧": "headphones", "🔋": "battery"};
  function describeEmoji(value){return EMOJI_NAMES[value] || value;}
  var REF_KEY = 'locker-grant-ref';
  // "Remember my access code" keeps only the access code (it can't open access alone) and
  // only after it has opened access; never the Access Words or Emojis. Anything stored that
  // isn't a valid code is ignored and cleared.
  var REF_OK = /^PSF-[A-Z2-7]{4}-[A-Z2-7]{4}-[A-Z2-7]{4}$/;
  function canStore() { try { localStorage.setItem('locker-probe', '1'); localStorage.removeItem('locker-probe'); return true; } catch (_) { return false; } }
  function stored() { try { var v = localStorage.getItem(REF_KEY) || ''; if (v && !REF_OK.test(v)) { localStorage.removeItem(REF_KEY); return ''; } return v; } catch (_) { return ''; } }
  function remember(v) { try { if (v && REF_OK.test(v)) localStorage.setItem(REF_KEY, v); else localStorage.removeItem(REF_KEY); } catch (_) {} }
  var pendingRef = null;   // the code being opened, remembered once access opens

  function entry(h) {
    var el = h.el;
    function field(id, labelKey, attrs) {
      var lab = el('label', 'field-label', T(labelKey)); lab.htmlFor = id;
      var input = el(attrs && attrs.textarea ? 'textarea' : 'input', 'field'); input.id = id;
      Object.keys(attrs || {}).forEach(function (k) { if (k !== 'textarea') input.setAttribute(k, attrs[k]); });
      return [lab, input];
    }
    function btn(cls, key, onClick) { var b = el('button', cls, T(key)); b.type = 'button'; if (onClick) b.addEventListener('click', onClick); return b; }
    function failText(r) { return r && r.status === 429 ? T('agPaused') : T('agNoMatch'); }
    function post(route, data, session) {
      var headers = {'Content-Type': 'application/json'}; if (session) headers['X-Locker-Access'] = session;
      return fetch('/api/access/' + route, {method: 'POST', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', headers: headers, body: JSON.stringify(data)})
        .then(function (r) { return r.json().then(function (b) { return {status: r.status, ok: r.ok, body: b}; }, function () { return {status: r.status, ok: false, body: {}}; }); });
    }

    // ---------- open access ----------
    function start() {
      h.clear(); h.heading(T('agTitle')).focus(); h.note(T('agIntro'));
      var form = el('form', 'access-form'), f = field('locker-grant-ref', 'agRef', {autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: '40', inputmode: 'text'});
      f[1].value = stored() ? formatRef(stored()) : 'PSF-'; refField(f[1]);
      var keep = el('input'); keep.type = 'checkbox'; keep.id = 'locker-grant-keep'; keep.checked = !!stored();
      keep.addEventListener('change', function () { if (!keep.checked) remember(''); });
      var keepLab = el('label', 'lock-check'); keepLab.htmlFor = keep.id; keepLab.append(keep, el('span', '', T('agRemember')));
      var go = el('button', 'btn primary block', T('agContinue')); go.type = 'submit';
      var said = h.status();
      if (!canStore()) keepLab.hidden = true;   // this browser can't remember anything (some private modes)
      form.append(f[0], f[1], keepLab, go); h.card.insertBefore(form, said);
      // New visitors: the way to buy access (the Plans page, then the shop).
      var buy = el('a', 'btn ghost block access-buy', T('agSeePlans')); buy.href = '/about/#plans'; buy.hidden = !window.lockerPlansOffered;
      document.addEventListener('locker:plans', function () { buy.hidden = false; });
      // Access changes other than self-service revocation (tiers, replacement, billing) go through support;
      // the app never changes an account.
      h.card.append(buy, btn('btn link small', 'agHaveInvite', invite), btn('btn link small', 'rcUse', recoverForm), btn('btn link small', 'rvLink', revokeForm));
      if (window.lockerHelpLink) h.card.appendChild(el('p', 'small', '')).appendChild(window.lockerHelpLink('access.html'));
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var ref = formatRef(f[1].value);
        if (!/^PSF-[A-Z2-7]{4}-[A-Z2-7]{4}-[A-Z2-7]{4}$/.test(ref)) { said.textContent = T('agNoMatch'); f[1].focus(); return; }
        pendingRef = {ref: ref, keep: keep.checked}; go.disabled = true;
        post('challenge', {reference: ref}).then(function (r) { go.disabled = false; if (!r.ok) { said.textContent = T('agTryLater'); return; } grid(r.body); }, function () { go.disabled = false; said.textContent = T('agTryLater'); });
      });
      f[1].focus();
    }
    // 32 candidates per check; choose four in each, then the whole choice is checked.
    function grid(ch) {
      h.clear(); h.heading(T('agTitle')).focus();
      var picks = ch.checks.map(function () { return []; }), sets = [], go = el('button', 'btn primary block', T('agContinue')); go.type = 'button'; go.disabled = true;
      ch.checks.forEach(function (c, i) {
        var fs = el('fieldset', 'grant-check'), lg = el('legend', '', T(c.kind === 'words' ? 'agChooseWords' : 'agChooseEmojis')), count = el('p', 'muted small', T('agChosen', {n: '0'}));
        count.setAttribute('aria-live', 'polite');
        var g = el('div', 'grant-grid grant-' + c.kind);
        c.items.forEach(function (item) {
          var b = el('button', 'grant-item', item); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
          b.setAttribute('lang','en');
          if(c.kind==='emojis')b.setAttribute('aria-label',describeEmoji(item));
          b.addEventListener('click', function () {
            var at = picks[i].indexOf(item);
            if (at >= 0) picks[i].splice(at, 1); else if (picks[i].length < 4) picks[i].push(item); else return;
            b.setAttribute('aria-pressed', String(at < 0));
            count.textContent = T('agChosen', {n: String(picks[i].length)});
            go.disabled = !picks.every(function (p) { return p.length === 4; });
          });
          g.appendChild(b);
        });
        fs.append(lg, g, count); h.card.appendChild(fs); sets.push(fs);
      });
      var said = h.status();
      h.card.insertBefore(go, said);
      h.card.appendChild(btn('btn link small', 'agBack', start));
      go.addEventListener('click', function () {
        go.disabled = true;
        post('answer', {cid: ch.cid, picks: picks}).then(function (r) {
          if (r.ok && r.body.token) { if (pendingRef) remember(pendingRef.keep ? pendingRef.ref : ''); pendingRef = null; afterSignIn(r.body.token); return; }
          said.textContent = failText(r);
          // Each challenge takes one answer: quietly fetch a fresh one for another try. The
          // choices on screen stay valid (each check's set is fixed), so nothing else changes.
          var again = pendingRef && pendingRef.ref;
          if (!again) { go.disabled = false; return; }
          post('challenge', {reference: again}).then(function (n) { if (n.ok && n.body && n.body.cid) ch.cid = n.body.cid; go.disabled = false; }, function () { go.disabled = false; });
        }, function () { said.textContent = T('agTryLater'); go.disabled = false; });
      });
    }

    // ---------- invitation ----------
    function takeInvite() {   // a setup link's invitation, used once, never left in the address bar
      var c = window.lockerApp && window.lockerApp.pendingInvite;
      if (!c) { var m = /^#invite=([A-Za-z0-9_-]{43}|[A-Za-z2-7-]{20,40})$/.exec(location.hash); if (m) { c = m[1]; try { history.replaceState(null, '', location.pathname + location.search); } catch (_) {} } }
      if (window.lockerApp) window.lockerApp.pendingInvite = null;
      return c || null;
    }
    function invite(prefill) {
      h.clear(); h.heading(T('agInvite')).focus(); h.note(T('agInviteHelp'));
      var form = el('form', 'access-form'), f = field('locker-grant-invite', 'agInvite', {textarea: true, rows: '4', autocomplete: 'off', spellcheck: 'false', maxlength: '4096'});
      if (typeof prefill === 'string') f[1].value = prefill;
      var go = el('button', 'btn primary block', T('agContinue')); go.type = 'submit';
      var said = h.status();
      form.append(f[0], f[1], go); h.card.insertBefore(form, said); h.card.appendChild(btn('btn link small', 'agBack', start));
      form.addEventListener('submit', function (e) {
        e.preventDefault(); go.disabled = true;
        post('redeem', {voucher: String(f[1].value || '').trim()}).then(function (r) {
          go.disabled = false; if (!r.ok) { said.textContent = r.status === 429 ? T('agTryLater') : T('agInviteBad'); return; }
          choose(r.body.setup);
        }, function () { go.disabled = false; said.textContent = T('agTryLater'); });
      });
      f[1].focus();
    }
    function radios(name, legendKey, options, value) {
      var fs = el('fieldset', 'lock-pass-mode'), lg = el('legend', 'field-label', T(legendKey)); fs.appendChild(lg);
      options.forEach(function (o) {
        var lab = el('label', 'lock-radio'), r = el('input'); r.type = 'radio'; r.name = name; r.value = o; r.id = name + '-' + o; r.checked = o === value; lab.htmlFor = r.id;
        lab.append(r, el('span', '', T(o === 'none' ? 'agNone' : o === 'words' ? 'agWords' : 'agEmojis'))); fs.appendChild(lab);
      });
      return fs;
    }
    function choose(setupToken, recoverToken) {
      h.clear(); h.heading(T(recoverToken ? 'rcNewChoicesTitle' : 'agInvite')).focus(); if (recoverToken) h.note(T('rcRecovered'));
      var p = radios('grant-primary', 'agPrimary', ['words', 'emojis'], 'emojis'), s2 = radios('grant-second', 'agSecond', ['none', 'words', 'emojis'], 'none');
      var go = el('button', 'btn primary block', T('agCreate')); go.type = 'button';
      var said = h.status(); h.card.insertBefore(p, said); h.card.insertBefore(s2, said); h.card.insertBefore(go, said);
      go.addEventListener('click', function () {
        var pv = h.card.querySelector('input[name=grant-primary]:checked').value, sv = h.card.querySelector('input[name=grant-second]:checked').value;
        go.disabled = true;
        var req = recoverToken ? post('rekey', {recover: recoverToken, primary: pv, secondary: sv}) : post('setup', {setup: setupToken, primary: pv, secondary: sv});
        req.then(function (r) {
          if (!r.ok) { go.disabled = false; said.textContent = T(r.status >= 500 ? 'agTryLater' : recoverToken ? 'rcNoMatch' : 'agInviteBad'); return; }
          saved(r.body, !!recoverToken, setupToken);
        }, function () { go.disabled = false; said.textContent = T('agTryLater'); });
      });
    }
    // ---------- account recovery phrase (recovery.js) ----------
    // 24 words, made on this device and shown only here, once. Only a one-way verifier is sent.
    function needRecovery(cb) {
      var steps = [['js/wordlist-psafe-en-v1.js', function () { return window.psafeWordlist; }], ['js/secrets.js', function () { return window.lockerSecrets; }], ['js/recovery.js', function () { return window.lockerRecovery; }]];
      (function next(i) { if (i >= steps.length) return cb(); if (!lockerApp.load.load(steps[i][0], steps[i][1], function () { next(i + 1); })) next(i + 1); })(0);
    }
    function afterSignIn(session) { h.token(session); h.done(); }
    // Optional, and only right after setup (with the capability setup issued): never from a session.
    function recoveryCreate(enroll, finish) {
      if (!enroll) return finish();
      needRecovery(function () {
        window.lockerRecovery.newPhrase().then(function (p) { showPhrase(p, enroll, finish); });
      });
    }
    function showPhrase(p, enroll, finish) {
      h.clear(); h.heading(T('rcTitle')).focus(); h.note(T('rcIntro')); h.note(T('rcWrite'));
      var list = el('ol', 'rc-words'); list.hidden = true; list.setAttribute('aria-label', T('rcPhraseLabel'));
      p.words.forEach(function (w) { list.appendChild(el('li', '', w)); });
      var show = btn('btn ghost block rc-show', 'spShow', function () { list.hidden = !list.hidden; show.textContent = T(list.hidden ? 'spShow' : 'spHide'); show.setAttribute('aria-expanded', String(!list.hidden)); });
      show.setAttribute('aria-expanded', 'false');
      if (window.lockerOnConceal) window.lockerOnConceal(list, function () { if (!list.hidden) show.click(); });
      var ok = el('input'); ok.type = 'checkbox'; ok.id = 'locker-rc-written';
      var lab = el('label', 'lock-check rc-written'); lab.htmlFor = ok.id; lab.append(ok, el('span', '', T('rcWritten')));
      var go = btn('btn primary block', 'rcContinue', function () { confirmPhrase(p, enroll, finish); }); go.disabled = true;
      ok.addEventListener('change', function () { go.disabled = !ok.checked; });
      var skip = btn('btn link small', 'rcSkip', function () { p.words = null; p.entropy = null; finish(); });
      h.card.append(show, list, lab, go, el('p', 'muted small rc-skip-note', T('rcSkipNote')), skip);
    }
    function confirmPhrase(p, enroll, finish) {
      h.clear(); h.heading(T('rcConfirmTitle')).focus(); h.note(T('rcConfirmHelp'));
      // Four different positions, chosen without bias (rejection sampling over random bytes).
      var pos = [], b = new Uint8Array(1);
      while (pos.length < 4) { crypto.getRandomValues(b); if (b[0] < 240 && pos.indexOf(b[0] % 24) < 0) pos.push(b[0] % 24); }
      pos.sort(function (a, b) { return a - b; });
      var form = el('form', 'access-form rc-confirm'), inputs = pos.map(function (n) {
        var f = field('locker-rc-' + n, 'rcWord', {autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off', 'data-private': ''});
        f[0].textContent = T('rcWord').replace('{n}', String(n + 1)); form.append(f[0], f[1]); return f[1];
      });
      var go = el('button', 'btn primary block', T('rcConfirm')); go.type = 'submit'; form.appendChild(go);
      var said = h.status(); h.card.insertBefore(form, said);
      h.card.appendChild(btn('btn link small', 'rcBack', function () { showPhrase(p, enroll, finish); }));
      inputs[0].focus();
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var right = pos.every(function (n, k) { return window.lockerRecovery.normalize(inputs[k].value)[0] === p.words[n]; });
        if (!right) { said.textContent = T('rcMismatch'); return; }
        go.disabled = true;
        window.lockerRecovery.verifierFromEntropy(p.entropy).then(function (v) { return post('recovery', {enroll: enroll, verifier: v}); }).then(function (r) {
          if (!r.ok && r.status !== 409) { go.disabled = false; said.textContent = T('agTryLater'); return; }
          p.words = null; p.entropy = null;   // nothing of the phrase stays in this page
          h.clear(); h.heading(T('rcSavedTitle')).focus(); h.note(T('rcSaved'));
          h.card.appendChild(btn('btn primary block', 'rcDone', finish));
        }, function () { go.disabled = false; said.textContent = T('agTryLater'); });
      });
    }
    // ---------- self-service revocation: explained, confirmed, then confirmed by the server ----------
    function revokeForm() {
      h.clear(); h.heading(T('rvTitle')).focus(); h.note(T('rvIntro')); h.note(T('rvBillingNote'));
      var form = el('form', 'access-form'), lab = el('label', 'field-label', T('rvCodeLabel')), inp = el('input', 'field rc-input');
      inp.id = 'locker-rv-code'; lab.htmlFor = inp.id; inp.setAttribute('autocomplete', 'off'); inp.setAttribute('spellcheck', 'false'); inp.setAttribute('autocapitalize', 'characters'); inp.setAttribute('data-private', '');
      var go = el('button', 'btn primary block', T('agContinue')); go.type = 'submit';
      var said = h.status(); form.append(lab, inp, go); h.card.insertBefore(form, said);
      h.card.appendChild(btn('btn link small', 'agBack', start)); inp.focus();
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        needRecovery(function () {
          window.lockerRecovery.revocationVerifier(inp.value).then(function (v) {
            if (!v) { said.textContent = T('rvInvalid'); return; }   // checked here: nothing sent
            inp.value = ''; revokeConfirm(v);
          });
        });
      });
    }
    function revokeConfirm(v) {
      h.clear(); h.heading(T('rvConfirmTitle')).focus();
      var list = el('ul', 'rv-consequences'); T('rvConfirmItems').split('\n').forEach(function (x) { list.appendChild(el('li', '', x)); });
      h.card.appendChild(list); h.note(T('rvBillingNote'));
      var said = h.status(), go = btn('btn primary block rv-do', 'rvDo', function () {
        go.disabled = true;
        post('revoke', {verifier: v}).then(function (r) {
          if (r.ok && r.body && r.body.revoked) { remember(''); h.token(''); revokeDone(r.body.complete === false); return; }   // only once access is disabled
          go.disabled = false; said.textContent = r.status === 429 ? T('agPaused') : T(r.status === 403 ? 'rvNoMatch' : 'agTryLater');
        }, function () { go.disabled = false; said.textContent = T('agTryLater'); });
      });
      h.card.append(go, btn('btn ghost block', 'rvGoBack', revokeForm));
    }
    function revokeDone(pending) {
      h.clear(); h.heading(T('rvDoneTitle')).focus(); h.note(T('rvDoneBody'));
      if (pending) h.note(T('rvPending'));   // disabled now; deleting its records finishes automatically
      h.note(T('rvBillingNote'));
      var to = window.lockerSupportEmail;
      if (to) { var line = h.note(T('rvSupportLine')), mail = el('a', '', to); mail.href = 'mailto:' + to; if (line) line.append(' ', mail); }
      if (to) {   // plain email links: generic subjects, nothing identifying, nothing sent until chosen
        var mk = function (key, subject) { var a = el('a', 'btn ghost block', T(key)); a.href = 'mailto:' + to + '?subject=' + encodeURIComponent(subject); return a; };
        h.card.append(mk('rvReplace', 'PrivacySafe Locker - Replacement access'), mk('rvBilling', 'PrivacySafe Locker - Cancel billing'));
      }
      h.card.appendChild(btn('btn primary block', 'rcDone', start));
    }
    function recoverForm() {
      h.clear(); h.heading(T('rcEnterTitle')).focus(); h.note(T('rcEnterHelp'));
      var form = el('form', 'access-form'), lab = el('label', 'field-label', T('rcPhraseLabel')), ta = el('textarea', 'field rc-input');
      ta.id = 'locker-rc-phrase'; lab.htmlFor = ta.id; ta.rows = 5; ta.setAttribute('autocomplete', 'off'); ta.setAttribute('spellcheck', 'false'); ta.setAttribute('autocapitalize', 'off'); ta.setAttribute('autocorrect', 'off'); ta.setAttribute('data-private', '');
      var go = el('button', 'btn primary block', T('agContinue')); go.type = 'submit';
      var said = h.status(); form.append(lab, ta, go); h.card.insertBefore(form, said);
      h.card.appendChild(btn('btn link small', 'agBack', start)); ta.focus();
      form.addEventListener('submit', function (e) {
        e.preventDefault(); go.disabled = true;
        needRecovery(function () {
          window.lockerRecovery.verifier(ta.value).then(function (v) {
            if (!v) { go.disabled = false; said.textContent = T('rcInvalid'); return; }   // checked here: nothing sent
            post('recover', {verifier: v}).then(function (r) {
              go.disabled = false;
              if (!r.ok) { said.textContent = r.status === 429 ? T('agPaused') : r.status >= 500 ? T('agTryLater') : T('rcNoMatch'); return; }   // a server error is never "no match"
              ta.value = ''; choose(null, r.body.recover);
            }, function () { go.disabled = false; said.textContent = T('agTryLater'); });
          });
        });
      });
    }

    // Shown once: hidden until Show (people nearby), with Copy.
    function secretBlock(labelText, value, mono, emojis) {
      var box = el('div', 'grant-secret'), lab = el('p', 'field-label', labelText), val = el(mono ? 'code' : 'p', 'grant-secret-value', value);
      if(emojis){val.textContent="";emojis.forEach(function(e,index){var item=el("span","",e);item.setAttribute("role","img");item.setAttribute("aria-label",describeEmoji(e));item.setAttribute("lang","en");val.appendChild(item);if(index<emojis.length-1)val.appendChild(document.createTextNode("  "));});} else if(mono)val.setAttribute("lang","en");
      val.hidden = true;
      var show = el('button', 'btn ghost small', T('spShow')); show.type = 'button'; show.setAttribute('aria-pressed', 'false');
      show.addEventListener('click', function () { val.hidden = !val.hidden; show.setAttribute('aria-pressed', String(!val.hidden)); show.textContent = val.hidden ? T('spShow') : T('spHide'); });
      var copy = el('button', 'btn ghost small', T('copy')); copy.type = 'button';
      copy.addEventListener('click', function () { if (navigator.clipboard) navigator.clipboard.writeText(value).then(function () { copy.textContent = T('copied'); setTimeout(function () { copy.textContent = T('copy'); }, 1500); }, function () {}); });
      var row = el('div', 'pass-row'); row.append(show, copy);
      box.append(lab, row, val);
      if (window.lockerOnConceal) window.lockerOnConceal(val, function () { if (!val.hidden) show.click(); });
      return box;
    }
    function saved(res, recovered, setupToken) {
      h.clear(); h.heading(T('agSaveTitle')).focus(); h.note(T('agSaveHelp')); h.note(T('acNotFiles'));
      var refBox = el('div', 'grant-secret'); refBox.append(el('p', 'field-label', T('agRef')), el('code', 'grant-ref', res.reference));
      h.card.appendChild(refBox);
      res.checks.forEach(function (c) { h.card.appendChild(secretBlock(T(c.kind === 'words' ? 'agWords' : 'agEmojis'), c.items.join(c.kind === 'words' ? ' ' : '  '), c.kind === 'words', c.kind === 'emojis' ? c.items : null)); });
      // Account changes are never made in the app: one sentence, with the support address when known.
      var help = h.note(T('acctSupport'));
      if (window.lockerSupportEmail && help) { var m = el('a', '', window.lockerSupportEmail); m.href = 'mailto:' + window.lockerSupportEmail; help.append(' ', m); }
      var done = el('button', 'btn primary block', T('agSaved')); done.type = 'button';
      // First setup: the revocation code is made here and enrolled before anything else can happen. It is
      // mandatory: "I've saved these" (which acknowledges it with the other secrets) stays disabled until the
      // server has it; a failure offers a retry, never a way past it (AUD-055).
      if (!recovered && res.enroll) {
        done.disabled = true;
        var slot = el('div', 'rv-slot'), code = null; h.card.insertBefore(slot, help);
        var enrollRevocation = function () {
          needRecovery(function () {
            code = code || window.lockerRecovery.newRevocationCode();   // the same code on a retry, so a lost answer is harmless
            window.lockerRecovery.revocationVerifier(code).then(function (v) { return post('revocation', {enroll: res.enroll, verifier: v}); }).then(function (r) {
              if (r.ok || r.status === 409) { slot.textContent = ''; slot.append(secretBlock(T('rvCodeLabel'), code, true), el('p', 'muted small', T('rvSaveHelp'))); done.disabled = false; return; }
              failed();
            }, failed);
          });
        };
        var failed = function () {   // setup cannot finish without it: retry, or start again from the invitation
          slot.textContent = ''; slot.appendChild(el('p', 'field-error', T('svSetupFail')));
          var again = el('button', 'btn ghost small', T('recTryAgain')); again.type = 'button';
          again.addEventListener('click', function () { again.disabled = true; enrollRevocation(); });
          slot.appendChild(again);
        };
        enrollRevocation();
      }
      // Then the optional recovery phrase, while the setup is still pending; confirming comes last and ends
      // every setup and enrollment capability for good. If the answer to confirming is lost, the person signs
      // in with their new Access Words or Emojis; nothing is ever re-delivered.
      done.addEventListener('click', function () {
        if (recovered) { h.token(res.token); h.done(); return; }
        done.disabled = true;
        recoveryCreate(res.enroll, function () { confirmSetup(setupToken); });
      });
      h.card.appendChild(done);
    }

    function confirmSetup(setupToken) {
      post('confirm', {setup: setupToken}).then(function (r) {
        if (r.ok && r.body && r.body.token) { h.token(r.body.token); h.done(); return; }
        confirmFailed(setupToken, r.status >= 400 && r.status < 500 ? 'svSetupFail' : 'agTryLater');
      }, function () { confirmFailed(setupToken, 'agTryLater'); });
    }
    function confirmFailed(setupToken, key) {
      h.clear(); h.heading(T('agSaveTitle')).focus(); var said = h.status(); said.textContent = T(key);
      h.card.appendChild(btn('btn primary block', 'recTryAgain', function () { confirmSetup(setupToken); }));
    }
    var linked = takeInvite(); if (linked) invite(linked); else start();
  }
  window.lockerGrantsUI = {entry: entry};
}());
