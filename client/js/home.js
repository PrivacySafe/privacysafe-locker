/*
 * SPDX-FileCopyrightText: 2015 Andre Drapeau
 * SPDX-FileCopyrightText: 2015 Keith Morrow
 * SPDX-FileCopyrightText: 2024-2026 Ivy Cyber LLC
 * SPDX-License-Identifier: MIT AND AGPL-3.0-or-later
 */

function HL(k, v) { return window.lockerI18n ? window.lockerI18n.t(k, v) : k }
lockerApp.load.need('js/download.js', function() { return lockerApp.download })
lockerApp.load.need('js/textpaste.js', function() { return lockerApp.textpaste })
lockerApp.load.need('js/loadencryption.js', function() { return window.crypt })
lockerApp.load.need('js/updown.js', function() { return lockerApp.updown })
lockerApp.load.need('js/lock-options.js', function() { return window.lockerOptions })
lockerApp.load.need('js/metadata.js', function() { return window.lockerMetadata })
lockerApp.load.need('js/markdown.js', function() { return window.lockerMarkdown })
lockerApp.load.need('js/generate.js', function() { return lockerApp.generate })
lockerApp.load.need('js/plans.js', function() { return lockerApp.plans })
lockerApp.load.need('js/local-transfer.js', function() { return lockerApp.localtransfer })
lockerApp.load.need('js/file-safety.js', function() { return window.lockerFileSafety })
lockerApp.load.need('js/wordlist-psafe-en-v1.js', function() { return window.psafeWordlist })
lockerApp.load.need('js/secrets.js', function() { return window.lockerSecrets })
lockerApp.load.need('js/contact.js', function() { return lockerApp.contact })
lockerApp.load.need('js/camera.js', function() { return window.lockerCamera })
lockerApp.load.need('js/ultrasonic.js', function() { return window.lockerUltrasonic })
lockerApp.load.need('js/voice-effects.js', function() { return window.lockerVoice })
lockerApp.load.need('js/recorder.js', function() { return window.lockerRecorder })
lockerApp.load.need('js/photo-editor.js', function() { return window.lockerPhotoEditor })

