/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Loaded first, before any other script. WebRTC is the one way a web page can reach the
 * network that the Content Security Policy doesn't cover (it can reveal local and public
 * IP addresses, which matters most over Tor). So the peer-to-peer constructors are
 * removed from this page for good. Nearby (direct device-to-device sending) gets one
 * narrow exception, lockerNearbyPeer(): a connection that never uses outside servers
 * (no STUN or TURN). Browser/network behavior determines which candidate addresses are exposed. Nothing here
 * affects the camera or microphone, which Locker's capture tools use locally.
 * It also offers lockerCanReadCanvas(), used to adapt to browsers that block canvas
 * reading (Tor Browser).
 */
(function () {
  'use strict';
  // Do not expose browser-provided AI APIs to Locker page scripts.
  // This cannot disable privileged extensions, browser chrome or OS assistants.
  ['LanguageModel', 'Summarizer', 'Writer', 'Rewriter', 'Proofreader', 'Translator',
    'LanguageDetector', 'ai', 'translation'].forEach(function (name) {
    try { Object.defineProperty(window, name, {value: undefined, writable: false, configurable: false}); } catch (_) {}
  });
  var NativePeer = window.RTCPeerConnection;
  Object.defineProperty(window, 'lockerNearbyPeer', {value: NativePeer ? function () { if (window.lockerNearbyOptIn !== true || location.hostname.endsWith('.onion')) throw Error('Nearby beta is disabled'); return new NativePeer({iceServers: [], iceTransportPolicy: 'all', bundlePolicy: 'max-bundle'}); } : undefined, writable: false, configurable: false, enumerable: false});
  ['RTCPeerConnection', 'webkitRTCPeerConnection', 'mozRTCPeerConnection', 'RTCDataChannel', 'RTCIceCandidate',
    'RTCSessionDescription', 'RTCRtpSender', 'RTCRtpReceiver', 'RTCRtpTransceiver', 'RTCDtlsTransport', 'RTCIceTransport',
    'RTCSctpTransport', 'RTCCertificate', 'RTCDTMFSender', 'RTCEncodedAudioFrame', 'RTCEncodedVideoFrame'
  ].forEach(function (name) {
    try { Object.defineProperty(window, name, {value: undefined, writable: false, configurable: false, enumerable: false}); } catch (_) {}
  });

  // Can this page read pixels back from a canvas? Tor Browser (and Firefox with
  // resistFingerprinting) blocks it and returns a blank image instead, so features that
  // re-draw images (photo editing, contact photos, generated pictures, the desktop
  // viewfinder, PNG and PDF exports) check this first and explain rather than produce
  // blank files. A small tolerance allows Brave's slight pixel noise.
  // Re-hide revealed secrets (keys, QR codes, passphrases) whenever the page goes to the
  // background: phones snapshot the screen for the app switcher at that moment.
  // Help links: one place for the documentation address. Each opens in a new tab with no
  // referrer (a Locker page must never tell the docs site anything) and says so.
  window.lockerHelpLink = function (page, key) {
    var T = function (k) { return window.lockerI18n ? window.lockerI18n.t(k) : k; };
    var a = document.createElement('a');
    // The documentation in the person's language: English at the root, others in folders.
    var lang = window.lockerI18n && window.lockerI18n.lang ? window.lockerI18n.lang() : 'en';
    var dir = lang && lang !== 'en' ? String(lang).toLowerCase() + '/' : '';
    a.setAttribute('data-help', page || ''); a.href = (window.lockerDocsBase || 'https://privacysafe.app/docs/locker/') + dir + (page || ''); a.target = '_blank'; a.rel = 'noopener noreferrer'; a.className = 'help-link';
    var t = document.createElement('span'); t.textContent = T(key || 'hpHow');
    var sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = ' ' + T('newTab');
    a.append(t, sr); return a;
  };
  // Light and dark themes. Automatic (the default) follows the device, and changes with
  // it; Light or Dark is remembered on this device (a display preference only). Set here,
  // before the page is drawn, so there is no flash of the other theme.
  var THEME_KEY = 'locker-theme';
  // Light or Dark only when the person chose one; otherwise follow the device (nothing stored).
  function themePref() { try { var v = localStorage.getItem(THEME_KEY); return v === 'light' || v === 'dark' ? v : null; } catch (_) { return null; } }
  function applyTheme() {
    var p = themePref(), mq = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)');
    // The device's setting unless the person chose Light or Dark (some people need light to read).
    var t = p || (mq && mq.matches ? 'light' : 'dark');
    document.documentElement.setAttribute('data-theme', t);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'light' ? '#FAF9F5' : '#1A1916');
  }
  applyTheme();
  if (window.matchMedia) { var mql = window.matchMedia('(prefers-color-scheme: light)'); var onSys = function () { if (!themePref()) applyTheme(); }; if (mql.addEventListener) mql.addEventListener('change', onSys); else if (mql.addListener) mql.addListener(onSys); }
  document.addEventListener('DOMContentLoaded', applyTheme);
  window.lockerTheme = {
    get: function () { return themePref() || 'auto'; },
    set: function (mode) { try { if (mode === 'light' || mode === 'dark') localStorage.setItem(THEME_KEY, mode); else localStorage.removeItem(THEME_KEY); /* Automatic is the default: nothing stored */ } catch (_) {} applyTheme(); }
  };
  var concealers = [];
  window.lockerOnConceal = function (node, fn) { concealers.push([node, fn]); };
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'hidden') return;
    concealers = concealers.filter(function (c) { return c[0] && c[0].isConnected; });
    concealers.forEach(function (c) { try { c[1](); } catch (_) {} });
  });

  var readable = null;
  window.lockerCanReadCanvas = function () {
    if (readable !== null) return readable;
    try {
      var c = document.createElement('canvas'); c.width = c.height = 4;
      var g = c.getContext('2d'), want = [[200, 30, 60], [20, 160, 90], [40, 70, 220], [250, 250, 10]];
      want.forEach(function (rgb, i) { g.fillStyle = 'rgb(' + rgb.join(',') + ')'; g.fillRect((i % 2) * 2, (i >> 1) * 2, 2, 2); });
      var d = g.getImageData(0, 0, 4, 4).data;
      readable = want.every(function (rgb, i) {
        var o = (((i >> 1) * 2) * 4 + (i % 2) * 2) * 4;
        return Math.abs(d[o] - rgb[0]) <= 4 && Math.abs(d[o + 1] - rgb[1]) <= 4 && Math.abs(d[o + 2] - rgb[2]) <= 4;
      });
    } catch (_) { readable = false; }
    return readable;
  };
}());

