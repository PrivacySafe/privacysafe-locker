/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * The access overlay, on servers where creating a Locker needs access (opening a Locker
 * never does). It shows the Words or Emojis flow (access-grants.js) over the home screen,
 * keeps the rest of the page inert while open, and holds the signed upload token for this
 * tab only (sessionStorage). There are no accounts, emails or passwords.
 */
(function () {
  'use strict';
  var root = null, card = null, lastFocus = null, ready = false;
  function L(k, v) { return window.lockerI18n ? window.lockerI18n.t(k, v) : k; }
  function token(value) {
    try {
      if (value === undefined) return sessionStorage.getItem('locker-access-token');
      if (value) sessionStorage.setItem('locker-access-token', value); else sessionStorage.removeItem('locker-access-token');
    } catch (_) { return null; }
  }
  function request(route) {
    return fetch('/api/access/' + route, {credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', headers: token() ? {'X-Locker-Access': token()} : {}}).then(function (r) { if (!r.ok) throw Error('unavailable'); return r.json(); });
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  // Only the home screen (making a Locker) needs access.
  function onCreate() { return !location.hash || location.hash === '#' || location.hash === '#noref' || /^#invite=/.test(location.hash) || !!(window.lockerApp && window.lockerApp.pendingInvite); }   // a setup link counts as home
  function behind() { return [].filter.call(document.body.children, function (n) { return n !== root && n.tagName !== 'SCRIPT'; }); }
  function open() {
    if (root) return;
    lastFocus = document.activeElement;
    root = el('div', 'access-overlay'); root.id = 'locker-access-overlay';
    card = el('div', 'access-card'); card.id = 'locker-access-modal';
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-labelledby', 'locker-access-title');
    root.appendChild(card); document.body.appendChild(root); document.body.classList.add('access-open');
    behind().forEach(function (n) { n.setAttribute('inert', ''); });
    card.addEventListener('keydown', trap);
  }
  function close() {
    if (!root) return;
    if (ready) { try { window.dispatchEvent(new Event('locker:access-ready')); } catch (_) {} }
    root.remove(); root = null; card = null; document.body.classList.remove('access-open');
    behind().forEach(function (n) { n.removeAttribute('inert'); });
    if (lastFocus && document.contains(lastFocus) && lastFocus.focus) lastFocus.focus();
  }
  function trap(e) {
    if (e.key !== 'Tab' || !card) return;
    var f = [].filter.call(card.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),a[href]'), function (n) { return n.offsetParent !== null; });
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
  function clear() { card.replaceChildren(); }
  function heading(text) { var h = el('h2', '', text); h.id = 'locker-access-title'; h.tabIndex = -1; card.appendChild(h); return h; }
  function note(text) { var p = el('p', 'muted', text); card.appendChild(p); return p; }
  function status() { var s = el('p', 'access-status'); s.setAttribute('role', 'status'); card.appendChild(s); return s; }
  function unavailable() { if (!onCreate()) return; open(); clear(); heading(L('emUnavailTitle')).focus(); note(L('emUnavailBody')); }
  function check() {
    if (ready || !onCreate()) { if (!onCreate()) close(); return; }
    request('status').then(function (s) {
      if (s.ready) { ready = true; close(); return; }
      if (!onCreate() || !window.lockerGrantsUI) return;
      open();
      window.lockerGrantsUI.entry({get card() { return card; }, el: el, clear: clear, heading: heading, note: note, status: status, token: token, done: function () { ready = true; close(); }});
    }).catch(unavailable);
  }
  // Free deployments whose operator set a mailing-list page: instead of the access screen, an
  // optional invitation in the same overlay, shown by itself at most once per tab session and only
  // on the home screen before anything is written or chosen. Notify me is a plain link to the
  // operator's page (new tab, no opener, no referrer); nothing is fetched from it before that,
  // nothing about the invitation is sent anywhere, and Locker never asks for an email address.
  var inviting = false;
  function inviteSeen(mark) {
    try { if (mark) sessionStorage.setItem('locker-updates-seen', '1'); return sessionStorage.getItem('locker-updates-seen') === '1'; }
    catch (_) { if (mark) inviteSeen.mem = true; return !!inviteSeen.mem; }
  }
  function idle() {
    var m = document.getElementById('quickmemo'), f = document.getElementById('filepicker');
    return onCreate() && !(m && m.value) && !(f && f.files && f.files.length) && !document.querySelector('.view-lock, .camera-overlay, .editor-img, .lt-qr, .access-overlay, .settings-panel:not([hidden])');
  }
  function invite(url) {
    var u; try { u = new URL(url); } catch (_) { return; }
    if (u.protocol !== 'https:' || u.username || u.password || inviteSeen() || root || !idle()) return;
    inviteSeen(true); inviting = true; open(); root.classList.add('updates-overlay');
    var x = el('button', 'btn ghost icon-btn access-close'); x.type = 'button'; x.setAttribute('aria-label', L('mlClose'));
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'ico'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use'); use.setAttribute('href', './img/icons.svg#i-close'); svg.appendChild(use); x.appendChild(svg);
    x.addEventListener('click', dismiss); card.appendChild(x);
    var h = heading(L('mlTitle')); note(L('mlBody'));
    var actions = el('div', 'access-form updates-actions');
    var go = el('a', 'btn primary block', L('mlNotify')); go.href = u.href; go.target = '_blank'; go.rel = 'noopener noreferrer'; go.referrerPolicy = 'no-referrer';
    go.addEventListener('click', function () { setTimeout(dismiss, 0); });
    var stay = el('button', 'btn ghost block', L('mlContinue')); stay.type = 'button'; stay.addEventListener('click', dismiss);
    actions.append(go, stay); card.appendChild(actions);
    card.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); dismiss(); } });
    h.focus();
  }
  function dismiss() { if (!inviting) return; inviting = false; var r = ready; ready = false; close(); ready = r; }
  function start() {
    request('settings').then(function (s) {
      if (!s.enabled) {
        ready = true;
        fetch('./settings.json', {credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store'}).then(function (r) { return r.ok ? r.json() : {}; })
          .then(function (p) {
            // Paid plans announced with a signup page: "Paid plans coming soon" (plans.js), the same
            // wording and look as Plans & FAQ. Otherwise a mailing-list page alone: the invitation.
            if (p && p.plans && p.plans.paid_plans_coming_soon && p.plans.notify_url) {
              var tries = 0, wait = function () {
                if (window.lockerPlan) { if (!inviteSeen() && !root && idle()) { inviteSeen(true); window.lockerPlan.promo(); } return; }
                if (++tries < 50) setTimeout(wait, 100);
              };
              wait(); return;
            }
            if (p && p.mailing_list && p.mailing_list.url) invite(p.mailing_list.url);
          }, function () {});
        return;
      }
      check(); window.addEventListener('hashchange', check);
    }).catch(unavailable);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
}());
