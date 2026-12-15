/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * The "Lock it" step, shown after a file, memo or secret is chosen and before it is
 * encrypted: when it expires, how many times it can be opened, and whether to make a
 * short link. Only the relevant controls show; the defaults need no changes.
 *
 * Time zones are handled only in this browser. The server never learns your zone:
 * it receives the expiry as a number of seconds from now. Your choice of zone is kept
 * in this browser's local storage (not a cookie) so it's remembered next time.
 */
(function () {
  'use strict';
  var settings = null;
  function T(k, v) { return window.lockerI18n ? window.lockerI18n.t(k, v) : k; }

  var DAY = 86400;
  // The choices offered are the ones the plan allows: up to its longest retention, which is
  // always offered itself, and its default always included (plans.js gives the plan's limits).
  var PRESETS = [[3600, 1, 'hour'], [6 * 3600, 6, 'hour'], [DAY, 1, 'day'], [3 * DAY, 3, 'day'], [7 * DAY, 7, 'day'], [14 * DAY, 14, 'day'], [21 * DAY, 21, 'day'], [30 * DAY, 30, 'day']];
  function preset(sec) { return sec % 86400 === 0 ? [sec, sec / 86400, 'day'] : sec % 3600 === 0 ? [sec, sec / 3600, 'hour'] : [sec, Math.round(sec / 60), 'minute']; }
  function presetLabel(p) { return window.lockerI18n ? window.lockerI18n.amount(p[1], p[2]) : p[1] + ' ' + p[2] + (p[1] === 1 ? '' : 's'); }

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in (attrs || {})) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'class') e.className = attrs[k];
      else if (attrs[k] !== null && attrs[k] !== undefined) e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function icon(name) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    var u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    u.setAttribute('href', './img/icons.svg#i-' + name); s.appendChild(u);
    return s;
  }
  function store(key, value) { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch (_) { return null; } }
  function zones() {
    try { if (Intl.supportedValuesOf) return Intl.supportedValuesOf('timeZone'); } catch (_) {}
    return ['UTC', 'America/Los_Angeles', 'America/New_York', 'Europe/London', 'Europe/Berlin', 'Europe/Moscow', 'Asia/Dubai',
      'Asia/Kolkata', 'Asia/Shanghai', 'Asia/Hong_Kong', 'Asia/Tokyo', 'Australia/Sydney'];
  }
  function chosenZone() { return store('locker-timezone') || (settings && settings.timezone) || 'UTC'; }
  // A zone in a list: its city (how people find it) and its name in the reader's language,
  // e.g. "New York · Eastern Time". Falls back to the city alone.
  function zoneLabel(z) {
    var city = z.split('/').pop().replace(/_/g, ' ');
    try {
      var part = new Intl.DateTimeFormat(window.lockerI18n ? window.lockerI18n.lang() : undefined, {timeZone: z, timeZoneName: 'longGeneric'})
        .formatToParts(new Date()).filter(function (p) { return p.type === 'timeZoneName'; })[0];
      return part && part.value && part.value.indexOf(city) < 0 ? city + ' · ' + part.value : (z === 'UTC' ? 'UTC' : city);
    } catch (_) { return z.replace(/_/g, ' '); }
  }
  // A short date and time in the reader's language: "Dec. 16 at 8:20 a.m." in English (AP style),
  // the locale's own short form elsewhere. The year shows only when it isn't this year, and a
  // short zone name only when the zone isn't this device's, so narrow screens stay tidy.
  var AP_MONTHS = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
  function deviceZone() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (_) { return ''; } }
  function formatWhen(ms, zone) {
    zone = zone || chosenZone();
    var lang = window.lockerI18n ? window.lockerI18n.lang() : 'en', d = new Date(ms), other = zone !== deviceZone();
    try {
      var nowY = new Intl.DateTimeFormat('en-US', {timeZone: zone, year: 'numeric'}).format(new Date());
      var opts = {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: zone};
      var parts = {}; new Intl.DateTimeFormat('en-US', {timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'}).formatToParts(d).forEach(function (p) { parts[p.type] = p.value; });
      if (parts.year !== nowY) opts.year = 'numeric';
      if (other) opts.timeZoneName = 'short';
      if (/^en/.test(lang)) {
        var h = +parts.hour, m = parts.minute, ap = /p/i.test(parts.dayPeriod || '') ? 'p.m.' : 'a.m.';
        var t = h === 12 && m === '00' && ap === 'p.m.' ? 'noon' : h === 12 && m === '00' ? 'midnight' : h + (m === '00' ? '' : ':' + m) + ' ' + ap;
        return AP_MONTHS[+parts.month - 1] + ' ' + parts.day + (opts.year ? ', ' + parts.year : '') + ' at ' + t + (other ? ' ' + parts.timeZoneName : '');
      }
      return new Intl.DateTimeFormat(lang, opts).format(d);
    } catch (_) { return d.toUTCString(); }
  }
  // "Expires {x}." where x may already end with a period (a.m., p.m.).
  function expiresText(ms, zone) { return T('shExpires', {x: formatWhen(ms, zone)}).replace(/\.\.$/, '.'); }
  // Convert a wall-clock date and time in a given zone to a UTC timestamp, without
  // libraries: guess, measure the zone's offset at that instant, correct (twice for DST).
  function zonedToUtc(dateStr, timeStr, zone) {
    var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr), t = /^(\d{2}):(\d{2})$/.exec(timeStr);
    if (!p || !t) return NaN;
    var want = Date.UTC(+p[1], +p[2] - 1, +p[3], +t[1], +t[2]);
    var guess = want;
    for (var i = 0; i < 2; i++) {
      var parts = new Intl.DateTimeFormat('en-US', {timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit',
        day: '2-digit', hour: '2-digit', minute: '2-digit'}).formatToParts(new Date(guess));
      var g = {}; parts.forEach(function (x) { g[x.type] = x.value; });
      var seen = Date.UTC(+g.year, +g.month - 1, +g.day, +g.hour % 24, +g.minute);
      guess += want - seen;
    }
    return guess;
  }

  function show(view, blob, done, cancel) {
    var plan = window.lockerPlan ? window.lockerPlan.limits() : null, s = Object.assign({}, settings);
    var max = Math.min(s.max_retention_seconds, plan && plan.maxRetention || s.max_retention_seconds), def = Math.min(max, plan && plan.defaultRetention || s.retention_seconds);
    if (plan && plan.maxViews) s.max_views = Math.min(s.max_views, plan.maxViews);
    var presets = PRESETS.filter(function (p) { return p[0] <= max; });
    if (!presets.some(function (p) { return p[0] === max; })) presets.push(preset(max));
    if (!presets.some(function (p) { return p[0] === def; })) presets.push(preset(def));
    presets.sort(function (a, b) { return a[0] - b[0]; });

    // The file itself is the visible title; "Ready to lock" stays as the heading for screen readers.
    var title = el('h1', {class: 'sr-only', text: T('readyToLock')});
    var what = el('p', {class: 'lead lock-what', text: (blob.name || T('loYourFile')) + (blob.size ? ' · ' + size(blob.size) : '')});
    // Photos: a preview, and Edit to hide faces or details, crop or touch up first.
    var original = blob, photoRow = null;
    function describe() { what.textContent = (blob.name || T('loYourFile')) + (blob.size ? ' · ' + size(blob.size) : ''); }
    // A file is treated as a photo only when its declared type AND its name both say so: the
    // type comes from the sender, so a disguised program (photo.jpg.exe, or a right-to-left
    // override) is never offered photo editing or metadata removal.
    var namedImage = /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i.test(blob.name || '');
    if (namedImage && window.lockerPhotoEditor && window.lockerPhotoEditor.supported(blob.type)) {
      var thumb = el('img', {class: 'lock-thumb', alt: ''}), thumbURL = null;
      var showThumb = function () { if (thumbURL) URL.revokeObjectURL(thumbURL); thumbURL = URL.createObjectURL(blob); thumb.src = thumbURL; };
      var editBtn = el('button', {type: 'button', class: 'btn ghost small'}, [icon('edit'), el('span', {text: T('peEdit')})]);
      var editNote = el('p', {class: 'muted small lock-edit-note', 'aria-live': 'polite'});
      editBtn.addEventListener('click', function () {
        window.lockerPhotoEditor.edit(blob).then(function (out) {
          if (!out) return;
          blob = out; showThumb(); describe(); editNote.textContent = T('peSaved');
        }, function () {
          // Some browsers can't open some formats (HEIC outside Safari, for example).
          editNote.textContent = T('loEditFail');
        });
      });
      var photoActions = [editBtn];
      if (window.lockerStego) {
        var hideBtn = el('button', {type: 'button', class: 'btn ghost small hr-from-photo'}, [icon('eye'), el('span', {text: T('hrShortcutPhoto')})]);
        hideBtn.addEventListener('click', function () { window.lockerStegoPrefill = {action: 'hide-photo', file: blob}; location.hash = 'secret/hide'; });
        photoActions.push(hideBtn);
      }
      photoActions.push(editNote);
      photoRow = el('div', {class: 'lock-photo'}, [thumb, el('div', {class: 'lock-photo-actions'}, photoActions)]);
      showThumb();
    }

    // Expiry
    var expSel = el('select', {class: 'field', id: 'lock-expiry'});
    presets.forEach(function (p) { var o = el('option', {value: p[0], text: presetLabel(p)}); if (p[0] === def) o.selected = true; expSel.appendChild(o); });
    expSel.appendChild(el('option', {value: 'custom', text: T('loChoose')}));
    var dateIn = el('input', {type: 'date', class: 'field', id: 'lock-date'});
    // Only the days the server allows: today through the maximum lifetime (in local time).
    (function () {
      function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
      dateIn.min = ymd(new Date()); dateIn.max = ymd(new Date(Date.now() + max * 1000));
    }());
    var timeIn = el('input', {type: 'time', class: 'field', id: 'lock-time', value: '12:00'});
    var zoneSel = el('select', {class: 'field', id: 'lock-zone'});
    var mine = '';
    try { mine = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (_) {}
    var list = zones(), current = chosenZone();
    if (list.indexOf(current) < 0) list.unshift(current);
    list.forEach(function (z) {
      var label = zoneLabel(z) + (z === s.timezone ? ' ' + T('loServer') : '') + (z === mine ? ' ' + T('loDevice') : '');
      zoneSel.appendChild(el('option', {value: z, text: label}));
    });
    zoneSel.value = current;
    var useMine = mine && mine !== current ? el('button', {type: 'button', class: 'btn link small', text: T('loUseMine')}) : null;
    var custom = el('div', {class: 'lock-custom', hidden: ''}, [
      el('div', {class: 'lock-row'}, [
        el('div', {}, [el('label', {class: 'field-label', for: 'lock-date', text: T('loDate')}), dateIn]),
        el('div', {}, [el('label', {class: 'field-label', for: 'lock-time', text: T('loTime')}), timeIn])])
    ]);
    var whenOut = el('p', {class: 'lock-when', id: 'lock-when', 'aria-live': 'polite'});
    var zoneRow = el('div', {class: 'lock-zone'}, [el('label', {class: 'field-label', for: 'lock-zone', text: T('loZone')}), zoneSel, useMine]);
    custom.appendChild(zoneRow);   // the time zone matters only for an exact date and time

    // Views
    var viewsOn = el('input', {type: 'checkbox', id: 'lock-views-on'});
    var viewsIn = el('input', {type: 'number', class: 'field lock-number', id: 'lock-views', min: '1', max: String(s.max_views), value: '1', inputmode: 'numeric'});
    var viewsBox = el('div', {class: 'lock-sub', hidden: ''}, [el('label', {class: 'field-label', for: 'lock-views', text: T('loTimes', {n: String(s.max_views)})}), viewsIn]);

    // Short link
    // Short links are the default way to share: one link, its secret in the fragment.
    var shortOn = s.short_links ? el('input', {type: 'checkbox', id: 'lock-short', checked: ''}) : null;

    // Photos: remove location and camera details before encrypting (on by default).
    var meta = namedImage && window.lockerMetadata && window.lockerMetadata.supported(blob.type) ? el('input', {type: 'checkbox', id: 'lock-meta', checked: ''}) : null;
    // HEIC, HEIF and TIFF photos can carry a location Locker can't remove in place; say so up front.
    var heicNote = /^image\/(heic|heif|tiff|heic-sequence|heif-sequence)$/.test(blob.type) ? el('p', {class: 'lock-note muted small', text: window.lockerPhotoEditor && window.lockerPhotoEditor.supported(blob.type)
          ? T('loHeicEdit')
          : T('loHeicNo')}) : null;
    // Link + passphrase: four words or emojis supplement the link's random 256-bit key. A keyless
    // link: the passphrase alone protects the Locker against offline guessing (each guess costs a
    // 128 MiB scrypt run), so the generated default is far longer: 8 words (88 bits) or 14 emojis
    // (84 bits). Anything weaker, or typed in by hand, needs an explicit acknowledgment there.
    var STRONG = {words: 8, emoji: 14};
    function newPassphrase(kind) {
      var S = window.lockerSecrets, out = [], i, count = Number(passLength.value);
      if (!S || !window.psafeWordlist) return '';
      if (kind === 'emoji') { for (i = 0; i < count; i++) out.push(S.CODE_EMOJI[S.randomInt(S.CODE_EMOJI.length)][0]); return out.join(' '); }
      for (i = 0; i < count; i++) out.push(window.psafeWordlist.words[S.randomInt(2048)]);
      return out.join(' ');
    }
    var lastGenerated = '';
    var fromSecrets = window.lockerNextPassphrase || '';
    window.lockerNextPassphrase = '';
    var passOn = el('input', {type: 'checkbox', id: 'lock-pass'});
    var passKind = 'words';
    var passIn = el('input', {type: 'password', class: 'field lock-pass-value', id: 'lock-pass-value', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: '512', 'aria-describedby': 'lock-pass-hint'});
    var passWords = el('button', {type: 'button', class: 'btn ghost small', title: T('ppNewWords')}, [icon('key'), el('span', {text: T('ppNewWords')})]);
    var passEmoji = el('button', {type: 'button', class: 'btn ghost small', title: T('ppEmoji')}, [el('span', {text: T('ppEmoji')})]);
    var passLength = el('select', {class:'field', id:'lock-pass-length'});
    for (var count = 4; count <= 24; count++) passLength.appendChild(el('option', {value:String(count),text:String(count)}));
    var passLengthLabel = el('label', {class:'field-label', for:'lock-pass-length',text:T('pqLength')});
    var passRisk = el('input', {type:'checkbox', id:'lock-pass-risk'});
    var passRiskRow = el('label', {class:'lock-check', for:'lock-pass-risk',hidden:''}, [passRisk,el('span',{text:T('pqOnlyRisk')})]);
    var passHint = el('p', {class: 'muted small', id: 'lock-pass-hint', text: T('ppHint')});
    // How it opens: link and passphrase (default, strongest), or passphrase only (the link
    // holds no key, for links that others might see).
    var passBoth = el('input', {type: 'radio', name: 'lock-pass-mode', id: 'lock-pass-both', value: 'both', checked: ''});
    var passOnly = el('input', {type: 'radio', name: 'lock-pass-mode', id: 'lock-pass-only', value: 'only'});
    var passMode = el('fieldset', {class: 'lock-pass-mode'}, [el('legend', {class: 'field-label', text: T('ppModeLegend')}),
      el('label', {class: 'lock-radio', for: 'lock-pass-both'}, [passBoth, el('span', {}, [document.createTextNode(T('ppModeBoth')), el('small', {text: T('ppModeBothSub')})])]),
      el('label', {class: 'lock-radio', for: 'lock-pass-only'}, [passOnly, el('span', {}, [document.createTextNode(T('ppModeOnly')), el('small', {text: T('ppModeOnlySub')})])])]);
    // Hidden while on screen (people nearby), with Show and Copy beside it.
    var passShow = el('button', {type: 'button', class: 'btn ghost small', 'aria-pressed': 'false', 'aria-controls': 'lock-pass-value'}, [icon('eye'), el('span', {text: T('spShow')})]);
    var passCopy = el('button', {type: 'button', class: 'btn ghost small'}, [icon('copy'), el('span', {text: T('copy')})]);
    var passSaid = el('span', {class: 'sr-only', role: 'status'});
    passShow.addEventListener('click', function () {
      var on = passIn.type === 'password'; passIn.type = on ? 'text' : 'password';
      passShow.setAttribute('aria-pressed', String(on)); passShow.lastChild.textContent = on ? T('spHide') : T('spShow');
      var use = passShow.querySelector('use'); if (use) use.setAttribute('href', './img/icons.svg#i-' + (on ? 'eye-off' : 'eye'));
    });
    if (window.lockerOnConceal) window.lockerOnConceal(passIn, function () { if (passIn.type === 'text') passShow.click(); });
    passCopy.addEventListener('click', function () {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(passIn.value).then(function () { passSaid.textContent = T('copied'); }, function () { passSaid.textContent = ''; });
    });
    var passBox = el('div', {class: 'lock-sub lock-pass', hidden: ''}, [passMode, el('label', {class: 'field-label', for: 'lock-pass-value', text: T('ppLabel')}),
      el('div', {class: 'pass-row'}, [passIn, passShow, passCopy]), passSaid,
      el('div', {class: 'lock-pass-actions'}, [passLengthLabel, passLength, passWords, passEmoji]), passHint, passRiskRow].concat(window.lockerHelpLink ? [el('p', {class: 'small'}, [window.lockerHelpLink('sharing.html#add-a-passphrase')])] : []));
    // Switching how it opens draws a fresh passphrase of the right length, unless the
    // person typed their own.
    function strongEnough() { return passIn.value !== '' && passIn.value === lastGenerated && Number(passLength.value) >= STRONG[passKind]; }
    function riskRow() { passRiskRow.hidden = !(passOnly.checked && !strongEnough()); if (passRiskRow.hidden) passRisk.checked = false; }
    [passBoth, passOnly].forEach(function (r) { r.addEventListener('change', function () {
      // Each method gets a fitting default length; a passphrase typed by hand is kept.
      var want = passOnly.checked ? STRONG[passKind] : 4;
      if (!passIn.value || passIn.value === lastGenerated) { passLength.value = String(Math.max(want, passOnly.checked ? Number(passLength.value) : 4)); passIn.value = lastGenerated = newPassphrase(passKind); }
      passRisk.checked = false; riskRow(); summarize();
    }); });
    function regen(kind) {
      if (kind !== passKind && passOnly.checked) passLength.value = String(Math.max(STRONG[kind], Number(passLength.value) === STRONG[passKind] ? 0 : Number(passLength.value)));
      passKind = kind; passIn.value = lastGenerated = newPassphrase(kind); passRisk.checked = false; riskRow(); summarize();
    }
    passLength.addEventListener('change', function () { regen(passKind); });
    passIn.addEventListener('input', function () { passRisk.checked = false; riskRow(); });
    passWords.addEventListener('click', function () { regen('words'); });
    passEmoji.addEventListener('click', function () { regen('emoji'); });
    passOn.addEventListener('change', function () {
      passBox.hidden = !passOn.checked;
      if (passOn.checked && !passIn.value) passIn.value = lastGenerated = newPassphrase(passKind);
      // Move focus to the passphrase, scrolling only as far as needed, so the checkbox just
      // used stays in view instead of sliding under the sticky header.
      if (passOn.checked) {
        passIn.focus({preventScroll: true}); passIn.scrollIntoView({block: 'nearest'});
        // On short screens, keep the checkbox itself clear of the sticky header (WCAG 2.5.8, 2.4.11).
        var head = document.querySelector('.topbar-site');
        if (head && passOn.getBoundingClientRect().top < head.getBoundingClientRect().bottom) passOn.scrollIntoView({block: 'start'});
      }
    });
    if (fromSecrets) { passOn.checked = true; passIn.value = fromSecrets; passBox.hidden = false; passHint.textContent = T('ppFromSecrets') + ' ' + T('ppHint'); }
    var editedDone = function (opts) { return blob !== original ? done(opts, blob) : done(opts); };

    var err = el('p', {class: 'access-status bad', role: 'alert'});
    var go = el('button', {type: 'button', class: 'btn primary'}, [icon('lock'), document.createTextNode(T('lockIt'))]);
    var back = el('button', {type: 'button', class: 'btn ghost', text: T('cancel')});

    // The exact expiry is one quiet line under the menus; date and time fields appear only
    // for a custom expiry.
    var expGroup = el('fieldset', {class: 'lock-group', hidden: ''}, [el('legend', {class: 'lock-legend'}, [icon('clock'), document.createTextNode(T('loExpires'))]), custom]);
    whenOut.classList.add('lock-when');
    var card = el('div', {class: 'card lock-card', id: 'lock-options', hidden: ''}, [
      expGroup,
      el('div', {class: 'lock-group', hidden: ''}, [el('label', {class: 'lock-check', for: 'lock-views-on'}, [viewsOn, icon('eye'), el('span', {text: T('loDeleteOpened')})])]),
      el('div', {class: 'lock-group'}, [el('label', {class: 'lock-check', for: 'lock-pass'}, [passOn, icon('key'),
        el('span', {}, [document.createTextNode(T('ppAdd')), el('small', {text: T('ppAddSub')})])]), passBox]),
      shortOn ? el('div', {class: 'lock-group'}, [el('label', {class: 'lock-check', for: 'lock-short'}, [shortOn, icon('link'),
        el('span', {}, [document.createTextNode(T('loShort')), el('small', {text: location.host + '/#…'})])])]) : null,
      meta ? el('div', {class: 'lock-group'}, [el('label', {class: 'lock-check', for: 'lock-meta'}, [meta, icon('eye'),
        el('span', {}, /^(video|audio)\//.test(blob.type)
          ? [document.createTextNode(T('loMetaVideo')), el('small', {text: T('loMetaFileSub')})]
          : [document.createTextNode(T('loMetaPhoto')), el('small', {text: T('loMetaPhotoSub')})])])]) : null
    ]);
    // One line says what will happen; Change opens the options. Defaults need no changes.
    var summary = el('p', {class: 'lock-summary sr-only', id: 'lock-summary', 'aria-live': 'polite'});
    var change = el('button', {type: 'button', class: 'btn ghost icon-btn lock-more', 'aria-expanded': 'false', 'aria-controls': 'lock-options', title: T('more')}, [icon('sliders'), el('span', {class: 'sr-only', text: T('more')})]);
    var expLab = el('label', {class: 'field-label', for: 'lock-expiry', text: T('loExpiresAfter')});
    // The plan's longest retention, right where it is chosen.
    var expLimit = el('small', {class: 'lock-limit', id: 'lock-expiry-limit', text: T('puUpTo', {x: window.lockerPlan ? window.lockerPlan.span(max) : presetLabel(preset(max))})});
    expSel.setAttribute('aria-describedby', 'lock-expiry-limit');
    change.addEventListener('click', function () {
      var open = card.hidden; card.hidden = !open; change.setAttribute('aria-expanded', String(open));
      // The icon stays; open or closed is in its expanded state, and its name says which.
      var nm = open ? T('done') : T('more'); change.title = nm; change.lastChild.textContent = nm;
      if (open) expSel.focus(); else summarize();
    });
    function summarize() {
      var bits = [];
      var rel = window.lockerI18n ? window.lockerI18n.relative(Number(expSel.value)) : 'in ' + expSel.options[expSel.selectedIndex].text;
      bits.push(T('expiresIn', {x: expSel.value === 'custom' ? formatWhen(expiryMs(), zoneSel.value) : rel}));
      bits.push(viewsOn.checked ? (viewsIn.value === '1' ? T('opensOnce') : T('opensN', {n: viewsIn.value})) : T('opensAny'));
      if (shortOn) bits.push(shortOn.checked ? T('shortLink') : T('noShortLink'));
      if (meta) bits.push(meta.checked ? T('photoRemoved') : T('photoKept'));
      if (passOn.checked) bits.push(passOnly.checked ? T('ppOnlyOn') : T('ppOn'));
      summary.textContent = bits.join(' · ');
    }
    [expSel, dateIn, timeIn, zoneSel, viewsOn, viewsIn, passOn, passIn, passBoth, passOnly].concat(shortOn ? [shortOn] : []).concat(meta ? [meta] : []).forEach(function (i) { i.addEventListener('change', summarize); i.addEventListener('input', summarize); });
    var actions = el('div', {class: 'lock-actions'}, [back, go]);
    // What is left of the allowance, beside Lock it (nothing when unlimited or not counted).
    var leftNote = window.lockerPlan && plan ? window.lockerPlan.leftText(plan) : '';
    var leftEl = leftNote ? el('p', {class: 'lock-left level-' + plan.level, id: 'lock-left', role: 'status', text: leftNote}) : null;

    function expiryMs() {
      if (expSel.value !== 'custom') return Date.now() + Number(expSel.value) * 1000;
      return zonedToUtc(dateIn.value, timeIn.value, zoneSel.value);
    }
    function update() {
      custom.hidden = expSel.value !== 'custom'; expGroup.hidden = custom.hidden;
      if (expSel.value === 'custom' && card.hidden) { card.hidden = false; change.setAttribute('aria-expanded', 'true'); }
      var ms = expiryMs();
      whenOut.textContent = isFinite(ms) ? expiresText(ms, zoneSel.value) : '';
      if (isFinite(ms)) whenOut.title = new Date(ms).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';   // UTC, in the details
    }
    expSel.addEventListener('change', function () {
      if (expSel.value === 'custom' && !dateIn.value) {
        var d = new Date(Date.now() + DAY * 1000);
        dateIn.value = d.toISOString().slice(0, 10);
      }
      update();
    });
    [dateIn, timeIn].forEach(function (i) { i.addEventListener('input', update); });
    zoneSel.addEventListener('change', function () { store('locker-timezone', zoneSel.value); update(); });
    if (useMine) useMine.addEventListener('click', function () { zoneSel.value = mine; store('locker-timezone', mine); useMine.remove(); update(); });
    // View once (as in Signal): one tap for "opens once, then it's deleted". It sets the same
    // opens limit as the detailed option below and stays in step with it.
    // How many times it can be opened, right on the step (one tap, no detour through
    // Change): any number, View once, or a few common counts. Any other number (up to
    // the server's limit) is under Change, and shows here too; both stay in step.
    var quickId = 'lock-quick-views';
    var quickSel = el('select', {class: 'field lock-quick-views', id: quickId, 'aria-describedby': 'lock-one-open-top'});
    function addOpt(v, label) { var o = el('option', {value: String(v), text: label}); quickSel.appendChild(o); return o; }
    addOpt('any', T('opensUnlimited')); addOpt(1, T('loViewOnce'));
    var OPEN_PRESETS = [2, 3, 5, 10].filter(function (n) { return n <= s.max_views; });
    OPEN_PRESETS.forEach(function (n) { addOpt(n, T('opensN', {n: String(n)})); });
    addOpt('other', T('opensOther'));
    var quickLab = el('label', {class: 'field-label', for: quickId, text: T('loOpens')});
    var onceNote = el('p', {class: 'muted small', id: 'lock-one-open-top', hidden: '', text: T('loOneOpenWarn')});
    var onceRow = el('div', {class: 'lock-once'}, [quickLab, quickSel, viewsBox, onceNote]);
    function syncOnce() {
      var n = String(Number(viewsIn.value) || 1);
      if (!viewsOn.checked) quickSel.value = 'any';
      else if (!(quickSel.value === 'other' && !viewsBox.hidden)) quickSel.value = n === '1' || OPEN_PRESETS.indexOf(Number(n)) >= 0 ? n : 'other';
      viewsBox.hidden = quickSel.value !== 'other';
      onceNote.hidden = !(viewsOn.checked && n === '1');
    }
    quickSel.addEventListener('change', function () {
      var v = quickSel.value, on = v !== 'any';
      viewsOn.checked = on;
      if (on && v !== 'other') viewsIn.value = v;
      if (v === 'other' && (Number(viewsIn.value) === 1 || OPEN_PRESETS.indexOf(Number(viewsIn.value)) >= 0)) viewsIn.value = '4';
      viewsBox.hidden = v !== 'other';
      viewsOn.dispatchEvent(new Event('change')); summarize(); syncOnce();
      if (v === 'other') viewsIn.focus();
    });
    viewsIn.addEventListener('input', syncOnce); viewsIn.addEventListener('change', syncOnce); viewsOn.addEventListener('change', syncOnce);
    // One open: whoever opens the link first uses it, so say so where it's chosen.
    var oneWarn = el('p', {class: 'lock-note muted small', id: 'lock-one-open', text: T('loOneOpenWarn')});
    viewsBox.appendChild(oneWarn); viewsIn.setAttribute('aria-describedby', 'lock-one-open');
    function warnOne() { oneWarn.hidden = !(viewsOn.checked && Number(viewsIn.value) === 1); }
    viewsIn.addEventListener('input', warnOne);
    viewsOn.addEventListener('change', warnOne);   // the picker shows and hides the number field
    warnOne(); syncOnce();
    back.addEventListener('click', cancel);
    // The photo preview's address is released as soon as the step ends.
    function releaseThumb() { if (typeof thumbURL !== 'undefined' && thumbURL) { URL.revokeObjectURL(thumbURL); thumbURL = null; } }
    back.addEventListener('click', releaseThumb);
    var finish = done; done = function (o, b) { releaseThumb(); return finish(o, b); };
    go.addEventListener('click', function () {
      var ms = expiryMs(), seconds = Math.round((ms - Date.now()) / 1000);
      if (!isFinite(ms) || seconds < 60) { err.textContent = T('loErrMinute'); return; }
      if (seconds > max) { err.textContent = T('loErrMax', {n: String(Math.round(max / DAY))}); return; }
      var views = null;
      if (viewsOn.checked) {
        views = Number(viewsIn.value);
        if (!Number.isInteger(views) || views < 1 || views > s.max_views) { err.textContent = T('loErrViews', {n: String(s.max_views)}); viewsIn.focus(); return; }
      }
      var opts = {expires: seconds, views: views, short: !!(shortOn && shortOn.checked)};
      if (passOn.checked) {
        var plain = passIn.value.normalize('NFKC').toLowerCase().replace(/[\s\u200D\uFE0E\uFE0F\-_.,;:'"\u2018\u2019\u201C\u201D]+/g, '');
        var onlyMode = passOnly.checked;
        // Four distinct positions, not a claim of entropy. Generated secrets are
        // random; user-entered text may be weak. Short sole secrets require consent.
        var words = passIn.value.trim().split(/[\s-]+/).filter(Boolean);
        var generated = passIn.value === lastGenerated && lastGenerated !== '';
        var valid = generated || words.length >= 4 || Array.from(plain).length >= 12 || /^(?:\p{Extended_Pictographic}\s*){4,}$/u.test(passIn.value.trim());
        if (!valid || !plain) { err.textContent = T('ppShort'); card.hidden = false; change.setAttribute('aria-expanded', 'true'); passIn.focus(); return; }
        if (onlyMode && !strongEnough() && !passRisk.checked) { riskRow(); err.textContent = T('pqOnlyRisk'); card.hidden = false; change.setAttribute('aria-expanded','true'); passRisk.focus(); return; }
        opts.passphrase = passIn.value;
        opts.passphraseOnly = onlyMode;
      }
      // An edited photo is already a fresh file with no hidden details.
      if (blob !== original || !(meta && meta.checked)) return editedDone(opts);
      go.disabled = true;
      // If the hidden details can't be removed, nothing is sent until the person decides,
      // in a dialog naming this file: Cancel (the default, also Escape) or Send original.
      // The original is still encrypted on this device before upload.
      function cantStrip() {
        go.disabled = false;
        if (window.lockerSound) window.lockerSound.play('warning')
        if (!window.lockerConfirm) { err.textContent = T('loMetaFail'); return; }   // no dialog: nothing is sent
        window.lockerConfirm({title: T('loMetaFail'), message: blob.name || '', confirm: T('loMetaAnyway'), destructive: true}).then(function (yes) {
          if (yes) done(opts);
        });
      }
      blob.arrayBuffer().then(function (buf) {
        var r = window.lockerMetadata.strip(new Uint8Array(buf), blob.type);
        if (!r) return cantStrip();
        var clean = new Blob([r.bytes], {type: blob.type}); clean.name = blob.name;
        done(opts, clean);
      }, cantStrip);
    });

    view.html('');
    var wrap = el('div', {class: 'wrap view-lock'}, [el('div', {class: 'home-head'}, [title, what]), el('p', {class: 'muted small temp-warn', text: T('tempWarn')}), heicNote, photoRow,
      el('div', {class: 'lock-summary-row'}, [summary, el('div', {class: 'lock-summary-controls'}, [el('div', {class: 'lock-pick'}, [expLab, expSel, expLimit]), onceRow, change]), whenOut]), card, err, leftEl, actions]);
    view[0].appendChild(wrap);
    update(); summarize();
    title.setAttribute('tabindex', '-1'); title.focus();
  }
  // Sizes in the reader's language, correctly pluralized ("1 byte", "26 bytes", "1 バイト").
  function size(b) { return window.lockerI18n ? window.lockerI18n.size(b) : b + ' B'; }   // binary units, shown as KB/MB/GB


  window.lockerOptions = {
    load: function () {
      return fetch('./settings.json', {credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store'}).then(function (r) { return r.json(); }).then(function (s) { settings = s; return s; });
    },
    show: show, formatWhen: formatWhen, expiresText: expiresText, chosenZone: chosenZone, zonedToUtc: zonedToUtc, icon: icon, el: el,
    settings: function () { return settings; }
  };
  // This browser remembers delete keys (and short codes) only for Lockers that still
  // exist: once a Locker's expiry has passed, its entries are removed here, when the page
  // opens and every minute while it stays open. Entries without a stored expiry go once
  // this server's longest possible retention after their upload day has passed (the upload
  // day is part of the Locker ID; 90 days, the longest any server allows, until its settings
  // are known). This only reads this browser's own storage; it never asks the server about any Locker.
  var IDENT = /^(?:delete|short|expires)-(n1-([0-9a-f]{8})-[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22})$/, DAY = 86400000;
  function lastDay() { var m = settings && settings.max_retention_seconds; return (m ? Math.ceil(m / 86400) : 90) + 1; }
  function tidy() {
    try {
      var now = Date.now(), keys = [], seen = {};
      for (var i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
      keys.forEach(function (k) {
        var m = IDENT.exec(k); if (!m || seen[m[1]]) return; seen[m[1]] = true;
        var exp = localStorage.getItem('expires-' + m[1]), latest = (parseInt(m[2], 16) + lastDay()) * DAY;
        if ((exp !== null && !(Number(exp) >= now)) || now >= latest) forget(m[1]);
      });
      if (window.lockerApp && lockerApp.lastUpload && lockerApp.lastUpload.expires && lockerApp.lastUpload.expires < now) { forget(lockerApp.lastUpload.ident); lockerApp.lastUpload = null; }
      var mem = window.lockerApp && lockerApp.download && lockerApp.download.delkeys;
      if (mem) Object.keys(mem).forEach(function (id) { if (localStorage.getItem('delete-' + id) === null && !keep(id, now)) delete mem[id]; });
    } catch (_) {}
  }
  // Delete keys kept only in memory (storage turned off) follow the same rule.
  function keep(id, now) { var m = /^n1-([0-9a-f]{8})-/.exec(id); return !!m && now < (parseInt(m[1], 16) + lastDay()) * DAY && !(window.lockerApp && lockerApp.lastUpload && lockerApp.lastUpload.ident === id && lockerApp.lastUpload.expires && lockerApp.lastUpload.expires < now); }
  function forget(ident) {
    try { ['delete-', 'short-', 'expires-'].forEach(function (p) { localStorage.removeItem(p + ident); }); } catch (_) {}
    try { if (window.lockerApp && lockerApp.download && lockerApp.download.delkeys) delete lockerApp.download.delkeys[ident]; } catch (_) {}
    try { if (window.lockerBookmarks) window.lockerBookmarks.remove(ident); } catch (_) {}
    try { if (window.lockerShort) window.lockerShort.forget(ident); } catch (_) {}
  }
  window.lockerOptions.forget = forget;
  window.lockerOptions.tidy = tidy;
  tidy();
  setInterval(tidy, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) tidy(); });
  window.lockerOptions.load().catch(function () {});
}());
