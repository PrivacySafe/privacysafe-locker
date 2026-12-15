/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * "Generate a secret": passwords, passphrases and recovery phrases, made in the
 * browser with js/secrets.js. Nothing is sent anywhere unless you choose
 * "Send in a Locker", which encrypts it like any memo. Route: #secret
 */
lockerApp.load.need('js/wordlist-psafe-en-v1.js', function () { return window.psafeWordlist })
lockerApp.load.need('js/secrets.js', function () { return window.lockerSecrets })
lockerApp.load.need('js/pixelcode.js', function () { return window.lockerPixelCode })

// Translations for this screen; linked() builds a sentence with links from a template
// such as "Inspired by {bot}.", so each language can place the links where it needs them.
function TT(k, v) { return window.lockerI18n ? window.lockerI18n.t(k, v) : k }
function linked(template, links) {
  var p = $('<p>')
  String(template).split(/(\{\w+\})/).forEach(function (part) {
    var m = /^\{(\w+)\}$/.exec(part), l = m && links[m[1]]
    if (l) p.append($('<a>').attr({href: l[0], rel: 'noopener noreferrer', target: '_blank'}).text(l[1]).append($('<span>').addClass('sr-only').text(' ' + TT('newTab'))))
    else if (part) p.append(document.createTextNode(part))
  })
  return p
}
lockerApp.modules.addmodule({
  name: 'generate',
  state: {mode: 'password', length: 20, classes: {lower: true, upper: true, digits: true, symbols: true},
          words: 4, delimiter: 'hyphen', mnemonic: 12, qr: false, pixel: false, pixColors: 16, pixCell: 12, sums: null, codeLength: 4, codeKind: 'number'},
  route: function (routeroot, route) {
    if (route === 'secret') { this.picked = false; return this }
    if (routeroot === 'secret') { if (['checksum', 'read', 'code', 'hide'].indexOf(route) >= 0) { this.state.mode = route; this.picked = true } return this }
  },
  // The router re-renders only when the section changes; within Secrets (the list, a tool, Hide or
  // reveal, including the browser's Back and Forward), initroute shows the chosen view. Not when the
  // router has just rendered it, so a shortcut's one-time hand-off is never consumed twice.
  initroute: function (route, routeroot, fresh) {
    if (!fresh && this._view) this.render(this._view)
  },
  render: function (view) {
    this._view = view
    var renderEpoch = this._renderEpoch = (this._renderEpoch || 0) + 1
    this.state.readResult = null; this.state.sums = null
    this.revealSecrets = false
    var current = function () { return self._renderEpoch === renderEpoch }
    var L = function (k) { return window.lockerI18n ? window.lockerI18n.t(k) : k }
    var S = window.lockerSecrets, st = this.state, self = this
    var wrap = $('<div>').addClass('wrap view-secret').prop('id', 'secretview')
    wrap.append($('<div>').addClass('home-head')
      
      .append($('<h1>').text(L('makeSecret')))
      .append($('<p>').addClass('lead sr-only').text(TT('scLead'))))

    var card = $('<section>').addClass('card secret-card').attr('aria-label', TT('scGenerator'))
    // The kind of secret: one dropdown instead of six tabs (same choices, same result).
    var modes = [['password', L('tabPassword')], ['passphrase', L('tabPassphrase')], ['code', L('tabCode')], ['mnemonic', L('tabRecovery')], ['checksum', L('tabChecksum')], ['read', L('tabRead')]].concat(window.lockerStego ? [['hide', L('hrTitle')]] : [])
    var panel = $('<div>').addClass('secret-panel')
    var ICONS = {password: 'key', passphrase: 'text', code: 'check', mnemonic: 'memo', checksum: 'code', read: 'camera', hide: 'eye'}
    // First a list of the six kinds; choosing one opens it, with Back to the list.
    if (!self.picked) {
      var list = $('<ul>').addClass('secret-list').attr({role: 'list', 'aria-label': TT('scKind')})
      modes.forEach(function (m) {
        var b = $('<button>').prop('type', 'button').addClass('secret-list-item').attr('data-mode', m[0])
          .html('<svg class="ico" aria-hidden="true" focusable="false"><use href="./img/icons.svg#i-' + ICONS[m[0]] + '"></use></svg><span></span>')
        b.find('span').text(m[1])
        if (m[0] === 'hide') b.append($('<span>').addClass('beta-tag').text(L('hrBeta')))   // beta: marked wherever it is listed
        b.on('click', function () { st.mode = m[0]; self.picked = true; self.render(view); var h = $('#secret-kind-title')[0]; if (h) h.focus() })
        list.append($('<li>').append(b))
      })
      card.append(list); wrap.append(card); view.empty().append(wrap); return
    }
    var back = $('<button>').prop('type', 'button').addClass('btn ghost icon-btn secret-back').attr('title', L('back'))
      .html('<svg class="ico" aria-hidden="true" focusable="false"><use href="./img/icons.svg#i-back"></use></svg><span class="sr-only"></span>')
    back.find('span').text(L('back'))
    back.on('click', function () { self.picked = false; self.render(view); var f = $('.secret-list-item[data-mode="' + st.mode + '"]')[0]; if (f) f.focus() })
    var name = (modes.filter(function (m) { return m[0] === st.mode })[0] || modes[0])[1]
    var kind = $('<h2>').addClass('secret-kind-title').attr({id: 'secret-kind-title', tabindex: '-1'}).text(name)
    if (st.mode === 'hide') kind.append(' ', $('<span>').addClass('beta-tag').text(L('hrBeta')))
    var kindRow = $('<div>').addClass('secret-kind-row').append(back, kind)
    card.append(kindRow)   // then the result, then the settings that shape it (below)
    wrap.append(card)
    // Hide or reveal: its own interface, loaded only now (stego-text.js, then stego-ui.js).
    if (st.mode === 'hide') {
      if (!window.lockerStego) { st.mode = 'password'; self.picked = false; return self.render(view) }
      var box = $('<div>').addClass('hr-box'); card.append(box); view.empty().append(wrap)
      var need = function (f, t, cb) { if (!lockerApp.load.load(f, t, cb)) cb() }
      need('js/stego-text.js', function () { return window.lockerStegoText }, function () {
        need('js/stego-ui.js', function () { return window.lockerStegoUI }, function () { window.lockerStegoUI.render(box[0]) })
      })
      return
    }
    var results = $('<div>').addClass('secret-results').attr('aria-live', 'polite')
    // Generated secrets stay hidden from people nearby until Show secrets is pressed
    // (remembered while this page is open). Copy, save and Send in a Locker still work.
    // Checksums aren't secret, so they're always shown.
    var tr = function (k, d) { return window.lockerI18n ? window.lockerI18n.t(k) : d }
    var hideable = st.mode !== 'checksum'
    function ico(n) { return '<svg class="ico" aria-hidden="true" focusable="false"><use href="./img/icons.svg#i-' + n + '"></use></svg>' }
    var reveal = $('<button>').prop('type', 'button').addClass('btn ghost small secret-reveal').attr('aria-controls', 'secret-results')
    results.prop('id', 'secret-results')
    function applyReveal() {
      var shown = !hideable || !!self.revealSecrets
      results.toggleClass('is-hidden', !shown)
      var word = shown ? tr('secHide', 'Hide secret') : tr('secShow', 'Show secret')
      reveal.attr({'aria-pressed': String(shown), title: word}).html(ico(shown ? 'eye-off' : 'eye') + '<span class="sr-only"></span>')
      reveal.find('span').text(word)
      revealNote.prop('hidden', shown)
    }
    var revealNote = $('<p>').addClass('sr-only secret-reveal-note').attr('id', 'secret-reveal-note').text(tr('secHiddenNote', 'Hidden from people nearby. You can copy without revealing.'))
    reveal.on('click', function () { self.revealSecrets = !self.revealSecrets; applyReveal() })
    if (window.lockerOnConceal) window.lockerOnConceal(results[0], function () { if (self.revealSecrets) { self.revealSecrets = false; applyReveal() } })
    // One tap on a blurred secret shows them (less friction than finding the switch).
    results.on('click', '.secret-text, .code-value, .code-spoken, .mnemonic-words, .secret-pic', function () { if (results.hasClass('is-hidden')) { self.revealSecrets = true; applyReveal() } })
    reveal.attr('aria-describedby', 'secret-reveal-note')
    if (hideable) { reveal.addClass('icon-btn'); kindRow.append(reveal); card.append(revealNote) }
    card.append(results)
    applyReveal()
    var status = $('<p>').addClass('locker-share-status').attr('role', 'status')
    // Generators keep their settings (length, characters, pictures) one tap away; for
    // Checksum and Read a code the panel is the tool itself, so it stays open.
    if (hideable && st.mode !== 'read') {
      var sets = $('<details>').addClass('secret-settings').prop('open', !!self.settingsOpen)
      sets.append($('<summary>').addClass('btn ghost small').text(window.lockerI18n ? window.lockerI18n.t('genSettings') : 'Generator settings'))
      sets.on('toggle', function () { self.settingsOpen = sets.prop('open') })
      card.append(status).append(sets.append(panel))
    } else card.append(status).append(panel)
    // The wordlist credit is in the documentation (Tools), keeping this screen to the tool itself.
    void linked; // wrap.append(linked(TT('scFoot'), {bot: ['https://privacysafe.bot', 'PrivacySafe Bot'], list: ['https://github.com/PrivacySafe/privacysafe-mnemonic-wordlist', 'PrivacySafe Positive Mnemonic Wordlist']}).addClass('muted small secret-foot'))
    view.html('')
    view.append(wrap)

    function slider(label, id, min, max, value, onchange, unit) {
      var row = $('<div>').addClass('secret-row')
      var lab = $('<label>').addClass('secret-label').prop('for', id).text(label)
      var out = $('<output>').addClass('secret-value').prop('id', id + '-out').attr('for', id).text(value)
      var input = $('<input>').prop('type', 'range').addClass('secret-range').prop('id', id)
        .prop('min', min).prop('max', max).prop('step', 1).val(value).attr('aria-valuetext', TT(unit, {n: String(value)}))
      input.on('input', function () { var v = +this.value; out.text(v); this.setAttribute('aria-valuetext', v + ' ' + unit); onchange(v) })
      row.append(lab).append(out).append(input)
      return row
    }
    function choice(type, name, items, isOn, onchange, legend) {
      var fs = $('<fieldset>').addClass('secret-choices').append($('<legend>').addClass('secret-label').text(legend))
      items.forEach(function (it) {
        var id = name + '-' + it[0]
        var input = $('<input>').prop('type', type).prop('name', name).prop('id', id).prop('value', it[0]).prop('checked', isOn(it[0]))
        input.on('change', function () { onchange(it[0], this.checked) })
        fs.append($('<label>').addClass('secret-choice').prop('for', id).append(input).append($('<span>').text(it[1])))
      })
      return fs
    }
    function meter(bits) {
      var s = S.strength(bits)
      return $('<div>').addClass('secret-meter tier-' + s.tier)
        .append($('<span>').addClass('secret-emoji').attr('aria-hidden', 'true').text(s.emoji))
        .append($('<strong>').text(TT(['scWeak', 'scStrong', 'scStrongest'][s.tier] || 'scWeak')))
        .append($('<span>').addClass('secret-bits').text(TT('scBits', {n: String(Math.round(bits))})))
    }

    var meterHolder = $('<div>')
    var refreshEpoch = 0, imageEpoch = 0, checksumEpoch = 0
    function refresh() {
      if (!current()) return
      var seq = ++refreshEpoch
      var list = [], bits
      if (st.mode === 'checksum') { meterHolder.empty(); return show(st.sums || []) }
      if (st.mode === 'code') { meterHolder.empty(); return show([S.verificationCode(st.codeLength, st.codeKind)]) }
      if (st.mode === 'read') { meterHolder.empty(); return show(st.readResult ? [{value: st.readResult, label: TT('scFromCode')}] : []) }
      if (st.mode === 'password') {
        list.push(S.password(st.length, st.classes))   // one at a time: "Generate new ones" makes another
        bits = list[0].bits
      } else if (st.mode === 'passphrase') {
        list.push(S.passphrase(st.words, st.delimiter))
        bits = list[0].bits
      }
      meterHolder.empty().append(meter(bits || st.mnemonic * 32 / 3))
      if (st.mode === 'mnemonic') {
        Promise.all([S.mnemonic(st.mnemonic)]).then(function (list) { if (current() && seq === refreshEpoch) show(list) }, function () { if (current() && seq === refreshEpoch) status.text(TT('exFailed')) })
      } else show(list)
    }
    function show(list) {
      results.empty()
      list.forEach(function (r) {
        var item = $('<div>').addClass('secret-item')
        if (r.label) item.append($('<p>').addClass('secret-item-label').text(r.label))
        var value = $('<code>').addClass('secret-text').text(r.value)
        if (st.mode === 'code') {
          value = $('<div>').addClass('code-box').append($('<p>').addClass('code-value' + (r.kind === 'emoji' ? ' emoji' : '')).attr('lang', 'zxx').text(r.value))
            .append($('<p>').addClass('code-spoken').text(TT('scSay') + ' ' + r.spoken))
        }
        if (st.mode === 'mnemonic') {
          value = $('<ol>').addClass('mnemonic-words')
          r.value.split(' ').forEach(function (w) { value.append($('<li>').text(w)) })
        }
        var actions = $('<div>').addClass('secret-actions')
        actions.append($('<button>').prop('type', 'button').addClass('btn primary small').text(L('copy')).attr('aria-label', TT('copySecret')).on('click', function () {
          navigator.clipboard.writeText(r.value).then(function () { status.text(TT('copied') + ' ' + TT('clipHistory')) },
            function () { status.text(TT('scCopyFail')) })
        }))
        actions.append($('<button>').prop('type', 'button').addClass('btn ghost small').text(L('sendInLocker')).on('click', function () {
          var label = {password: TT('tabPassword'), passphrase: TT('tabPassphrase'), mnemonic: TT('tabRecovery'), checksum: TT('tabChecksum'), read: TT('scSecret'), code: TT('tabCode')}[st.mode]
          var body = '# ' + label + '\n\n```\n' + r.value + '\n```\n' + (st.mode === 'mnemonic'
            ? '\n' + TT('scDict', {x: r.dictionary}) + '\n' : '')
          var blob = new Blob([body], {type: 'text/markdown'}); blob.name = label + '.md'
          window.location = '#noref'
          lockerApp.route.setroute(lockerApp.home)
          lockerApp.home.doupload(blob)
        }))
        if (window.lockerStego) actions.append($('<button>').prop('type', 'button').addClass('btn ghost small hr-from-secret').text(TT('hrShortcutSecret')).on('click', function () {
          window.lockerStegoPrefill = {action: 'hide-photo', message: r.value}; location.hash = 'secret/hide'
        }))
        // A passphrase (or password) can protect the next Locker: held in this tab's memory
        // and filled in on the next Lock it step, then forgotten.
        if (st.mode === 'passphrase' || st.mode === 'password') {
          actions.append($('<button>').prop('type', 'button').addClass('btn ghost small').text(window.lockerI18n ? window.lockerI18n.t('ppUseNext') : 'Use for my next Locker').on('click', function () {
            window.lockerNextPassphrase = r.value
            status.text(window.lockerI18n ? window.lockerI18n.t('ppNextSet') : TT('ppNextSet'))
          }))
        }
        // Copy stays in view; Send in a Locker and Use for my next Locker wait under More.
        var extra = actions.children().slice(1)
        if (extra.length) {
          var m = $('<details>').addClass('secret-more')
          m.append($('<summary>').addClass('btn ghost small').text(window.lockerI18n ? window.lockerI18n.t('more') : 'More'))
          m.append($('<div>').addClass('secret-more-body').append(extra))
          actions.append(m)
        }
        item.append(value).append(actions)
        // Optional pictures of the secret: a QR code (any camera app reads it) and
        // PrivacySafe pixel art (Locker's "Read a code" reads it). Both made here.
        if (st.mode !== 'read' && (st.qr || st.pixel)) {
          var pics = $('<div>').addClass('secret-pics')
          if (st.qr) {
            try {
              var q = $('<figure>').addClass('secret-pic qr')
              q[0].innerHTML = window.lockerQRCodeSVG(r.value, {logo: true})   // local generator, fixed template
              q.append($('<figcaption>').text(TT('scQr')))
              pics.append(q.append(picActions(function () { return svgPng(window.lockerQRCodeSVG(r.value, {logo: true}), 1024) }, 'qr')))
            } catch (e) { pics.append($('<p>').addClass('muted small').text(TT('scTooLongQr'))) }
          }
          if (st.pixel && window.lockerPixelCode) {
            try {
              var c = window.lockerPixelCode.draw(r.value, {cell: st.pixCell, colors: st.pixColors})
              c.setAttribute('role', 'img'); c.setAttribute('aria-label', TT('scPixelAlt'))
              var f = $('<figure>').addClass('secret-pic pixel').append(c).append($('<figcaption>').text(TT('scPixel')))
              pics.append(f.append(picActions(function () { return new Promise(function (ok) { c.toBlob(ok, 'image/png') }) }, 'pixel-art')))
            } catch (e) { pics.append($('<p>').addClass('muted small').text(TT('scTooLongPixel'))) }
          }
          item.append(pics)
        }
        results.append(item)
      })
    }
    function svgPng(svg, px) {
      return new Promise(function (ok, bad) {
        var u = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'})), im = new Image()
        im.onload = function () {
          try { var c = document.createElement('canvas'); c.width = c.height = px; var g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, px, px); c.toBlob(function (b) { c.width = c.height = 0; if (b) ok(b); else bad(Error('encode')) }, 'image/png') }
          catch (e) { bad(e) }
          finally { URL.revokeObjectURL(u) }
        }
        im.onerror = function () { URL.revokeObjectURL(u); bad(Error('decode')) }; im.src = u
      })
    }
    function picActions(makePng, kind) {
      var row = $('<div>').addClass('secret-actions')
      row.append($('<button>').prop('type', 'button').addClass('btn ghost small').text(L('saveImage')).on('click', function () {
        makePng().then(function (b) {
          if (!current()) return
          if (!b) throw Error('encode')
          var a = document.createElement('a'), u = URL.createObjectURL(b)
          try { a.href = u; a.download = 'privacysafe-' + kind + '.png'; document.body.appendChild(a); a.click() }
          finally { a.remove(); setTimeout(function () { URL.revokeObjectURL(u) }, 1000) }
        }).catch(function () { status.text(TT('exFailed')) })
      }))
      row.append($('<button>').prop('type', 'button').addClass('btn ghost small').text(L('sendImage')).on('click', function () {
        makePng().then(function (b) { if (!current()) return; if (!b) throw Error('encode'); b.name = 'privacysafe-' + kind + '.png'; window.location = '#noref'; lockerApp.route.setroute(lockerApp.home); lockerApp.home.doupload(b) }).catch(function () { status.text(TT('exFailed')) })
      }))
      return row
    }
    function readFile(file) {
      return new Promise(function (ok, bad) { var r = new FileReader(); r.onload = function () { ok(r.result) }; r.onerror = bad; r.readAsArrayBuffer(file) })
    }
    function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2) }).join('') }
    // SHA-256 and SHA-512 of text or of a file, computed in this browser.
    function checksum(bytes, what) {
      var seq = ++checksumEpoch
      return Promise.all([crypto.subtle.digest('SHA-256', bytes), crypto.subtle.digest('SHA-512', bytes)]).then(function (d) {
        if (!current() || seq !== checksumEpoch) return
        st.sums = [{label: TT('scSha256', {x: what}), value: hex(d[0])}, {label: TT('scSha512', {x: what}), value: hex(d[1])}]
        refresh()
      })
    }
    function decodeImage(blob) {
      if (!current()) return
      var seq = ++imageEpoch
      var live = function () { return current() && seq === imageEpoch }
      st.readResult = null; refresh()
      if (!blob || !Number.isFinite(blob.size) || blob.size < 1 || blob.size > 20 * 1024 * 1024) { status.text(TT('scNotImage')); return }
      if (window.lockerCanReadCanvas && !window.lockerCanReadCanvas()) { status.text(window.lockerI18n ? window.lockerI18n.t('cvBlocked') : TT('cvBlocked')); return }
      var u = URL.createObjectURL(blob), im = new Image()
      im.onload = function () {
        var c
        try {
          if (!live()) return
          var w = im.naturalWidth, h = im.naturalHeight
          if (!Number.isSafeInteger(w) || !Number.isSafeInteger(h) || w < 1 || h < 1 || w * h > 12000000 || w > 16384 || h > 16384) throw Error('dimensions')
          c = document.createElement('canvas'); c.width = w; c.height = h
          var g = c.getContext('2d'); g.drawImage(im, 0, 0)
          st.readResult = window.lockerPixelCode.read(g.getImageData(0, 0, w, h)); status.text(TT('scCodeRead')); refresh()
        }
        catch (e) { if (live()) { st.readResult = null; refresh(); status.text(e.message === TT('scNoCode') ? TT('scNoCodeBody') : TT('scNotImage')) } }
        finally { if (c) { c.width = 0; c.height = 0 } URL.revokeObjectURL(u) }
      }
      im.onerror = function () { URL.revokeObjectURL(u); if (live()) { st.readResult = null; refresh(); status.text(TT('scNotImage')) } }
      im.src = u
    }

    if (st.mode === 'password') {
      panel.append($('<p>').addClass('sr-only secret-help').text(TT('scPasswordHelp')))
      var min = S.passwordMinLength(st.classes)
      st.length = Math.max(st.length, min)
      panel.append(slider(TT('scLength'), 'pw-length', min, S.PASSWORD_MAX, st.length, function (v) { st.length = v; refresh() }, 'scNChars'))
      panel.append(choice('checkbox', 'pw-classes', [['lower', 'abc'], ['upper', 'ABC'], ['digits', '123'], ['symbols', '#$!']],
        function (k) { return !!st.classes[k] }, function (k, on) {
          var next = $.extend({}, st.classes); next[k] = on
          if (!Object.keys(next).some(function (x) { return next[x] })) { status.text(TT('scKeepOne')); self.render(view); return }
          st.classes = next; self.render(view)
        }, TT('scCharacters')))
    } else if (st.mode === 'passphrase') {
      panel.append($('<p>').addClass('sr-only secret-help').text(TT('scPassphraseHelp')))
      var minW = S.passphraseMinWords(st.delimiter)
      st.words = Math.max(st.words, minW)
      panel.append(slider(TT('pqLength'), 'pp-words', minW, S.PASSPHRASE_MAX, st.words, function (v) { st.words = v; refresh() }, 'scNWords'))
      panel.append(choice('radio', 'pp-delim', [['hyphen', TT('scHyphen')], ['space', TT('scSpace')], ['period', TT('scPeriod')], ['digit', '123'], ['none', TT('agNone')]],
        function (k) { return st.delimiter === k }, function (k) { st.delimiter = k; self.render(view) }, TT('scBetween')))
    } else if (st.mode === 'code') {
      panel.append($('<p>').addClass('sr-only secret-help').text(TT('scCodeHelp')))
      panel.append(slider(TT('scLength'), 'code-length', S.CODE_MIN, S.CODE_MAX, st.codeLength, function (v) { st.codeLength = v; refresh() }, st.codeKind === 'emoji' ? 'scNEmojis' : 'scNDigits'))
      panel.append(choice('radio', 'code-kind', [['number', TT('scNumbers')], ['emoji', TT('agEmojis')]], function (k) { return st.codeKind === k }, function (k) { st.codeKind = k; self.render(view) }, TT('scMadeOf')))
    } else if (st.mode === 'checksum') {
      panel.append($('<p>').addClass('sr-only secret-help').text(TT('scSumHelp')))
      var tl = $('<label>').addClass('field-label').prop('for', 'sum-text').text(TT('scText'))
      var ta = $('<textarea>').addClass('field sum-text').prop('id', 'sum-text').attr('rows', '4').attr('spellcheck', 'false')
      var trow = $('<div>').addClass('secret-actions')
      trow.append($('<button>').prop('type', 'button').addClass('btn primary small').text(TT('scSumText')).on('click', function () {
        if (!ta.val()) { status.text(TT('scTypeFirst')); return }
        checksum(new TextEncoder().encode(ta.val()), TT('scTheText'))
      }))
      trow.append($('<button>').prop('type', 'button').addClass('btn ghost small').text(TT('paste')).on('click', function () {
        if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(function (t) { ta.val(t); ta.focus() }, function () { status.text(TT('scPasteBlocked')) })
      }))
      var fin = $('<input>').prop('type', 'file').prop('id', 'sum-file').addClass('sr-only').attr('aria-label', TT('scSumFile')).attr('tabindex', '-1')
      fin.on('change', function () {
        var f = fin[0].files[0]; fin[0].value = ''; if (!f) return
        var fname = window.lockerFileSafety ? window.lockerFileSafety.cleanName(f.name) : f.name
        status.text(TT('scReading', {x: fname}))
        readFile(f).then(function (b) { return checksum(b, fname) }).then(function () { status.text(TT('scSumsReady', {x: fname})) }, function () { status.text(TT('scReadFail')) })
      })
      trow.append($('<button>').prop('type', 'button').addClass('btn ghost small').text(TT('scChooseFile')).on('click', function () { fin[0].click() }))
      panel.append(tl).append(ta).append(trow).append(fin)
    } else if (st.mode === 'read' && window.lockerCanReadCanvas && !window.lockerCanReadCanvas()) {
      // Reading a code needs the image's pixels, which Tor Browser blocks.
      panel.append($('<p>').addClass('muted').text(window.lockerI18n ? window.lockerI18n.t('cvBlocked') : TT('cvBlocked')))
    } else if (st.mode === 'read') {
      panel.append($('<p>').addClass('sr-only secret-help').text(TT('scReadHelp')))
      var rin = $('<input>').prop('type', 'file').prop('accept', 'image/*').prop('id', 'read-file').addClass('sr-only').attr('aria-label', TT('scPixelImage')).attr('tabindex', '-1')
      rin.on('change', function () { var file = rin[0].files[0]; rin[0].value = ''; if (file) decodeImage(file) })
      var rrow = $('<div>').addClass('secret-actions')
      rrow.append($('<button>').prop('type', 'button').addClass('btn primary small').text(TT('scChooseImage')).on('click', function () { rin[0].click() }))
      rrow.append($('<button>').prop('type', 'button').addClass('btn ghost small').text(TT('scPasteImage')).on('click', function () {
        if (!navigator.clipboard || !navigator.clipboard.read) { status.text(TT('scNoImagePaste')); return }
        navigator.clipboard.read().then(function (items) {
          for (var i = 0; i < items.length; i++) { var t = items[i].types.filter(function (x) { return x.indexOf('image/') === 0 })[0]; if (t) return items[i].getType(t).then(decodeImage) }
          status.text(TT('scNoClipImage'))
        }).catch(function () { if (current()) status.text(TT('scPasteBlockedImg')) })
      }))
      panel.append(rrow).append(rin)
    } else {
      panel.append($('<p>').addClass('sr-only secret-help').text(TT('scMnemonicHelp')))
      panel.append(choice('radio', 'mn-words', S.MNEMONIC_WORDS.map(function (n) { return [String(n), TT('scNWords', {n: String(n)})] }),
        function (k) { return String(st.mnemonic) === k }, function (k) { st.mnemonic = +k; self.render(view) }, TT('scLength')))
    }
    panel.append(meterHolder)
    if (st.mode !== 'read') {
      // Pictures of the secret are optional: one tap away, and open while one is on.
      var pics = $('<details>').addClass('secret-pics').prop('open', !!(st.qr || st.pixel))
      pics.append($('<summary>').addClass('btn ghost small').text(TT('scAlsoShow')))
      panel.append(pics)
      var picsPanel = pics
      picsPanel.append(choice('checkbox', 'pics', [['qr', TT('scQr')], ['pixel', TT('scPixel')]],
        function (k) { return !!st[k] }, function (k, on) { st[k] = on; self.render(view) }, TT('scAlsoShow')))
      // Pixel art settings appear only when pixel art is on.
      if (st.pixel) {
        var prow = $('<div>').addClass('pix-settings')
        var cs = $('<select>').addClass('field').prop('id', 'pix-colors')
        ;[[2, TT('scColors2')], [4, TT('scColorsN', {n: '4'})], [8, TT('scColorsN', {n: '8'})], [16, TT('scColors16')]].forEach(function (o) {
          cs.append($('<option>').prop('value', o[0]).text(o[1]).prop('selected', st.pixColors === o[0]))
        })
        cs.on('change', function () { st.pixColors = +cs.val(); refresh() })
        var sz = $('<input>').prop('type', 'range').addClass('secret-range').prop('id', 'pix-cell').prop('min', 4).prop('max', 32).prop('step', 1).val(st.pixCell)
        var szOut = $('<output>').addClass('secret-value').attr('for', 'pix-cell').text(st.pixCell + ' px')
        sz.on('input', function () { st.pixCell = +sz.val(); szOut.text(st.pixCell + ' px'); sz.attr('aria-valuetext', st.pixCell + ' pixels per square'); refresh() })
        prow.append($('<div>').append($('<label>').addClass('field-label').prop('for', 'pix-colors').text(TT('scPixColors'))).append(cs))
        prow.append($('<div>').append($('<label>').addClass('field-label').prop('for', 'pix-cell').text(TT('scSquare'))).append($('<div>').addClass('pix-size').append(sz).append(szOut)))
        prow.append($('<p>').addClass('muted small').text(TT('scPixHelp')))
        picsPanel.append(prow)
      }
    }
    if (['password', 'passphrase', 'mnemonic', 'code'].indexOf(st.mode) >= 0) {
      var regen = $('<button>').prop('type', 'button').addClass('btn ghost icon-btn secret-regen').attr('title', L('generateNew')).html(ico('rotate') + '<span class="sr-only"></span>')
      regen.find('span').text(L('generateNew')); regen.on('click', refresh)
      kindRow.append(regen)   // beside the kind of secret
    }
    refresh()
  },
  unrender: function () { this._renderEpoch = (this._renderEpoch || 0) + 1; this.state.readResult = null; this.state.sums = null; this.revealSecrets = false },
  init: function () {}
})
