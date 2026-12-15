/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * A confirmation dialog in Locker's own style instead of the browser's gray one:
 * centered card, title, message, two buttons side by side (Cancel, then the action).
 * lockerConfirm({title, message, confirm, destructive}) returns a Promise<boolean>.
 * Escape and Cancel answer false; focus starts on Cancel and stays in the dialog.
 */
(function () {
  'use strict';
  window.lockerConfirm = function (o) {
    return new Promise(function (resolve) {
      var last = document.activeElement;
      var overlay = document.createElement('div'); overlay.className = 'confirm-overlay';
      var card = document.createElement('div'); card.className = 'confirm-card';
      card.setAttribute('role', 'alertdialog'); card.setAttribute('aria-modal', 'true');
      var id = 'confirm-' + Math.random().toString(36).slice(2);
      var h = document.createElement('h2'); h.id = id + '-t'; h.textContent = o.title;
      var p = document.createElement('p'); p.id = id + '-m'; p.textContent = o.message || '';
      card.setAttribute('aria-labelledby', h.id); if (o.message) card.setAttribute('aria-describedby', p.id);
      var row = document.createElement('div'); row.className = 'confirm-buttons';
      var no = document.createElement('button'); no.type = 'button'; no.className = 'cancel'; no.textContent = o.cancel || (window.lockerI18n ? window.lockerI18n.t('cancel') : 'Cancel');   // translated, whoever calls
      var yes = document.createElement('button'); yes.type = 'button'; yes.className = o.destructive ? 'destructive' : ''; yes.textContent = o.confirm || 'OK';
      row.append(no, yes); card.append(h); if (o.message) card.append(p); card.append(row); overlay.append(card);
      var behind = [].filter.call(document.body.children, function (n) { return n.tagName !== 'SCRIPT'; });
      behind.forEach(function (n) { n.setAttribute('inert', ''); });
      document.body.appendChild(overlay);
      function done(v) {
        overlay.remove(); behind.forEach(function (n) { n.removeAttribute('inert'); });
        if (last && last.focus) last.focus();
        resolve(v);
      }
      no.addEventListener('click', function () { done(false); });
      yes.addEventListener('click', function () { done(true); });
      overlay.addEventListener('click', function (e) { if (e.target === overlay) done(false); });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); done(false); }
        if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === no ? yes : no).focus(); }
      });
      no.focus();
    });
  };
}());
