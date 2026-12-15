/*
 * SPDX-FileCopyrightText: 2015 Andre Drapeau
 * SPDX-FileCopyrightText: 2015 Keith Morrow
 * SPDX-License-Identifier: MIT
 */

lockerApp.modules.addmodule({
    name: 'updown',
    // Fragments are never sent in Referer, and the site sends Referrer-Policy: no-referrer,
    // so requests are made directly (the inherited hidden-iframe workaround is removed).
    init: function () {},
    downloadfromident: function(seed, progress, done, ident) {
        var self = this, owner = '';
        if(this.downloadController)this.downloadController.abort();
        var controller = this.downloadController = new AbortController();
        try { owner = localStorage.getItem('delete-' + ident.ident) || ''; } catch (_) {}
        var base = new URL(lockerApp.config.server || '/', window.location.href).origin + '/';
        progress('downloading');
        import('./private-upload.mjs').then(async function (privacy) {
            var response = await privacy.fetchEncrypted({base:base,ident:ident.ident,owner:owner,signal:controller.signal});
            // Large files are decrypted as they arrive, so the whole ciphertext is never held.
            // A link marked as needing a passphrase keeps the downloaded copy instead, so a
            // wrong guess can be tried again without downloading (and using a view) again.
            var size = Number(response.headers.get('Content-Length'))
            if (response.body && Number.isSafeInteger(size) && size >= self.STREAM_MIN && !/\.[+~]/.test(String(seed)) && !self.tryPassphrase)
                return self.streamedDownload(seed, progress, done, response, size, controller);
            var blob = await response.blob();
            if(controller.signal.aborted)return;
            self.downloaded(seed, progress, done, {target:{status:200,response:blob,getResponseHeader:function(name){return response.headers.get(name);}}});
        }).catch(function(){if(!controller.signal.aborted)self.onerror(progress);}).finally(function(){if(self.downloadController===controller)self.downloadController=null;});
    },
    streamedDownload: function (seed, progress, done, response, size, controller) {
        var self = this
        this.lastMeta = {expires: Number(response.headers.get('X-Locker-Expires')) || null,
          viewsLeft: response.headers.get('X-Locker-Views-Left') === null ? null : Number(response.headers.get('X-Locker-Views-Left'))}
        this.cached = null; this.cached_seed = null
        progress('decrypting')
        var p = crypt.decryptStream(response.body, size, seed)
        // Once the name is known, the page may offer to save straight to a file (never held in memory).
        p.onheader = function (header) { if (lockerApp.download.offerSave) lockerApp.download.offerSave(header, function (writer) { p.sinkTo(writer) }) }
        p.done(function (data) {
            if (!p.saving()) return done(data)
            // Saved to a file: it appears there only now, after every record and the length authenticated.
            p.finish(data).then(function () { done({ident: data.ident, header: data.header, saved: true}) }, function () { p.drop().then(function () { progress('error') }) })
        }).fail(function (err) {
            var dropped = p.drop()   // a partly saved file is discarded before the error shows
            if (controller.signal.aborted) return
            // Not opened by the link alone: keep the whole ciphertext in memory only, as for
            // smaller files, so a passphrase is checked here.
            if (/NEEDS_PASSPHRASE|WRONG_PASSPHRASE/.test(String(err && err.message)))
                return p.rest().then(function (blob) { self.locked = {blob: blob, seed: seed, done: done, progress: progress}; progress('passphrase') }, function () { progress('error') })
            p.stop(); dropped.then(function () { progress('error') })
        })
    },
    onerror: function(progress) {
      progress('error')
    },
    downloaded: function (seed, progress, done, response) {
        if (response.target.status != 200) {
          this.onerror(progress)
        } else {
          var x = response.target
          this.lastMeta = {expires: Number(x.getResponseHeader('X-Locker-Expires')) || null,
            viewsLeft: x.getResponseHeader('X-Locker-Views-Left') === null ? null : Number(x.getResponseHeader('X-Locker-Views-Left'))}
          // Do not keep a second ciphertext blob after decryption.
          this.cached = null; this.cached_seed = null
          progress('decrypting')
          var blob = response.target.response, self = this
          var tried = this.tryPassphrase, cb = this.unlockCb
          this.tryPassphrase = null; this.unlockCb = null
          crypt.decrypt(blob, seed, this.passphrases[seed] || tried).done(function (data) { if (cb) cb(true); done(data) }).fail(function (err) {
            // Not opened by the link alone, or the passphrase was wrong. Keep the downloaded
            // copy in memory only, so further guesses are checked here, not downloaded again.
            if (/NEEDS_PASSPHRASE|WRONG_PASSPHRASE/.test(String(err && err.message))) {
              self.locked = {blob: blob, seed: seed, done: done, progress: progress}
              if (cb) cb(false); else progress('passphrase')
            } else { if (cb) cb(false); progress('error') }
          })
        }
    },
    // Try a passphrase against the copy already downloaded. cb(true) when it opened.
    unlock: function (passphrase, cb) {
        // Not downloaded yet (a marked link): download now, with this passphrase.
        if (this.awaiting) {
          var a = this.awaiting; this.awaiting = null
          this.tryPassphrase = passphrase; this.unlockCb = cb
          return this.download(a.seed, a.progress, a.done)
        }
        var l = this.locked
        if (!l) return cb(false)
        l.progress('decrypting')
        var self = this
        crypt.decrypt(l.blob, l.seed, passphrase).done(function (data) { self.locked = null; cb(true); l.done(data) })
          .fail(function () { cb(false) })
    },
    // A short link: the browser derives the compact link's lookup value from the link secret
    // (never the secret itself) and sends it with the upload. If that fails, no short link is
    // asked for at all: never a weaker form.
    shortFields: function (seed) {
        var part = String(seed || '').slice(String(seed || '').indexOf('.') + 1)
        return new Promise(function (ok) {
            crypt.lookup(part).done(function (d) { ok(d && /^[A-Za-z0-9_-]{22}$/.test(d.lookup) ? [['short', '1'], ['short_lookup', d.lookup]] : []) }).fail(function () { ok([]) })
        })
    },
    forgetLocked: function () { if(this.downloadController)this.downloadController.abort(); this.downloadController=null; this.locked = null; this.awaiting = null; this.tryPassphrase = null; this.unlockCb = null },
    encrypted: async function(progress, done, data) {
        var formdata = new FormData()
        formdata.append('ident', data.ident)
        // Optional limits chosen on the "Lock it" step (expiry in seconds, views, short link).
        var o = lockerApp.pendingOptions || {}
        lockerApp.pendingOptions = null
        if (o.expires) formdata.append('expires', String(o.expires))
        if (o.views) formdata.append('views', String(o.views))
        if (o.short) (await this.shortFields(data.seed)).forEach(function (f) { formdata.append(f[0], f[1]) })
        formdata.append('file', data.encrypted)
        var base = new URL(lockerApp.config.server || '/', window.location.href).origin + '/';
        var session = ''; try { session = sessionStorage.getItem('locker-access-token') || ''; } catch (_) {}
        var onFailure = function (xhr) {
            var T = function (k) { return window.lockerI18n ? window.lockerI18n.t(k) : k };
            delete lockerApp.updown.passphrases[data.seed];
            var said = xhr && xhr.serverError, known = said && window.lockerI18n && window.lockerI18n.server && window.lockerI18n.server(said);
            var message = known && known !== said && known !== T('svGeneric') ? known : xhr && xhr.status === 413 ? T('hmTooBig') : xhr && xhr.status === 429 ? T('svMoment') : T('svGeneric');
            window.lockerUploadError = message; progress('error');
            var status = document.getElementById('pastestatus'); if (status) status.textContent = message;
            if (window.lockerPlan && said) window.lockerPlan.refused(said);
        };
        import('./private-upload.mjs').then(async function (privacy) {
            var settings = window.lockerOptions && window.lockerOptions.settings();
            var authorization = await lockerApp.updown.authorize(privacy, base, session, data.encrypted.size, settings);
            progress({eventsource:'upload',lengthComputable:false});
            var result;
            if (authorization.mode !== 'private-token') result = await privacy.directUpload({base:base,form:formdata,authorization:authorization,session:session});
            else try { result = await privacy.anonymousUpload({base:base,form:formdata,authorization:authorization}); }
            catch (e) {
                // A held (prefetched) token that the upload service refuses: one fresh token, once.
                if (!authorization.prefetched || e.status !== 403) throw e;
                authorization = await privacy.prepareUpload({base:base,session:session,bytes:data.encrypted.size,expectedMode:'private-token'});
                result = await privacy.anonymousUpload({base:base,form:formdata,authorization:authorization});
            }
            return done(data,result);
        }).catch(onFailure);
    },
    // Upload authorization: a held prefetched token when one fits, otherwise a fresh one.
    authorize: async function (privacy, base, session, bytes, settings) {
        var expected = settings && settings.upload_authorization || undefined
        var op = this.prefetchOp; this.prefetchOp = null
        // Always called, so a prefetch still in flight is canceled and can't land later.
        var held = privacy.takePrefetched({base: base, bytes: bytes, op: op, session: session})
        return (expected === 'private-token' && held) || privacy.prepareUpload({base: base, session: session, bytes: bytes, expectedMode: expected})
    },
    // Owner opt-in (privacy_pass_prefetch in settings.json): get the token when content is chosen.
    // Returns nothing; the operation is remembered here and ends with authorize() or
    // dropPrefetched() (cancel, another file, leaving the page or this screen).
    prefetch: function (plaintextBytes) {
        this.dropPrefetched()
        var settings = window.lockerOptions && window.lockerOptions.settings()
        if (!settings || settings.upload_authorization !== 'private-token' || settings.privacy_pass_prefetch !== true) return
        var base = new URL(lockerApp.config.server || '/', window.location.href).origin + '/'
        var session = ''; try { session = sessionStorage.getItem('locker-access-token') || '' } catch (_) {}
        if (!session) return
        var self = this, op = {hash: window.location.hash}; this.prefetchOp = op
        if (!this.prefetchWatch) {
            this.prefetchWatch = true
            window.addEventListener('pagehide', function () { self.dropPrefetched() })
            window.addEventListener('hashchange', function () { if (self.prefetchOp && self.prefetchOp.hash !== window.location.hash) self.dropPrefetched() })
        }
        import('./private-upload.mjs').then(function (privacy) { if (self.prefetchOp === op) return privacy.prefetchToken({base: base, session: session, plaintextBytes: plaintextBytes, op: op}) }).catch(function () {})
    },
    prefetchOp: null,
    dropPrefetched: function () { this.prefetchOp = null; import('./private-upload.mjs').then(function (privacy) { privacy.dropPrefetched() }).catch(function () {}) },
    cache: function(seed, data) {
      this.cached = data
      this.cached_seed = seed
    },
    cacheresult: function(data) {
      // Ciphertext lives on the server. Do not retain another up-to-65MB blob in tab memory.
      this.cached = null; this.cached_seed = null;
    },
    download: function (seed, progress, done) {
        // A link marked as needing a passphrase ("+" or "~"): ask first, so opening it
        // without the passphrase doesn't download it or use up a limited open.
        if (/^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.[+~]/.test(seed) && !this.passphrases[seed] && this.tryPassphrase == null && this.cached_seed != seed) {
          this.awaiting = {seed: seed, progress: progress, done: done}
          progress('passphrase')
          return
        }
        if (this.cached_seed == seed) {
          progress('decrypting')
          crypt.decrypt(this.cached, seed, this.passphrases[seed]).done(done).progress(progress).fail(function(){progress('error')})
        } else {
          crypt.ident(seed).done(this.downloadfromident.bind(this, seed, progress, done)).fail(function(){progress('error')})
        }
    },
    // Passphrases of Lockers made in this tab, by link secret: memory only, gone on reload.
    // They let the sender's own view open the Locker and the Done screen show it.
    passphrases: {},
    // Large files (D55): encrypt and send record by record in a segmented session, so memory
    // stays bounded (about 12 MiB) whatever the file size. Smaller files use one request.
    STREAM_MIN: 16777216,
    streamed: function (blob, progress, done) {
        var self = this, o = lockerApp.pendingOptions || {}, pass = o.passphrase
        var base = new URL(lockerApp.config.server || '/', window.location.href).origin + '/'
        var session = ''; try { session = sessionStorage.getItem('locker-access-token') || '' } catch (_) {}
        var sender = null, failed = null, queue = Promise.resolve(), p
        var fail = function (err) {
            if (failed) return; failed = err || Error('failed')
            if (p) crypt.cancel(p.id)
            if (sender) sender.abort()
            var T = function (k) { return window.lockerI18n ? window.lockerI18n.t(k) : k }
            var said = err && err.serverError, known = said && window.lockerI18n && window.lockerI18n.server && window.lockerI18n.server(said)
            var message = known && known !== said && known !== T('svGeneric') ? known : err && err.status === 413 ? T('hmTooBig') : err && err.status === 429 ? T('svMoment') : T('svGeneric')
            window.lockerUploadError = message; progress('error')
            var status = document.getElementById('pastestatus'); if (status) status.textContent = message
            if (window.lockerPlan && said) window.lockerPlan.refused(said)
        }
        this.passphrases = Object.create(null)
        p = crypt.encrypt(blob, undefined, {
            begin: function (info) {
                queue = queue.then(async function () {
                    var privacy = await import('./private-upload.mjs')
                    var settings = window.lockerOptions && window.lockerOptions.settings()
                    var authorization = await self.authorize(privacy, base, session, info.total, settings)
                    var fields = [['ident', info.ident]]
                    if (o.expires) fields.push(['expires', String(o.expires)])
                    if (o.views) fields.push(['views', String(o.views)])
                    if (o.short) fields = fields.concat(await self.shortFields(info.seed))
                    lockerApp.pendingOptions = null
                    try { sender = await privacy.startSession({base: base, authorization: authorization, session: session, fields: fields, ciphertextBytes: info.total}) }
                    catch (e) {
                        if (!authorization.prefetched || e.status !== 403) throw e
                        authorization = await privacy.prepareUpload({base: base, session: session, bytes: info.total, expectedMode: 'private-token'})
                        sender = await privacy.startSession({base: base, authorization: authorization, session: session, fields: fields, ciphertextBytes: info.total})
                    }
                }).catch(fail)
            },
            part: function (d) {
                queue = queue.then(function () { return failed ? null : sender.write(new Uint8Array(d.bytes)) })
                  .then(function () { if (!failed) crypt.ack(p.id) }).catch(fail)
            }
        })
        p.progress(function (e) { if (!failed) progress(e) }).done(function (data) {
            queue.then(async function () {
                if (failed) return
                var result = await sender.finish()
                if (pass) self.passphrases[data.seed] = pass
                // The sender already has this file: their view of the new Locker shows it from
                // this device instead of downloading and decrypting what was just sent (for a
                // large file that doubled the traffic and the memory). Used once.
                self.localCopy = {seed: data.seed, ident: data.ident, file: blob}
                done(data, result)
            }).catch(fail)
        }).fail(fail)
    },
    upload: function (blob, progress, done) {
        if (blob && blob.size >= this.STREAM_MIN) return this.streamed(blob, progress, done)
        var pass = lockerApp.pendingOptions && lockerApp.pendingOptions.passphrase, self = this
        this.passphrases = Object.create(null);
        crypt.encrypt(blob).done(function (data) { if (pass) self.passphrases[data.seed] = pass })
          .done(this.encrypted.bind(this, progress, done)).done(this.cacheresult.bind(this)).progress(progress).fail(function(err) {
            progress('error');
            var status = document.getElementById('pastestatus');
            if (status) status.textContent = err && err.message || (window.lockerI18n ? window.lockerI18n.t('upEncFail') : 'Encryption failed. Please try again.');
        })
    }
})
