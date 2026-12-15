// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Sounds from the PrivacySafe sound suite (CC0): short cues for finished, failed and waiting
// moments. On unless turned off in Settings. Always silent while Locker is guarding against
// people nearby (Secrets, the access screen, a revealed key, QR code or passphrase, camera
// codes) and while the page is hidden: a sound there would draw eyes to the screen.
(function () {
  'use strict';
  var KEY = 'locker-sounds', VOLUME = 0.55, WAIT_AFTER_MS = 1200;
  function enabled() { try { return localStorage.getItem(KEY) !== 'off'; } catch (_) { return true; } }
  function visible(el) { return !!(el && el.offsetParent !== null && !el.hidden); }
  function quiet() {
    if (document.visibilityState !== 'visible') return true;
    if (/^#secret/.test(location.hash || '')) return true;
    if (visible(document.getElementById('locker-access-overlay'))) return true;
    var shown = document.querySelectorAll('[aria-pressed="true"], .share-qr-more[open], .lt-qr, .lt-words:not([hidden])');
    for (var i = 0; i < shown.length; i++) if (visible(shown[i])) return true;
    return false;
  }
  var canOgg = (function () { try { return !!document.createElement('audio').canPlayType('audio/ogg; codecs="vorbis"'); } catch (_) { return false; } })();
  var LOOPS = {call_outgoing: 1, setup_music: 1};
  function src(name) { return './sounds/' + name + (LOOPS[name] && canOgg ? '.ogg' : '.mp3'); }   // Ogg loops without a gap
  // The sender's Done screen opens their own Locker as a preview right after "file_sent";
  // "unlock" is for recipients, so it's skipped just after the sender's own upload.
  var sentAt = 0;
  function play(name) {
    if (name === 'file_sent') sentAt = Date.now();
    if (name === 'unlock' && Date.now() - sentAt < 10000) return null;
    if (!enabled() || quiet()) return null;
    try { var a = new Audio(src(name)); a.volume = VOLUME; var p = a.play(); if (p && p.catch) p.catch(function () {}); return a; } catch (_) { return null; }
  }
  // Waiting: music loops while something slow runs, starting only if it takes longer than a
  // moment: the Dukas ringback while encrypting and uploading, the Strauss (Also sprach
  // Zarathustra) while downloading and decrypting.
  var waitTimer = null, waitAudio = null;
  function wait(on, music) {
    clearTimeout(waitTimer); waitTimer = null;
    if (waitAudio) { try { waitAudio.pause(); } catch (_) {} waitAudio = null; }
    if (!on) return;
    waitTimer = setTimeout(function () { waitAudio = play(music || 'call_outgoing'); if (waitAudio) waitAudio.loop = true; }, WAIT_AFTER_MS);
  }
  // Stop at once if the page is hidden or a quiet moment begins (the loop must not continue there).
  document.addEventListener('visibilitychange', function () { if (document.visibilityState !== 'visible' && waitAudio) { try { waitAudio.pause(); } catch (_) {} } });
  window.addEventListener('hashchange', function () { if (waitAudio && quiet()) { try { waitAudio.pause(); } catch (_) {} } });
  window.lockerSound = {
    play: play, wait: wait, enabled: enabled, quiet: quiet,
    set: function (on) { try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off'); } catch (_) {} if (!on) wait(false); }
  };
})();
