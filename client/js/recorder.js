/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Voice memos and videos, recorded in this browser with MediaRecorder. Nothing is
 * sent anywhere while recording; the result goes through the same Lock it step as
 * any file, encrypted on this device.
 *
 *   record({kind: 'voice' | 'video'}) -> Promise<Blob with .name, or null>
 *   available(kind) -> boolean
 *
 * Limits (time and size): voice memos stop at 15 minutes or 20 MB, videos at
 * 3 minutes or 90 MB, whichever comes first.
 *
 * Ultrasonic guard (js/ultrasonic.js): while the microphone is open, near-ultrasonic
 * tones (17.8 to 24.2 kHz, used by tracking beacons and audio side channels) are watched
 * for. If one is heard, the microphone and camera turn off at once, the recording is
 * deleted, and the person is told why. The browser's echo cancellation, noise
 * suppression and gain control are turned off so those frequencies aren't filtered
 * away before they can be checked.
 *
 * The microphone and camera also turn off as soon as recording stops, the sheet
 * closes, or the tab is hidden.
 */
(function () {
  'use strict';
  function T(k, v) { return window.lockerI18n ? window.lockerI18n.t(k, v) : k; }
  var SVGNS = 'http://www.w3.org/2000/svg';
  var LIMITS = {voice: {seconds: 15 * 60, bytes: 20 * 1000 * 1000}, video: {seconds: 3 * 60, bytes: 90 * 1000 * 1000}};
  var TYPES = {
    voice: ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4'],
    video: ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4']
  };
  var AUDIO = {echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1};
  function khz(hz) {
    var lang = window.lockerI18n ? window.lockerI18n.lang() : undefined;
    try { return new Intl.NumberFormat(lang, {minimumFractionDigits: 1, maximumFractionDigits: 1}).format(hz / 1000); } catch (_) { return (hz / 1000).toFixed(1); }
  }

  function pickType(kind) {
    if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
    for (var i = 0; i < TYPES[kind].length; i++) if (MediaRecorder.isTypeSupported(TYPES[kind][i])) return TYPES[kind][i];
    return '';
  }
  function available(kind) {
    return !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder && (window.AudioContext || window.webkitAudioContext) && pickType(kind));
  }
  function ext(type) { return /^audio\/webm/.test(type) ? 'webm' : /ogg/.test(type) ? 'ogg' : /^audio\/mp4/.test(type) ? 'm4a' : /^video\/webm/.test(type) ? 'webm' : 'mp4'; }
  function clock(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function mb(n) { return window.lockerI18n ? window.lockerI18n.size(Math.max(1024, n)) : Math.max(1, Math.round(n / 1024)) + ' KB'; }   // binary units, shown as KB/MB
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function icon(name) {
    var s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    var u = document.createElementNS(SVGNS, 'use'); u.setAttribute('href', './img/icons.svg#i-' + name); s.appendChild(u); return s;
  }
  function button(cls, label, iconName) { var b = el('button', cls); b.type = 'button'; if (iconName) b.appendChild(icon(iconName)); b.appendChild(el('span', '', label)); return b; }

  function record(opts) {
    var kind = opts && opts.kind === 'video' ? 'video' : 'voice', limit = LIMITS[kind], type = pickType(kind);
    if (!available(kind)) return Promise.resolve(null);
    return new Promise(function (resolve) {
      var last = document.activeElement, stream = null, rec = null, chunks = [], bytes = 0, started = 0, timer = 0, raf = 0, voice = null;
      var actx = null, analyser = null, guard = null, settled = false, result = null, resultURL = null, facing = 'user', stopNote = '';
      var overlay = el('div', 'camera-overlay'), card = el('div', 'camera-card recorder-card recorder-' + kind);
      card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true');
      var h = el('h2', '', T(kind === 'voice' ? 'recVoice' : 'recVideo')); h.id = 'rec-title'; h.tabIndex = -1; card.setAttribute('aria-labelledby', h.id);
      var stage = el('div', kind === 'video' ? 'camera-stage' : 'recorder-stage');
      var video = el('video', 'camera-video mirror'); video.muted = true; video.playsInline = true; video.autoplay = true; video.setAttribute('playsinline', '');
      var meter = el('div', 'rec-meter'), bar = el('span', 'rec-meter-bar'); meter.appendChild(bar); meter.setAttribute('aria-hidden', 'true');
      var time = el('p', 'rec-time', '0:00'), size = el('span', 'rec-size', '');
      var limitText = el('p', 'muted small rec-limit', T('recLimit', {t: clock(limit.seconds), s: mb(limit.bytes)}));
      if (kind === 'video') stage.append(video, el('span', 'rec-dot')); else stage.append(icon('mic'), meter);
      var guardLine = el('p', 'rec-guard'); guardLine.setAttribute('role', 'status');
      var status = el('p', 'camera-status'); status.setAttribute('role', 'status');
      var preview = el(kind === 'video' ? 'video' : 'audio', 'rec-preview'); preview.controls = true; preview.hidden = true; preview.setAttribute('playsinline', '');
      var row = el('div', 'camera-buttons');
      var start = button('btn primary', T('recStart'), 'record'), stop = button('btn primary rec-stop', T('recStop'), 'stop');
      var use = button('btn primary', T('recUse'), 'check'), again = button('btn ghost', T('recAgain')), flip = button('btn ghost', T('camSwitch')), cancel = button('btn ghost', T('cancel'));
      [start, stop, use, again, flip].forEach(function (b) { b.hidden = true; });
      row.append(start, stop, use, again, flip, cancel);
      var head = el('div', 'rec-head'); head.append(time, size);
      // Voice changer: changes happen on this device; only the changed voice is recorded.
      // One native list (the phone's own picker), grouped Disguise and Fun, switchable while
      // recording; the choice is not remembered, so every recording starts natural.
      var voices = el('div', 'rec-voices'); voices.hidden = true;
      var selId = 'rec-voice-' + Math.random().toString(36).slice(2), lab = el('label', 'rec-voice-label', T('vcLabel')); lab.htmlFor = selId;
      var sel = document.createElement('select'); sel.id = selId; sel.className = 'field rec-voice-select';
      [['vcPrivacy', function (x) { return x.privacy || x.id === 'natural'; }], ['vcFun', function (x) { return !x.privacy && x.id !== 'natural'; }]].forEach(function (g) {
        var og = document.createElement('optgroup'); og.label = T(g[0]);
        (window.lockerVoice ? window.lockerVoice.presets : []).filter(g[1]).forEach(function (pr) {
          var o = document.createElement('option'); o.value = pr.id; o.textContent = T(pr.label); o.selected = pr.id === 'natural'; og.appendChild(o);
        });
        sel.appendChild(og);
      });
      sel.addEventListener('change', function () { if (voice) voice.use(sel.value); });
      var vrow = el('div', 'rec-voice-row'); vrow.append(lab, sel);
      voices.append(vrow, el('p', 'rec-voice-note muted small', T('vcNote')));
      card.append(h, stage, head, voices, preview, guardLine, status, row, limitText);
      overlay.appendChild(card);
      var behind = [].filter.call(document.body.children, function (n) { return n.tagName !== 'SCRIPT'; });
      behind.forEach(function (n) { n.setAttribute('inert', ''); });
      document.body.appendChild(overlay); document.body.classList.add('camera-open');

      function off() {
        clearInterval(timer); cancelAnimationFrame(raf); timer = raf = 0;
        if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (_) {} }
        if (voice) { voice.dispose(); voice = null; } voices.hidden = true;
        if (stream) stream.getTracks().forEach(function (t) { try { t.stop(); } catch (_) {} });
        stream = null; video.srcObject = null;
        if (actx) { try { actx.close(); } catch (_) {} actx = null; }
        overlay.classList.remove('is-live'); bar.style.transform = 'scaleX(0)'; card.classList.remove('is-recording');
      }
      function done(v) {
        if (settled) return; settled = true; off();
        // The preview's address is always released; the recording itself goes on as a Blob.
        if (resultURL) { preview.removeAttribute('src'); try { preview.load(); } catch (_) {} URL.revokeObjectURL(resultURL); resultURL = null; }
        overlay.remove(); document.body.classList.remove('camera-open');
        behind.forEach(function (n) { n.removeAttribute('inert'); });
        document.removeEventListener('visibilitychange', onHidden);
        if (last && document.contains(last) && last.focus) last.focus();
        resolve(v);
      }
      // Leaving the tab stops recording (and turns everything off); what was recorded is kept.
      function onHidden() { if (document.hidden && stream) { stopNote = T('recHidden'); if (rec && rec.state === 'recording') rec.stop(); else off(); } }
      document.addEventListener('visibilitychange', onHidden);

      function listen() {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        actx = new Ctx();
        var src = actx.createMediaStreamSource(stream);
        // The audio path always matches the list (after Record again or a camera flip too).
        if (window.lockerVoice) { try { voice = window.lockerVoice.create(actx, src); voice.use(sel.value || 'natural'); voices.hidden = false; } catch (_) { if (voice) { try { voice.dispose(); } catch (_) {} } voice = null; } }
        analyser = actx.createAnalyser(); analyser.fftSize = 8192; analyser.smoothingTimeConstant = 0.2; analyser.minDecibels = -140; analyser.maxDecibels = 0;
        src.connect(analyser);
        guard = window.lockerUltrasonic.guard({sampleRate: actx.sampleRate, fftSize: analyser.fftSize, frames: 4});
        guardLine.replaceChildren(icon(guard.canHear ? 'check' : 'warn'), el('span', '', guard.canHear ? T('usOn') : T('usCant')));
        guardLine.className = 'rec-guard' + (guard.canHear ? '' : ' is-warn');
        var freq = new Float32Array(analyser.frequencyBinCount), wave = new Float32Array(analyser.fftSize), lastCheck = 0;
        (function tick(now) {
          if (!stream) return;
          if (now - lastCheck > 90) {
            lastCheck = now;
            analyser.getFloatFrequencyData(freq);
            var hit = guard.push(freq);
            if (hit) return tripped(hit);
            analyser.getFloatTimeDomainData(wave);
            var peak = 0; for (var i = 0; i < wave.length; i += 16) peak = Math.max(peak, Math.abs(wave[i]));
            bar.style.transform = 'scaleX(' + Math.min(1, peak * 1.6).toFixed(3) + ')';
          }
          raf = requestAnimationFrame(tick);
        }(0));
      }
      // Ultrasonic tone heard: everything off, recording deleted, explain why.
      function tripped(hit) {
        chunks = []; bytes = 0; result = null;
        if (rec) { rec.ondataavailable = null; rec.onstop = null; }
        off();
        card.classList.add('is-tripped');
        guardLine.className = 'rec-guard is-alert'; guardLine.setAttribute('role', 'alert');
        guardLine.replaceChildren(icon('warn'), el('span', '', T('usTripped', {hz: khz(hit.hz)})));
        status.textContent = '';
        start.hidden = stop.hidden = use.hidden = flip.hidden = true; again.hidden = false; again.querySelector('span').textContent = T('recTryAgain');
        preview.hidden = true; again.focus();
      }

      function open() {
        status.textContent = T('recStarting'); guardLine.textContent = '';
        card.classList.remove('is-tripped'); guardLine.setAttribute('role', 'status');
        var c = {audio: AUDIO};
        if (kind === 'video') c.video = {facingMode: {ideal: facing}, width: {ideal: 1280}, height: {ideal: 720}, frameRate: {ideal: 30}};
        return navigator.mediaDevices.getUserMedia(c).then(function (s) {
          if (settled) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
          stream = s; overlay.classList.add('is-live');
          if (kind === 'video') { video.srcObject = s; video.classList.toggle('mirror', facing === 'user'); video.play().catch(function () {}); }
          listen();
          status.textContent = '';
          if (kind === 'video' && navigator.mediaDevices.enumerateDevices) navigator.mediaDevices.enumerateDevices().then(function (l) {
            flip.hidden = l.filter(function (d) { return d.kind === 'videoinput'; }).length < 2 || !!(rec && rec.state === 'recording');
          }).catch(function () {});
          // Voice memos start right away (quick to capture); videos wait for Record so they can be framed.
          if (kind === 'voice') begin(); else { start.hidden = false; start.focus(); }
        }).catch(function (err) {
          var n = err && err.name;
          status.textContent = n === 'NotAllowedError' || n === 'SecurityError' ? T(kind === 'voice' ? 'micDenied' : 'camDenied') : n === 'NotFoundError' ? T(kind === 'voice' ? 'micNone' : 'camNone') : T('recFailed');
          cancel.focus();
        });
      }
      function begin() {
        chunks = []; bytes = 0; stopNote = '';
        // Fail closed: if a disguise is selected, record only once it is really running; never fall
        // back to the natural microphone audio (AUD-027).
        var wanted = sel.value || 'natural';
        if (wanted !== 'natural') {
          var live = voice && voice.current() === wanted && voice.stream.getAudioTracks().some(function (t) { return t.readyState === 'live'; }) && actx && actx.state !== 'closed';
          if (!live) { status.textContent = T('vcFailed').replace('{v}', T('vcNatural')); again.hidden = false; start.hidden = true; return; }
        }
        // Record the changed voice (with the camera's video, for videos); the original audio is never recorded.
        var recStream = voice ? new MediaStream(stream.getVideoTracks().concat(voice.stream.getAudioTracks())) : stream;
        try { rec = new MediaRecorder(recStream, {mimeType: type, audioBitsPerSecond: kind === 'voice' ? 48000 : 64000, videoBitsPerSecond: kind === 'video' ? 2000000 : undefined}); }
        catch (_) { status.textContent = T('recFailed'); return; }
        rec.ondataavailable = function (e) {
          if (!e.data || !e.data.size) return;
          chunks.push(e.data); bytes += e.data.size; size.textContent = mb(bytes);
          if (bytes >= limit.bytes * 0.97 && rec.state === 'recording') { stopNote = T('recSizeLimit'); rec.stop(); }
        };
        rec.onstop = function () {
          var keep = chunks.slice(); off();
          if (!keep.length) { status.textContent = T('recFailed'); again.hidden = false; return; }
          result = new Blob(keep, {type: (rec.mimeType || type).split(';')[0]});
          result.name = (kind === 'voice' ? 'Voice memo.' : 'Video.') + ext(rec.mimeType || type);
          resultURL = URL.createObjectURL(result); preview.src = resultURL; preview.hidden = false;
          if (kind === 'video') stage.hidden = true;
          time.textContent = clock((Date.now() - started) / 1000); size.textContent = mb(result.size);
          status.textContent = stopNote || T('recDone');
          stop.hidden = flip.hidden = true; use.hidden = again.hidden = false; again.querySelector('span').textContent = T('recAgain');
          use.focus();
        };
        rec.start(1000); started = Date.now();
        card.classList.add('is-recording');
        start.hidden = true; flip.hidden = true; stop.hidden = false; stop.focus();
        timer = setInterval(function () {
          var s = (Date.now() - started) / 1000; time.textContent = clock(s) + ' / ' + clock(limit.seconds);
          if (s >= limit.seconds && rec.state === 'recording') { stopNote = T('recTimeLimit'); rec.stop(); }
        }, 250);
      }
      start.addEventListener('click', begin);
      stop.addEventListener('click', function () { if (rec && rec.state === 'recording') rec.stop(); card.classList.remove('is-recording'); });
      use.addEventListener('click', function () { done(result); });
      again.addEventListener('click', function () {
        if (resultURL) { URL.revokeObjectURL(resultURL); resultURL = null; }
        result = null; preview.hidden = true; preview.removeAttribute('src'); stage.hidden = false; use.hidden = again.hidden = true;
        time.textContent = '0:00'; size.textContent = ''; card.classList.remove('is-recording'); open();
      });
      flip.addEventListener('click', function () { facing = facing === 'user' ? 'environment' : 'user'; off(); open(); });
      cancel.addEventListener('click', function () { done(null); });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); done(null); return; }
        if (e.key !== 'Tab') return;
        var f = [].filter.call(card.querySelectorAll('button:not([disabled]), audio, video[controls]'), function (n) { return !n.hidden && n.offsetParent !== null; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      });
      h.focus();
      open();
    });
  }

  window.lockerRecorder = {record: record, available: available, LIMITS: LIMITS};
}());
