/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Local Transfer: share directly with a nearby device.
 *
 * Nearby (opt-in beta): exchange bounded offer/answer QR frames directly between
 * devices, then compare a transcript-derived short authentication string. No signaling
 * server, STUN, TURN, room, or Internet-sharing fallback. Files use the existing queue.
 * Camera codes carry connection metadata in Nearby, not file content; keep them private.
 *
 * Camera codes (no network at all): screen to camera, with nothing sent over the internet. The sender's screen cycles QR codes; the receiver's camera reads them
 * in any order. Unlike plain optical transfer, every code carries only ciphertext: the
 * file is encrypted (AES-256-GCM) with a key stretched (PBKDF2-SHA-256, 600,000 rounds)
 * from four words that the sender shows separately, hidden until Show, and the receiver
 * types. A camera recording the screen gets nothing it can open without the words.
 * Reading codes uses the browser's own QR reader (BarcodeDetector) where it exists.
 * Everything stays in memory; the camera runs only while receiving. Route: #local
 */
'use strict';
lockerApp.modules.addmodule({
  name: 'localtransfer',
  route: function (routeroot, route) { if (route === 'local') return this },
  init: function () {}, initroute: function () {},
  unrender: function () { this.stop(); window.lockerNearbyOptIn = false; this.nearEnabled = false },
  MAX: 1048576, NEAR_MAX: 524288000, CHUNK: 700, ROUNDS: 600000,   // 1 MiB and 500 MiB (shown as 1 MB and 500 MB)
  EMO: ["🐶", "🐱", "🐘", "🐰", "🐧", "🐢", "🐙", "🦋", "🦊", "🐔", "🐸", "🐬", "🦀", "🐼", "🐞", "🐵", "🦖", "🐝", "🐍", "🍎", "🍌", "🍓", "🍉", "🍕", "🎂", "🍦", "🍿", "🥕", "🌽", "🍇", "🍍", "🍒", "🍔", "🥚", "🌻", "🌳", "🍄", "🌈", "🌞", "🌙", "☘️", "🚀", "🚲", "🚗", "🚂", "🚁", "🔑", "🔒", "🔨", "🎸", "🏀", "💡", "🤖", "👻", "💻", "📱", "👑", "🎲", "🎩", "💎", "🧩", "📷", "🎧", "🔋"],
  EMO_NAMES: ["dog", "cat", "elephant", "rabbit", "penguin", "turtle", "octopus", "butterfly", "fox", "chicken", "frog", "dolphin", "crab", "panda", "ladybug", "monkey", "dinosaur", "bee", "snake", "apple", "banana", "strawberry", "watermelon", "pizza", "cake", "ice cream", "popcorn", "carrot", "corn", "grapes", "pineapple", "cherries", "hamburger", "egg", "sunflower", "tree", "mushroom", "rainbow", "sun", "moon", "three-leaf clover", "rocket", "bicycle", "car", "train", "helicopter", "key", "lock", "hammer", "guitar", "basketball", "light bulb", "robot", "ghost", "laptop", "smartphone", "crown", "dice", "top hat", "diamond", "puzzle piece", "camera", "headphones", "battery"],
  stop: function () {
    this.generation = (this.generation || 0) + 1;
    if (this.deadline) { clearTimeout(this.deadline); this.deadline = null }
    if (this.nearQueue) { this.nearQueue.dispose(); this.nearQueue = null }
    if (this.nearURLs) { this.nearURLs.forEach(function (u) { URL.revokeObjectURL(u) }); this.nearURLs = null }
    if (this.objectURL) { URL.revokeObjectURL(this.objectURL); this.objectURL = null }
    if (this.timer) { clearInterval(this.timer); this.timer = null }
    if (this.scan) { clearTimeout(this.scan); this.scan = null }
    if (this.stream) { this.stream.getTracks().forEach(function (t) { t.stop() }); this.stream = null }
    if (this.pc) { try { this.pc.close() } catch (e) {} this.pc = null }
  },
  T: function (k, v) { return window.lockerI18n ? window.lockerI18n.t(k, v) : k },
  b64: function (u) { var s = ''; for (var i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') },
  unb64: function (t) { var s = atob(t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4)), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u },
  norm: function (w) { return String(w || '').normalize('NFKC').toLowerCase().replace(/[^a-z]+/g, ' ').trim() },
  WORDS: 4,
  key: function (words, salt) {
    var self = this
    return crypto.subtle.importKey('raw', new TextEncoder().encode(self.norm(words)), 'PBKDF2', false, ['deriveKey']).then(function (k) {
      return crypto.subtle.deriveKey({name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: self.ROUNDS}, k, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt'])
    })
  },
  opticalKey: async function (secret, salt) {
    if (!(secret instanceof Uint8Array) || secret.length !== 32 || salt.length !== 16) throw Error('Invalid optical key');
    var k = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-512',salt:salt,info:new TextEncoder().encode('PrivacySafe Locker enhanced optical v2')},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  },
  render: function (view) {
    var self = this, T = this.T.bind(this)
    this.stop(); this.nearEnabled = false; window.lockerNearbyOptIn = false
    var wrap = $('<div>').addClass('wrap view-local').prop('id', 'localview')
    wrap.append($('<div>').addClass('home-head').append($('<h1>').prop('tabindex', -1).text(T('ltTitle'))).append($('<p>').addClass('lead sr-only').text(T('ltLead'))))
    var choose = $('<div>').addClass('lt-choose')
    choose.append($('<button>').prop('type', 'button').addClass('btn primary').text(T('ltSend')).on('click', function () { self.sendForm(body) }))
    choose.append($('<button>').prop('type', 'button').addClass('btn ghost').text(T('ltReceive')).on('click', function () { self.nearEnabled ? self.nearReceive(body) : self.receive(body) }))
    var body = $('<div>').addClass('lt-body')
    // Two ways, chosen up front, each with its limits: Nearby (beta) where the server offers
    // it and this browser can use it, and camera codes, which always work.
    var method = $('<fieldset>').addClass('lt-method')
    method.append($('<legend>').addClass('field-label').text(T('ltMethod')))
    function option(id, name, caveat) {
      var r = $('<input>').attr({type: 'radio', name: 'lt-method', id: id})
      var lab = $('<label>').addClass('lt-option').prop('for', id).append(r, $('<span>').append($('<strong>').text(name), $('<small>').text(caveat)))
      method.append(lab); return r
    }
    var consent = option('lt-nearby-beta', T('ltNearbyName'), T('ltNearbyCaveat'))
    var codes = option('lt-codes', T('ltCodesName'), T('ltCodesCaveat'))
    var nearNote = $('<p>').addClass('muted small lt-near-note').text(T('nbBetaWarning'))
    method.append(nearNote)
    codes.prop('checked', true); consent.prop('disabled', true); consent.closest('label').addClass('is-off'); nearNote.prop('hidden', true)
    wrap.append(method, choose, body, $('<p>').addClass('muted small lt-how').append($('<span>').addClass('sr-only').text(T('ltPrivacy') + ' ')).append(window.lockerHelpLink ? window.lockerHelpLink('local-transfer.html') : ''))
    function pick() {
      self.stop(); self.nearEnabled = consent.prop('checked'); window.lockerNearbyOptIn = self.nearEnabled
      nearNote.prop('hidden', !self.nearEnabled); body.empty()
    }
    consent.on('change', pick); codes.on('change', pick)
    fetch('./settings.json', {credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store'}).then(function (r) { return r.json() }).then(function (s) {
      // On by default where the server offers it and the browser can use it (beta, labeled as such); anyone can switch it off here.
      // Only where it can work: it needs a QR reader and a camera, like camera codes (otherwise Receive explains what is missing).
      if (s.nearby_beta === true && window.lockerNearbyPeer && location.hostname.slice(-6) !== '.onion' && ('BarcodeDetector' in window) && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) { consent.prop('disabled', false).prop('checked', true); consent.closest('label').removeClass('is-off'); nearNote.prop('hidden', false); self.nearEnabled = true; window.lockerNearbyOptIn = true }
      // Offered by the server but not usable in this browser: say why. Not offered: not shown.
      else if (s.nearby_beta === true) consent.closest('label').find('small').text(T('nbUnavailable'))
      else consent.closest('label').prop('hidden', true)
    }).catch(function () {})
    view.html('').append(wrap)
    wrap.find('h1')[0].focus()
  },
  sendForm: function (body) {
    var self = this, T = this.T.bind(this)
    this.stop(); body.empty()
    var fileIn = $('<input>').attr({type: 'file', id: 'lt-file'}).addClass('field')
    if (this.nearEnabled) fileIn.prop('multiple', true)
    var preview = $('<ol>').addClass('lt-queue-preview').prop('hidden', !this.nearEnabled), selected = []
    function drawQueue(focusIndex, focusAction) {
      preview.empty()
      selected.forEach(function (f, index) {
        var name = window.lockerFileSafety ? window.lockerFileSafety.cleanName(f.name) : 'File'
        var row = $('<li>').append($('<span>').addClass('lt-queue-name').text(name + ' (' + Math.ceil(f.size / 1000) + ' KB)'))
        var controls = $('<div>').addClass('lt-queue-controls')
        ;[['nbMoveUp',-1],['nbMoveDown',1],['nbRemove',0]].forEach(function (pair) {
          var key=pair[0], delta=pair[1], target=index+delta
          var button=$('<button>').attr({type:'button','data-action':key,'aria-label':T(key)+': '+name}).addClass('btn ghost small').text(T(key))
          button.prop('disabled',delta!==0&&(target<0||target>=selected.length))
          button.on('click',function(){
            selected=lockerNearbyEditQueue(selected,index,delta)
            drawQueue(delta===0?Math.min(index,selected.length-1):target,key)
            said.text(T('nbQueueUpdated',{n:selected.length}))
          });controls.append(button)
        });preview.append(row.append(controls))
      })
      if(focusIndex!==undefined){var row=preview.find('li')[focusIndex], button=row&&row.querySelector('[data-action="'+focusAction+'"]:not(:disabled)');if(!button&&row)button=row.querySelector('button:not(:disabled)');(button||fileIn[0]).focus()}
    }
    if (this.nearEnabled) fileIn.on('change', function () {
      var files=Array.from(fileIn[0].files || [])
      fileIn.val('')
      if(files.length+selected.length>16||files.concat(selected).reduce(function(n,f){return n+f.size},0)>self.NEAR_MAX){said.text(T('nbQueueLimit'));return}
      selected=selected.concat(files);drawQueue();said.text(T('nbQueueUpdated',{n:selected.length}))
    })
    var text = $('<textarea>').attr({id: 'lt-text', rows: 3, maxlength: 1000000}).addClass('field')
    var said = $('<p>').attr('role', 'status').addClass('muted small')
    var near = $('<button>').prop('type', 'button').addClass('btn primary').text(T('nbShowOffer'))
    var go = $('<button>').prop('type', 'button').addClass('btn ghost').text(T('ltStart'))
    body.append($('<label>').addClass('field-label').prop('for', 'lt-file').text(T('ltFile')), fileIn, preview,
      $('<label>').addClass('field-label').prop('for', 'lt-text').text(T('ltText')), text)
    if (this.nearEnabled) body.append($('<p>').addClass('muted small').text(T('nbQueueLimit')), near)
    var length = $('<select>').attr({id:'lt-word-count'}).addClass('field');
    for(var count=4;count<=24;count++)length.append($('<option>').val(String(count)).text(String(count)))
    var enhanced = $('<input>').attr({type:'checkbox',id:'lt-enhanced'});
    body.append($('<label>').attr('for','lt-word-count').addClass('field-label').text(T('pqLength')),length,
      $('<label>').attr('for','lt-enhanced').addClass('lock-check').append(enhanced,$('<span>').text(T('pqOpticalEnhanced'))),
      $('<p>').addClass('muted small').text(T('pqOpticalNote')),go.text(T('ltStart')), said)
    enhanced.on('change',function(){length.prop('disabled',enhanced.prop('checked'))})
    var pick = function (max) {
      var files = self.nearEnabled ? selected : (fileIn[0].files || []), f = files[0], t = text.val()
      if (files.length > 1) { said.text(T('nbQueueOptical')); return Promise.resolve(null) }
      if (f && f.size > max) { said.text(T(max === self.MAX ? 'ltTooBig' : 'nbTooBig')); return Promise.resolve(null) }
      return (f ? f.arrayBuffer().then(function (b) { return {name: f.name || 'File', type: f.type || 'application/octet-stream', data: new Uint8Array(b)} })
        : Promise.resolve(t ? {name: 'Note.txt', type: 'text/plain', data: new TextEncoder().encode(t)} : null)).then(function (item) {
          if (!item) { said.text(T('ltPickFirst')); return null }
          if (item.data.length > max) { said.text(T(max === self.MAX ? 'ltTooBig' : 'nbTooBig')); return null }
          return item
        })
    }
    near.on('click', function () {
      if (!self.nearEnabled) return
      var generation = self.generation
      var items = selected.slice(), note = text.val()
      if (!items.length && note) items = [new File([note], 'Note.txt', {type: 'text/plain'})]
      if (!items.length) { said.text(T('ltPickFirst')); return }
      if (items.length > 16 || items.reduce(function (n, f) { return n + f.size }, 0) > self.NEAR_MAX) { said.text(T('nbQueueLimit')); return }
      if (generation === self.generation && self.nearEnabled) self.nearSend(body, items)
    })
    go.on('click', function () {
      var generation = self.generation
      pick(self.MAX).then(function (item) { if (item && generation === self.generation) self.startSending(body, item, Number(length.val()), enhanced.prop('checked')) }).catch(function () { said.text(T('nbFailed')) })
    })
  },
  startSending: function (body, item, count, enhanced) {
    var self = this, T = this.T.bind(this), S = window.lockerSecrets, W = window.psafeWordlist, generation = this.generation
    // Four random words by default; enhanced mode uses a separate random key QR.
    // PBKDF2 slows guesses but does not eliminate this risk.
    count = Number.isInteger(count) && count >= 4 && count <= 24 ? count : this.WORDS;
    var secret = enhanced ? crypto.getRandomValues(new Uint8Array(32)) : null;
    var words = enhanced ? null : Array.apply(null, Array(count)).map(function () { return W.words[S.randomInt(W.words.length)] }).join(' ')
    var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), sid = this.b64(crypto.getRandomValues(new Uint8Array(6)))
    var enc = new TextEncoder(), name = enc.encode(String(item.name).slice(0, 200)), type = enc.encode(String(item.type).slice(0, 100)).subarray(0, 100)
    var plain = new Uint8Array(3 + name.length + type.length + item.data.length)
    plain[0] = name.length >> 8; plain[1] = name.length & 255; plain.set(name, 2); plain[2 + name.length] = type.length; plain.set(type, 3 + name.length); plain.set(item.data, 3 + name.length + type.length)
    body.empty().append($('<p>').attr('role', 'status').text(T('ltPreparing')))
    ;(enhanced ? this.opticalKey(secret, salt) : this.key(words, salt)).then(function (k) { return crypto.subtle.encrypt({name: 'AES-GCM', iv: iv}, k, plain) }).then(function (ct) {
      if (generation !== self.generation) return
      var data = self.b64(new Uint8Array(ct)), n = Math.ceil(data.length / self.CHUNK), head = self.b64(salt) + ':' + self.b64(iv)
      var frames = []; for (var i = 0; i < n; i++) frames.push((enhanced ? 'PSLT2:' : 'PSLT1:') + sid + ':' + i + '/' + n + ':' + head + ':' + data.slice(i * self.CHUNK, (i + 1) * self.CHUNK))
      var qr = $('<div>').addClass('lt-qr').attr({role: 'img', 'aria-label': T('ltCodesLabel')})
      var keyText = enhanced ? 'PSLK2:' + sid + ':' + self.b64(secret) : null; if(secret)secret.fill(0);
      var wordsBox = $('<code>').addClass('lt-words').attr('lang','en').text(words || '').prop('hidden', true)
      var show = $('<button>').prop('type', 'button').addClass('btn ghost small').attr('aria-pressed', 'false').text(T('spShow'))
      show.on('click', function () { var on = wordsBox.prop('hidden'); wordsBox.prop('hidden', !on); show.attr('aria-pressed', String(on)).text(on ? T('spHide') : T('spShow')) })
      if (window.lockerOnConceal) window.lockerOnConceal(wordsBox[0], function () { if (!wordsBox.prop('hidden')) show.trigger('click') })
      var stop = $('<button>').prop('type', 'button').addClass('btn ghost').text(T('ltStop')).on('click', function () { self.stop(); self.sendForm(body) })
      body.empty().append(qr, $('<p>').addClass('field-label').text(T('ltWordsLabel')), $('<div>').addClass('pass-row').append(show), wordsBox,
        $('<p>').addClass('muted small').text(T('ltWordsHelp', {n: String(n)})), stop)
      var at = 0
      var draw = function () { qr.html(window.lockerQRCodeSVG(frames[at], {max: 900, logo: false})); at = (at + 1) % n }
      if (enhanced) {
        var showingKey=false;
        var keyCap=$('<p>').addClass('share-qr-caption').text(T('qrKeyPrivate')).prop('hidden',true);
        body.empty().append(qr,keyCap,$('<p>').addClass('muted small').text(T('pqOpticalSeparate')),
          show.text(T('pqShowKey')).off('click').on('click',function(){
            showingKey=!showingKey;show.attr('aria-pressed',String(showingKey)).text(T(showingKey?'pqShowPayload':'pqShowKey'));
            keyCap.prop('hidden',!showingKey);
            qr.empty(); if(showingKey){qr.html(window.lockerQRCodeSVG(keyText,{max:900,logo:false}));}else draw();
          }),stop);
        var payloadDraw=draw; draw=function(){if(!showingKey)payloadDraw()};
        if(window.lockerOnConceal)window.lockerOnConceal(qr[0],function(){if(showingKey){showingKey=false;keyCap.prop('hidden',true);show.attr('aria-pressed','false').text(T('pqShowKey'));qr.empty();}});
      }
      draw(); self.timer = setInterval(draw, n > 1 ? 350 : 2000)
    }).catch(function(){if(generation===self.generation)body.empty().append($('<p>').attr('role','status').text(T('nbFailed')))})
  },
  receive: function (body) {
    var self = this, T = this.T.bind(this)
    this.stop(); body.empty()
    if (!('BarcodeDetector' in window) || !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { body.append($('<p>').attr('role', 'status').text(T('ltNoReader'))); return }
    var said = $('<p>').attr({role: 'status', 'aria-live': 'polite'}).addClass('lt-progress')
    var video = $('<video>').attr({playsinline: '', muted: '', 'aria-hidden': 'true'}).addClass('lt-video')
    var start = $('<button>').prop('type', 'button').addClass('btn primary').text(T('ltCamera'))
    body.append($('<p>').addClass('muted small').text(T('ltReceiveHelp')), start, video, said)
    start.on('click', function () {
      start.prop('disabled', true); var generation = self.generation
      navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}, audio: false}).then(function (stream) {
        if (generation !== self.generation) { stream.getTracks().forEach(function (t) { t.stop() }); return }
        self.stream = stream; video[0].srcObject = stream; video[0].play()
        var det = new window.BarcodeDetector({formats: ['qr_code']}), got = {}, total = 0, sid = null, head = null, mode = null
        var tick = function () {
          if (generation !== self.generation) return
          det.detect(video[0]).then(function (codes) {
            if (generation !== self.generation) return
            codes.forEach(function (c) {
              var m = /^PSLT([12]):([A-Za-z0-9_-]{8}):(\d{1,5})\/(\d{1,5}):([A-Za-z0-9_-]{22}:[A-Za-z0-9_-]{16}):([A-Za-z0-9_-]{1,900})$/.exec(c.rawValue || '')
              if (!m || (sid && (m[2] !== sid || m[1] !== mode))) return
              var i = +m[3], n = +m[4]; if (!n || n > 2000 || i >= n) return
              if (sid && (total !== n || head !== m[5])) return
              if (m[6].length > self.CHUNK || (i < n - 1 && m[6].length !== self.CHUNK)) return
              if (Object.prototype.hasOwnProperty.call(got, i)) return
              mode=m[1];sid = m[2]; total = n; head = m[5]; got[i] = m[6]
            })
            var have = Object.keys(got).length
            if (total) said.text(T('ltProgress', {n: String(have), t: String(total)}))
            if (total && have === total) { self.stop(); self.unlock(body, got, total, head, mode === '2', sid); return }
            self.scan = setTimeout(tick, 120)
          }, function () { if (generation === self.generation) self.scan = setTimeout(tick, 250) })
        }
        tick()
      }, function () { start.prop('disabled', false); said.text(T('ltNoCamera')) })
    })
  },
  unlock: function (body, got, total, head, enhanced, sid) {
    var self = this, T = this.T.bind(this), data = '', generation = this.generation
    for (var i = 0; i < total; i++) data += got[i]
    var salt, iv, ct
    try { var parts = head.split(':'); salt = this.unb64(parts[0]); iv = this.unb64(parts[1]); ct = this.unb64(data); if (salt.length !== 16 || iv.length !== 12 || ct.length < 19 || ct.length > this.MAX + 1000) throw Error('Invalid codes') } catch (_) { body.empty().append($('<p>').attr('role', 'status').text(T('nbCorrupt'))); return }
    var input = $('<input>').attr({type: 'password', id: 'lt-words-in', autocomplete: 'off', spellcheck: 'false', maxlength: 512}).attr('autocapitalize', 'off').addClass('field')
    var go = $('<button>').prop('type', 'button').addClass('btn primary').text(T('ltOpen')), said = $('<p>').attr('role', 'status').addClass('muted small')
    body.empty().append($('<p>').text(T('ltAllCodes')), $('<label>').addClass('field-label').prop('for', 'lt-words-in').text(T('ltWordsLabel')), input, go, said)
    input[0].focus()
    function open(key) {
      go.prop('disabled', true); said.text(T('ltChecking'))
      key.then(function (k) { return crypto.subtle.decrypt({name: 'AES-GCM', iv: iv}, k, ct) }).then(function (pt) {
        if (generation !== self.generation) return
        var u = new Uint8Array(pt), nl = (u[0] << 8) | u[1], dec = new TextDecoder()
        if (u.length < 3 || nl > u.length - 3 || 3 + nl + u[2 + nl] > u.length || u.length - 3 - nl - u[2 + nl] > self.MAX) throw Error('Invalid payload')
        var name = (window.lockerFileSafety ? window.lockerFileSafety.cleanName(dec.decode(u.subarray(2, 2 + nl))) : 'File'), tl = u[2 + nl]
        var blob = new Blob([u.subarray(3 + nl + tl)], {type: 'application/octet-stream'}), url = self.objectURL = URL.createObjectURL(blob)
        var save = $('<a>').addClass('btn primary').attr({href: url, download: name}).text(T('ltSave'))
        body.empty().append($('<p>').attr('role', 'status').text(T('ltReceived', {x: name})), save); if (window.lockerSound) window.lockerSound.play('file_received')
        if (window.lockerOnConceal) window.lockerOnConceal(save[0], function () {})
      }).catch(function () { if(generation===self.generation){go.prop('disabled', false); said.text(T('ltWrongWords'))} })
    }
    if (!enhanced) go.on('click', function () {
      var words=self.norm(input.val()).split(' ');
      if(words.length<4||words.length>24){said.text(T('ltWrongWords'));return}
      open(self.key(input.val(),salt))
    }); else {
      var video=$('<video>').attr({playsinline:'',muted:'','aria-hidden':'true'}).addClass('lt-video');
      body.empty().append($('<p>').text(T('pqScanKey')),go.text(T('ltCamera')),video,said);go[0].focus();
      go.on('click',function(){go.prop('disabled',true);navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false}).then(function(stream){
        if(generation!==self.generation){stream.getTracks().forEach(function(t){t.stop()});return}
        self.stream=stream;video[0].srcObject=stream;video[0].play().catch(function(){});
        var detector=new window.BarcodeDetector({formats:['qr_code']});
        function tick(){if(generation!==self.generation)return;detector.detect(video[0]).then(function(codes){
          if(generation!==self.generation)return;
          for(var c of codes){var raw=lockerOpticalSecret(c.rawValue,sid);if(raw){stream.getTracks().forEach(function(t){t.stop()});self.stream=null;video.remove();open(self.opticalKey(raw,salt).finally(function(){raw.fill(0)}));return}}
          self.scan=setTimeout(tick,150)
        },function(){if(generation===self.generation)self.scan=setTimeout(tick,250)})}tick()
      }).catch(function(){go.prop('disabled',false);said.text(T('ltNoCamera'))})})
    }
  },
  confirmPeer: function (body, confirmed) {
    var self = this, generation = this.generation
    var yes = $('<button>').prop('type', 'button').addClass('btn primary lt-verify').text(this.T('nbBetaMatch'))
    var no = $('<button>').prop('type', 'button').addClass('btn ghost').text(this.T('nbBetaCancel'))
    yes.on('click', function () { if (generation !== self.generation) return; yes.remove(); no.remove(); confirmed() })
    no.on('click', function () { self.stop(); body.empty() })
    body.append(yes, no)
  },
  // ---------- Nearby ----------
  // No signaling requests: the description travels by camera code, so it can't be trickled.
  // Use it when gathering completes, or after a short grace period once it already holds a
  // candidate (some browsers and networks never report completion); fail if none appears.
  // The caller captures the description once, so the code and the comparison emojis match.
  gathered: function (pc) {
    return new Promise(function (res, rej) {
      var start = Date.now(), t
      function hasCandidate() { return /\na=candidate:/.test((pc.localDescription && pc.localDescription.sdp) || '') }
      function check() {
        var elapsed = Date.now() - start
        if (pc.iceGatheringState === 'complete' || (elapsed >= 3000 && hasCandidate())) { clearTimeout(t); return res() }
        if (elapsed >= 15000) { clearTimeout(t); return rej(Error('ICE gathering timeout')) }
        t = setTimeout(check, 250)
      }
      check()
    })
  },
  // 48-bit comparison string binds both complete, canonical, role-ordered descriptions
  // and the random pairing identifier. Compare in person, never trust a remote assertion.
  sas: function (id, offer, answer, offerSecret, answerSecret) {
    var self = this
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(['PSNB2', id, offer, answer, offerSecret, answerSecret]))).then(function (h) {
      var u = new Uint8Array(h); return Array.from(u.subarray(0, 8), function (b) { return self.EMO[b & 63] }).join(' ')
    })
  },
  clearPairUI: function (body) {
    if (this.timer) { clearInterval(this.timer); this.timer = null }
    if (this.scan) { clearTimeout(this.scan); this.scan = null }
    if (this.stream) { this.stream.getTracks().forEach(function (t) { t.stop() }); this.stream = null }
    body.find('.lt-pair').remove()
  },
  showPair: function (body, kind, id, sdp, secret, next, fail) {
    var self = this, T = this.T.bind(this), generation = this.generation
    this.clearPairUI(body)
    var frames = lockerNearbyFrames(kind, id, sdp, secret), at = 0
    var box = $('<div>').addClass('lt-pair'), qr = $('<div>').addClass('lt-qr').attr({role:'img','aria-label':T('nbPairQR')})
    var status = $('<p>').attr('role','status'), show = $('<button>').prop('type','button').addClass('btn ghost').text(T('spShow')).attr('aria-pressed','false')
    var visible = false
    function draw() { if (generation !== self.generation || !visible) return; try { qr.html(window.lockerQRCodeSVG(frames[at], {max:900,logo:false,label:T('nbPairQR')})); status.text(T('ltProgress',{n:String(at+1),t:String(frames.length)})); at = (at+1)%frames.length } catch (_) { fail() } }
    function hide() { visible = false; qr.empty(); status.empty(); show.text(T('spShow')).attr('aria-pressed','false') }
    show.on('click',function(){ if(visible) hide(); else {visible=true;show.text(T('spHide')).attr('aria-pressed','true');draw()} })
    if (window.lockerOnConceal) window.lockerOnConceal(box[0],hide)
    box.append($('<p>').text(T(kind === 'O' ? 'nbOfferHelp' : 'nbAnswerHelp')), show, qr, $('<p>').addClass('share-qr-caption').text(T('ltScanConnect')), status,
      $('<button>').prop('type','button').addClass('btn primary').text(T(kind === 'O' ? 'nbScanAnswer' : 'nbAnswerScanned')).on('click',function(){ if(generation !== self.generation)return; self.clearPairUI(body); try { next() } catch (_) { fail() } }))
    body.append(box); self.timer = setInterval(draw,650); show[0].focus()
  },
  scanPair: function (body, kind, id, next, fail) {
    var self = this, T = this.T.bind(this), generation = this.generation
    this.clearPairUI(body)
    if (!('BarcodeDetector' in window) || !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { fail(T('ltNoReader')); return }
    var box = $('<div>').addClass('lt-pair'), said = $('<p>').attr('role','status'), video = $('<video>').attr({playsinline:'',muted:'','aria-hidden':'true'}).addClass('lt-video')
    var start = $('<button>').prop('type','button').addClass('btn primary').text(T('ltCamera')), collector = lockerNearbyCollector(kind,id)
    box.append($('<p>').text(T(kind === 'O' ? 'nbScanOffer' : 'nbScanAnswer')), start, video, said); body.append(box); start[0].focus()
    start.on('click',function(){
      start.prop('disabled',true)
      navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false}).then(function(stream){
        if(generation !== self.generation){stream.getTracks().forEach(function(t){t.stop()});return}
        self.stream=stream;video[0].srcObject=stream;video[0].play().catch(function(){fail(T('ltNoCamera'))})
        var det = new window.BarcodeDetector({formats:['qr_code']})
        function tick(){ if(generation!==self.generation)return; det.detect(video[0]).then(function(codes){
          if(generation!==self.generation)return
          for(var c of codes){var result=collector(c.rawValue);if(result){self.clearPairUI(body);next(result);return}}
          self.scan=setTimeout(tick,150)
        }).catch(function(){fail(T('nbFailed'))}) }
        tick()
      }).catch(function(){fail(T('ltNoCamera'))})
    })
  },
  nearUnavailable: function (body) {
    var self = this, T = this.T.bind(this)
    body.append($('<p>').attr('role', 'status').text(T('nbUnavailable')), $('<button>').prop('type', 'button').addClass('btn ghost').text(T('nbUseCodes')).on('click', function () { self.receive(body) }))
  },
  nearReceive: function (body) { this.nearStart(body, null) },
  nearSend: function (body, items) { this.nearStart(body, items) },
  nearStart: function (body, items) {
    var self=this,T=this.T.bind(this), sender=items!==null
    this.stop(); body.empty()
    if(!this.nearEnabled || !window.lockerNearbyPeer || location.hostname.endsWith('.onion')) {this.nearUnavailable(body);return}
    if(!('BarcodeDetector' in window) || !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)){this.nearUnavailable(body);return}
    var generation=this.generation, said=$('<p>').attr({role:'status','aria-live':'polite'}).text(T('nbConnecting'))
    body.append(said)
    function active(){if(generation!==self.generation)throw Error('Canceled')}
    function fail(msg){if(generation!==self.generation)return;self.stop();body.empty().append(said.text(msg||T('nbFailed')))}
    self.nearCancel(body,fail)
    var pc, queue=null, localOK=false, id, offer, answer, offerSecret, answerSecret, keys, rawChannel
    // Pairing must finish within five minutes. Queue has its own transfer deadlines.
    self.deadline=setTimeout(fail,300000)
    function paired(){
      return self.sas(id,offer,answer,offerSecret,answerSecret).then(function(e){active();self.clearPairUI(body);offer=answer=offerSecret=answerSecret=null;said.text(T('nbCompareEight'));var symbols=e.split(' '), labels=$('<ol>').addClass('lt-sas-labels').attr('lang','en');symbols.forEach(function(symbol){labels.append($('<li>').text(self.EMO_NAMES[self.EMO.indexOf(symbol)]))});said.after($('<p>').addClass('lt-sas').attr('aria-hidden','true').text(e),labels);self.confirmPeer(body,function(){localOK=true;if(queue)queue.confirm()})})
    }
    function attach(dc){
      if(rawChannel || dc.label!=='locker-queue-v3' || !dc.ordered || dc.maxRetransmits!==null || dc.maxPacketLifeTime!==null){dc.close();fail();return}
      rawChannel=dc;
      // No protocol traffic until both optical contributions are known.
      dc.onmessage=function(){fail()};dc.onerror=function(){fail()};dc.onclose=function(){fail()};
      attachReady();
    }
    function attachReady(){
      if(!keys||!rawChannel||queue)return;
      var channel=lockerNearbySecureChannel(rawChannel,keys,fail);keys=null;
      var transport={get sctp(){var m=pc.sctp&&pc.sctp.maxMessageSize;return {maxMessageSize:m===0||m===Infinity?m:Number.isFinite(m)?m-17:16384}}};
      queue=self.nearQueue=self.queueSession(transport,channel,items,body,said,fail);if(localOK)queue.confirm();
    }
    async function prepareKeys(){keys=await lockerNearbyKeys(id,offer,answer,offerSecret,answerSecret,sender);active();attachReady()}
    try{
      pc=self.pc=window.lockerNearbyPeer()
      pc.onconnectionstatechange=function(){if(pc.connectionState==='failed'||pc.connectionState==='closed')fail()}
      if(sender){
        id=self.b64(crypto.getRandomValues(new Uint8Array(16)))
        offerSecret=self.b64(crypto.getRandomValues(new Uint8Array(32)));
        attach(pc.createDataChannel('locker-queue-v3',{ordered:true}))
        pc.createOffer().then(function(o){active();return pc.setLocalDescription(o)}).then(function(){return self.gathered(pc)}).then(function(){
          active();offer=lockerNearbySDP(pc.localDescription.sdp,true);self.showPair(body,'O',id,offer,offerSecret,function(){
            self.scanPair(body,'A',id,function(result){answer=result.sdp;answerSecret=result.secret;prepareKeys().then(function(){active();return pc.setRemoteDescription({type:'answer',sdp:answer})}).then(paired).catch(function(){fail()})},fail)
          },fail)
        }).catch(function(){fail()})
      }else{
        pc.ondatachannel=function(e){if(generation!==self.generation){e.channel.close();return}attach(e.channel)}
        self.scanPair(body,'O',null,function(result){id=result.id;offer=result.sdp;offerSecret=result.secret;answerSecret=self.b64(crypto.getRandomValues(new Uint8Array(32)));pc.setRemoteDescription({type:'offer',sdp:offer}).then(function(){active();return pc.createAnswer()}).then(function(a){active();return pc.setLocalDescription(a)}).then(function(){return self.gathered(pc)}).then(function(){
          active();answer=lockerNearbySDP(pc.localDescription.sdp,true);return prepareKeys().then(function(){active();self.showPair(body,'A',id,answer,answerSecret,function(){paired().catch(function(){fail()})},fail)})
        }).catch(function(){fail()})},fail)
      }
    }catch(_){fail()}
  },
  nearCancel: function (body, fail) {
    var T = this.T.bind(this)
    body.append($('<button>').prop('type', 'button').addClass('btn ghost small lt-queue-action').text(T('nbBetaCancel')).on('click', function () { fail(T('nbBetaCancel')) }))
  },
  queueSession: function (pc, dc, items, body, said, fail) {
    var self = this, T = this.T.bind(this), generation = this.generation
    var saved = $('<div>').addClass('lt-queue-saved'), action = $('<div>').addClass('lt-queue-action'), isSender = items !== null, lastProgress = 0, lastIndex = -1, rate = null
    var meter = $('<progress>').attr({max:100,'aria-label':T('nbProgressLabel')}).prop('hidden',true), details = $('<p>').addClass('muted small').prop('hidden',true)
    body.append(meter, details, action, saved)
    function status(key, values, i, n) { if (self.deadline) { clearTimeout(self.deadline); self.deadline = null } said.text((n ? (i + 1) + '/' + n + ' · ' : '') + T(key, values)) }
    return lockerNearbyQueue(pc, dc, items, {
      clean: function (name) { return window.lockerFileSafety ? window.lockerFileSafety.cleanName(name) : 'File' },
      fail: function () { fail(T('nbFailed')) },
      waiting: function(meta){meter.prop('hidden',true);details.prop('hidden',true);status('nbWaitingDecision',{x:meta.name},meta.i,meta.n)},
      offer: function (meta, respond) {
        meter.prop('hidden',true);details.prop('hidden',true)
        status('nbOffer', {x: meta.name, s: window.lockerI18n ? window.lockerI18n.size(meta.size) : Math.ceil(meta.size / 1024) + ' KB'}, meta.i, meta.n)
        var yes = $('<button>').prop('type','button').addClass('btn primary').text(T('nbAccept'))
        var no = $('<button>').prop('type','button').addClass('btn ghost').text(T('nbDecline'))
        var disk = $('<button>').prop('type','button').addClass('btn primary').text(T('nbSaveDirect'))
        var canMemory = meta.size <= meta.memoryRemaining, canDisk = typeof window.showSaveFilePicker === 'function'
        yes.prop('disabled', !canMemory)
        action.empty().append($('<p>').addClass('muted small').text(T('nbMemoryLimit')), yes)
        if (canDisk) action.append(disk, $('<p>').addClass('muted small').text(T('nbDiskNotice')))
        if (!canMemory && !canDisk) action.append($('<p>').attr('role','status').text(T('nbMemoryExceeded')))
        action.append(no)
        yes.on('click', function () { action.empty(); respond(true) }); no.on('click', function () { action.empty(); respond(false) })
        disk.on('click', async function () {
          yes.prop('disabled',true); disk.prop('disabled',true); no.prop('disabled',true)
          var destination
          try {
            // Must be called from this explicit recipient gesture, never automatically.
            var handle = await window.showSaveFilePicker({suggestedName:meta.name})
            if (generation !== self.generation) return
            destination = lockerNearbyDiskSink(await handle.createWritable({keepExistingData:false}))
            if (generation !== self.generation) { await destination.abort(); return }
            action.empty(); respond(true, destination)
          } catch (_) {
            if (destination) await destination.abort().catch(function(){})
            if (generation !== self.generation) return
            yes.prop('disabled',!canMemory); disk.prop('disabled',false); no.prop('disabled',false)
            said.text(T('nbDiskFailed')); disk[0].focus()
          }
        })
        ;(canMemory?yes[0]:canDisk?disk[0]:no[0]).focus()
      },
      progress: function (at, size, i, n) {
        var now=performance.now();if(i!==lastIndex){lastIndex=i;lastProgress=-Infinity;rate=lockerNearbyRate(now,0)}
        if(at!==size&&now-lastProgress<1000)return;lastProgress=now;var m=rate(now,at,size)
        var percent=size===0?100:Math.floor(100*at/size)
        meter.prop('hidden',false).val(percent);details.prop('hidden',false).text(m?T('nbRateEta',{rate:(m.bps/1000000).toFixed(2),seconds:m.seconds}):T('nbRateWaiting'))
        status(isSender?'nbSending':'nbReceiving',{p:String(percent)},i,n)
      },
      received: function (blob, meta) {
        if (generation !== self.generation) throw Error('Canceled')
        if (blob === null) { saved.append($('<p>').text(T('nbDiskSaved',{x:meta.name}))); return }
        var url = URL.createObjectURL(blob); (self.nearURLs || (self.nearURLs = [])).push(url)
        saved.append($('<p>').text(T('ltReceived', {x: meta.name})), $('<a>').addClass('btn primary').attr({href: url, download: meta.name}).text(T('ltSave')))
      },
      complete: function (accepted, n, sender) {
        if (self.deadline) { clearTimeout(self.deadline); self.deadline = null }
        if (generation !== self.generation) return
        body.find('.lt-queue-action, .lt-verify, .lt-sas, .lt-sas-labels, .lt-qr, .lt-code').remove()
        meter.prop('hidden',true);details.prop('hidden',true);said.text(T('nbQueueDone', {x: accepted, n: n}))
        // Do not stop(): verified download links remain available until leaving Local Transfer.
        if (self.pc) {
          var finishedPC = self.pc; finishedPC.onconnectionstatechange = null
          if (sender) { finishedPC.close(); self.pc = null }
          else { self.deadline = setTimeout(function () { finishedPC.close(); if (self.pc === finishedPC) self.pc = null }, 5000) }
        }
      }
    })
  },

})

