/*
 * SPDX-FileCopyrightText: 2015 Andre Drapeau
 * SPDX-FileCopyrightText: 2015 Keith Morrow
 * SPDX-License-Identifier: MIT
 */

window.crypt = {}

var crypto = window.crypto || window.msCrypto;

function getSeed() {
    var seed = new Uint8Array(32)
    crypto.getRandomValues(seed)
    return seed
}

var worker = new Worker("./js/encryption.js")


var promises = {}

worker.onmessage = function (e) {
    var p = promises[e.data.id]
    if (!p) return
    if (e.data.type == 'progress') {
        p.notify(e.data)
    } else if (e.data.type == 'consumed' || e.data.type == 'opened' || e.data.type == 'header' || e.data.type == 'record') {
        // Decrypting while downloading: the worker took bytes, the key opened the Locker, the
        // file's name and size are known, or (saving to a file) a decrypted record is ready.
        if (p.inbound) p.inbound[e.data.type](e.data)
    } else if (e.data.type == 'begin' || e.data.type == 'part') {
        // Streaming encryption: the page sends each record on and acknowledges it.
        if (p.stream) p.stream[e.data.type](e.data)
    } else {
        if (e.data.error) promises[e.data.id].reject(new Error(e.data.error))
        else promises[e.data.id].resolve(e.data)
        delete promises[e.data.id]
    }
}

var counter = 0

function getpromise() {
    var promise = $.Deferred()
    var promiseid = counter
    counter += 1
    promise.id = promiseid
    promises[promiseid] = promise;
    return promise
}

// New uploads: pass the File/Blob object directly to the worker, without
// reading it into RAM or structured-cloning a 100 MB ArrayBuffer.
// stream: optional {begin(info), part({bytes})}; then records are handed over one at a
// time (crypt.ack after each) instead of collected into one Blob.
crypt.ack = function (id) { worker.postMessage({action: 'ack', id: id}) }
crypt.cancel = function (id) { worker.postMessage({action: 'cancel', id: id}) }
crypt.encrypt = function (file, name, stream) {
    var promise = getpromise()
    if (stream) promise.stream = stream
    var policy = window.lockerOptions && window.lockerOptions.settings();
    var maxPlain = policy && (policy.maximum_plaintext_file_size || policy.maximum_file_size-1000000);
    if (!maxPlain) maxPlain = 101000000;
    if (file.size > maxPlain) {
        promise.reject(new Error('File exceeds the configured plaintext maximum'))
        return promise
    }
    var extension=(file.type||'application/octet-stream').split('/')
    var filename=name || file.name || ('Pasted '+extension[0]+'.'+(extension[1]==='plain'?'txt':extension[1]||'bin'))
    // Snapshot options before asynchronous namespace retrieval.
    var opts=(window.lockerApp && lockerApp.pendingOptions)||{};
    fetch((lockerApp.config.server || '')+'api/identifier-namespace',{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'}).then(function(r){
        if(!r.ok)throw Error('Locker temporarily unavailable');return r.json();
    }).then(function(n){
        if(!n || typeof n.namespace!=='string' || !/^n1-[0-9a-f]{8}-[A-Za-z0-9_-]{22}\.$/.test(n.namespace))throw Error('Invalid Locker namespace');
        worker.postMessage({action:'encrypt-v2',file:file,filename:filename,
          mime:file.type||'application/octet-stream',seed:getSeed(),namespace:n.namespace,maxPlain:maxPlain,maxCipher:(policy&&policy.maximum_file_size)||undefined,
          passphrase:opts.passphrase||undefined,passphraseOnly:!!opts.passphraseOnly,id:promise.id,stream:!!stream});
    }).catch(function(e){delete promises[promise.id];promise.reject(e);});
    return promise
}


// The short-link lookup value for a link secret (the part after the namespace).
crypt.lookup = function (part) {
    var promise = getpromise()
    worker.postMessage({'part': part, 'action': 'lookup', 'id': promise.id})
    return promise
}

crypt.ident = function (seed) {
    var promise = getpromise()

    worker.postMessage({
        'seed': seed,
        'action': 'ident',
        'id': promise.id
    })

    return promise
}


