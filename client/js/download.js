/*
 * SPDX-FileCopyrightText: 2015 Andre Drapeau
 * SPDX-FileCopyrightText: 2015 Keith Morrow
 * SPDX-FileCopyrightText: 2024-2026 Ivy Cyber LLC
 * SPDX-License-Identifier: MIT AND AGPL-3.0-or-later
 */

lockerApp.load.need('js/dragresize.js', function() { return window.dragresize })
lockerApp.load.need('js/file-safety.js', function() { return window.lockerFileSafety })

function T(k, v) { return window.lockerI18n ? window.lockerI18n.t(k, v) : k }

// Decrypted metadata is authenticated to the share key but still attacker-supplied.
// Never use it as a path or an unsanitized download filename.
// js/file-safety.js also removes right-to-left overrides and invisible characters, so
// "photo<RLO>gpj.exe" can't pass itself off as "photoexe.jpg".
function safeLockerFilename(value) {
    if (window.lockerFileSafety) return window.lockerFileSafety.cleanName(value)
    var name = String(value || 'Locker-file').replace(/[\\/\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '_').trim().slice(0, 180)
    return !name || /^\.+$/.test(name) ? 'Locker-file' : name
}

lockerApp.modules.addmodule({
    name: 'download',
    delkeys: {},
    // PrivacySafe Locker layout (Ivy Cyber, AGPL-3.0-or-later).
    template: '\
      <div class="wrap view-download" id="dlarea">\
        <div class="topbar dl-head">\
          <h1 id="downloaded_filename" class="dl-title"></h1>\
          <div class="viewswitcher">\
            <button type="button" id="editpaste" class="btn ghost small" data-i18n="editMemo">Edit memo</button>\
            <a class="btn ghost small" id="newupload" href="#" data-i18n="newLocker">New Locker</a>\
          </div>\
        </div>\
        <p id="downloaded_ext" class="file-ext" hidden></p>\
        <div id="filewarnings" class="file-warnings"></div>\
        <div id="downloaddetails" class="dl-body"></div>\
        <div id="btnarea" class="dl-actions">\
          <a class="btn primary" id="dlbtn" href="#">\
            <svg class="ico" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14"/></svg>\
            <span data-i18n="download">Download</span></a>\
          <a class="btn ghost" id="inbrowserbtn" target="_blank" rel="noopener noreferrer" href="#" data-i18n="viewBrowser">Open in new tab</a>\
          <a class="btn ghost danger" id="deletebtn" href="#" data-i18n="deleteNow">Delete now</a>\
          <span class="dl-paging"><a class="btn ghost small" id="prevbtn" href="#" data-i18n="pagePrev">Previous</a><a class="btn ghost small" id="nextbtn" href="#" data-i18n="pageNext">Next</a></span>\
        </div>\
        <div id="sharearea"></div>\
        <div id="reportarea" class="report-area"></div>\
      </div>\
    ',
    init: function () {
      $(document).on('click', '#editpaste', this.editpaste.bind(this))
      $(document).on('click', '#deletebtn', function (e) {
        e.preventDefault();
        const ident = this.getAttribute('data-locker-ident');
        if (!/^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22}$/.test(ident || '')) return;
        var delkey = null;
        try { delkey = lockerApp.download.delkeys[ident] || localStorage.getItem('delete-' + ident) } catch (_) {}
        if (!/^[0-9a-f]{64}$/.test(delkey || '')) return;
        window.lockerConfirm({title: T('vwDelTitle'), message: T('vwDelBody'), confirm: T('vwDelete'), destructive: true})
          .then(function (yes) {
            if (!yes) return;
            if (window.lockerSound) window.lockerSound.play('sync_off')
            // Sensitive capability never goes into the address bar, query string,
            // browser navigation history or Referer headers.
            return fetch((lockerApp.config.server ? lockerApp.config.server : '') + 'del', {
              method: 'POST', cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({ident:ident,delkey:delkey})
            }).then(function (res) {
              // 404: the key was accepted and the Locker no longer exists (expired or opened for the
              // last time), so this device forgets it too, exactly as after a deletion.
              if (!res.ok && res.status !== 404) throw Error(T('vwDelFailTitle'));
              if (window.lockerOptions && window.lockerOptions.forget) window.lockerOptions.forget(ident);
              delete lockerApp.download.delkeys[ident];
              window.location.replace('/');
            }).catch(function () {
              window.alert(T('vwDelFail'));
            });
          });
      });
    },
    route: function (route, content) {
        // Page names that other modules own are never Locker keys.
        if (content === 'plans' || content === 'local' || route === 'local') return
        if (content != 'noref') {
            return this
        }
    },
    render: function (view) {
        view.html(this.template)
        this._ = {}
        this._.view = view
        this._.detailsarea = view.find('#downloaddetails')
        this._.filename = view.find('#downloaded_filename')
        this._.btns = view.find('#btnarea')
        this._.deletebtn = view.find('#deletebtn')
        this._.dlbtn = view.find('#dlbtn')
        this._.nextbtn = view.find('#nextbtn')
        this._.prevbtn = view.find('#prevbtn')
        this._.viewbtn = view.find('#inbrowserbtn')
        this._.viewswitcher = view.find('.viewswitcher')
        this._.newupload = view.find('#newupload')
        this._.editpaste = view.find('#editpaste')
        this._.dlarea = view.find('#dlarea')
        this._.sharearea = view.find('#sharearea')
        this._.title = $('title')
        this._.ext = view.find('#downloaded_ext')
        this._.warnings = view.find('#filewarnings')
        this._.report = view.find('#reportarea')
    },
    initroute: function (content, contentroot) {
        this.releaseDecryptedURLs()
        if (lockerApp.updown.forgetLocked) lockerApp.updown.forgetLocked()
        contentroot = contentroot ? contentroot : content
        this._.nextbtn.hide()
        this._.prevbtn.hide()
        if (contentroot.indexOf('&') > -1) {
          var which = 0
          var values = contentroot.split('&')
          var howmany = values.length
          if (content != contentroot) {
            which = parseInt(content) - 1
          }
          content = values[which]
          this._.nextbtn.attr('href', '#' + contentroot + '/' + (which + 2))
          this._.prevbtn.attr('href', '#' + contentroot + '/' + (which))
          if (!(which >= howmany - 1)) {
            this._.nextbtn.show()
          }
          if (!(which <= 0)) {
            this._.prevbtn.show()
          }
        }
        delete this._['text']
        this._.filename.hide()
        this._.title.text("PrivacySafe Locker")
        this._.btns.hide()
        this._.editpaste.hide()
        this._.newupload.hide()
        this._.content = {}
        this._.content.main = this._.content.loading = $('<h1>').prop('id', 'downloadprogress').addClass('dl-progress').text(T('opening'))
        this._.detailsarea.empty().append(this._.content.main)
        this._.deletebtn.hide()
        this._.sharearea.empty()
        this._.ext.prop('hidden', true).empty()
        this._.warnings.empty()
        this._.report.empty()
        this._.dlbtn.show()
        // A link without its key ("#@" and the Locker's ID, or a short link's code): the key
        // was sent separately.
        if (/^@n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22}$/.test(String(content || ''))) { this.askKey(String(content).slice(1)); return }
        if (/^@[A-Za-z0-9_-]{16}$/.test(String(content || ''))) { this.askKey(null, String(content).slice(1)); return }
        // A compact short link: the link secret alone, without the namespace.
        if (/^(?:\+?[A-Za-z0-9_-]{43}|~[A-Za-z0-9_-]{44})$/.test(String(content || ''))) { this.openCompact(String(content)); return }
        // Only a well-formed key ever reaches decryption: 43 base64url characters, or for a
        // passphrase-only Locker "~" and 44 (a locator and a salt, no key).
        if (!/^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.(?:\+?[A-Za-z0-9_-]{43}|~[A-Za-z0-9_-]{44})$/.test(String(content || ''))) {
            if (window.lockerSound) { window.lockerSound.wait(false); window.lockerSound.play('error') }
            this._.content.loading.empty().append(window.lockerOops ? window.lockerOops() : '').append($('<span>').addClass('oops-text').text(T('lkIncomplete')))
            this._.newupload.show()
            return
        }
        lockerApp.currentSeed = content
        // Recipients press Open before anything is downloaded, so link scanners and
        // previews in email and chat apps can't use up a view or fetch the Locker.
        // The creator (who holds the delete key) and anyone who just pressed Open skip this.
        var self = this, owner = false
        try { owner = !!(localStorage.getItem('delete-' + this.identFor(content))) } catch (e) {}
        if (!owner && !this.opened[content] && !(lockerApp.updown.cached_seed == content)) {
            var gate = $('<div>').addClass('open-gate card')
            gate.append($('<h1>').addClass('open-title').text(T('openTitle')))
            gate.append($('<p>').addClass('muted').text(T('openBody')))
            var go = $('<button>').prop('type', 'button').addClass('btn primary').text(T('openBtn'))
            go.on('click', function () { self.opened[content] = true; self.initroute(content, contentroot) })
            gate.append(go)
            this._.detailsarea.empty().append(gate)
            return
        }
        var local = lockerApp.updown.localCopy
        lockerApp.updown.localCopy = null
        if (local && local.seed === content && (owner || this.delkeys[local.ident])) {   // a large file this browser just sent: shown from this device
            var f = local.file
            return this.downloaded({ident: local.ident, header: {name: f.name || 'File', mime: f.type || 'application/octet-stream', size: f.size}, decrypted: f})
        }
        if (window.lockerSound) window.lockerSound.wait(true, 'setup_music')   // Also sprach Zarathustra while it downloads and decrypts
        lockerApp.updown.download(content, this.progress.bind(this), this.downloaded.bind(this))
    },
    opened: {},
    // Short links. The server answers only which Locker a code or lookup value names (its ID,
    // which isn't secret); asking never opens the Locker or uses up an open. The key and every
    // derivation stay exactly as for a full link, and the ID the key gives must equal the one
    // the server named before anything is downloaded: a wrong or altered answer stops here.
    resolveShort: function (id) {
        return fetch((lockerApp.config.server || '') + 'api/short/' + id, {credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer'}).then(function (r) {
            if (r.status === 404) { var e = Error('gone'); e.gone = true; throw e }
            if (!r.ok) throw Error('unavailable')
            return r.json()
        }).then(function (j) {
            if (!j || !/^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22}$/.test(j.ident)) throw Error('unavailable')
            return j.ident
        })
    },
    // The full link secret for an ID and the part after the namespace, if (and only if) they match.
    seedFor: function (ident, part) {
        var seed = ident.slice(0, ident.indexOf('.') + 1) + part
        return new Promise(function (ok, no) {
            var bad = function () { var e = Error('mismatch'); e.mismatch = true; no(e) }
            crypt.ident(seed).done(function (r) { if (r && r.ident === ident) ok(seed); else bad() }).fail(bad)
        })
    },
    // Link secrets this tab already holds (a Locker just made or opened here): a compact link
    // to one of them needs no request at all.
    knownSeed: function (part) {
        var all = [lockerApp.currentSeed, lockerApp.updown && lockerApp.updown.cached_seed].concat(Object.keys(this.idents || {}))
        for (var i = 0; i < all.length; i++) if (all[i] && all[i].slice(all[i].indexOf('.') + 1) === part) return all[i]
        return ''
    },
    shortFailed: function (e) {
        if (window.lockerSound) { window.lockerSound.wait(false); window.lockerSound.play('error') }
        var said = e && e.mismatch ? T('skMismatch') : e && e.invalid ? T('spKeyWrong') : e && e.gone ? T('cantOpen') : T('svMoment')
        this._.detailsarea.empty().append(this._.content.loading)
        this._.content.loading.empty().append(window.lockerOops ? window.lockerOops() : '').append($('<span>').addClass('oops-text').text(said))
        this._.newupload.show()
    },
    // Still the same view? Pending short-link work started in an earlier view is dropped.
    current: function (nav) { return lockerApp.navSeq === nav },
    openCompact: function (part) {
        var self = this, nav = lockerApp.navSeq, known = this.knownSeed(part)
        if (known) return this.initroute(known)   // (not proof that a compact link was registered: nothing recorded)
        // Like a full link: nothing is asked of the server until Open is pressed, so link
        // previews and scanners never reach it. The secret stays only in this closure.
        var gate = $('<div>').addClass('open-gate card')
        gate.append($('<h1>').addClass('open-title').text(T('openTitle')))
        gate.append($('<p>').addClass('muted').text(T('openBody')))
        var go = $('<button>').prop('type', 'button').addClass('btn primary').text(T('openBtn'))
        go.on('click', function () { if (self.current(nav)) { go.prop('disabled', true); self.resolveCompact(part, nav) } })
        gate.append(go)
        this._.detailsarea.empty().append(gate)
    },
    resolveCompact: function (part, nav) {
        var self = this
        this._.detailsarea.empty().append(this._.content.loading.text(T('opening')))
        // A secret that isn't exactly canonical base64url is refused here, before any request.
        new Promise(function (ok, no) { var bad = function () { var e = Error('invalid'); e.invalid = true; no(e) }; crypt.lookup(part).done(function (d) { d && d.lookup ? ok(d.lookup) : bad() }).fail(bad) })
          .then(function (lookup) { if (!self.current(nav)) throw Error('moved on'); return self.resolveShort(lookup) })
          .then(function (ident) { if (!self.current(nav)) throw Error('moved on'); return self.seedFor(ident, part).then(function (seed) { return {ident: ident, seed: seed} }) })
          .then(function (r) {
              part = null
              if (!self.current(nav)) return
              self.idents = self.idents || {}; self.idents[r.seed] = r.ident
              if (window.lockerShort) window.lockerShort.set(r.ident, {compact: true})
              self.opened[r.seed] = true; self.initroute(r.seed)
          }, function (e) { part = null; if (self.current(nav)) self.shortFailed(e) })
    },
    // A large file being opened: offer to save it straight to a file on this device (where the
    // browser can), so it is never held whole in memory. The file is written record by record and
    // appears only when everything has been checked; if anything fails, nothing is left behind.
    offerSave: function (header, choose) {
        if (typeof window.showSaveFilePicker !== 'function' || !window.isSecureContext || !this._) return
        var area = this._.detailsarea, name = safeLockerFilename(header.name)
        var box = $('<div>').addClass('save-offer card')
        var said = $('<p>').addClass('muted small').attr('role', 'status')
        var go = $('<button>').prop('type', 'button').addClass('btn primary').text(T('svChoose'))
        box.append($('<p>').text(T('svOffer', {x: name})), go, said)
        go.on('click', function () {
            go.prop('disabled', true)
            window.showSaveFilePicker({suggestedName: name}).then(function (h) { return h.createWritable() }).then(function (writable) {
                box.find('button').remove(); said.text(T('svSaving'))
                // AUD-074: if anything fails, only the browser's temporary copy is discarded. The
                // chosen file is never removed: it may be an existing document the person picked,
                // which must keep its original contents. An empty new file may remain.
                choose({write: function (b) { return writable.write(b) }, close: function () { return writable.close() },
                  abort: function () { return writable.abort().catch(function () {}) }})
            }, function () { go.prop('disabled', false) })   // closed without choosing: keep opening here
        })
        area.append(box)
    },
    // The identifier is derived from the key; computed once and remembered here so the
    // Open screen can tell whether this browser made the Locker.
    identFor: function (seed) { return (this.idents || {})[seed] || '' },
    // After opening, take the key out of the address bar so it doesn't sit in browser
    // history or get synced. The page keeps it in memory for the share panel.
    forgetKeyInAddressBar: function () {
        try { history.replaceState(null, '', location.pathname) } catch (e) {}
    },
    // Blob URLs keep decrypted contents reachable and memory allocated until
    // explicitly revoked, including after a user opens a different Locker.
    releaseDecryptedURLs: function () {
        (this.decryptedURLs || []).forEach(function (url) {
            try { URL.revokeObjectURL(url) } catch (_) {}
        })
        this.decryptedURLs = []
    },
    unrender: function () {
        if (lockerApp.updown.forgetLocked) lockerApp.updown.forgetLocked()
        lockerApp.updown.passphrases = Object.create(null)
        this.opened = {}; this.idents = {}
        lockerApp.currentSeed = null
        this.releaseDecryptedURLs()
        this._.title.text('PrivacySafe Locker')
        delete this['_']
    },
    /* These mimes are trusted, anything not on this list will not embed
       nor provide view in browser links.  Some embed exceptions apply
       like svg will embed but will not directly link and pdf vice versa.
       ALl text mime types support view in browser and translate to text/plain */
    assocations: {
      'application/javascript': 'text',
      'application/x-javascript': 'text',
      'application/xml': 'text',
      'image/svg+xml': 'svg',
      // PDF for now only offers 'view in browser'
      'application/pdf': 'pdf',
      'application/x-pdf': 'pdf',
      'text/plain': 'text',
      'text/markdown': 'markdown',
      'text/x-markdown': 'markdown',
      'audio/aac': 'audio',
      'audio/mp4': 'audio',
      'audio/mpeg': 'audio',
      'audio/ogg': 'audio',
      'audio/wav': 'audio',
      'audio/webm': 'audio',
      'video/mp4': 'video',
      'video/ogg': 'video',
      'video/webm': 'video',
      'audio/wave': 'audio',
      'audio/wav': 'audio',
      'audio/x-wav': 'audio',
      'audio/x-pn-wav': 'audio',
      'audio/vnd.wave': 'audio',
      'image/tiff': 'image',
      'image/x-tiff': 'image',
      'image/bmp': 'image',
      'image/x-windows-bmp': 'image',
      'image/gif': 'image',
      'image/avif': 'image',
      'image/apng': 'image',
      'image/heic': 'image',
      'image/heif': 'image',
      'video/quicktime': 'video',
      // Libre and open media formats (the browser decides whether it can play them;
      // anything it can't falls back to Download).
      'video/x-matroska': 'video',
      'audio/x-matroska': 'audio',
      'audio/opus': 'audio',
      'application/ogg': 'video',
      'image/jxl': 'image',
      'audio/flac': 'audio',
      'audio/x-flac': 'audio',
      'audio/x-m4a': 'audio',
      'image/x-icon': 'image',
      'image/jpeg': 'image',
      'image/pjpeg': 'image',
      'image/png': 'image',
      'image/webp': 'image',
      'text/': 'text'
    },
    // Mime types to use for "View in browser" for safety reasons such as html we use text/plain
    // Other display types such as PDF and images you want native viewing so we leave those
    // SVG can be unsafe for viewing in a browser directly
    safeassocations: {
        'text': 'text/plain',
        'svg': 'text/plain',
        'markdown': 'text/plain'
    },
    getassociation: function(mime) {
        if (window.lockerContactCard && mime === window.lockerContactCard.MIME) return 'contact'
        for (var key in this.assocations) {
            if (mime.startsWith(key)) {
                return this.assocations[key]
            }
        }
    },
    setupLineNumbers: function(ele) {
      var markup = ele.html()
      ele.html('<div class="line">' + markup.replace(/\n/g, '</div><div class="line">') + '</div>')
      ele.find('.line').each(function(i, e) {
        $(e).prepend($('<span>').addClass('linenum').text(i + 1))
      })
    },
    downloaded: function (data) {
        if (window.lockerSound) { window.lockerSound.wait(false); window.lockerSound.play('unlock') }   // (not after the sender's own file_sent; see sounds.js)
        this.releaseDecryptedURLs()
        var safeName = safeLockerFilename(data.header.name)
        this._.filename.text(safeName)
        if (data.saved) return this.savedToFile(data, safeName)
        // The tab title stays generic: browsers keep titles in history (often synced to
        // the cloud), so a file or contact name must never appear there.
        this._.title.text('PrivacySafe Locker')

        var stored = this.delkeys[data.ident]

        if (!stored) {
            try {
                stored = localStorage.getItem('delete-' + data.ident)
            } catch (e) {
                // Browser storage may be disabled; never log a sensitive state error.
            }
        }

        this._.btns.find('.forget-btn').remove()
        if (stored && window.lockerOptions && window.lockerOptions.forget) {
            // Removes this browser's delete key and short link for this Locker. The
            // Locker itself stays until it expires; this device just stops knowing it.
            var ident = data.ident, btns = this._.btns
            $('<button>').prop('type', 'button').addClass('btn ghost forget-btn').text(T('vwForgetBtn')).on('click', function () {
                window.lockerConfirm({title: T('vwForgetTitle'), message: T('vwForgetBody'), confirm: T('vwForget')}).then(function (yes) {
                    if (!yes) return
                    window.lockerOptions.forget(ident); delete lockerApp.download.delkeys[ident]
                    btns.find('#deletebtn, .forget-btn').hide()
                })
            }).insertAfter(this._.deletebtn)
        }
        if (stored && !isiframed()) {
            this._.deletebtn.show().prop('href', '#').attr('data-locker-ident', data.ident)
        }

        this._.newupload.show()

        // The sender chose the type, so it is treated as a claim, never trusted:
        //  - Download is always plain bytes (application/octet-stream), so the file
        //    can never be opened as a page with Locker's privileges.
        //  - View in browser exists only for inert media (images, audio, video) and
        //    text, which opens as text/plain. Everything else is download only.
        //  - Previews inside the page use the type only for <img>, <video> and
        //    <audio>, which never run scripts.
        var FS = window.lockerFileSafety
        var mime = FS ? FS.normalizeMime(data.header.mime) : String(data.header.mime || '')
        var association = this.getassociation(mime)
        // A program never gets a preview, whatever type the sender claimed.
        if (FS && FS.isExecutable(safeName)) association = undefined
        var previewable = association == 'image' || association == 'svg' || association == 'audio' || association == 'video'

        var url = URL.createObjectURL(new Blob([data.decrypted], { type: previewable ? mime : 'application/octet-stream' }))
        var dlurl = previewable ? URL.createObjectURL(new Blob([data.decrypted], { type: 'application/octet-stream' })) : url
        this.decryptedURLs = previewable ? [url, dlurl] : [url]

        var viewmime = FS ? FS.viewMime(mime) : null
        this._.viewbtn.hide()
        if (viewmime && association != 'contact') {
            var viewurl = viewmime === mime ? url : URL.createObjectURL(new Blob([data.decrypted], { type: viewmime }))
            if (viewurl !== url) this.decryptedURLs.push(viewurl)
            this._.viewbtn.prop('href', viewurl).show()
        }
        this._.dlbtn.prop('href', dlurl)
        this._.dlbtn.prop('download', safeName)

        delete this._['content']
        this._.detailsarea.empty()

        if (association != 'contact' && association != 'markdown') this.fileChecks(safeName, data.decrypted)
        if (!stored) this.reportControl(data.ident)

        var self = this
        var name = safeName
        function fallback(message) {
            self._.detailsarea.empty()
            $('<div>').addClass('preview downloadexplain').text(message).appendTo(self._.detailsarea)
        }
        if (association == 'contact') {
            // Contact card: structured JSON, re-validated here, drawn with DOM text only.
            this._.dlbtn.hide()
            var cr = new FileReader()
            cr.onload = function () {
                var card = window.lockerContactCard.parse(String(cr.result))
                if (!card || !window.lockerContact) return fallback(T('cardBad'))
                // The page heading says what this is; the card itself shows the name.
                self._.filename.text(T('cardTitle'))
                self._.title.text('PrivacySafe Locker')
                self._.detailsarea.empty()[0].appendChild(window.lockerContact.renderCard(card, self.decryptedURLs))
            }
            cr.onerror = function () { fallback(T('cardBad')) }
            cr.readAsText(data.decrypted)
        } else if (association == 'image' || association == 'svg') {
            // Images (SVG included) are shown through <img>, which never runs scripts.
            // Click or the button toggles between fit-to-screen and actual size.
            var figure = $('<figure>').prop('id', 'previewimg').addClass('preview image-viewer fit').appendTo(this._.detailsarea)
            var img = $('<img>').prop('src', url).prop('alt', name).attr('decoding', 'async').appendTo(figure)
            var zoom = $('<button>').prop('type', 'button').addClass('btn ghost small viewer-zoom').attr('aria-pressed', 'false').text(T('vwActual'))
            figure.before(zoom)
            function toggleZoom() {
                var actual = figure.hasClass('fit')
                figure.toggleClass('fit', !actual).toggleClass('actual', actual)
                zoom.attr('aria-pressed', String(actual)).text(actual ? T('vwFit') : T('vwActual'))
            }
            zoom.on('click', toggleZoom); img.on('click', toggleZoom)
            // Rotate: phone photos can lose their orientation flag when their details are
            // removed, so a quarter-turn button puts them right way up.
            var turn = 0, rotate = $('<button>').prop('type', 'button').addClass('btn ghost small viewer-zoom').text(T('peRotate'))
            rotate.attr('aria-label', T('vwRotateLabel'))
            rotate.on('click', function () {
                figure.removeClass('rot-' + turn); turn = (turn + 90) % 360
                if (turn) figure.addClass('rot-' + turn)
                rotate.attr('aria-label', T('vwRotateNow', {n: String(turn)}))
            })
            zoom.after(rotate)
            img.on('error', function () { zoom.remove(); fallback(T('vwNoImage')) })
            // Animated GIFs: if the system asks for reduced motion, show a still frame
            // with a button to play the animation.
            if (data.header.mime === 'image/gif' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                img.on('load', function onload() {
                    img.off('load', onload)
                    var canvas = document.createElement('canvas')
                    canvas.width = img[0].naturalWidth; canvas.height = img[0].naturalHeight
                    try { canvas.getContext('2d').drawImage(img[0], 0, 0) } catch (_) { return }
                    var still = canvas.toDataURL('image/png'), playing = false
                    img.prop('src', still)
                    var play = $('<button>').prop('type', 'button').addClass('btn ghost small').attr('aria-pressed', 'false').text(T('vwPlay'))
                    play.on('click', function () {
                        playing = !playing; img.prop('src', playing ? url : still)
                        play.attr('aria-pressed', String(playing)).text(playing ? T('vwPause') : T('vwPlay'))
                    })
                    zoom.after(play)
                })
            }
      } else if (association == 'pdf') {
            // PDFs can contain active actions and browser viewers vary widely.
            // Do not embed or open decrypted PDF blobs as same-origin documents.
            // Download is always available; the user may inspect in their PDF reader.
            this._.viewbtn.hide()
            fallback(T('vwPdf'))
      } else if (association == 'video') {
            // No autoplay: playback starts only when the person chooses.
            var vbox = $('<div>').addClass('preview media-viewer').appendTo(this._.detailsarea)
            var video = $('<video>').prop('controls', true).prop('preload', 'metadata').attr('playsinline', '').prop('src', url).attr('aria-label', name).appendTo(vbox)
            video.on('error', function () { fallback(T('vwNoVideo')) })
      } else if (association == 'audio') {
            var abox = $('<div>').addClass('preview media-viewer audio').appendTo(this._.detailsarea)
            var audio = $('<audio>').prop('controls', true).prop('preload', 'metadata').prop('src', url).attr('aria-label', name).appendTo(abox)
            audio.on('error', function () { fallback(T('vwNoAudio')) })
      } else if (association == 'markdown') {
            // Markdown memos: rendered by js/markdown.js (DOM only, never HTML), with
            // a toggle to see the source.
            var mdcontent = $('<div>').prop('id', 'downloaded_markdown').addClass('preview markdown-card').appendTo(this._.detailsarea)
            var rendered = $('<div>').addClass('markdown').appendTo(mdcontent)
            var source = $('<pre>').addClass('markdown-source hidden').appendTo(mdcontent)
            var toggle = $('<button>').prop('type', 'button').addClass('btn ghost small md-toggle').text(T('vwShowSource'))
            mdcontent.before(toggle)
            var mdreader = new FileReader()
            mdreader.onload = function () {
                this._.text = {header: data.header, data: mdreader.result}
                source.text(mdreader.result)
                if (window.lockerMarkdown) rendered[0].appendChild(window.lockerMarkdown.render(mdreader.result))
                else rendered.text(mdreader.result)
            }.bind(this)
            mdreader.readAsText(data.decrypted)
            toggle.on('click', function () {
                var showSource = source.hasClass('hidden')
                source.toggleClass('hidden', !showSource); rendered.toggleClass('hidden', showSource)
                toggle.text(showSource ? T('vwShowMemo') : T('vwShowSource'))
            })
            this._.editpaste.show()
      } else if (association == 'text') {
            var textcontent = $('<div>').prop('id', 'downloaded_text').addClass('preview').addClass('previewtext').appendTo(this._.detailsarea)

            var pre = $('<pre>').appendTo(textcontent)

            var code = $('<code>').appendTo(pre)

            var fr = new FileReader()

            fr.onload = function () {

                var text = fr.result

                this._.text = {}

                this._.text.header = data.header

                this._.text.data = text

                // Shown as plain text (set with .text(), never parsed as HTML). The inherited
                // highlight.js 9.18.1 colorizer was removed: it had known advisories and ran on
                // decrypted content.
                code.text(text)

                this.setupLineNumbers(code)

            }.bind(this)
            fr.readAsText(data.decrypted)

            this._.editpaste.show()
        } else {
            $('<div>').addClass('preview').addClass('downloadexplain centerable centertext').text(T('vwNoPreview')).appendTo(this._.detailsarea)
        }
        this.idents = this.idents || {}; this.idents[lockerApp.currentSeed] = data.ident
        this.forgetKeyInAddressBar()
        this._.filename.show()
        this._.btns.show()
        this._.filename.attr('tabindex', '-1')[0].focus()
        // Share controls for everyone who can open the Locker; the creator also holds the delete key.
        if (window.lockerShare) {
            var meta = lockerApp.updown.lastMeta
            if (lockerApp.lastUpload && lockerApp.lastUpload.ident === data.ident) meta = lockerApp.lastUpload
            // The creator sees the link and QR code first; recipients see their file first.
            if (stored) this._.sharearea.insertBefore(this._.detailsarea)
            else this._.sharearea.insertAfter(this._.btns)
            window.lockerShare.show(this._.sharearea[0], data.ident, !!stored, meta, {contact: association == 'contact', passphrase: stored ? lockerApp.updown.passphrases[lockerApp.currentSeed] : null})
            // View once (or the last allowed open): say so right with the content, as Signal
            // does, so the recipient knows to save it now. Announced once to screen readers.
            // Known consumption: that was the last allowed opening, so the server has already
            // deleted the Locker; anything this device kept for it goes now.
            if (meta && meta.viewsLeft === 0 && window.lockerOptions && window.lockerOptions.forget) window.lockerOptions.forget(data.ident)
            if (!stored && meta && meta.viewsLeft === 0) {
                var gone = $('<p>').addClass('view-once-note').attr('role', 'status').text(T('vnGone'))
                this._.detailsarea.prepend(gone)
            }
        }
        // Contact cards are made to be passed on: their share panel stays in front too.
        this.tidyActions(!!stored || association == 'contact', !!stored && association != 'contact')
    },
    // One primary action (Download) and View in browser stay in view; everything else is
    // one tap away under More (mobile UI guidelines: progressive disclosure). The buttons
    // are moved, not copied, so their behavior is unchanged.
    tidyActions: function (shareInFront, ownerPreview) {
        // The sender has just made this Locker: its content folds behind Preview, so the
        // share card leads (Download, View in browser and More stay in view).
        var wrapped = this._.detailsarea.closest('.dl-preview')
        if (wrapped.length) { wrapped.before(this._.detailsarea); wrapped.remove() }
        if (ownerPreview) {
            var pv = $('<details>').addClass('dl-preview')
            pv.append($('<summary>').addClass('btn ghost small').text(T('mmPreview')))
            this._.detailsarea.before(pv); pv.append(this._.detailsarea)
            if (shareInFront) this._.sharearea.insertBefore(pv)
            this._.preview = pv
        }
        // A disclosure button and a panel in its own full-width row (robust at any width).
        var btns = this._.btns, more = $('#dl-more-btn'), body = $('#dl-more-body')
        if (!more.length) {
            body = $('<div>').addClass('dl-more-body').attr('id', 'dl-more-body').prop('hidden', true)
            more = $('<button>').prop('type', 'button').attr('id', 'dl-more-btn').addClass('btn ghost dl-more').attr({'aria-expanded': 'false', 'aria-controls': 'dl-more-body'}).text(T('more'))
            more.on('click', function () { var open = more.attr('aria-expanded') !== 'true'; more.attr('aria-expanded', String(open)); body.prop('hidden', !open) })
            btns.append(more).append(body)
        }
        // The sender just made this Locker: downloading or viewing their own file is secondary.
        var dl = $('#dlbtn'), ib = $('#inbrowserbtn')
        if (ownerPreview) body.prepend(dl, ib)
        else if (dl.closest('.dl-more-body').length) { btns.prepend(ib); btns.prepend(dl) }
        // A recipient's "Show Markdown source" is a view option, so it waits under More too.
        if (!ownerPreview) body.append(this._.detailsarea.find('.md-toggle'))
        // The sender's Done screen: Preview and "Send the key separately" wait under More,
        // so the screen is the link, Show and Copy, QR code, and More.
        // The sender: More sits beside QR code inside the card (its panel still opens below).
        var qr = this._.sharearea.find('.share-qr-more')
        if (ownerPreview && qr.length) {
            // "More ways to share": QR code and Send the key separately, in one menu.
            var ways = $('<details>').addClass('share-ways')
            ways.append($('<summary>').addClass('btn ghost small').text(T('shMoreWays')))
            var waysBody = $('<div>').addClass('share-ways-body'); ways.append(waysBody)
            var row = $('<div>').addClass('share-actions-row'); qr.before(row)
            waysBody.append(this._.sharearea.find('.share-full'), qr, this._.sharearea.find('.share-split'), this._.sharearea.find('.share-hide'))
            row.append(ways, more)
        } else if (more[0] && more[0].parentNode !== btns[0]) { btns.prepend(more) }   // (Zepto's is() takes only selectors)
        if (ownerPreview) {
            if (this._.preview) body.prepend(this._.preview)

        }
        body.append($('#editpaste'), $('#newupload'), this._.deletebtn, btns.find('.forget-btn'), this._.report)
        // Recipients: passing the Locker on is secondary. The creator's share card stays in front.
        if (!shareInFront) body.append(this._.sharearea)
        else if (this._.sharearea.closest('.dl-more').length) this._.sharearea.insertAfter(this._.btns)
        more.attr('aria-expanded', 'false'); body.prop('hidden', true)
    },
    // Shown after decryption, in this browser only: the real extension, a warning for
    // programs and scripts, and a warning when the first bytes contradict the name.
    // Saved straight to a file: nothing decrypted stays in this page, so there is no preview,
    // Download or View button; the name checks still warn about programs.
    savedToFile: function (data, safeName) {
        this._.title.text('PrivacySafe Locker')
        this._.dlbtn.hide(); this._.viewbtn.hide(); this._.newupload.show()
        delete this._['content']
        this._.detailsarea.empty().append($('<div>').addClass('preview downloadexplain').attr('role', 'status').text(T('svSaved', {x: safeName})))
        this.fileChecks(safeName, null)
        var stored = null
        try { stored = this.delkeys[data.ident] || localStorage.getItem('delete-' + data.ident) } catch (e) {}
        if (stored && !isiframed()) this._.deletebtn.show().prop('href', '#').attr('data-locker-ident', data.ident)
        if (!stored) this.reportControl(data.ident)
    },
    fileChecks: function (name, blob) {
        var FS = window.lockerFileSafety, self = this
        if (!FS) return
        var ext = FS.splitName(name).ext
        this._.ext.text(ext ? T('fsEndsIn', {x: '.' + ext}) : T('fsNoExt')).prop('hidden', false)
        function warn(title, body) {
            var box = $('<div>').addClass('file-warning').attr('role', 'note')
            var ico = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); ico.setAttribute('class', 'ico'); ico.setAttribute('aria-hidden', 'true')
            var use = document.createElementNS('http://www.w3.org/2000/svg', 'use'); use.setAttribute('href', './img/icons.svg#i-warn'); ico.appendChild(use)
            box[0].appendChild(ico)
            var text = $('<div>').appendTo(box)
            $('<strong>').text(title).appendTo(text)
            $('<p>').text(body).appendTo(text)
            self._.warnings.append(box)
        }
        // A program, or a file whose bytes contradict its name, is download only.
        var hideView = function () { self._.viewbtn.hide() }
        if (FS.isExecutable(name)) { warn(T('fsExecTitle'), T('fsExecBody')); hideView(); if (window.lockerSound) window.lockerSound.play('warning') }
        var seed = lockerApp.currentSeed
        // OpenDocument and Office files can carry macros under their usual extension.
        // The ZIP directory is read here, in this browser; nothing is opened or run.
        if (blob && /^(od[tspgfbcim]|ot[tspgmh]|docx|xlsx|pptx|dotx|xltx|potx|ppsx|zip)$/.test(ext) && blob.size <= 200 * 1000 * 1000)
            blob.arrayBuffer().then(function (buf) {
                if (self._ && lockerApp.currentSeed === seed && FS.macros(new Uint8Array(buf))) warn(T('fsMacroTitle'), T('fsMacroBody'))
            }).catch(function () {})
        if (blob && blob.slice) blob.slice(0, 512).arrayBuffer().then(function (buf) {
            if (!self._ || lockerApp.currentSeed !== seed) return
            var what = FS.mismatch(name, new Uint8Array(buf))
            // The file-type label is English, so other languages get a fully translated
            // general sentence instead of an English word inside their grammar.
            var en = !window.lockerI18n || /^en/.test(window.lockerI18n.lang())
            if (what) { warn(T('fsMismatchTitle'), en ? T('fsMismatch', {x: what}) : T('fsMismatchAny')); hideView() }
        }).catch(function () {})
    },
    // "Report this Locker" sends only the Locker's ID, never its key or contents.
    // Abuse is reported on the operator's own page (https://ivycyber.com/abuse for Ivy Cyber's Locker),
    // with this Locker's code: the code lets staff take it down and can't open it. Nothing is sent
    // from here, and no report is kept by Locker.
    reportControl: function (ident) {
        var area = this._.report, url = window.lockerAbuseUrl
        if (!url || !/^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22}$/.test(ident || '')) return
        var a = $('<a>').addClass('btn link small report-btn').attr({href: url, target: '_blank', rel: 'noopener noreferrer'})
        var ico = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); ico.setAttribute('class', 'ico'); ico.setAttribute('aria-hidden', 'true')
        var use = document.createElementNS('http://www.w3.org/2000/svg', 'use'); use.setAttribute('href', './img/icons.svg#i-flag'); ico.appendChild(use)
        a[0].appendChild(ico); a.append($('<span>').text(T('reportTitle')), $('<span>').addClass('sr-only').text(' ' + T('newTab')))
        var code = $('<code>').addClass('report-code').text(ident)
        var copy = $('<button>').prop('type', 'button').addClass('btn ghost small').text(T('copy')).on('click', function () {
            if (navigator.clipboard) navigator.clipboard.writeText(ident).then(function () { copy.text(T('copied')); setTimeout(function () { copy.text(T('copy')) }, 1600) })
        })
        area.append(a, $('<p>').addClass('muted small report-help').text(T('reportCode')), $('<div>').addClass('report-code-row').append(code, copy))
    },
    closepaste: function() {
      this._.dlarea.show()
    },
    editpaste: function() {
      this._.dlarea.hide()
      lockerApp.textpaste.render(this._.view, this._.text.header.name, this._.text.data, this._.text.header.mime, this.closepaste.bind(this))
    },
    // Show or hide a secret being typed (hidden by default, against shoulder surfing).
    // Paste beside a field that expects a key or passphrase (easier than long-press on phones).
    pasteButton: function (input, said) {
        var b = $('<button>').prop('type', 'button').addClass('btn ghost small').text(T('paste'))
        b.on('click', function () {
            if (!navigator.clipboard || !navigator.clipboard.readText) { said.text(T('spPasteFail')); return }
            navigator.clipboard.readText().then(function (t) { input.value = String(t || '').trim().slice(0, Number(input.maxLength) > 0 ? Number(input.maxLength) : 4096); input.focus() },
                function () { said.text(T('spPasteFail')) })
        })
        return b
    },
    showToggle: function (input) {
        var b = $('<button>').prop('type', 'button').addClass('btn ghost small').attr({'aria-pressed': 'false', 'aria-controls': input.id}).text(T('spShow'))
        b.on('click', function () { var on = input.type === 'password'; input.type = on ? 'text' : 'password'; b.attr('aria-pressed', String(on)).text(on ? T('spHide') : T('spShow')) })
        if (window.lockerOnConceal) window.lockerOnConceal(input, function () { if (input.type === 'text') b.trigger('click') })
        return b
    },
    // The key was sent separately. Take the key (or the whole link), check it belongs to
    // this exact Locker, then open it as usual. Nothing is downloaded until it matches.
    askKey: function (ident, code) {
        var self = this, area = this._.detailsarea, nav = lockerApp.navSeq
        this._.content.loading.text(T('spKeyNeeded'))
        var form = $('<form>').addClass('pass-form').attr('novalidate', '')
        var input = $('<input>').prop('type', 'password').prop('id', 'locker-key').addClass('field').attr({autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: '4096', 'aria-describedby': 'locker-key-hint'})
        var go = $('<button>').prop('type', 'submit').addClass('btn primary').text(T('spKeyOpen'))
        var said = $('<p>').addClass('muted small').attr('role', 'status')
        form.append($('<label>').addClass('field-label').prop('for', 'locker-key').text(T('spKey')), $('<div>').addClass('pass-row').append(input, this.showToggle(input[0]), this.pasteButton(input[0], said)), go, said,
          $('<p>').addClass('muted small').prop('id', 'locker-key-hint').text(T('spKeyAsk')))
        area.append(form)
        input[0].focus()
        form.on('submit', function (ev) {
            ev.preventDefault()
            // Forgiving: spaces and line breaks, quotes or brackets, trailing punctuation, or the full link.
            var v = String(input.val() || '').replace(/\s+/g, '').replace(/^[<"'\u201C\u201D\u2018\u2019(\[{]+/, '').replace(/[>"'\u201C\u201D\u2018\u2019)\]}.,;:!?]+$/, ''), key = v.indexOf('#') >= 0 ? v.slice(v.lastIndexOf('#') + 1) : v
            // The key on its own (the part after the namespace), a full link or a compact link.
            var full = /^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.(?:\+?[A-Za-z0-9_-]{43}|~[A-Za-z0-9_-]{44})$/.test(key)
            if (!full && !/^(?:\+?[A-Za-z0-9_-]{43}|~[A-Za-z0-9_-]{44})$/.test(key)) { said.text(T('spKeyWrong')); input[0].focus(); return }
            var part = full ? key.slice(key.indexOf('.') + 1) : key
            v = key = null
            go.prop('disabled', true)
            // A short code is resolved only now, after the key is given: opening the link alone asks
            // nothing. A wrong key is refused here, before any download (no open is used).
            ;(ident ? Promise.resolve(ident) : self.resolveShort(code)).then(function (id) {
                if (!self.current(nav)) throw Error('moved on')
                return self.seedFor(id, part).then(function (seed) { return {ident: id, seed: seed} })
            }).then(function (r) {
                part = null
                if (!self.current(nav)) return
                // The code is this Locker's (it resolved to the ID the key gives): kept for it alone.
                if (code && window.lockerShort) window.lockerShort.set(r.ident, {code: code})
                // Opened straight away: the key never goes into the address bar or history.
                input.val(''); form.remove(); self.opened[r.seed] = true; self.initroute(r.seed)
            }, function (e) {
                part = null
                if (!self.current(nav)) return
                go.prop('disabled', false)
                if (e && (e.gone || !e.mismatch) && !ident) { self.shortFailed(e); return }
                said.text(T('spKeyWrong')); input[0].select(); input[0].focus()
            })
        })
    },
    progress: function (e) {
        if (e == 'downloading') {
            this._.content.loading.text(T('vwDownloading'))
        } else if (e == 'decrypting') {
            this._.content.loading.text(T('decrypting'))
        } else if (e == 'passphrase') {
          // The link alone didn't open it. Ask for the passphrase; guesses are checked
          // against the copy already in this tab, so they don't use up an open.
          var self = this, area = this._.detailsarea
          this._.content.loading.text(T('ppNeeded'))
          var form = $('<form>').addClass('pass-form').attr('novalidate', '')
          var input = $('<input>').prop('type', 'password').prop('id', 'unlock-pass').addClass('field').attr({autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: '512', 'aria-describedby': 'unlock-hint'})
          var go = $('<button>').prop('type', 'submit').addClass('btn primary').text(T('ppUnlock'))
          var row = $('<div>').addClass('pass-row').append(input, this.showToggle(input[0]))
          var said = $('<p>').addClass('muted small').attr('role', 'status')
          row.append(this.pasteButton(input[0], said))
          form.append($('<label>').addClass('field-label').prop('for', 'unlock-pass').text(T('ppLabel')), row, go, said,
            $('<p>').addClass('muted small').prop('id', 'unlock-hint').text(T('ppAsk')))
          // Link + passphrase: both are needed, and the link is already here.
          if (/^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.\+/.test(lockerApp.currentSeed || '')) form.prepend($('<p>').addClass('muted small').text(T('ppBothNeeded')))
          area.append(form)
          input[0].focus()
          form.on('submit', function (ev) {
            ev.preventDefault()
            var v = input.val()
            if (!String(v).trim()) { input[0].focus(); return }
            go.prop('disabled', true); said.text(T('ppChecking'))
            lockerApp.updown.unlock(v, function (ok) {
              if (ok) { form.remove(); return }
              self._.content.loading.text(T('ppNeeded'))
              go.prop('disabled', false); said.text(T('ppWrong')); input[0].select(); input[0].focus()
            })
          })
        } else if (e == 'error') {
          if (window.lockerSound) { window.lockerSound.wait(false); window.lockerSound.play('error') }
            this._.content.loading.empty().append(window.lockerOops ? window.lockerOops() : '').append($('<span>').addClass('oops-text').text(T('cantOpen')))
          //$('<div>').addClass('preview').addClass('downloadexplain centerable centertext').text("Locker may have expired or exceeded the server file-size limit.").appendTo(this._.detailsarea)
          this._.newupload.show()
        } else {
            var text = ''
            if (e.eventsource != 'encrypt') {
                text = T('vwDownloading')
            } else {
                text = 'Decrypting Locker'
            }
            var percent = (e.loaded / e.total) * 100
            this._.content.loading.text(text + ' ' + Math.floor(percent) + '%')
        }
    }
})