// Queue editing and rate estimation are local-only, with no telemetry.
function lockerNearbyEditQueue(items,index,delta){
  if(!Number.isInteger(index)||index<0||index>=items.length||![-1,0,1].includes(delta))throw Error('Invalid queue edit')
  var out=items.slice(), target=index+delta
  if(delta===0)out.splice(index,1)
  else if(target>=0&&target<out.length){var f=out[index];out[index]=out[target];out[target]=f}
  return out
}
function lockerNearbyRate(start,initial){
  var samples=[[start,initial]]
  return function(now,at,size){
    if(!Number.isFinite(now)||!Number.isSafeInteger(at)||at<0||at>size||now<samples[samples.length-1][0]||at<samples[samples.length-1][1])return null
    samples.push([now,at]);while(samples.length>2&&(samples.length>64||samples[1][0]<now-5000))samples.shift()
    var elapsed=now-samples[0][0], bps=(at-samples[0][1])*1000/elapsed
    if(elapsed<500||!Number.isFinite(bps)||bps<=0)return null
    return {bps:bps,seconds:Math.ceil((size-at)/bps)}
  }
}

// User-selected destination only. FileSystemWritableFileStream normally stages writes
// until close; abort discards staged data where the browser supports that contract.
// Once close has started after verification, a committed file is an intentional save.
function lockerNearbyDiskSink(stream) {
  var state='open', tail=Promise.resolve()
  return {
    write:function(data){if(state!=='open')return Promise.reject(Error('Destination closed'));tail=tail.then(function(){if(state!=='open')throw Error('Destination canceled');return stream.write(data)});return tail},
    commit:function(){if(state!=='open')return Promise.reject(Error('Destination closed'));state='committing';return tail.then(function(){return stream.close()}).then(function(){state='closed';return null},function(e){state='failed';return Promise.resolve().then(function(){return stream.abort()}).catch(function(){}).then(function(){throw e})})},
    abort:function(){if(state!=='open')return Promise.resolve();state='aborted';return tail.catch(function(){}).then(function(){return stream.abort()})}
  }
}

