/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Your plan, usage and Plans & FAQ. Every plan name, number, size, duration and availability
 * comes from this server's settings (/settings.json: its configured service plans), never from
 * this file, so an operator's own plans show as configured.
 *
 * Show people what they have left, never a history of what they did:
 *   - Free (a free server): the allowance is counted in this browser session only (tab
 *     storage, gone when the tab closes), refilling gradually like the paid plans. The server
 *     has its own, separate fair-use protection; its thresholds are never shown here.
 *   - Paid (signed in): the remaining amounts this server counts for the member's own access,
 *     asked for with the member's own session token. No times, no list of Lockers, no history.
 *
 * Pieces: the home-screen line (plan and uploads left, clickable), the "Your plan" panel (two
 * progress bars), About Locker and Plans & FAQ links (the public About page, /about/), the
 * free-plans announcement, and the notices for an exhausted allowance or a temporary upload
 * restriction. None of them interrupt a recording, an upload or a Local Transfer.
 */
'use strict';
(function () {
  var I = function () { return window.lockerI18n; };
  function L(k, v) { return I() ? I().t(k, v) : k; }
  function lang() { return I() ? I().lang() : 'en'; }
  function num(n) { try { return new Intl.NumberFormat(lang()).format(n); } catch (_) { return String(n); } }
  function size(b) { return I() ? I().size(b) : Math.round(b / 1048576) + ' MB'; }
  // Plural forms by the reader's language rules: key_one, key_few, key_many, key_other...
  function P(key, n, vars) {
    var cat = 'other'; try { cat = new Intl.PluralRules(lang()).select(n); } catch (_) {}
    var k = key + '_' + cat, s = L(k, vars);
    return s === k ? L(key + '_other', vars) : s;
  }
  // Durations as whole days or hours ("3 days", "24 hours"), in the reader's language.
  function span(seconds) {
    var a = function (n, u) { return I() ? I().amount(n, u) : n + ' ' + u + (n === 1 ? '' : 's'); };
    return seconds % 86400 === 0 ? a(seconds / 86400, 'day') : seconds % 3600 === 0 ? a(seconds / 3600, 'hour') : a(Math.round(seconds / 60), 'minute');
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function icon(name) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'ico'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use'); use.setAttribute('href', './img/icons.svg#i-' + name); svg.appendChild(use); return svg;
  }
  function safeHttps(url) { try { var u = new URL(url); return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''; } catch (_) { return ''; } }
  function extLink(cls, text, href) {
    var a = el('a', cls); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.referrerPolicy = 'no-referrer';
    a.appendChild(el('span', '', text)); a.appendChild(el('span', 'sr-only', ' ' + L('newTab'))); return a;
  }

  // ---------- the effective plans (from settings) ----------
  var loaded = null, waiting = null, grant = null, listeners = [];
  function settings() { return (window.lockerOptions && window.lockerOptions.settings()) || loaded; }
  function load() {
    if (settings()) return Promise.resolve(settings());
    if (!waiting) waiting = fetch('./settings.json', {credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store'})
      .then(function (r) { return r.json(); }).then(function (s) { loaded = s; return s; }, function () { waiting = null; return null; });
    return waiting;
  }
  function policy() { var s = settings(); return s && s.plans && Array.isArray(s.plans.plans) ? s.plans : null; }
  function planById(id) { var p = policy(); return p ? p.plans.filter(function (x) { return x.id === id; })[0] || null : null; }
  function free() { var p = policy(); return p && p.deployment === 'free' ? planById('free') : null; }
  function notify() { var p = policy(); return p && p.paid_plans_coming_soon ? safeHttps(p.notify_url) : ''; }
  // "More uploads. Larger files. Longer retention.": only what the configured plans really offer.
  function moreLine() {
    var p = policy(), f = free(); if (!p || !f) return '';
    var paid = p.plans.filter(function (x) { return x.id !== 'free'; }), out = [];
    var more = function (x) { return x.uploads === 'unlimited' ? f.uploads !== 'unlimited' : f.uploads !== 'unlimited' && x.uploads > f.uploads; };
    if (paid.some(function (x) { return more(x) || x.upload_allowance_bytes > f.upload_allowance_bytes; })) out.push(L('puMoreUploads'));
    if (paid.some(function (x) { return x.max_upload_bytes > f.max_upload_bytes; })) out.push(L('puLargerFiles'));
    if (paid.some(function (x) { return x.max_retention_seconds > f.max_retention_seconds; })) out.push(L('puLongerRet'));
    return out.join(' ');
  }

  // ---------- Free: the browser-session allowance (refills gradually; counted here only) ----------
  var KEY = 'locker-free-allowance', RKEY = 'locker-upload-restricted', STEP = 900000, mem = {};
  function store(k, v) {
    try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); return null; }
    catch (_) { if (v === undefined) return mem[k] || null; if (v === null) delete mem[k]; else mem[k] = v; return null; }
  }
  function freeState(now) {
    var f = free(); if (!f) return null;
    var E = Math.max(1, Math.round(f.allowance_period_seconds * 1000 / STEP)), ep = Math.floor((now || Date.now()) / STEP), unl = f.uploads === 'unlimited';
    var U = unl ? 1 : f.uploads, B = f.upload_allowance_bytes, st = null;
    try { st = JSON.parse(store(KEY) || 'null'); } catch (_) {}
    if (!st || st.e !== E || !(st.n >= 0) || !(st.b >= 0) || !(st.t >= 0)) st = {n: U * E, b: B * E, t: ep, e: E};
    var gone = Math.min(E, Math.max(0, ep - st.t));
    st = {n: unl ? U * E : Math.min(U * E, st.n + gone * U), b: Math.min(B * E, st.b + gone * B), t: Math.max(st.t, ep), e: E};
    return {f: f, E: E, st: st, unl: unl};
  }
  function restrictedUntil() { var u = Number(store(RKEY)); if (u > Date.now()) return u; if (u) store(RKEY, null); return 0; }

  // ---------- the model every piece shows ----------
  // {kind: 'free' | 'grant', name, uploads ('unlimited' or n), left, bytes, bytesLeft, maxUpload,
  //  maxRetention, defaultRetention, period, exact, level}
  function model() {
    var f = freeState();
    if (f) {
      return finish({kind: 'free', name: f.f.name, uploads: f.unl ? 'unlimited' : f.f.uploads, left: f.unl ? 'unlimited' : Math.floor(f.st.n / f.E),
        bytes: f.f.upload_allowance_bytes, bytesLeft: Math.floor(f.st.b / f.E), maxUpload: f.f.max_upload_bytes, maxRetention: f.f.max_retention_seconds,
        defaultRetention: f.f.default_retention_seconds, period: f.f.allowance_period_seconds, maxViews: f.f.max_views, exact: false});
    }
    if (grant && grant.plan && grant.usage) {
      var pub = planById(grant.plan.id), u = grant.usage;
      return finish({kind: 'grant', name: grant.plan.name || (pub && pub.name) || grant.plan.tier, uploads: u.uploads, left: u.uploads_remaining, bytes: u.bytes,
        bytesLeft: u.bytes_remaining, maxUpload: !grant.plan.custom && pub ? pub.max_upload_bytes : Math.max(1048576, Math.floor(grant.plan.maxFile / 1048576) * 1048576 - 1048576),
        maxRetention: grant.plan.maxRetention, defaultRetention: grant.plan.defaultRetention, period: u.period_seconds, maxViews: grant.plan.maxViews, exact: true});
    }
    return null;
  }
  function finish(m) {
    var unl = m.uploads === 'unlimited', r = Math.min(m.bytes ? m.bytesLeft / m.bytes : 1, unl ? 1 : (m.uploads ? m.left / m.uploads : 1));
    m.restricted = m.kind === 'free' ? restrictedUntil() : 0;
    m.out = (!unl && m.left < 1) || m.bytesLeft < 266296;
    // Normal; amber at about 20% (or 2 free uploads); a stronger warning at 10% (or 1 free upload); then exhausted.
    m.level = m.restricted ? 'restricted' : m.out ? 'out' : (r <= 0.10 || (m.kind === 'free' && !unl && m.left <= 1)) ? 'low' : (r <= 0.20 || (m.kind === 'free' && !unl && m.left <= 2)) ? 'amber' : 'ok';
    m.ratio = r;
    return m;
  }
  var lastSaid = null, live = null;
  function say(text) {
    if (!live) { live = el('p', 'sr-only'); live.id = 'usage-live'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite'); document.body.appendChild(live); }
    live.textContent = ''; setTimeout(function () { live.textContent = text; }, 50);
  }
  // Announced once each time the allowance changes level, or a free upload count reaches 2 or 1;
  // never a modal, never after every Locker.
  function announce(m) {
    if (!m) return;
    var key = m.level + ':' + (m.kind === 'free' && m.uploads !== 'unlimited' && m.left <= 2 ? m.left : '');
    if (lastSaid === null) { lastSaid = key; return; }
    if (key === lastSaid) return; lastSaid = key;
    if (m.level === 'ok') return;
    say(m.level === 'restricted' || m.level === 'out' ? line(m) + '. ' + L('puStillWorks') : leftText({uploads: m.uploads, left: m.left, bytes: m.bytes, bytesLeft: m.bytesLeft}) || line(m));
  }
  function changed() { var m = model(); listeners.forEach(function (f) { try { f(m); } catch (_) {} }); mountAll(); announce(m); }
  // Paid: the member's own remaining allowance (their session token, aggregate amounts only).
  function refreshGrant() {
    var token = null; try { token = sessionStorage.getItem('locker-access-token'); } catch (_) {}
    if (!token) { grant = null; changed(); return Promise.resolve(null); }
    return fetch('/api/access/status', {credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store', headers: {'X-Locker-Access': token}})
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (s) { grant = s && s.plan && s.usage ? {plan: s.plan, usage: s.usage} : null; changed(); return grant; }, function () { return null; });
  }

  // ---------- one line on the home screen ----------
  function line(m) {
    if (m.level === 'restricted') return L('puLineRestricted', {p: m.name});
    if (m.level === 'out') return L('puLineOut', {p: m.name});
    if (m.uploads === 'unlimited') return L('puLineUnlimited', {p: m.name});
    return P('puLine', m.uploads, {p: m.name, n: num(m.left), t: num(m.uploads)});
  }
  function mount(view) {
    var root = view && view.nodeType ? view : view && view[0]; if (!root || !root.querySelector) return;
    var head = root.querySelector('.home-head'); if (!head) return;
    var box = root.querySelector('.usage-line');
    if (!box) { box = el('div', 'usage-line'); head.appendChild(box); }
    box.replaceChildren();
    var m = model();
    if (m) {
      var chip = el('button', 'usage-chip level-' + m.level); chip.type = 'button'; chip.id = 'usage-chip';
      chip.setAttribute('aria-haspopup', 'dialog');
      chip.appendChild(icon(m.level === 'ok' || m.level === 'amber' ? 'upload' : 'warn'));
      chip.appendChild(el('span', 'usage-text', line(m)));
      chip.addEventListener('click', openUsage);
      box.appendChild(chip);
    }
    var nav = el('span', 'usage-links');
    nav.append(aboutLink('usage-about', L('puAbout'), '/about/', 'usage-about'), aboutLink('usage-plans', L('puPlansFaq'), '/about/#plans', 'usage-plans'));
    box.appendChild(nav);
  }
  function mountAll() { var v = document.querySelector('.modulecontent'); if (v && v.querySelector('.home-head')) mount(v); updateSettings(); }

  // ---------- overlays: "Your plan" and the notices (same look as the access screens) ----------
  var overlay = null, lastFocus = null;
  function behind() { return [].filter.call(document.body.children, function (n) { return n !== overlay && n.tagName !== 'SCRIPT'; }); }
  function closeOverlay() {
    if (!overlay) return;
    overlay.remove(); overlay = null; document.body.classList.remove('access-open');
    behind().forEach(function (n) { n.removeAttribute('inert'); });
    if (lastFocus && document.contains(lastFocus) && lastFocus.focus) lastFocus.focus();
  }
  function dialog(titleText, cls) {
    closeOverlay();
    lastFocus = document.activeElement;
    overlay = el('div', 'access-overlay updates-overlay plan-overlay');
    var card = el('div', 'access-card plan-card-dialog ' + (cls || '')); card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-labelledby', 'plan-dialog-title');
    var x = el('button', 'btn ghost icon-btn access-close'); x.type = 'button'; x.setAttribute('aria-label', L('mlClose')); x.appendChild(icon('close')); x.addEventListener('click', closeOverlay);
    var h = el('h2', '', titleText); h.id = 'plan-dialog-title'; h.tabIndex = -1;
    card.append(x, h); overlay.appendChild(card); document.body.appendChild(overlay); document.body.classList.add('access-open');
    behind().forEach(function (n) { n.setAttribute('inert', ''); });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closeOverlay(); return; }
      if (e.key !== 'Tab') return;
      var f = [].filter.call(card.querySelectorAll('button:not([disabled]),a[href],summary'), function (n) { return n.offsetParent !== null; });
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    overlay.addEventListener('click', function (e) { if (e.target === overlay) closeOverlay(); });
    setTimeout(function () { h.focus(); }, 0);
    return card;
  }
  function announcement(card, compact) {
    var url = notify(), more = moreLine(); if (!url) return;
    var box = el('section', 'plan-announce'); box.setAttribute('aria-labelledby', 'plan-announce-title');
    var h = el(compact ? 'h3' : 'h2', '', L('puComingTitle')); h.id = 'plan-announce-title';
    box.appendChild(h); if (more) box.appendChild(el('p', '', more));
    box.appendChild(extLink('btn primary small', L('mlNotify'), url));
    card.appendChild(box);
  }
  function meter(label, ratio, text) {
    var pct = Math.max(0, Math.min(100, Math.round(ratio * 100))), wrap = el('div', 'plan-meter');
    var id = 'pm-' + Math.random().toString(36).slice(2);
    var head = el('div', 'plan-meter-head'); var lab = el('span', 'plan-meter-label', label); lab.id = id;
    head.append(lab, el('span', 'plan-meter-value', text));
    var track = el('div', 'plan-meter-track level-' + (pct <= 10 ? 'low' : pct <= 20 ? 'amber' : 'ok'));
    track.setAttribute('role', 'progressbar'); track.setAttribute('aria-labelledby', id); track.setAttribute('aria-valuemin', '0'); track.setAttribute('aria-valuemax', '100');
    track.setAttribute('aria-valuenow', String(pct)); track.setAttribute('aria-valuetext', text + ' (' + num(pct) + '%)');
    var bar = el('div', 'plan-meter-bar'); bar.style.width = pct + '%'; track.appendChild(bar);
    wrap.append(head, track); return wrap;
  }
  function openUsage() {
    var m = model(); if (!m) { go('/about/#plans'); return; }
    var card = dialog(L('puYourPlan'), 'plan-usage');
    if (m.level === 'restricted') card.appendChild(el('p', 'plan-alert level-restricted', restrictedText(m.restricted)));
    else if (m.level === 'out') card.appendChild(el('p', 'plan-alert level-out', m.kind === 'free' ? L('puReachedBody') : L('puPausedBody')));
    var dl = el('dl', 'plan-facts-list');
    var row = function (k, v) { var d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); dl.appendChild(d); };
    // What's left is in the meters below (with their values as text); the list holds the rest.
    row(L('puPlanRow'), m.name);
    if (m.uploads === 'unlimited') row(L('puUploads'), L('puUnlimitedUploads'));
    row(L('puMaxUpload'), size(m.maxUpload));
    row(L('puMaxRet'), span(m.maxRetention));
    card.appendChild(dl);
    if (m.uploads !== 'unlimited') card.appendChild(meter(L('puUploadsLeft'), m.left / m.uploads, L('puNofT', {n: num(m.left), t: num(m.uploads)})));
    card.appendChild(meter(L('puBytesLeft'), m.bytesLeft / m.bytes, L('puNofT', {n: size(m.bytesLeft), t: size(m.bytes)})));
    card.appendChild(el('p', 'muted small', m.period === 86400 ? L('puRefillDay') : L('puRefillOver', {d: span(m.period)})));
    card.appendChild(el('p', 'muted small', m.kind === 'free' ? L('puSessionNote') : L('puServiceNote')));
    if (m.kind === 'free') announcement(card, true);
    var actions = el('div', 'access-row plan-actions');
    var plans = aboutLink('btn ghost', L('puPlansFaq'), '/about/#plans');
    var close = el('button', 'btn primary', L('stClose')); close.type = 'button'; close.addEventListener('click', closeOverlay);
    actions.append(plans, close); card.appendChild(actions);
  }
  function restrictedText(until) {
    var left = Math.max(60, Math.ceil((until - Date.now()) / 1000)), h = Math.ceil(left / 3600);
    return h >= 23 ? L('puRestrictedBody') : P('puRestrictedHours', h, {n: num(h)});
  }
  // The allowance is used up: say so once, with Plans & FAQ, and the announcement where
  // configured. Never suggests that subscribing restores anything.
  function showReached() {
    var m = model(); if (!m) return;
    var card = dialog(m.kind === 'free' ? L('puReachedTitle') : L('puPausedTitle'), 'plan-reached');
    card.appendChild(el('p', '', m.kind === 'free' ? L('puReachedBody') : L('puPausedBody')));
    card.appendChild(el('p', 'muted', L('puStillWorks')));
    if (m.kind === 'free') announcement(card, true);
    footer(card);
  }
  function showRestricted(until) {
    var card = dialog(L('puRestrictedTitle'), 'plan-restricted');
    card.appendChild(el('p', '', restrictedText(until)));
    card.appendChild(el('p', 'muted', L('puStillWorks')));
    footer(card);
  }
  function showNotEnough() {
    var card = dialog(L('puNotEnoughTitle'), 'plan-reached');
    card.appendChild(el('p', '', L('puNotEnough'))); card.appendChild(el('p', 'muted', L('puStillWorks')));
    footer(card);
  }
  function footer(card) {
    var actions = el('div', 'access-row plan-actions');
    var plans = aboutLink('btn ghost', L('puPlansFaq'), '/about/#plans');
    var close = el('button', 'btn primary', L('stClose')); close.type = 'button'; close.addEventListener('click', closeOverlay);
    actions.append(plans, close); card.appendChild(actions);
  }
  // Free servers announcing paid plans with a signup page: once per tab session, on the home
  // screen only, before anything is written or chosen (access-ui.js decides when).
  function promo(onDone) {
    var url = notify(); if (!url) return false;
    var card = dialog(L('puComingTitle'), 'plan-promo');
    var more = moreLine(); if (more) card.appendChild(el('p', 'muted', more));
    var actions = el('div', 'access-form updates-actions');
    var go = extLink('btn primary block', L('mlNotify'), url); go.addEventListener('click', function () { setTimeout(closeOverlay, 0); });
    var stay = el('button', 'btn ghost block', L('mlContinue')); stay.type = 'button'; stay.addEventListener('click', closeOverlay);
    actions.append(go, stay); card.appendChild(actions);
    if (onDone) { var obs = new MutationObserver(function () { if (!document.contains(card)) { obs.disconnect(); onDone(); } }); obs.observe(document.body, {childList: true}); }
    return true;
  }

  // ---------- Plans & FAQ: the About page (/about/#plans), one public page for both ----------
  // Leaving the app loses what is on screen, so when anything is in progress (text written, a
  // file chosen, an upload running, a Locker open) the page opens in a new tab instead.
  // Nothing from the app goes with it: a fixed address, no fragment, no referrer.
  function busy() {
    var v = document.querySelector('.modulecontent'); if (!v) return false;
    if (!v.querySelector('.home-head')) return true;   // another view (Lock it, a Locker, a tool)
    var typed = [].some.call(v.querySelectorAll('textarea, input[type=text], input:not([type])'), function (f) { return f.value && f.value.trim(); });
    var up = document.getElementById('uploadprogress');
    return typed || !!(up && !up.classList.contains('hidden'));
  }
  function go(href) {
    // With noopener the browser returns no window object, so the result can't be checked; a
    // click is a user gesture, so the tab opens.
    if (busy()) { window.open(href, '_blank', 'noopener,noreferrer'); return; }
    location.assign(href);
  }
  function aboutLink(cls, text, href, id) {
    var a = el('a', cls, text); a.href = href; if (id) a.id = id;
    a.addEventListener('click', function (e) { if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); go(href); });
    return a;
  }
  function openPlans() { closeOverlay(); go('/about/#plans'); }
  document.addEventListener('locker-language', function () { mountAll(); });

  // ---------- Settings: the same facts ----------
  function updateSettings() {
    var row = document.getElementById('locker-setting-plan-row'), txt = document.getElementById('locker-setting-plan'); if (!row || !txt) return;
    var m = model(); if (!m) return;
    txt.textContent = line(m); row.hidden = false;
    var ic = document.getElementById('locker-setting-plan-icon');
    if (ic) { var id = m.kind === 'free' ? '' : grant && grant.plan && grant.plan.id; if (id && /^(starter|plus|max|pro)$/.test(id)) { ic.src = './img/tiers/privacysafe-locker-' + id + '.svg'; ic.hidden = false; } else ic.hidden = true; }
    var pl = document.getElementById('locker-setting-plans'); if (pl && !pl.dataset.bound) { pl.dataset.bound = '1'; pl.href = '/about/#plans'; pl.addEventListener('click', function (e) { if (e.button || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); go('/about/#plans'); }); }
  }

  // ---------- creation: checks before an upload that can't succeed, and after it ----------
  function precheck(bytes) {
    var m = model(); if (!m) return true;
    if (m.level === 'restricted') { showRestricted(m.restricted); return false; }
    if (m.level === 'out') { showReached(); return false; }
    if (bytes > m.bytesLeft) { showNotEnough(); return false; }
    return true;
  }
  function uploaded(bytes) {
    var s = freeState();
    if (s) { if (!s.unl) s.st.n = Math.max(0, s.st.n - s.E); s.st.b = Math.max(0, s.st.b - Math.max(0, bytes || 0) * s.E); store(KEY, JSON.stringify(s.st)); changed(); return; }
    refreshGrant();
  }
  // What the server answered when it refused an upload: a temporary restriction (free servers)
  // or a paused allowance.
  function refused(said, retrySeconds) {
    if (said === 'Too many uploads. Try again in 24 hours.') {
      store(RKEY, String(Date.now() + Math.max(60, Number(retrySeconds) || 86400) * 1000)); changed(); showRestricted(restrictedUntil()); return true;
    }
    if (said === 'Uploads are paused for now. Your allowance refills over the day.') { refreshGrant().then(function () { showReached(); }); return true; }
    return false;
  }
  // Limits for the creation controls: the plan's longest and default retention, largest upload.
  function limits() {
    var m = model(), s = settings() || {};
    if (m) return {maxRetention: Math.min(m.maxRetention, s.max_retention_seconds || m.maxRetention), defaultRetention: Math.min(m.defaultRetention, m.maxRetention), maxUpload: m.maxUpload, maxViews: m.maxViews,
      left: m.left, uploads: m.uploads, bytes: m.bytes, bytesLeft: m.bytesLeft, level: m.level};
    return {maxRetention: s.max_retention_seconds, defaultRetention: s.retention_seconds, maxUpload: s.maximum_plaintext_file_size, left: null, uploads: null, bytes: null, bytesLeft: null, level: 'ok'};
  }
  function leftText(m) {
    m = m || limits();
    var out = [];
    if (m.uploads !== null && m.uploads !== undefined && m.uploads !== 'unlimited') out.push(P('puLeft', m.left, {n: num(m.left)}));
    // The byte allowance, only once it runs low (about a fifth left).
    if (m.bytes && m.bytesLeft / m.bytes <= 0.2) out.push(L('puBytesRemaining', {s: size(m.bytesLeft)}));
    return out.join(' · ');
  }
  window.addEventListener('locker:access-ready', refreshGrant);
  load().then(function () { if (!free()) refreshGrant(); else changed(); });
  // Refills show without reloading the page.
  setInterval(function () { if (document.visibilityState !== 'hidden' && free()) mountAll(); }, 60000);

  window.lockerPlan = {model: model, mount: mount, openUsage: openUsage, openPlans: openPlans, go: go, promo: promo,
    precheck: precheck, uploaded: uploaded, refused: refused, limits: limits, leftText: leftText, refresh: refreshGrant, span: span,
    onChange: function (f) { listeners.push(f); }, free: free, notify: notify, moreLine: moreLine};

  // #plans (older links, and the access screen's "See plans"): the plan comparison on the About page.
  if (window.lockerApp && lockerApp.modules) lockerApp.modules.addmodule({
    name: 'plans',
    route: function (routeroot, route) { if (route === 'plans') return this; },
    init: function () {}, initroute: function () {}, unrender: function () {},
    render: function () { location.replace('/about/#plans'); }
  });
}());