lockerApp.modules.addmodule({
    name: 'home',
    // PrivacySafe Locker layout (Ivy Cyber, AGPL-3.0-or-later).
    // One box: drop or choose a file, or type or paste a memo. Everything else is one
    // step away (Ivy Cyber, AGPL-3.0-or-later).
    // Four equal tiles: Write memo, Send file, Generate secret, Share contact. Write
    // memo opens the memo box below; a file can still be dropped anywhere on this
    // screen or pasted (Ivy Cyber, AGPL-3.0-or-later).
    template: '\
        <div class="wrap view-home" id="uploadview">\
          <div class="home-head">\
            <h1 data-i18n="homeTitle">Share without worry.</h1>\
            <p class="lead home-lead" data-i18n="homeLead">Disappearing messages &amp; files.</p>\
          </div>\
          <div class="centerview">\
            <div class="home-tiles viewswitcher" id="hometiles">\
              <button type="button" id="tilememo" class="home-tile" aria-expanded="false" aria-controls="onebox"><span class="tile-ico"><svg class="ico" aria-hidden="true" focusable="false"><use href="./img/icons.svg#i-memo"/></svg></span><span class="tile-label" data-i18n="tileMemo">Write a memo</span></button>\
              <button type="button" id="pastearea" class="home-tile" aria-describedby="locker-upload-limit-hint"><span class="tile-ico"><svg class="ico" aria-hidden="true" focusable="false"><use href="./img/icons.svg#i-upload"/></svg></span><span class="tile-label" data-i18n="tileFile">Send a file</span></button>\
              <button type="button" id="hometoolsbtn" class="home-tile" aria-expanded="false" aria-controls="homerecord"><span class="tile-ico" aria-hidden="true"><svg class="ico" focusable="false"><use href="./img/icons.svg#i-record"/></svg></span><span class="tile-label" data-i18n="recStart">Record</span></button>\
              <a href="#contact" id="newcontact" class="home-tile"><span class="tile-ico"><svg class="ico" aria-hidden="true" focusable="false"><use href="./img/icons.svg#i-contact"/></svg></span><span class="tile-label" data-i18n="tileContact">Share a contact</span></a>\
              <a href="#secret" id="newsecret" class="home-tile"><span class="tile-ico"><svg class="ico" aria-hidden="true" focusable="false"><use href="./img/icons.svg#i-key"/></svg></span><span class="tile-label" data-i18n="tileSecret">Generate a secret</span></a>\
              <a href="#local" id="locallink" class="home-tile"><span class="tile-ico" aria-hidden="true"><svg class="ico" focusable="false"><use href="./img/icons.svg#i-send"/></svg></span><span class="tile-label" data-i18n="ltTitle">Local Transfer</span></a>\
            </div>\
            <div class="home-record" id="homerecord" hidden>\
            <div class="home-capture" id="homecamera" role="group" aria-labelledby="capture-label" hidden><span id="capture-label" class="capture-label" data-i18n="capLabel">Capture</span><button type="button" id="takephoto" class="capture-btn" hidden><svg class="ico" aria-hidden="true" focusable="false"><use href="./img/icons.svg#i-camera"/></svg><span data-i18n="capPhoto">Photo</span></button><button type="button" id="takevideo" class="capture-btn" hidden><svg class="ico" aria-hidden="true" focusable="false"><use href="./img/icons.svg#i-video"/></svg><span data-i18n="capVideo">Video</span></button><button type="button" id="takevoice" class="capture-btn" hidden><svg class="ico" aria-hidden="true" focusable="false"><use href="./img/icons.svg#i-mic"/></svg><span data-i18n="capVoice">Voice</span></button></div>\
            </div>\
            <p class="one-hint sr-only" id="locker-upload-limit-hint">Encrypted in your browser.</p>\
            <p class="one-hint temp-warn" id="locker-temp-warn" hidden data-i18n="tempWarn">Lockers are temporary. Keep your own copy of anything you want to save.</p>\
            <div class="one-box topbar viewswitcher hidden" id="onebox">\
              <label class="sr-only" for="quickmemo" data-i18n="memoLabel">Memo</label>\
              <textarea id="quickmemo" class="one-text" rows="5" data-i18n-ph="memoPh" placeholder="Write a memo, paste text or drop a file here" spellcheck="true"></textarea>\
              <div class="one-actions">\
                <button type="button" id="quicklock" class="btn primary" disabled><svg class="ico" aria-hidden="true" focusable="false"><use href="./img/icons.svg#i-lock"/></svg><span data-i18n="lockIt">Lock it</span></button>\
                <button type="button" id="pasteclip" class="btn ghost icon-btn" title="Paste text" data-i18n-title="pasteText"><svg class="ico" aria-hidden="true" focusable="false"><use href="./img/icons.svg#i-paste"/></svg><span class="sr-only" data-i18n="pasteText">Paste text</span></button>\
              </div>\
              <div class="one-more-row"><button type="button" id="newpaste" class="btn link small one-more" data-i18n="formattedMemo">Formatted memo</button>\
              <button type="button" id="memohide" class="btn link small one-more" disabled data-i18n="hrHideText">Hide in text</button></div>\
            </div>\
            <p id="pastestatus" class="muted small" role="status"></p>\
            <div class="hidden progress-card" id="uploadprogress" role="status" aria-live="polite">\
              <p id="progresstype" class="progress-type"></p>\
              <p id="progressamount" class="progress-amount" aria-hidden="true"></p>\
              <div class="progress-track" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div id="progressamountbg" class="progress-bar"></div></div>\
            </div>\
            <div class="hidden" id="uploadfinish"><a href="" id="finallink">Link</a></div>\
            <form class="hidden-form"><input type="file" id="filepicker" class="hidden" data-i18n-label="hmChoose" aria-label="Choose a file to put in a Locker" /></form>\
            <nav class="home-more" data-i18n-label="hmMore" aria-label="More tools">\
            </nav>\
          </div>\
        </div>',
    init: function () {
        lockerApp.modules.setdefault(this)
        $(document).on('change', '#filepicker', this.pickerchange.bind(this))
        $(document).on('click', '#pastearea', this.pickfile.bind(this))
        $(document).on('dragover', '#uploadview', this.dragover.bind(this))
        $(document).on('dragleave', '#uploadview', this.dragleave.bind(this))
        $(document).on('drop', '#uploadview', this.drop.bind(this))
        $(document).on('click', '#tilememo', this.togglememo.bind(this))
        // More: the less-used ways to start (secret, recording, Local Transfer) in one panel.
        $(document).on('click', '#hometoolsbtn', function () {
            var b = $('#hometoolsbtn'), open = b.attr('aria-expanded') !== 'true'
            b.attr('aria-expanded', String(open)); $('#homerecord').prop('hidden', !open)
            if (open) { var first = $('#homerecord').find('a, button').filter(function () { return this.offsetParent }).first(); if (first.length) first[0].focus() }
        })
        $(document).on('click', '#takephoto', this.takephoto.bind(this))
        $(document).on('click', '#takevideo', this.takerecording.bind(this, 'video'))
        $(document).on('click', '#takevoice', this.takerecording.bind(this, 'voice'))
        $(document).on('click', '#newpaste', this.newpaste.bind(this))
        $(document).on('click', '#pasteclip', this.pasteclip.bind(this))
        $(document).on('input', '#quickmemo', function (e) { $('#quicklock, #memohide').prop('disabled', !e.target.value.trim()) })
        // Hide or reveal (when this server offers it): hide the memo in ordinary text, handed over
        // in memory only and in full (the tool says plainly when it is too long, never cuts it).
        // Shown by CSS only while the page carries the stego-on class (set from the server's
        // settings), so every redraw of this template is right without further code.
        $(document).on('click', '#memohide', function () {
          var text = $('#quickmemo').val(); if (!text.trim()) return
          window.lockerStegoPrefill = {action: 'hide-text', message: text}; location.hash = 'secret/hide'
        })
        $(document).on('click', '#quicklock', this.quicklock.bind(this))
        $(document).on('keydown', '#quickmemo', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') this.quicklock() }.bind(this))
        $(document).on('click', this.triggerfocuspaste.bind(this))
        this.initpastecatcher()
        $(document).on('paste', this.pasted.bind(this))
    },
    dragleave: function (e) {
        e.preventDefault()
        e.stopPropagation()
        this._.pastearea.removeClass('dragover')
    },
    drop: function (e) {
        e.preventDefault()
        this._.pastearea.removeClass('dragover')
        if (e.dataTransfer.files.length > 0) {
            this.doupload(e.dataTransfer.files[0])
        }
    },
    dragover: function (e) {
        e.preventDefault()
        this._.pastearea.addClass('dragover')
    },
    // Write memo: show the memo box and put the cursor in it (press again to hide).
    togglememo: function (e, forceOpen) {
        var box = this._.view.find('#onebox'), tile = this._.view.find('#tilememo')
        var open = forceOpen || box.hasClass('hidden')
        box.toggleClass('hidden', !open)
        tile.attr('aria-expanded', String(open)).toggleClass('is-open', open)
        if (open) this._.view.find('#quickmemo').focus()
    },
    // Take photo: the phone's own camera app, or Locker's viewfinder on a desktop
    // (js/camera.js). The photo then goes through the same Lock it step as a file.
    takephoto: function () {
        var self = this
        if (!window.lockerCamera) return
        window.lockerCamera.take({facing: 'environment'}).then(function (photo) { if (photo && self._) self.doupload(photo) })
    },
    // Video and voice memos: recorded in this browser with the ultrasonic guard on (js/recorder.js).
    takerecording: function (kind) {
        var self = this
        if (!window.lockerRecorder) return
        window.lockerRecorder.record({kind: kind}).then(function (blob) { if (blob && self._) self.doupload(blob) })
    },
    pickfile: function(e) {
        this._.filepicker.click()
    },
    pickerchange: function(e) {
        if (e.target.files.length > 0) {
            this.doupload(e.target.files[0])
            $(e.target).parents('form')[0].reset()
        }
    },
    route: function (route, content) {
        // Page names that other modules own are never Locker keys.
        if (content === 'plans' || content === 'local' || route === 'local') return
        if (content && content != 'noref') {
            return lockerApp.download
        }
        return this
    },
    // Signed in: the grant reference for Settings; the plan and what is left are shown by
    // plans.js (the usage line and "Your plan"), never a history.
    showAllowance: function (view) {
        // Refresh as soon as access is ready (signing in doesn't redraw the home screen).
        var self = this
        if (!this.listening) { this.listening = true; window.addEventListener('locker:access-ready', function () { self.showAllowance(self._ && self._.view ? self._.view : view) }) }
        var token = null
        try { token = sessionStorage.getItem('locker-access-token') } catch (e) {}
        if (!token) return
        fetch('/api/access/status', {credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store', headers: {'X-Locker-Access': token}})
          .then(function (r) { return r.json() }).then(function (s) {
            if (!s) return
            if (window.lockerPlan) window.lockerPlan.refresh()
            if (s.reference) { $('#locker-setting-ref').text(s.reference); $('#locker-setting-ref-row').prop('hidden', false) }
          }).catch(function () {})
    },
    render: function (view) {
        view.html(this.template)
        if (window.lockerPlan) window.lockerPlan.mount(view)
        setTimeout(this.showAllowance.bind(this, view), 0)
        var R = window.lockerRecorder, video = !!(R && R.available('video')), voice = !!(R && R.available('voice'))
        view.find('#takevideo').prop('hidden', !video); view.find('#takevoice').prop('hidden', !voice)
        if (video || voice) view.find('#homecamera').prop('hidden', false)
        if (window.lockerCamera) window.lockerCamera.available().then(function (ok) { view.find('#takephoto').prop('hidden', !ok); if (ok) view.find('#homecamera').prop('hidden', false) })
        this._ = {}
        this._.view = view
        this._.filepicker = view.find('#filepicker')
        this._.pastearea = view.find('#hometiles')
        this._.newpaste = view.find('#newpaste')
        this._.progress = {}
        this._.progress.main = view.find('#uploadprogress')
        this._.progress.type = view.find('#progresstype')
        this._.progress.amount = view.find('#progressamount')
        this._.progress.bg = view.find('#progressamountbg')
        $('#footer').show()
    },
    initroute: function () {
        // Focus used to move into a hidden contenteditable paste catcher here.
        // That stranded keyboard and screen reader users in an invisible field, so
        // focus is left alone; pasting still works through the document 'paste' event.
    },
    unrender: function() {
        delete this['_']
    },
    initpastecatcher: function () {
        this.pastecatcher = $('<pre>').prop('id', 'pastecatcher').attr('aria-hidden', 'true').prop('tabIndex', -1)
        this.pastecatcher.prop('contenteditable', true)
        $('body').append(this.pastecatcher)
    },
    focuspaste: function () {
        setTimeout(function () {
            this.pastecatcher.focus()
        }, 100)
    },
    triggerfocuspaste: function(e) {
        if (e.which != 1) {
            return
        }

        // (Formerly focused the hidden paste catcher on clicks on the page background.)
    },
    progress: function(e) {
        if (e === 'error') return this.uploadFailed()
        if (e.eventsource != 'encrypt') {
            this._.progress.type.text(HL('hmCreating'))
        } else {
            this._.progress.type.text(HL('hmEncrypting'))
        }
        if (e.lengthComputable === false || !e.total) {
            this._.progress.bg.css('width', '0%'); this._.progress.amount.text('');
            this._.progress.bg.parent().removeAttr('aria-valuenow'); return;
        }
        var percent = (e.loaded / e.total) * 100
        this._.progress.bg.css('width', percent + '%')
        this._.progress.amount.text(Math.floor(percent) + '%')
        this._.progress.bg.parent().attr('aria-valuenow', Math.floor(percent))
    },
    // PrivacySafe: before encrypting, show the "Lock it" step (expiry, views, short link).
    doupload: function (blob) {
        var self = this, view = this._.view
        // Browsers often leave the type blank for libre formats (OpenDocument, Opus,
        // Matroska, JPEG XL...). Fill it in from the extension so recipients get the
        // right preview; the recipient's browser still checks the bytes itself.
        if (blob.name && window.lockerFileSafety) {
            var clean = window.lockerFileSafety.cleanName(blob.name)
            if (clean !== blob.name) { var renamed = blob.slice(0, blob.size, blob.type); renamed.name = clean; blob = renamed }
        }
        if (!blob.type && blob.name && window.lockerFileSafety) {
            var guessed = window.lockerFileSafety.typeFor(blob.name)
            if (guessed) { var typed = blob.slice(0, blob.size, guessed); typed.name = blob.name; blob = typed }
        }
        var policy = window.lockerOptions && window.lockerOptions.settings();
        var maxPlain = policy && (policy.maximum_plaintext_file_size || Math.max(1,policy.maximum_file_size - 1000000));
        // The plan in effect may allow less than the server's ceiling.
        var lim = window.lockerPlan && window.lockerPlan.limits();
        if (maxPlain && lim && lim.uploads !== null && lim.maxUpload) maxPlain = Math.min(maxPlain, lim.maxUpload);
        if (maxPlain && blob.size > maxPlain) {
            window.alert(HL('hmTooBig') + ' ' + HL('puUpTo', {x: window.lockerI18n ? window.lockerI18n.size(maxPlain) : Math.round(maxPlain / 1048576) + ' MB'}));
            return;
        }
        // An upload that can't succeed (allowance used up, not enough left, or a temporary
        // restriction) is stopped here with a notice; whatever was written or chosen stays.
        if (window.lockerPlan && !window.lockerPlan.precheck(blob.size)) return
        if (!window.lockerOptions || !window.lockerOptions.settings()) return this.encryptnow(blob)
        if (lockerApp.updown && lockerApp.updown.prefetch) lockerApp.updown.prefetch(blob.size)
        window.lockerOptions.show(view, blob, function (opts, cleaned) {
            lockerApp.pendingOptions = opts
            self.render(view)
            self.encryptnow(cleaned || blob)
        }, function () {
            lockerApp.pendingOptions = null
            if (lockerApp.updown && lockerApp.updown.dropPrefetched) lockerApp.updown.dropPrefetched()
            if (window.location.hash) window.location.hash = ''
            self.render(view)
            var h = view.find('h1'); if (h.length) { h.attr('tabindex', '-1'); h[0].focus() }
        })
    },
    encryptnow: function (blob) {
        if (window.lockerSound) { window.lockerSound.play('lock'); window.lockerSound.wait(true) }
        this._.lastBlob = blob
        var policy = window.lockerOptions && window.lockerOptions.settings();
        var maxPlain = policy && (policy.maximum_plaintext_file_size || Math.max(1,policy.maximum_file_size - 1000000));
        if (maxPlain && blob.size > maxPlain) { window.alert(HL('hmTooBig')); return; }
        this._.view.find('#onebox, #hometiles, #homecamera, .home-more, #locker-upload-limit-hint, #allowancestatus, .usage-line').addClass('hidden')
        this._.progress.main.removeClass('hidden')
        this._.progress.type.text(HL('hmEncrypting'))
        this._.progress.bg.css('width', 0)
        this._.newpaste.addClass('hidden')
        lockerApp.updown.upload(blob, this.progress.bind(this), this.uploaded.bind(this))
    },
    // A failed upload returns to the Lock it step with the same file, and says why;
    // Lock it again is the retry. Nothing was uploaded.
    uploadFailed: function () {
        if (window.lockerSound) { window.lockerSound.wait(false); window.lockerSound.play('error') }
        var msg = window.lockerUploadError || HL('svGeneric'); window.lockerUploadError = null
        this._.progress.main.addClass('hidden'); this._.progress.amount.text(''); this._.progress.bg.css('width', 0)
        var st = document.getElementById('pastestatus'); if (st) st.textContent = ''
        this._.view.find('#hometiles').removeClass('hidden')
        if (this._.lastBlob) {
            this.doupload(this._.lastBlob)
            var tries = 0, show = function () { var e = document.querySelector('.view-lock .access-status.bad'); if (e) { e.textContent = msg; if (window.lockerOops && !e.previousElementSibling?.classList?.contains('oops')) e.parentNode.insertBefore(window.lockerOops(), e) } else if (tries++ < 20) setTimeout(show, 50) }
            show()
        }
    },
    closepaste: function() {
      this._.pastearea.removeClass('hidden')
      this._.view.find('#uploadview').show()
      this._.view.find('.viewswitcher').show()
    },
    dopasteupload: function (data) {
        this._.pastearea.addClass('hidden')
        this._.view.find('#uploadview').hide()
        this._.view.find('.viewswitcher').hide()
        lockerApp.textpaste.render(this._.view, 'Memo.md', data, 'text/markdown', this.closepaste.bind(this))
    },
    uploaded: function (data, response) {
        if (window.lockerSound) { window.lockerSound.wait(false); window.lockerSound.play('file_sent') }
        lockerApp.download.delkeys[data.ident] = response.delkey

        try {
            localStorage.setItem('delete-' + data.ident, response.delkey)
        } catch (e) {
            // Avoid logging exceptions that could include sensitive browser state.
        }

        lockerApp.lastUpload = {ident: data.ident, expires: response.expires || null, viewsLeft: response.views || null}
        if (window.lockerPlan) window.lockerPlan.uploaded(this._ && this._.lastBlob ? this._.lastBlob.size : 0)
        try { if (response.expires) localStorage.setItem('expires-' + data.ident, String(response.expires)) } catch (e) {}
        if (response.short_code) {
            // Kept per Locker: its code, and a compact link only if the server confirmed one.
            if (window.lockerShort) window.lockerShort.set(data.ident, {code: response.short_code, compact: response.short_lookup === true}, true)
        }
        // The person who just made this Locker goes straight to it: no Open screen,
        // which is for recipients (it stops link scanners using up views).
        lockerApp.download.opened[data.seed] = true
        if (window.location.hash == '#noref') {
            history.replaceState(undefined, undefined, '#' + data.seed)
            lockerApp.route.setroute(lockerApp.download, undefined, data.seed)
        } else {
            window.location = '#' + data.seed
        }
    },
    // Paste button: an image or file becomes a Locker; a Locker link opens; other text
    // starts a memo. Uses the async Clipboard API, so the browser asks permission.
    pasteclip: function () {
        var self = this, status = this._.view.find('#pastestatus')
        var cb = navigator.clipboard
        if (!cb) { status.text(HL('hmNoPaste')); return }
        var readImage = cb.read ? cb.read().then(function (items) {
            for (var i = 0; i < items.length; i++) {
                var type = items[i].types.filter(function (t) { return t.indexOf('image/') === 0 })[0]
                if (type) return items[i].getType(type).then(function (b) { b.name = 'Pasted image.' + type.split('/')[1]; return b })
            }
            return null
        }).catch(function () { return null }) : Promise.resolve(null)
        readImage.then(function (img) {
            if (img) return self.doupload(img)
            return cb.readText().then(function (text) {
                text = (text || '').trim()
                if (!text) { status.text(HL('hmEmpty')); return }
                var s = window.lockerOptions && window.lockerOptions.settings()
                // A pasted Locker link opens directly, but only a real one: this site's own
                // origin (http on .onion, https elsewhere) or the https short-link domain, no
                // user name, no query, and exactly a Locker path and key. Anything else,
                // including javascript:, data: and other schemes, just becomes memo text.
                var u = null
                try { u = new URL(text) } catch (e) {}
                var ownOrigin = u && u.origin === location.origin
                var sd = s && s.short_links && typeof s.short_links.domain === 'string' ? s.short_links.domain : ''
                var shortHost = u && u.protocol === 'https:' && sd && (u.host === sd || u.host === 'www.' + sd)
                if (u && (ownOrigin || shortHost) && !u.username && !u.password && !u.search &&
                    (/^\/(s\/[A-Za-z0-9_-]{16})?$/.test(u.pathname) && /^#(?:n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.(?:\+?[A-Za-z0-9_-]{43}|~[A-Za-z0-9_-]{44})|@n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22})$/.test(u.hash) ||
                     // a compact short link (the link secret alone), or a keyless short link (no key at all)
                     ((ownOrigin || shortHost) && u.pathname === '/' && /^#(?:\+?[A-Za-z0-9_-]{43}|~[A-Za-z0-9_-]{44})$/.test(u.hash)) || (/^\/s\/[A-Za-z0-9_-]{16}$/.test(u.pathname) && !u.hash))) { location.href = u.href; return }
                self.togglememo(null, true)
                // Pasted where the cursor is (or at the end), like any paste: existing text is
                // never replaced without the person selecting it first.
                var box = self._.view.find('#quickmemo'), el = box[0], v = el.value
                var a = typeof el.selectionStart === 'number' ? el.selectionStart : v.length, b = typeof el.selectionEnd === 'number' ? el.selectionEnd : v.length
                if (!v) { a = b = 0 }
                el.value = v.slice(0, a) + text + v.slice(b)
                box.trigger('input').focus()
                try { el.setSelectionRange(a + text.length, a + text.length) } catch (_) {}
                status.text(a !== b ? HL('hmPastedOver') : HL('hmPasted'))
            })
        }).catch(function () { status.text(HL('hmNoPaste')) })   // nothing typed so far is touched
    },
    // Lock the memo typed in the one box (Markdown: recipients see it formatted).
    quicklock: function () {
        var text = this._.view.find('#quickmemo').val()
        if (!text.trim()) return
        var blob = new Blob([text], {type: 'text/markdown'}); blob.name = 'Memo.md'
        this.doupload(blob)
    },
    newpaste: function() {
        this.dopasteupload('')
    },
    pasted: function (e) {
        if (!this._ || this._.pastearea.hasClass('hidden')) {
            return
        }

        var items = e.clipboardData.items

        var text = e.clipboardData.getData('text/plain')
        // Text pasted into the memo box pastes normally; elsewhere it goes into the box.
        if (text && e.target && e.target.id === 'quickmemo') return

        if (text) {
            e.preventDefault()
            this.togglememo(null, true)
            var box = this._.view.find('#quickmemo'); box.val(box.val() + text).trigger('input').focus()
        } else if (typeof items == 'undefined') {
            self = this
            setTimeout(function () {
                if (self.pastecatcher.find('img').length) {
                    var src = self.pastecatcher.find('img').prop('src')
                    if (src.startsWith('data:')) {
                        self.doupload(dataURItoBlob(src))
                    } else {
                        // TODO: Firefox
                    }
                }
            }, 0)
        } else if (items.length >= 1) {
            e.preventDefault()

            for (var i = 0; i < items.length; i++) {
                var blob = items[i].getAsFile()
                if (blob) {
                    this.doupload(blob)
                    break
                }
            }

        }
    },
})