// Original Locker queue protocol. One ordered, reliable DTLS channel, one file
// and at most four acknowledged-as-a-batch chunks in flight. No application persistence, network requests or dependencies; an explicitly chosen destination may be written locally.
// The digest is SHA-256 over the ordered SHA-256 chunk digests, NOT a whole-file hash.
function lockerNearbyQueue(pc, dc, files, ui) {
  var MAX = 524288000, COUNT = 16,   // 500 MiB, shown as 500 MB
  CHUNK = 65536, DEADLINE = 120000, WINDOW = 4, MEMORY = 32 * 1024 * 1024
  var sender = files !== null, live = true, local = false, remote = false, sentVerify = false
  var state = 'pair', i = 0, n = sender ? files.length : 0, aggregate = 0, accepted = 0
  var meta = null, at = 0, parts = [], hashes = [], destination = null, memoryUsed = 0, timer, hard, pending = 0, batch = 0, inbox = [], processing = false, queuedBytes = 0, queuedChunks = 0
  dc.binaryType = 'arraybuffer'
  function dispose() {
    live = false; if(destination){var doomed=destination;destination=null;Promise.resolve().then(function(){return doomed.abort()}).catch(function(){})} clearTimeout(timer); clearTimeout(hard); if (Array.isArray(files)) files.fill(null); files = null; parts = []; hashes = []; meta = null; inbox = []; queuedBytes = 0; queuedChunks = 0
    dc.onopen = dc.onmessage = dc.onerror = dc.onclose = dc.onbufferedamountlow = null
  }
  function fail() { if (!live) return; dispose(); try { dc.close() } catch (_) {} ui.fail() }
  function touch() { clearTimeout(timer); timer = setTimeout(fail, DEADLINE) }
  function send(x) { if (!live || dc.readyState !== 'open') throw Error('Closed'); dc.send(JSON.stringify(x)); touch() }
  function guard(fn) { return function () { if (!live) return; try { Promise.resolve(fn.apply(null, arguments)).catch(fail) } catch (_) { fail() } } }
  function verify() {
    if (!live || !local || sentVerify || dc.readyState !== 'open') return
    sentVerify = true; send({t:'verified', v:3}); ready()
  }
  function ready() { if (state !== 'pair' || !sentVerify || !remote) return; state = 'idle'; if (sender) next() }
  function chunkSize() {
    var m = pc.sctp && pc.sctp.maxMessageSize
    return m === 0 || m === Infinity ? CHUNK : Number.isFinite(m) && m > 0 ? Math.min(CHUNK, Math.floor(m)) : 16384
  }
  function next() {
    if (i === n) { state = 'end-ack'; send({t:'end', n:n}); return }
    var f = files[i], c = chunkSize()
    if (!f || !Number.isSafeInteger(f.size) || f.size < 0 || c < 16384) throw Error('Invalid file')
    aggregate += f.size; if (aggregate > MAX) throw Error('Queue limit')
    meta = {i:i, n:n, name:ui.clean(f.name), size:f.size, chunk:c}; at = 0; batch = 0; hashes = []; state = 'decision'
    if(ui.waiting)ui.waiting(meta)
    send({t:'offer', i:i, n:n, name:meta.name, size:meta.size, chunk:c})
  }
  function digest(b) { return crypto.subtle.digest('SHA-256', b).then(function (h) { return new Uint8Array(h) }) }
  function manifest() {
    var a = new Uint8Array(hashes.length * 32); hashes.forEach(function (h, j) { a.set(h, j * 32) })
    return digest(a).then(function (h) { return Array.from(h, function (b) { return b.toString(16).padStart(2,'0') }).join('') })
  }
  async function pump() {
    state = 'reading'
    if (at === meta.size) {
      var sum = await manifest(); if (!live) return
      state = 'file-ack'; send({t:'finish', i:i, hash:sum}); return
    }
    pending = at
    for (var j=0; j<WINDOW && pending<meta.size; j++) {
      var length=Math.min(meta.chunk,meta.size-pending), b=await files[i].slice(pending,pending+length).arrayBuffer()
      if(!live)return;if(b.byteLength!==length)throw Error('Read size')
      var hash=await digest(b);if(!live)return;hashes.push(hash)
      if(dc.bufferedAmount+length>WINDOW*(CHUNK+17))throw Error('Backpressure')
      pending+=length
      if(j===WINDOW-1||pending===meta.size)state='chunk-ack'
      dc.send(b);touch()
    }
  }
  function finishSession() { var count = n, ok = accepted; dispose(); ui.complete(ok, count, sender) }
  dc.onopen = guard(verify); dc.onerror = fail; dc.onclose = fail
  async function handle(data) {
    if (typeof data !== 'string') {
      if (sender || state !== 'receiving' || !(data instanceof ArrayBuffer) || data.byteLength !== Math.min(meta.chunk, meta.size - at) || !data.byteLength) throw Error('Unexpected bytes')
      state = 'hashing'; touch(); var h = await digest(data); if (!live) return
      hashes.push(h); if(destination){await destination.write(data);if(!live)return}else{parts.push(data)} at += data.byteLength; batch++; state = 'receiving'; ui.progress(at, meta.size, i, n); if(batch===WINDOW||at===meta.size){batch=0;send({t:'chunk-ack',i:i,at:at})} return
    }
    if (data.length > 2048) throw Error('Oversize control')
    var x = JSON.parse(data)
    if (!x || typeof x !== 'object' || Array.isArray(x)) throw Error('Invalid control')
    if (x.t === 'verified' && state === 'pair' && !remote && x.v === 3) { remote = true; touch(); ready(); return }
    if (!local || !remote || !sentVerify) throw Error('Unverified')
    if (sender) {
      if (x.t === 'end-ack' && state === 'end-ack' && x.n === n) { finishSession(); return }
      if (x.i !== i) throw Error('Wrong file')
      if (x.t === 'decision' && state === 'decision' && typeof x.ok === 'boolean') {
        if (!x.ok) { files[i] = null; i++; next(); return } ui.progress(0,meta.size,i,n);await pump(); return
      }
      if (x.t === 'chunk-ack' && state === 'chunk-ack' && x.at === pending) { at = pending; ui.progress(at, meta.size, i, n); await pump(); return }
      if (x.t === 'file-ack' && state === 'file-ack') { accepted++; files[i] = null; i++; next(); return }
      throw Error('Unexpected sender control')
    }
    if (x.t === 'offer' && state === 'idle') {
      if (x.i !== i || !Number.isSafeInteger(x.n) || x.n < 1 || x.n > COUNT || i >= x.n || (i && x.n !== n) || !Number.isSafeInteger(x.size) || x.size < 0 || x.size > MAX - aggregate || typeof x.name !== 'string' || x.name.length > 200 || !Number.isSafeInteger(x.chunk) || x.chunk < 16384 || x.chunk > CHUNK) throw Error('Invalid offer')
      n = x.n; aggregate += x.size; meta = {i:i, n:n, name:ui.clean(x.name), size:x.size, chunk:x.chunk}; at = 0; batch = 0; parts = []; hashes = []; state = 'decision'; touch()
      meta.memoryRemaining=MEMORY-memoryUsed
      ui.offer(meta, function (ok, sink) {
        if(!live || state!=='decision') {if(sink)Promise.resolve().then(function(){return sink.abort()}).catch(function(){});if(live)fail();return}
        try {
          if(typeof ok!=='boolean'||(sink&&(!ok||typeof sink.write!=='function'||typeof sink.commit!=='function'||typeof sink.abort!=='function')))throw Error('Invalid decision')
          if(ok&&!sink&&meta.size>MEMORY-memoryUsed)throw Error('Memory budget')
          destination=sink||null
          if(ok&&!destination)memoryUsed+=meta.size
          state=ok?'receiving':'idle';send({t:'decision',i:i,ok:ok});if(ok)ui.progress(0,meta.size,i,n);else{i++;meta=null}
        }catch(_){if(sink&&destination!==sink)Promise.resolve().then(function(){return sink.abort()}).catch(function(){});fail()}
      }); return
    }
    if (x.t === 'finish' && state === 'receiving' && x.i === i && at === meta.size && typeof x.hash === 'string' && /^[a-f0-9]{64}$/.test(x.hash)) {
      state = 'checking'; touch(); var actual = await manifest(); if (!live) return
      if (actual !== x.hash) throw Error('Corrupt file')
      var blob; if(destination){blob=await destination.commit();if(!live)return;destination=null}else{blob=new Blob(parts,{type:'application/octet-stream'})} parts = []; hashes = []; ui.received(blob, meta); accepted++; send({t:'file-ack', i:i}); i++; meta = null; state = 'idle'; return
    }
    if (x.t === 'end' && state === 'idle' && n > 0 && i === n && x.n === n) { send({t:'end-ack', n:n}); finishSession(); return }
    throw Error('Unexpected receiver control')
  }
  // Bound pending receive work before starting any asynchronous hashing. Reject
  // unexpected control traffic and acknowledgments while the sender is reading.
  dc.onmessage = guard(function(event){
    var data=event.data, binary=data instanceof ArrayBuffer, bytes=binary?data.byteLength:0
    if(!binary && (typeof data!=='string'||data.length>2048))throw Error('Invalid message')
    if(binary&&(sender||!meta||!['receiving','hashing'].includes(state)||!bytes||bytes>CHUNK))throw Error('Unexpected bytes')
    if(sender&&state==='reading')throw Error('Premature acknowledgment')
    if(inbox.length>=WINDOW+1||queuedBytes+bytes>WINDOW*CHUNK||(binary&&batch+queuedChunks>=WINDOW))throw Error('Receive buffer limit')
    inbox.push({data:data,bytes:bytes});queuedBytes+=bytes;if(binary)queuedChunks++
    if(processing)return
    processing=true
    return (async function(){while(live&&inbox.length){var m=inbox.shift();await handle(m.data);if(!live)return;queuedBytes-=m.bytes;if(m.bytes)queuedChunks--}processing=false})()
  })
  timer = setTimeout(fail, 300000); hard = setTimeout(fail, 60 * 60000)
  if (sender && (!Array.isArray(files) || n < 1 || n > COUNT || files.some(function (f) { return !f || !Number.isSafeInteger(f.size) || f.size < 0 }) || files.reduce(function (sum, f) { return sum + f.size }, 0) > MAX)) { dispose(); throw Error('Invalid queue') }
  return {confirm:guard(function () { if (!local) { local = true; verify() } }), dispose:dispose}
}

