// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Shows the administrator's real limits (from /settings.json) in the settings dialog,
// the upload hint and the footer, so the page never states a limit the server doesn't use.
(function () {
  'use strict';
  function size(bytes) { return window.lockerI18n ? window.lockerI18n.size(bytes) : bytes + ' B'; }   // binary units, shown as KB/MB/GB
  function L(k, v, en) { return window.lockerI18n ? window.lockerI18n.t(k, v) : en; }
  // "per minute" rather than "per 1 minute": drop a leading numeral 1 (any script) when the
  // window is exactly one unit. Languages that write "one" as a word keep it.
  function perWindow(s) {
    var d = duration(s), one = s === 60 || s === 3600 || s === 86400;
    return one ? d.replace(/^[1\u0661\u06F1\u0967\u09E7][\s\u00A0\u202F]*/, '') : d;
  }
  function duration(s) {
    if (window.lockerI18n && window.lockerI18n.amount) {
      if (s % 86400 === 0) return window.lockerI18n.amount(s / 86400, 'day');
      if (s % 3600 === 0) return window.lockerI18n.amount(s / 3600, 'hour');
      if (s % 60 === 0) return window.lockerI18n.amount(s / 60, 'minute');
    }
    if (s % 86400 === 0) return s / 86400 + (s === 86400 ? ' day' : ' days');
    if (s % 3600 === 0) return s / 3600 + (s === 3600 ? ' hour' : ' hours');
    var m = Math.ceil(s / 60); return m + (m === 1 ? ' minute' : ' minutes');
  }
  function ready() {
    var button = document.getElementById('locker-settings-open');
    var panel = document.getElementById('locker-settings-panel');
    var closeBtn = document.getElementById('locker-settings-close');
    var card = panel && panel.querySelector('.settings-card');
    function setOpen(open) {
      panel.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
      if (open) {
        // Show the current appearance choice.
        var cur = window.lockerTheme ? window.lockerTheme.get() : 'auto';
        panel.querySelectorAll('input[name="locker-theme"]').forEach(function (r) { r.checked = r.value === cur; });
        var sn = panel.querySelector('#locker-sounds'); if (sn && window.lockerSound) sn.checked = window.lockerSound.enabled();
        var ss = panel.querySelector('#locker-screen-security'); if (ss && window.lockerScreenSecurity) ss.checked = window.lockerScreenSecurity.get();
        var h = panel.querySelector('h2'); h.setAttribute('tabindex', '-1'); h.focus();
      }
      else button.focus();
    }
    if (panel) {
      var snBox = panel.querySelector('#locker-sounds');
      if (snBox) snBox.addEventListener('change', function () { if (window.lockerSound) window.lockerSound.set(snBox.checked); });
      var ssBox = panel.querySelector('#locker-screen-security');
      if (ssBox) ssBox.addEventListener('change', function () { if (window.lockerScreenSecurity) window.lockerScreenSecurity.set(ssBox.checked); });
      panel.querySelectorAll('input[name="locker-theme"]').forEach(function (r) {
        r.addEventListener('change', function () { if (r.checked && window.lockerTheme) window.lockerTheme.set(r.value); });
      });
      // Clicking the dimmed backdrop closes; Tab stays inside the dialog while it's open.
      panel.addEventListener('click', function (e) { if (e.target === panel) setOpen(false); });
      panel.addEventListener('keydown', function (e) {
        if (e.key !== 'Tab') return;
        var f = [].filter.call(card.querySelectorAll('a[href], button, input'), function (x) { return !(x.type === 'radio' && !x.checked); });
        if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === card.querySelector('h2'))) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      });
    }
    if (button && panel) {
      button.addEventListener('click', function () { setOpen(panel.hidden); });
      if (closeBtn) closeBtn.addEventListener('click', function () { setOpen(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) setOpen(false); });
      // Going to another screen (a link, Back, or the address) closes the dialog with it.
      window.addEventListener('hashchange', function () { if (!panel.hidden) setOpen(false); });
    }
    fetch('./settings.json', {credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store'}).then(function (r) {
      if (!r.ok) throw Error('Settings unavailable');
      return r.json();
    }).then(function (s) {
      // Free deployments whose operator set a mailing-list page: a plain link in Settings, and the
      // one-time invitation (access-ui.js). The address is the operator's, the same for everyone.
      (function (ml) {
        var row = document.getElementById('locker-setting-updates-row'), a = document.getElementById('locker-setting-updates'), u = null;
        try { u = ml && ml.url && new URL(ml.url); } catch (_) { u = null; }
        if (!row || !a || !u || u.protocol !== 'https:' || u.username || u.password) return;
        a.href = u.href; row.hidden = false;
      })(s.mailing_list);
      // Plans & FAQ: in the footer too (the page itself opens over the home screen, keeping it).
      var fp = document.getElementById('foot-plans');
      if (fp && s.plans) { fp.hidden = false; fp.href = '/about/#plans'; fp.addEventListener('click', function (e) { if (window.lockerPlan && !(e.button || e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); window.lockerPlan.go('/about/#plans'); } }); }
      // Access screens: a new visitor can find the plans (and buy, where the operator sells them).
      if (s.plans && s.plans.deployment === 'access') { window.lockerPlansOffered = true; document.dispatchEvent(new Event('locker:plans')); }
      var freePlan = s.plans && s.plans.deployment === 'free' ? (s.plans.plans || []).filter(function (x) { return x.id === 'free'; })[0] : null;
      // Hide or reveal (experimental): listed among the private tools only when this server enables it.
      if (s.steganography === true) { window.lockerStego = true; document.documentElement.classList.add('stego-on'); document.dispatchEvent(new Event('locker:stego')); }
      var text = {
        size: s.display_file_size && s.display_file_size.value && /^(B|KB|MB|GB)$/.test(s.display_file_size.unit) ? s.display_file_size.value + ' ' + s.display_file_size.unit : size(s.maximum_plaintext_file_size || Math.max(1,s.maximum_file_size-1000000)),
        expiry: duration(s.retention_seconds),
        rate: s.upload_rate_limit && s.upload_rate_limit.enabled
          ? L('stRate', {n: String(s.upload_rate_limit.max), d: perWindow(s.upload_rate_limit.windowMs / 1000)}, s.upload_rate_limit.max + ' per ' + perWindow(s.upload_rate_limit.windowMs / 1000)) : L('stNoLimit', null, 'No limit')
      };
      document.getElementById('locker-setting-size').textContent = text.size;   // the limit people need; padding details are in the docs
      document.getElementById('locker-setting-retention').textContent = text.expiry;
      // Max. retention, from the server; the upload rate row stays hidden: the effective per-visitor
      // limit is set by the web server (and is lower than the application's own), so a number here
      // would mislead. See docs/CONFIGURATION.md, "Upload limits".
      var mr = document.getElementById('locker-setting-max-retention'); if (mr) mr.textContent = duration(s.max_retention_seconds || s.retention_seconds);
      var rateRow = document.getElementById('locker-setting-rate'); if (rateRow) { rateRow.textContent = text.rate; rateRow.parentNode.hidden = true; }
      // Privacy & Terms and Report Abuse belong to whoever runs this server: its own pages from
      // server.conf "links", abuse reports to its support email otherwise; never another
      // operator's pages. A link with nowhere to go is hidden.
      (function (links) {
        function set(id, href) { var a = document.getElementById(id); if (!a) return; if (href) { a.href = href; a.hidden = false; } else a.hidden = true; }
        set('foot-privacy', links.privacy || '');
        var abuse = links.abuse || (s.support_email ? 'mailto:' + s.support_email : '');
        set('foot-abuse', abuse); window.lockerAbuseUrl = abuse || null;   // the recipient's Report link uses it too
        // The help guides: this server's own address for them (links.help), or the default.
        if (links.help) { window.lockerDocsBase = links.help.replace(/\/?$/, '/'); if (window.lockerI18n && window.lockerI18n.helpLinks) window.lockerI18n.helpLinks(); }
      })(s.operator_links || {});
      // Visitors who came over the onion site: links to the operator's other sites (guides, accounts)
      // go to their onion addresses from server.conf "onion_links", so they stay on Tor's onion network.
      // Every link is covered, including links added later.
      if (s.onion_links && /\.onion$/i.test(location.hostname)) (function (map) {
        var pairs = Object.keys(map).map(function (k) { return [k.replace(/\/$/, ''), String(map[k]).replace(/\/$/, '')]; });
        function fix(a) {
          var h = a.getAttribute('href') || '';
          for (var i = 0; i < pairs.length; i++) if (h === pairs[i][0] || h.indexOf(pairs[i][0] + '/') === 0) { a.setAttribute('href', pairs[i][1] + h.slice(pairs[i][0].length)); return; }
        }
        document.querySelectorAll('a[href]').forEach(fix);
        new MutationObserver(function (list) {
          list.forEach(function (m) {
            if (m.type === 'attributes' && m.target.tagName === 'A') fix(m.target);
            m.addedNodes && m.addedNodes.forEach(function (n) { if (n.nodeType !== 1) return; if (n.tagName === 'A') fix(n); n.querySelectorAll && n.querySelectorAll('a[href]').forEach(fix); });
          });
        }).observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['href']});
        window.lockerOnionLinks = pairs;
      })(s.onion_links);
      if (s.support_email) {
        window.lockerSupportEmail = s.support_email;   // the access screens link to it too
        var a = document.getElementById('locker-setting-support');
        a.href = 'mailto:' + s.support_email; a.textContent = s.support_email;
      }
      // The upload view is rendered later by the router, so fill in its text when it appears.
      function planSize() {
        var lim = window.lockerPlan && window.lockerPlan.limits();
        return lim && lim.maxUpload && lim.uploads !== null ? size(Math.min(lim.maxUpload, s.maximum_plaintext_file_size || lim.maxUpload)) : text.size;
      }
      if (window.lockerPlan && window.lockerPlan.onChange && !window.lockerPlan.hintBound) { window.lockerPlan.hintBound = true; window.lockerPlan.onChange(function () { fill(); }); }
      function fill() {
        var hint = document.getElementById('locker-upload-limit-hint');
        // A free service (no access, no plans): say so, with this server's own limits.
        var free = !!freePlan;
        if (hint) hint.textContent = free ? L('stUpFree', {s: size(Math.min(freePlan.max_upload_bytes, s.maximum_plaintext_file_size || freePlan.max_upload_bytes)), m: duration(Math.min(freePlan.max_retention_seconds, s.max_retention_seconds || freePlan.max_retention_seconds))}, 'Free to use. Up to ' + text.size + '.')
          : L('stUpHint', {s: planSize()}, 'Encrypted in your browser. Up to ' + planSize() + '.');
        // Beside file selection on every service: the largest upload of the plan in effect.
        if (hint) hint.classList.remove('sr-only');
        var how = document.getElementById('locker-retention-how');
        if (how) how.textContent = L('stHow', {d: duration(s.max_retention_seconds || s.retention_seconds)}, '');
        var foot = document.getElementById('locker-expiry-hint');
        if (foot) foot.textContent = L('stFoot', {d: text.expiry, m: duration(s.max_retention_seconds || s.retention_seconds), s: text.size}, '');
      }
      fill();
      var area = document.querySelector('.modulecontent');
      if (area && typeof MutationObserver !== 'undefined') new MutationObserver(fill).observe(area, {childList: true});
    }).catch(function () {
      var st = document.getElementById('locker-setting-status');
      if (st) st.textContent = L('stUnavail', null, 'Can\'t load this server\'s settings.');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
}());
