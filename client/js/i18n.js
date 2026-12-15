/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Interface language. Chosen from this browser's languages, or picked from the menu
 * and remembered in local storage (not a cookie; never sent to the server). Elements
 * marked data-i18n="key" (text), data-i18n-ph (placeholder), data-i18n-label or data-i18n-title (tooltip)
 * (aria-label) are translated, including ones added later by the app.
 */
(function () {
  'use strict';
  var S = window.lockerStrings, codes = S.langs.map(function (l) { return l.code; });
  function pick() {
    var saved = null; try { saved = localStorage.getItem('locker-lang'); } catch (_) {}
    if (saved && codes.indexOf(saved) >= 0) return saved;
    var prefs = navigator.languages || [navigator.language || 'en'];
    for (var i = 0; i < prefs.length; i++) {
      var p = String(prefs[i]).toLowerCase();
      if (/^zh-(hk|mo|yue)|^yue/.test(p) || p === 'zh-hant') return 'zh-HK';
      if (/^zh/.test(p)) return 'zh-CN';
      var base = p.split('-')[0];
      if (codes.indexOf(base) >= 0) return base;
    }
    return 'en';
  }
  var lang = pick();
  function t(key, vars) {
    var s = (S.strings[lang] && S.strings[lang][key]) || S.strings.en[key] || key;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }
  function apply(root) {
    (root || document).querySelectorAll('[data-i18n],[data-i18n-ph],[data-i18n-label],[data-i18n-title]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      if (k) {
        // Keep any icon inside the element; replace only its text.
        var text = [].filter.call(el.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); });
        if (text.length) { text[0].textContent = t(k); text.slice(1).forEach(function (n) { n.remove(); }); }
        else if (!el.querySelector('svg')) el.textContent = t(k);
        else el.appendChild(document.createTextNode(t(k)));
      }
      if (el.getAttribute('data-i18n-ph')) el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')));
      if (el.getAttribute('data-i18n-label')) el.setAttribute('aria-label', t(el.getAttribute('data-i18n-label')));
      if (el.getAttribute('data-i18n-title')) el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
    });
    if (!root || root === document) helpLinks();
  }
  function dir() { var l = S.langs.filter(function (x) { return x.code === lang; })[0]; return l ? l.dir : 'ltr'; }
  function setLang(code) {
    lang = codes.indexOf(code) >= 0 ? code : 'en';
    try { localStorage.setItem('locker-lang', lang); } catch (_) {}
    document.documentElement.lang = lang; document.documentElement.dir = dir();
    apply(document);
    document.dispatchEvent(new CustomEvent('locker-language', {detail: lang}));
  }
  // Numbers and durations in the chosen language, e.g. "in 3 days", "3 日後".
  function relative(seconds) {
    var units = [[86400, 'day'], [3600, 'hour'], [60, 'minute']];
    for (var i = 0; i < units.length; i++) if (seconds % units[i][0] === 0) {
      try { return new Intl.RelativeTimeFormat(lang, {numeric: 'always'}).format(seconds / units[i][0], units[i][1]); } catch (_) {}
    }
    try { return new Intl.RelativeTimeFormat(lang).format(Math.round(seconds / 60), 'minute'); } catch (_) { return Math.round(seconds / 60) + ' min'; }
  }
  function amount(n, unit) {
    try { return new Intl.NumberFormat(lang, {style: 'unit', unit: unit, unitDisplay: 'long'}).format(n); } catch (_) { return n + ' ' + unit + (n === 1 ? '' : 's'); }
  }
  // Messages from the server are written in English; known ones are shown translated.
  // Unknown messages pass through unchanged.
  var SERVER = { "Access required to create Lockers.": "svSignIn", "That code isn’t open. Check it, or ask for a new one.": "nbBadCode", "Another upload is still in progress. Try again when it finishes.": "svBusy", "Please try again in a moment.": "svMoment", "Please try again later.": "agTryLater", "Please try again.": "svAgain", "Service busy; retry later": "svServiceBusy", "Locker is busy. Try again shortly.": "svServiceBusy", "Too many uploads. Try again in 24 hours.": "puRestrictedBody", "Setup couldn’t finish. Start again from the invitation.": "svSetupFail", "That invitation can’t be used. It may have expired or been used already.": "agInviteBad", "Too many attempts. Please try again later.": "svTooMany", "Too many reports right now. Please try again later.": "svReports", "Upload request limit reached; try again later": "svUploadLimit", "Uploads are paused for now. Your allowance refills over the day.": "svPaused", "File too large": "svTooLarge", "This file is larger than the largest file your access allows.": "svFileMax", "This upload is larger than your remaining allowance.": "svAllowance", "Paused for now after several tries. Try again later.": "agPaused", "That doesn’t match. Check your access code and your Access Words or Access Emojis.": "agNoMatch", "Locker not found": "svNotFound", "Unable to delete Locker": "svDeleteFail", "Invalid deletion key": "svDeleteFail", "Invalid deletion request": "svDeleteFail", "Upload failed. Please try again.": "svGeneric", "API key does not match": "svGeneric", "Cannot create upload": "svGeneric", "File not provided": "svGeneric", "File write failed": "svGeneric", "Ident is already taken": "svGeneric", "Invalid encrypted Locker format": "svGeneric", "Invalid ident": "svGeneric", "Malformed multipart upload": "svGeneric", "Invalid multipart upload": "svGeneric", "Too many fields": "svGeneric", "Too many files": "svGeneric", "Unable to reserve ident": "svGeneric", "Upload stream failed": "svGeneric", "Invalid report": "svGeneric" };
  // Static help links (footer, Settings) follow the chosen language too.
  // Each help link remembers its page (data-help) and is rebuilt from the current guides address
  // (this server's links.help, or the default), so language changes and onion links never clash.
  var DOCS = 'https://privacysafe.app/docs/locker/';
  function helpLinks() {
    var dir = lang && lang !== 'en' ? String(lang).toLowerCase() + '/' : '', base = window.lockerDocsBase || DOCS;
    document.querySelectorAll('a[data-help], a[href^="' + DOCS + '"]').forEach(function (a) {
      if (!a.hasAttribute('data-help')) a.setAttribute('data-help', a.getAttribute('href').slice(DOCS.length).replace(/^[a-z]{2}(?:-[a-z]{2})?\//, ''));
      a.setAttribute('href', base + dir + a.getAttribute('data-help'));
    });
  }
  function server(msg) { var k = SERVER[String(msg || '')]; return k ? t(k) : String(msg || ''); }
  // Sizes: calculated in binary units (1 KB = 1,024 bytes, as the server counts them), shown as
  // KB, MB, GB and TB in the reader's language; small sizes as "1 byte", "26 bytes".
  function size(bytes) {
    var b = Math.max(0, Math.round(Number(bytes) || 0)), units = [['terabyte', 1099511627776], ['gigabyte', 1073741824], ['megabyte', 1048576], ['kilobyte', 1024]];
    var u = null; for (var i = 0; i < units.length; i++) if (b >= units[i][1]) { u = units[i]; break; }
    var v = u ? b / u[1] : b, digits = u && v < 10 && Math.abs(v - Math.round(v)) > 0.05 ? 1 : 0;
    var sym = u ? {kilobyte: 'KB', megabyte: 'MB', gigabyte: 'GB', terabyte: 'TB'}[u[0]] : '';
    try {
      // KB, MB, GB, TB in every language (numbers in the reader's format, joined by a no-break
      // space); "bytes" stays translated.
      if (u) return new Intl.NumberFormat(lang, {maximumFractionDigits: digits}).format(v) + '\u00A0' + sym;
      return new Intl.NumberFormat(lang, {style: 'unit', unit: 'byte', unitDisplay: 'long'}).format(b);
    } catch (_) { return u ? v.toFixed(digits) + '\u00A0' + sym : b + ' bytes'; }
  }
  window.lockerI18n = {size: size, t: t, apply: apply, setLang: setLang, relative: relative, amount: amount, server: server, helpLinks: helpLinks, lang: function () { return lang; }, langs: S.langs};
  function ready() {
    document.documentElement.lang = lang; document.documentElement.dir = dir();
    var sel = document.getElementById('lang-select');
    if (sel) {
      S.langs.forEach(function (l) { var o = document.createElement('option'); o.value = l.code; o.textContent = l.name; o.lang = l.code; if (l.code === lang) o.selected = true; sel.appendChild(o); });
      sel.addEventListener('change', function () { setLang(sel.value); });
    }
    apply(document);
    if (typeof MutationObserver !== 'undefined') new MutationObserver(function (list) {
      list.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) { if (n.matches('[data-i18n],[data-i18n-ph],[data-i18n-label],[data-i18n-title]')) apply(n.parentNode || document); else apply(n); } }); });
    }).observe(document.body, {childList: true, subtree: true});
  }
  document.documentElement.lang = lang; document.documentElement.dir = dir();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
}());