// Original bounded optical signaling codec. Only data-channel SDP with local host
// candidates is accepted. No URL interpretation, network fetch, or persistent state.
function lockerNearbyLocalAddress(s) {
  if (/^[a-z0-9-]{1,63}\.local$/i.test(s)) return true
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(s)) {
    var a=s.split('.').map(Number); if(a.some(function(x){return x>255}) || a.join('.')!==s)return false
    return a[0]===10 || (a[0]===172 && a[1]>=16 && a[1]<=31) || (a[0]===192 && a[1]===168) || (a[0]===169 && a[1]===254)
  }
  // URL parser checks the IPv6 syntax, then only ULA or link-local prefixes.
  if (!/^(?:f[cd][0-9a-f]{2}|fe[89ab][0-9a-f]):[0-9a-f:]+$/i.test(s))return false
  try { return new URL('http://['+s+']/').hostname.length>2 } catch (_) { return false }
}
function lockerNearbySDP(sdp, filter) {
  if(typeof sdp!=='string'||sdp.length>18000||!/^v=0\r?\n/.test(sdp)||/[^\x20-\x7e\r\n]/.test(sdp))throw Error('Invalid SDP')
  var lines=sdp.trimEnd().split(/\r?\n/), out=[], count=0, media=0, fp=0, ufrag=0, pwd=0, sctp=0, setup=0
  if(lines.length>150)throw Error('SDP limit')
  for(var line of lines){
    if(line.length>1024)throw Error('SDP line limit')
    if(line.startsWith('a=candidate:')){
      var m=/^a=candidate:([A-Za-z0-9+/]{1,64}) 1 udp (\d{1,10}) ([A-Za-z0-9.:-]+) (\d{1,5}) typ host(?: (?:generation|network-id|network-cost) \d{1,10})*$/i.exec(line)
      if(!m || Number(m[4])<1 || Number(m[4])>65535 || !lockerNearbyLocalAddress(m[3])){if(filter)continue;throw Error('Nonlocal ICE candidate')}
      if(++count>24)throw Error('Candidate limit')
    }else if(line.startsWith('m=')){
      if(!/^m=application \d{1,5} UDP\/DTLS\/SCTP webrtc-datachannel$/.test(line)||++media!==1)throw Error('Data channels only')
    }else if(line.startsWith('c=')){
      var c=/^c=IN IP[46] ([A-Za-z0-9.:-]+)$/.exec(line)
      if(!c||!(c[1]==='0.0.0.0'||c[1]==='::'||lockerNearbyLocalAddress(c[1])))throw Error('Nonlocal connection address')
    }else if(line.startsWith('a=fingerprint:')){
      if(!/^a=fingerprint:sha-256 (?:[a-f0-9]{2}:){31}[a-f0-9]{2}$/i.test(line)||++fp!==1)throw Error('Fingerprint')
    }else if(line.startsWith('a=ice-ufrag:')){
      if(!/^a=ice-ufrag:[A-Za-z0-9+/]{4,256}$/.test(line)||++ufrag!==1)throw Error('ICE username')
    }else if(line.startsWith('a=ice-pwd:')){
      if(!/^a=ice-pwd:[A-Za-z0-9+/]{22,256}$/.test(line)||++pwd!==1)throw Error('ICE secret')
    }else if(line.startsWith('a=setup:')){
      if(!/^a=setup:(actpass|active|passive)$/.test(line)||++setup!==1)throw Error('DTLS setup')
    }else if(line.startsWith('a=sctp-port:')){
      if(!/^a=sctp-port:5000$/.test(line)||++sctp!==1)throw Error('SCTP port')
    }else if(!/^(?:v=0|o=- \d+ \d+ IN IP[46] (?:127\.0\.0\.1|0\.0\.0\.0|::1|::)|s=-|t=0 0|a=group:BUNDLE [A-Za-z0-9_-]{1,32}|a=msid-semantic: ?WMS(?: .*)?|a=mid:[A-Za-z0-9_-]{1,32}|a=ice-options:trickle|a=max-message-size:\d{1,10}|a=end-of-candidates|a=sendrecv|a=extmap-allow-mixed)$/.test(line))throw Error('Unsupported SDP attribute')
    out.push(line)
  }
  if(!count||media!==1||fp!==1||ufrag!==1||pwd!==1||sctp!==1||setup!==1)throw Error('Incomplete local SDP')
  return out.join('\r\n')+'\r\n'
}
function lockerNearbyFrames(kind,id,sdp,secret){
  if(!/^[OA]$/.test(kind)||!(/^[A-Za-z0-9_-]{22}$/.test(id)))throw Error('Pairing ID')
  sdp=lockerNearbySDP(sdp,false)
  if(!lockerNearbySecretValid(secret))throw Error('Pairing secret');
  var data=btoa(JSON.stringify([sdp,secret])).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''), n=Math.ceil(data.length/600), frames=[]
  if(n>40)throw Error('Pairing size')
  for(var i=0;i<n;i++)frames.push('PSNB2:'+kind+':'+id+':'+i+'/'+n+':'+data.slice(i*600,(i+1)*600))
  return frames
}
function lockerNearbyCollector(kind,expected){
  var id=expected||null, total=0, parts=new Map(), done=false
  return function(raw){
    if(done||typeof raw!=='string'||raw.length>700)return null
    var m=/^PSNB2:([OA]):([A-Za-z0-9_-]{22}):(\d{1,2})\/(\d{1,2}):([A-Za-z0-9_-]{1,600})$/.exec(raw)
    if(!m||m[1]!==kind||(id&&id!==m[2]))return null
    var i=Number(m[3]),n=Number(m[4]);if(n<1||n>40||i>=n||(i<n-1&&m[5].length!==600))return null
    if(total&&total!==n)throw Error('Conflicting QR count')
    id=m[2];total=n
    if(parts.has(i)&&parts.get(i)!==m[5])throw Error('Conflicting QR frame')
    parts.set(i,m[5]);if(parts.size!==total)return null
    var b='';for(var k=0;k<total;k++)b+=parts.get(k)
    var payload=JSON.parse(atob(b.replace(/-/g,'+').replace(/_/g,'/')));
    if(!Array.isArray(payload)||payload.length!==2||!lockerNearbySecretValid(payload[1]))throw Error('Pairing secret');
    var sdp=lockerNearbySDP(payload[0],false);
    done=true;parts.clear();return {id:id,sdp:sdp,secret:payload[1]}
  }
}