// Decrypt while downloading (large files): the response is handed to the worker in pieces,
// at most 16 MiB ahead of it, and the ciphertext is never kept whole. Until the worker says
// the key opened the Locker, the page keeps a copy of what it sent; if a passphrase turns out
// to be needed, rest() collects the remainder and returns the whole ciphertext, so guesses are
// checked here and the Locker is not downloaded (and a view used) again.
crypt.decryptStream = function (body, size, seed) {
    var promise = getpromise(), id = promise.id, reader = body.getReader(), WINDOW = 16777216
    var inflight = 0, waiters = [], kept = [], keeping = true, collecting = null, finished = false
    var release = function () { while (waiters.length && (inflight < WINDOW || collecting)) waiters.shift()() }
    var writer = null, writing = Promise.resolve()
    promise.inbound = {
        consumed: function (d) { inflight -= d.bytes; release() },
        opened: function () { keeping = false; kept = [] },
        header: function (d) { if (promise.onheader) promise.onheader(d.header) },
        // Each record is written in order; the worker sends the next only after enough acks.
        record: function (d) {
            writing = writing.then(function () { return writer.write(d.bytes) }).then(function () {
                worker.postMessage({action: 'stream-sink-ack', id: id})
            }, function (err) { promise.stop(); worker.postMessage({action: 'stream-abort', id: id}); throw err })
        }
    }
    // Save straight to a file: writer is {write(Blob), close(), abort()} (a FileSystemWritableFileStream).
    // From now on decrypted records go to it instead of into memory. finish(result) puts the file in
    // place only once the worker has authenticated everything; drop() discards it.
    promise.sinkTo = function (w) {
        // Chosen after the download already ended (opened in the page, or refused): discard the
        // temporary copy and leave the chosen file as it was; the page shows the result as usual.
        if (promise.state() !== 'pending') { w.abort(); return false }
        writer = w; worker.postMessage({action: 'stream-sink', id: id}); return true
    }
    promise.saving = function () { return !!writer }
    promise.finish = function (result) {
        return writing.then(function () { return result && result.decrypted ? writer.write(result.decrypted) : null })
            .then(function () { return writer.close() })
    }
    promise.drop = function () { var w = writer; writer = null; return writing.catch(function () {}).then(function () { return w && w.abort() }).catch(function () {}) }
    promise.stop = function () { try { reader.cancel() } catch (_) {} }
    promise.rest = function () {
        if (!keeping) return Promise.reject(new Error('No copy kept'))
        return new Promise(function (ok, no) { collecting = {ok: ok, no: no}; release(); if (finished) ok(new Blob(kept)) })
    }
    worker.postMessage({action: 'decrypt-stream', id: id, seed: seed, size: size})
    ;(async function () {
        try {
            for (;;) {
                var r = await reader.read()
                if (r.done) break
                var b = r.value
                if (keeping) kept.push(b.slice())
                if (collecting) continue
                var copy = (b.byteOffset === 0 && b.byteLength === b.buffer.byteLength) ? b : b.slice()
                inflight += copy.byteLength
                worker.postMessage({action: 'stream-data', id: id, bytes: copy.buffer}, [copy.buffer])
                if (inflight >= WINDOW && !collecting) await new Promise(function (ok) { waiters.push(ok) })
            }
            finished = true
            if (collecting) collecting.ok(new Blob(kept))
            else worker.postMessage({action: 'stream-end', id: id})
        } catch (err) {
            worker.postMessage({action: 'stream-abort', id: id})
            if (collecting) collecting.no(err)
        }
    })()
    return promise
}

// An encrypted export saved on this device (local-vault.js): the same PLK3 format as a
// passphrase-only Locker, made here and never uploaded. The fixed local namespace is public.
crypt.LOCAL_NAMESPACE = 'n1-00000000-LocalExportLocalExport.'
crypt.encryptLocal = function (file, name, passphrase) {
    var promise = getpromise()
    worker.postMessage({action: 'encrypt-v2', id: promise.id, file: file, seed: crypto.getRandomValues(new Uint8Array(32)), namespace: crypt.LOCAL_NAMESPACE,
        filename: name, mime: file.type || 'application/octet-stream', maxPlain: 104857600, passphrase: passphrase, passphraseOnly: true})
    return promise
}

crypt.decrypt = function (file, seed, passphrase) {
    var promise = getpromise()
    // AES-GCM-only chunked format (PLK3); any other format is refused.
    worker.postMessage({action:'decrypt-v2',file:file,seed:seed,passphrase:passphrase||undefined,id:promise.id})
    return promise
}