// Footer: Help and Privacy & Terms in view; everything else (and the license line) under More.
document.addEventListener('click', function (e) {
  var b = e.target && e.target.closest && e.target.closest('.foot-more-btn');
  if (!b) return;
  var open = b.getAttribute('aria-expanded') !== 'true', panel = document.getElementById(b.getAttribute('aria-controls'));
  b.setAttribute('aria-expanded', String(open)); if (panel) panel.hidden = !open;
});

// The "Oops!" computer for errors: plays once and stops; a still frame for people who
// prefer reduced motion. Decorative: the message beside it says what happened.
window.lockerOops = function () {
  var pic = document.createElement('picture'); pic.className = 'oops';
  var still = document.createElement('source'); still.media = '(prefers-reduced-motion: reduce)'; still.srcset = './img/oops-computer-still.png';
  var img = document.createElement('img'); img.src = './img/oops-computer.gif'; img.alt = ''; img.width = 160; img.height = 160; img.decoding = 'async';
  pic.appendChild(still); pic.appendChild(img); return pic;
};

// Unsent drafts: if a memo, formatted memo or contact card has text, leaving the page asks
// first. Nothing is saved anywhere (Locker never stores contents); this only warns.
window.addEventListener('beforeunload', function (e) {
  var fields = document.querySelectorAll('main textarea:not([readonly]), #contact-name');
  var dirty = Array.prototype.some.call(fields, function (f) { return f.offsetParent && String(f.value || '').trim(); });
  if (dirty) { e.preventDefault(); e.returnValue = ''; }
});

// Screen security (on unless turned off in Settings), after Signal's: what a web page can do.
//  - When the page is hidden (switching apps or tabs, the app switcher, locking the phone),
//    Locker's whole screen is replaced by a plain panel, so previews and background captures
//    show nothing.
//  - Text fields opt out of spellcheck (enhanced spellcheck can send text to a server) and of
//    writing-assistant extensions; the page opts out of browser translation (index.html), which
//    can send decrypted text to a translation server. Locker has 17 languages of its own.
// A web page can't block screenshots or an operating system's AI assistant reading the screen.
(function () {
  var KEY = 'locker-screen-security';
  function on() { try { return localStorage.getItem(KEY) !== 'off'; } catch (_) { return true; } }
  function veil(hide) {
    var el = document.documentElement;
    if (hide && on()) {
      var t = window.lockerI18n ? window.lockerI18n.t('ssHidden') : 'Hidden while you’re away';
      if (document.body) document.body.setAttribute('data-veil', t);
      el.classList.add('locker-veiled');
    } else el.classList.remove('locker-veiled');
  }
  document.addEventListener('visibilitychange', function () { veil(document.visibilityState === 'hidden'); });
  window.addEventListener('pagehide', function () { veil(true); });
  window.addEventListener('pageshow', function () { veil(document.visibilityState === 'hidden'); });
  window.addEventListener('focus', function () { if (document.visibilityState === 'visible') veil(false); });   // never stuck hidden
  var FIELD = 'textarea, input[type="text"], input[type="search"], input[type="password"], input[type="url"], input[type="email"], input:not([type]), [contenteditable=""], [contenteditable="true"]';
  function guard(el) {
    if (el.getAttribute('data-locker-guarded')) return;
    el.setAttribute('data-locker-guarded', '1');
    el.spellcheck = false; el.setAttribute('spellcheck', 'false'); el.setAttribute('autocorrect', 'off'); el.setAttribute('autocapitalize', 'off'); el.setAttribute('autocomplete', 'off'); el.setAttribute('translate', 'no'); el.setAttribute('writingsuggestions', 'false');
    el.setAttribute('data-gramm', 'false'); el.setAttribute('data-gramm_editor', 'false'); el.setAttribute('data-enable-grammarly', 'false'); el.setAttribute('data-lt-active', 'false');
  }
  function sweep(root) { if (root.matches && root.matches(FIELD)) guard(root); if (root.querySelectorAll) root.querySelectorAll(FIELD).forEach(guard); }
  function start() {
    sweep(document);
    new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) sweep(n); }); }); }).observe(document.documentElement, {childList: true, subtree: true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.lockerScreenSecurity = {
    get: on,
    set: function (v) { try { if (v) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off'); } catch (_) {} if (v) sweep(document); }
  };
})();