// The separate key QR is a non-URL bearer secret, scoped to the optical session.
function lockerOpticalSecret(text,sid){
  var m=typeof text==='string'&&/^PSLK2:([A-Za-z0-9_-]{8}):([A-Za-z0-9_-]{43})$/.exec(text);
  if(!m||m[1]!==sid||!/[AEIMQUYcgkosw048]$/.test(m[2]))return null;
  var b=atob(m[2].replace(/-/g,'+').replace(/_/g,'/')+'=');
  return Uint8Array.from(b,function(c){return c.charCodeAt(0)});
}

function lockerNearbySecretValid(s){return typeof s==='string'&&/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(s)}
async function lockerNearbyKeys(id,offer,answer,o,a,sender){
  if(!lockerNearbySecretValid(o)||!lockerNearbySecretValid(a))throw Error('Invalid optical contribution');
  var decode=function(s){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='),function(c){return c.charCodeAt(0)})};
  var raw=new Uint8Array(64);raw.set(decode(o));raw.set(decode(a),32);
  var enc=new TextEncoder(),salt=await crypto.subtle.digest('SHA-512',enc.encode(JSON.stringify(['PSNB2',id,offer,answer,o,a])));
  var ikm;try{ikm=await crypto.subtle.importKey('raw',raw,'HKDF',false,['deriveKey'])}finally{raw.fill(0)}
  function key(direction,usage){return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-512',salt:salt,info:enc.encode('PrivacySafe Locker Nearby v3 '+direction)},ikm,{name:'AES-GCM',length:256},false,[usage])}
  return {tx:await key(sender?'offer-to-answer':'answer-to-offer','encrypt'),rx:await key(sender?'answer-to-offer':'offer-to-answer','decrypt')};
}
// Ordered, reliable channel: implicit monotonic nonces, independent directional keys.
// A changed, repeated, skipped or out-of-order record fails authentication. Bounded
// queues also constrain asynchronous Web Crypto work, not just the RTC send buffer.
function lockerNearbySecureChannel(raw,keys,onfail){
  var live=true,tx=0,rx=0,txPending=0,rxPending=0,txBytes=0,rxBytes=0,tail=Promise.resolve(),incoming=Promise.resolve();
  var limit=5*(65536+17),enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
  var wrapper={onopen:null,onclose:null,onerror:null,onmessage:null,onbufferedamountlow:null,binaryType:'arraybuffer',
    get readyState(){return live?raw.readyState:'closed'},get bufferedAmount(){return raw.bufferedAmount+txBytes},
    close:function(){close();},send:function(data){
      if(!live||raw.readyState!=='open')throw Error('Closed secure channel');
      var text=typeof data==='string',body=text?enc.encode(data):new Uint8Array(data);
      if(!body.length||body.length>(text?2048*4:65536)||txPending>=5||txBytes+body.length>limit||tx>=0xffffffff)throw Error('Secure send limit');
      var plain=new Uint8Array(body.length+1);plain[0]=text?0:1;plain.set(body,1);var n=nonce(tx++);txPending++;txBytes+=body.length;
      tail=tail.then(async function(){if(!live)return;var ct=await crypto.subtle.encrypt({name:'AES-GCM',iv:n},keys.tx,plain);if(!live)return;raw.send(ct)}).catch(fail).finally(function(){plain.fill(0);txPending--;txBytes-=body.length});
    }};
  function nonce(i){var n=new Uint8Array(12);new DataView(n.buffer).setUint32(8,i);return n}
  function close(){if(!live)return;live=false;keys=null;raw.onopen=raw.onmessage=raw.onerror=raw.onclose=null;try{raw.close()}catch(_){}}
  function fail(){if(!live)return;close();onfail()}
  raw.binaryType='arraybuffer';raw.onopen=function(){if(live&&wrapper.onopen)wrapper.onopen()};raw.onclose=function(){if(wrapper.onclose)fail();else close()};raw.onerror=function(){if(wrapper.onerror)fail();else close()};
  raw.onmessage=function(e){
    var data=e.data;if(!live)return;
    if(!(data instanceof ArrayBuffer)||data.byteLength<18||data.byteLength>65536+17||rxPending>=5||rxBytes+data.byteLength>limit||rx>=0xffffffff){fail();return}
    var n=nonce(rx++);rxPending++;rxBytes+=data.byteLength;
    incoming=incoming.then(async function(){if(!live)return;var plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:n},keys.rx,data));if(!live)return;
      var type=plain[0],body=plain.subarray(1);if(type!==0&&type!==1||!body.length||type===0&&body.length>8192)throw Error('Secure record type');
      if(wrapper.onmessage)wrapper.onmessage({data:type===0?dec.decode(body):body.slice().buffer});
    }).catch(fail).finally(function(){rxPending--;rxBytes-=data.byteLength});
  };
  return wrapper;
}
