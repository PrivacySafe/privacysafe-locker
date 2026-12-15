/*
 * SPDX-FileCopyrightText: 2015 Andre Drapeau
 * SPDX-FileCopyrightText: 2015 Keith Morrow
 * SPDX-FileCopyrightText: 2024-2026 Ivy Cyber LLC
 * SPDX-License-Identifier: MIT AND AGPL-3.0-or-later
 */

var crypto = require('crypto');
var fs = require('fs');
var path = require('path');

var Busboy = require('busboy');
var express = require('express');
var http = require('http');
var https = require('https');
var security = require('./security');
var access = require('./access');
var uploadLimit = require('./upload-limit');
var trafficGuard = require('./traffic-guard');
var lifecycle = require('./lifecycle');
var shortLinks = require('./short-links');
var quota = require('./quota');
var meta = require('./locker-meta');
var onionDiscovery = require('./onion-discovery');
var ciphertextFormat = require('./ciphertext-format');
var namespace = require('./identifier-namespace');
var storage = require('./storage-safety');


// PrivacySafe Foundation transport envelope for new AES-GCM uploads.
// Only PSF/PLK3 envelopes are accepted.
var uploadFields = require('./upload-fields');
var PSF_HEADER = Buffer.from("PSF\0", 'binary');

// Uploaded data is untrusted. Only an explicitly validated opaque identifier
// may become a filename; current-epoch identifiers are reserved until the epoch closes.
// The plan limits this upload is made under, when the server knows them: a signed-in grant's
// (direct authorization) or the free plan on a free deployment. With anonymous upload
// authorization the upload service never learns the plan: the service-wide ceiling applies.
function uploadPlan(config, q) {
    if (q && q.hold) return {maxRetention: q.hold.maxRetention, defaultRetention: q.hold.defaultRetention, maxViews: q.hold.maxViews, unlimitedViews: q.hold.unlimitedViews};
    var SP = require('./service-plans');
    if (!SP.freeDeployment(config)) return null;
    var p = SP.effectivePlan(config, 'free');
    return {maxRetention: p.max_retention_seconds, defaultRetention: p.default_retention_seconds, maxViews: p.max_views, unlimitedViews: p.unlimited_views};
}
function handle_upload(req, res) {
    var config = req.app.locals.config;
    var busboy;
    try {
        // The client sends ident and file, plus optional expires, views and short.
        // busboy emits 'partsLimit' when the count REACHES the limit, so the
        // limit is one more than the parts allowed: a fourth part is rejected.
        busboy = Busboy({headers: req.headers, limits: {
            fileSize: config.maximum_file_size, files: 1, fields: 5, parts: 7, fieldSize: 1024, fieldNameSize: 32
        }});
    } catch (err) {
        return res.status(400).json({error: 'Invalid multipart upload', code: 5});
    }
    // Every upload declares its size. The deadline follows that size, not the largest
    // allowed file, and an oversized declaration is refused before any body is read.
    var guard = require('./traffic-guard'), length = String(req.headers['content-length'] || '');
    if (!/^[0-9]{1,11}$/.test(length)) return res.status(411).json({error: 'Upload size required', code: 5});
    if (Number(length) > config.maximum_file_size + 65536) return res.status(413).json({error: 'File too large', code: 1});
    var deadline = setTimeout(function () { fail(408, 'This upload took too long. Please try again.', 19); }, guard.uploadDeadlineSeconds(config, Number(length)) * 1000);
    res.once('close', function () { clearTimeout(deadline); });
    var fields = {};
    var tmpfname = null, stream = null, uploaded = false;
    // Allowance: count ciphertext bytes as they arrive; settle exactly once, however the
    // upload ends (success, error or the client going away).
    var q = req.lockerQuota, anonymous = req.lockerAnonymous, received = 0;
    function settle() { /* settled by the route when the response ends */ }
    var inputFinished = false, outputFinished = false, failed = false, oversized = false;
    function cleanup() {
        if (!tmpfname) return;
        var name = tmpfname;
        // The write stream opens its file asynchronously. If we unlink before it has
        // opened (an early 413 or abort), the file appears afterwards and is never
        // removed, which lets a client fill the disk. Unlink again once it has closed.
        if (stream && !stream.closed) stream.once('close', function () { fs.unlink(name, function () {}); });
        if (stream && !stream.destroyed) stream.destroy();
        fs.unlink(name, function () {});
    }
    function fail(status, message, code) {
        if (failed) return;
        failed = true;
        cleanup();
        if (!res.headersSent) res.status(status).json({error: message, code: code});
    }
    function finish() {
        if (failed || !inputFinished) return;
        // A request with no file part never opens an output stream, so answer as soon
        // as the input ends (this used to leave the connection hanging forever).
        if (!uploaded) return fail(400, 'File not provided', 5);
        if (!outputFinished) return;
        if (anonymous && !anonymous.finish()) return fail(400, 'Invalid upload length', 5);
        if (oversized) return fail(413, 'File too large', 1);
        // Reject obvious plaintext or malformed envelopes before persisting a Locker.
        // This is structural validation; only the browser can verify AES-GCM tags.
        try { if (!ciphertextFormat.validateFile(tmpfname))
            return fail(400, 'Invalid encrypted Locker format', 8); }
        catch (_) { return fail(400, 'Invalid encrypted Locker format', 8); }
        if (!security.validIdent(fields.ident)) return fail(400, 'Invalid ident', 3);
        var ident = fields.ident;
        // A compact short link's lookup value (derived in the browser; never a secret). Only
        // with a short link, and only in its exact form.
        if (fields.short_lookup !== undefined && (fields.short !== '1' || !shortLinks.LOOKUP.test(fields.short_lookup)))
            return fail(400, 'Invalid upload field', 5);
        try { if (!namespace.admit(config, ident)) return fail(400, 'Upload namespace expired or invalid. Please start a new upload.', 3); }
        catch (_) { return fail(503, 'Please try again in a moment.', 15); }
        var limits;
        try { limits = meta.fromRequest(config, fields, Date.now(), uploadPlan(config, q));
            // Authorization is validated separately; never associate uploads with an account.

        } catch (err) { return fail(400, err.message, 7); }
        var destination = ident_path(config, ident);
        // This directory MUST NOT be inside the publicly served /store/ route.
        var reservation = path.join(config.path.reservations, ident);
        var fd;
        try {
            // Atomic reservation until the namespace closes, even after deletion.
            // Intentionally retained on subsequent I/O failure (fail closed).
            fd = fs.openSync(reservation, 'wx', 0o600);
            fs.closeSync(fd);
            meta.write(config, ident, limits);
        } catch (err) {
            if (err.code === 'EEXIST') return fail(409, 'Ident is already taken', 4);
            return fail(500, 'Unable to reserve ident', 6);
        }
        // Synchronous publication and reservation pruning share a single writer.
        try { fs.linkSync(tmpfname, destination); }
        catch (err) { return fail(err.code === 'EEXIST' ? 409 : 500,
                err.code === 'EEXIST' ? 'Ident is already taken' : 'Cannot save upload', err.code === 'EEXIST' ? 4 : 6); }
        cleanup();
        try { var traffic0 = req.app && req.app.locals && req.app.locals.traffic; if (traffic0) traffic0.committed(fs.statSync(destination).size); } catch (e) {}
        try { fs.utimesSync(destination, 0, 0); } catch (e) {}
        var delkey = crypto.createHmac('sha256', config.delete_key).update(ident).digest('hex');
        var shortCode = null;
        if (fields.short === '1') try { shortCode = shortLinks.create(config, ident, fields.short_lookup); }
        catch (err) { console.error('Short-link creation failed (details withheld)'); }
        res.json({delkey: delkey, short_code: shortCode, short_lookup: !!(shortCode && fields.short_lookup), expires: limits.expires, views: limits.views});
    }
    // Only the declared upload fields are accepted. The service never needs link secrets,
    // passphrases, file names, personal details or keys: anything else, a duplicate or a
    // truncated field fails the upload instead of being quietly ignored.
    busboy.on('field', function (name, value, info) {
        if (failed) return;
        if (!uploadFields.acceptField(name, value, fields, info)) return fail(400, 'Invalid upload field', 5);
        fields[name] = value;
    });
    busboy.on('file', function (name, file) {
        if (name !== 'file' || uploaded) { file.resume(); return fail(400, 'Invalid upload file field', 5); }
        uploaded = true;
        try {
            tmpfname = path.join(config.path.temp, crypto.randomBytes(20).toString('hex') + '.tmp');
            stream = fs.createWriteStream(tmpfname, {flags: 'wx', mode: 0o600});
            stream.on('error', function () { fail(500, 'File write failed', 6); });
            stream.on('finish', function () { outputFinished = true; finish(); });
            file.on('limit', function () { oversized = true; fail(413, 'File too large', 1); });
            // Rolling rate: samples every 15 s; over the last two minutes (after a one-minute
            // grace) progress must reach a quarter of the minimum rate. Short interruptions
            // inside the window are tolerated; a stalled socket is closed by the idle timeout.
            var started = Date.now(), floor = guard.settings(config).min_upload_bytes_per_second / 4, marks = [[started, 0]];
            file.on('data', function (chunk) {
                if (anonymous && !anonymous.consume(chunk.length)) return fail(413, 'File too large', 1);
                var now = Date.now(); if (now - marks[marks.length - 1][0] >= 15000) { marks.push([now, received]); if (marks.length > 9) marks.shift(); }
                var first = marks[0];
                if (now - started > 60000 && now - first[0] >= 120000 && received + chunk.length - first[1] < floor * (now - first[0]) / 1000) return fail(408, 'This upload is too slow to finish. Please try again on a faster connection.', 19);
                received += chunk.length;
                if (q) q.received = received;
                if (q && q.hold.maxFile && received > q.hold.maxFile) fail(413, 'This file is larger than the largest file your access allows.', 18);
                else if (q && received > q.hold.bytes) fail(429, 'This upload is larger than your remaining allowance.', 17);
            });
            file.on('error', function () { fail(400, 'Upload stream failed', 5); });
            stream.write(PSF_HEADER);
            file.pipe(stream);
        } catch (err) {
            file.resume();
            fail(500, 'Cannot create upload', 6);
        }
    });
    busboy.on('filesLimit', function () { fail(400, 'Too many files', 5); });
    busboy.on('partsLimit', function () { fail(400, 'Too many fields', 5); });
    busboy.on('error', function () { fail(400, 'Malformed multipart upload', 5); });
    busboy.on('finish', function () { inputFinished = true; finish(); });
    req.on('aborted', function () { failed = true; cleanup(); settle(); });
    req.pipe(busboy);
}


// Deletion capability is accepted only in a POST body, never a URL or query
// string. URLs can be retained in browser history, proxy error logs, and referrers.
function handle_delete(req, res) {
    const config = req.app.locals.config;
    const ident = req.body && req.body.ident;
    const supplied = req.body && req.body.delkey;
    res.setHeader('Cache-Control', 'no-store');
    if (!security.validIdent(ident) || !security.validDeleteKey(supplied))
        return res.status(400).json({error:'Invalid deletion request',code:10});
    const expected = crypto.createHmac('sha256', config.delete_key)
        .update(ident).digest();
    if (!crypto.timingSafeEqual(expected, Buffer.from(supplied, 'hex')))
        return res.status(403).json({error:'Invalid deletion key',code:10});
    if (!ident_exists(config, ident)) return res.status(404).json({error:'Locker not found',code:9});
    var size = 0; try { size = fs.lstatSync(ident_path(config, ident)).size; } catch (e) {}
    fs.unlink(ident_path(config, ident), function (err) {
        if (err) return res.status(err.code === 'ENOENT' ? 404 : 500)
            .json({error:'Unable to delete Locker',code:9});
        meta.erase(config, ident);
        if (req.app.locals.traffic) req.app.locals.traffic.removed(size);
        return res.status(200).json({deleted:true});
    });
}

function ident_path(config, ident) {
    return path.join(config.path.store, ident);
}

function ident_exists(config, ident) {
    try {
        return fs.lstatSync(ident_path(config, ident)).isFile();
    } catch (err) {
        return false;
    }
}

function create_app(config, privateUpload) {
  // The largest file the client may choose: as configured, never more than fits the encrypted limit after padding.
  const plainLimit = () => { const fit = require('./size-policy').plainFor(config.maximum_file_size), c = config.maximum_plaintext_file_size; return Math.max(1, Number.isSafeInteger(c) && c > 0 ? Math.min(c, fit) : fit); };
  if ((config.upload_authorization === 'private-token') !== !!privateUpload) throw Error('Upload authorization unavailable');
  // Fail closed on invalid onion advertisements before the HTTP listener starts.
  var onionHost = onionDiscovery.validate(config);
  var onionIndex = onionHost ? fs.readFileSync(path.join(config.path.client, 'index.html'), 'utf8') : null;
  var app = express();
  // Routes match exactly as written: /STORE/ is not /store/ (the download guards depend on it).
  app.set('case sensitive routing', true); app.set('strict routing', true);
  // Abuse protection (abuse/report.js): repeated abuse seen here is reported to the local guard,
  // which may block the source for a while; the guard's defense mode tightens admission.
  var abuse = require('./abuse/report').create(config);
  var traffic = trafficGuard.create(config, function(req) { return privateUpload ? null : access.sessionGrant(config,req); }, undefined, abuse);
  app.locals.traffic = traffic;
  // Watches how an upload request ended and reports repeated abuse categories (never a Locker,
  // a path or a token: the source address and a fixed category only). One event never blocks
  // anyone; the guard needs sustained evidence.
  var abuseWatch = function(req, res, next) {
    res.once('finish', function() {
      var c = res.statusCode, cat = (res.locals && res.locals.lockerAbuse) ||
        (c === 400 || c === 411 ? 'protocol-abuse' : c === 413 ? 'resource-exhaustion' : (c === 401 || c === 403) ? 'authorization-flood' : null);
      if (cat) abuse.report(req, cat);
    });
    next();
  };
  var appHeaders = security.setAppHeaders(config);
  app.locals.config = config
  // Trust only the local nginx proxy, never arbitrary X-Forwarded-For clients.
  app.set('trust proxy', "loopback");
  app.disable('x-powered-by');
  app.use(require('./ai-exclusion').middleware);
  app.use(security.crossSiteGuard(config));
  app.use(function (req, res, next) {
    // /store/ downloads set their own, stricter headers (security.setDownloadHeaders).
    if (security.isDownloadPath(req.path)) return next();
    return appHeaders(req, res, next);
  });
  // Service-wide request ceilings, before any route: they protect everything behind them, and
  // refuse with an aggregate count only, never naming a visitor.
  app.use(traffic.global);
  // Short-link redirects carry NO fragment. The browser retains the original
  // fragment during a redirect (RFC 9110 section 10.2.2), so the Node server
  // cannot observe, log, or store the decryption seed.
  app.get('/s/:code', function(req, res) {
    // Every answer, found or not: never cached, never passed on as a referrer.
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    // Host is supplied by the reverse proxy; never trust a client-supplied X-Forwarded-Host.
    var hostHeader = req.get('Host') || '';
    var requestHost = hostHeader.replace(/:[0-9]{1,5}$/, '').toLowerCase();
    if (!shortLinks.matchesHost(config, requestHost)) return res.sendStatus(404);
    // Only codes: a compact link's lookup value is never a path of its own.
    var ident = shortLinks.CODE.test(req.params.code) ? shortLinks.resolve(config, req.params.code) : null;
    if (!ident) return res.sendStatus(404);
    var filename = path.join(config.path.store, ident);
    fs.lstat(filename, function(err, stat) {
      var state = err ? (err.code === 'ENOENT' ? 'missing' : 'unavailable') : meta.status(config, ident, Date.now());
      if (state === 'unavailable') return res.sendStatus(503);
      if (state !== 'live' || !stat.isFile() || require('./size-policy').storedTooLarge(stat.size)) return res.sendStatus(404);
      res.setHeader('Content-Security-Policy', "default-src 'none'");
      // The code (already known to this server) rides along as ?s= so the recipient's
      // page can show and share the same short link; the key stays in the fragment.
      // Onion or main-site short links stay on the same origin. Never bounce
      // Tor Browser users through the public internet. An optional short-only
      // hostname redirects solely to the configured Locker public origin.
      var mainHost = new URL(config.public_origin).hostname.toLowerCase();
      var onionHost = ((config.onion_service || {}).hostname || '').toLowerCase();
      var location = (requestHost === mainHost || requestHost === 'www.' + mainHost || (onionHost && requestHost === onionHost))
          ? '/?s=' + req.params.code
          : config.public_origin.replace(/\/$/, '') + '/?s=' + req.params.code;
      res.redirect(302, location);
    });
  });
  // Uploaded bytes are untrusted, even when the stock client encrypts them.
  // Never allow filenames to make uploaded objects executable as HTML/SVG/JS.
  app.head('/store/:ident', function(req,res) { security.setDownloadHeaders(res); res.setHeader('Allow','GET'); res.sendStatus(405); });
  app.get('/store/:ident', function (req, res, next) { if (security.downloadRefusal(req)) { security.setDownloadHeaders(res); return res.sendStatus(403); } next(); }, traffic.download, function(req, res) {
    // The strict download headers go on every answer from this route, not-found ones too.
    security.setDownloadHeaders(res);
    if (!security.validIdent(req.params.ident)) return res.sendStatus(404);
    // One opening is one full GET, never a HEAD, range or cache revalidation.
    if (!storage.fullDownload(req.headers)) return res.sendStatus(400);
    const ident=req.params.ident, filename=ident_path(config,ident);
    let fd;
    try {
      fd=fs.openSync(filename,fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
      const stat=fs.fstatSync(fd);
      // Served only when its record says live; a record that can't be read right now: 503, never served.
      const state=meta.status(config,ident,Date.now());
      if(stat.isFile() && state==='unavailable') return res.sendStatus(503);
      if(!stat.isFile() || state!=='live' || require('./size-policy').storedTooLarge(stat.size)) return res.sendStatus(404);
      const owner=req.get('X-Locker-Owner');
      const isOwner=security.validDeleteKey(owner)&&crypto.timingSafeEqual(Buffer.from(owner,'hex'),
        crypto.createHmac('sha256',config.delete_key).update(ident).digest());
      const view=isOwner?{ok:true,left:null}:meta.takeView(config,ident);
      if(!view.ok) return res.sendStatus(404);
      const m=meta.read(config,ident);
      if(m){res.setHeader('X-Locker-Expires',String(m.expires));
        if(m.views!==null) res.setHeader('X-Locker-Views-Left',String(m.views-m.opened));}
      // The open descriptor continues to serve even after the last-view unlink.
      // An aborted full GET consumes its view, as before; no retry bypass.
      if(view.left===0){try{fs.unlinkSync(filename);meta.erase(config,ident);traffic.removed(stat.size);}catch(e){if(e.code!=='ENOENT')console.error('Locker cleanup failed (details withheld)');}}
      res.setHeader('Content-Length',String(stat.size));
      res.setHeader('Accept-Ranges','none');
      const stream=fs.createReadStream(filename,{fd,autoClose:true}); fd=undefined;
      res.once('close',()=>stream.destroy());
      stream.once('error',()=>res.destroy());
      traffic.throttle(stream,res);
    } catch(e) {
      if(res.headersSent)res.destroy();else res.sendStatus(e.code==='ENOENT'||e.code==='ELOOP'?404:503);
    } finally {if(fd!==undefined)fs.closeSync(fd);}
  });
  // Short-link resolution: a code (/s/CODE links) or a compact link's lookup value -> the
  // Locker's ID, which isn't secret. Reads only: never opens the Locker, uses up an allowed
  // open or records anything. Gone, expired or used-up Lockers answer 404.
  app.get('/api/short/:id', function(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    var ident = shortLinks.resolve(config, req.params.id);
    if (!ident) return res.status(404).json({error: 'Not found', code: 9});
    fs.lstat(path.join(config.path.store, ident), function(err, stat) {
      var state = err ? (err.code === 'ENOENT' ? 'missing' : 'unavailable') : meta.status(config, ident, Date.now());
      if (state === 'unavailable') return res.status(503).json({error: 'Temporarily unavailable', code: 10});
      if (state !== 'live' || !stat.isFile() || require('./size-policy').storedTooLarge(stat.size))
        return res.status(404).json({error: 'Not found', code: 9});
      res.json({ident: ident});
    });
  });
  // Shared public namespace; no request-specific identifiers or records.
  app.get('/api/identifier-namespace', function(req,res){
    res.setHeader('Cache-Control','no-store');
    try { res.json(namespace.issue(config)); } catch (_) { res.status(503).json({error:'Please try again in a moment.',code:15}); }
  });
  // Only public policy values, never administrator secrets or account records.
  app.get('/settings.json',function(req,res){
    res.setHeader('Cache-Control','no-store');
    res.json({upload_authorization:privateUpload?'private-token':'direct',privacy_pass_prefetch:!!privateUpload&&(config.privacy_pass||{}).prefetch===true,maximum_file_size:config.maximum_file_size, maximum_plaintext_file_size:plainLimit(), display_file_size:config.display_file_size || plainLimit(), retention_seconds:lifecycle.settings(config).retentionSeconds,
      upload_rate_limit:uploadLimit.settings(config), support_email:supportEmail(config), operator_links:operatorLinks(config), onion_links:onionLinks(config, req),
      max_retention_seconds:lifecycle.settings(config).maxRetentionSeconds, timezone:lifecycle.settings(config).timezone,
      nearby_beta:(config.nearby || {}).enabled !== false, steganography:(config.steganography || {}).enabled !== false, max_views:meta.MAX_VIEWS, short_links:shortLinks.enabled(config)?{domain:config.short_links.domain}:null,
      // Free deployments only: an operator's own mailing-list page, opened only if a visitor chooses it.
      mailing_list:require('./mailing-list').settings(config),
      // Plans & FAQ, the usage indicator and the creation controls: the public plan policy only
      // (names, availability, allowances, sizes, retention, opens, purchase pages). Never grants,
      // balances, abuse thresholds or infrastructure limits.
      plans:require('./service-plans').publicView(config)});
  });
  app.use('/store', function(req, res) { res.sendStatus(404); });
  // Advertise a real, configured v3 onion counterpart on HTTPS HTML only.
  // Node handles both the HTTP header and the meta tag, avoiding proxy-specific
  // duplicate headers. Nothing changes for HTTP, onion ingress, API or files.
  if (onionHost) app.get(['/', '/index.html'], function(req, res, next) {
    var destination = onionDiscovery.location(config, req);
    if (!destination) return next();
    res.setHeader('Onion-Location', destination);
    res.setHeader('Cache-Control', 'no-store');
    res.type('html').send(onionDiscovery.indexWithMeta(onionIndex, destination));
  });
  // Pages are never stored, so a page with a decrypted Locker is not kept in any cache or
  // restored from the back/forward cache (client/js/unload.js handles a restore anyway).
  require('./market-data-route').install(app, config);
  // The public About page (/about/), rendered from this configuration; its videos never use
  // the Locker service's transfer slots (server/about-page.js).
  require('./about-page').install(app, config, onionDiscovery);
  var aboutAssets = path.join(config.path.client, 'about') + path.sep;
  app.use('', express.static(config.path.client, {setHeaders: function (res, file) {
    if (/\.html$/.test(file)) res.setHeader('Cache-Control', 'no-store');
    else if (file.startsWith(aboutAssets)) res.setHeader('Cache-Control', 'public, max-age=604800');
  }}));
  require('./private-upload-routes').install(app, express, config, privateUpload);
  access.install(app, config);
  // The website's provisioning interface: invitations, status, tier, expire and cancel only; no authority over
  // files, keys or sign-in.
  require('./provisioning').install(app, config);
  var uploadLimiter = uploadLimit.create(config, function(req) { return privateUpload ? null : access.sessionGrant(config,req); });
  var uploadAuthorization = function(req,res,next) {
    res.setHeader('Cache-Control', 'no-store');
    if (privateUpload) return require('./private-upload-routes').admit(privateUpload,req,res,next);
    if (access.enabled(config) && !access.sessionGrant(config,req)) return res.status(403).json({error:'Access required to create Lockers.',code:13});
    // Upload allowance, enforced here whatever sent the request (browser, script or API).
    if (quota.active(config)) {
      var who = access.sessionGrant(config, req), r;
      try { r = quota.begin(config, access, who, config.maximum_file_size); }
      catch (e) { return res.status(503).json({error: 'Please try again in a moment.', code: 15}); }
      if (!r.ok) return res.status(429).json(r.reason === 'busy'
        ? {error: 'Another upload is still in progress. Try again when it finishes.', code: 16}
        : {error: 'Uploads are paused for now. Your allowance refills over the day.', code: 17});
      // Settle exactly once when this response ends, whichever step answers it
      // (rate limits, validation, a failure or success), with the bytes received.
      var lq = req.lockerQuota = {hold: r.hold, received: 0, settled: false};
      var settleOnce = function () {
        if (lq.settled) return; lq.settled = true;
        try { quota.end(config, access, who, r.hold, lq.received); } catch (e) { /* conservative debit remains; no reservation history */ }
      };
      res.on('finish', settleOnce); res.on('close', settleOnce);
    }
    next();
  };
  // Free deployments: temporary per-address fair use across browser sessions (free-guard.js).
  var freeGuard = app.locals.freeGuard = require('./free-guard').create(config);
  app.post('/up', abuseWatch, uploadLimiter, freeGuard.middleware, uploadAuthorization, traffic.upload, handle_upload);
  // Large files: the same chain as a session of segments (bounded memory in every client).
  require('./upload-session').install(app, express, {chain: [abuseWatch, uploadLimiter, freeGuard.middleware, uploadAuthorization, traffic.upload], handle: handle_upload, limit: function () { return config.maximum_file_size + 65536; }});
  app.post('/del', express.json({limit:'1kb'}), handle_delete);
  // Abuse is reported on the operator's own page (links.abuse; https://ivycyber.com/abuse for Ivy
  // Cyber's Locker), with the Locker's code. Locker itself keeps no reports.
  // Unknown routes and errors: short generic answers. Express's default error page
  // would otherwise show stack traces and server file paths.
  app.use(function (req, res) { res.status(404).type('text/plain').send('Not found'); });
  app.use(function (err, req, res, next) {
    var status = err && (err.status || err.statusCode);
    if (!(status >= 400 && status < 600)) status = 500;
    if (status >= 500) console.error('Locker request error (details withheld)');
    if (res.headersSent) return next(err);
    res.status(status).json({error: status === 400 ? 'Bad request' : status === 413 ? 'Request too large' : 'Something went wrong', code: 0});
  });
  return app
}

/* Convert an IP:port string to a split IP and port */
function get_addr_port(s) {
    var spl = s.split(":");
    if (spl.length === 1)
        return { host: spl[0], port: 80 };
    else if (spl[0] === '')
        return { port: parseInt(spl[1]) };
    else
        return { host: spl[0], port: parseInt(spl[1]) };
}

function serv(server, serverconfig, callback) {
  var ap = get_addr_port(serverconfig.listen);
  return server.listen(ap.port, ap.host, callback);
}

// The support address people see. With access on, the upload service (which serves this page's
// settings) has no access section, so the installer gives it a top-level copy.
function supportEmail(config) {
  var v = (config.access || {}).support_email || config.support_email || '';
  return typeof v === 'string' && v.length <= 254 && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(v) ? v : '';
}

// Onion addresses for the operator's other sites (for example where accounts are bought and where the
// guides live), sent only to visitors who came over this server's onion site: the browser then links
// there instead of the clearnet sites. server.conf "onion_links": {"https://example.com": "http://<v3>.onion"}.
// Only bare https origins and v3 onion origins; anything else is left out.
function onionLinks(config, req) {
  var onion = ((config.onion_service || {}).hostname || '').toLowerCase(), host = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '');
  if (!onion || host !== onion || !config.onion_links || typeof config.onion_links !== 'object') return undefined;
  var out = {};
  Object.keys(config.onion_links).forEach(function (k) {
    var v = String(config.onion_links[k] || '').replace(/\/$/, ''), key = String(k).replace(/\/$/, '');
    if (/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(key) && /^https?:\/\/[a-z2-7]{56}\.onion$/.test(v)) out[key.toLowerCase()] = v;
  });
  return Object.keys(out).length ? out : undefined;
}
// The operator's own pages for the footer (this server's privacy terms and abuse reports) and the help guides.
// Only https: addresses (and mailto: for abuse reports); anything else is left out.
function operatorLinks(config) {
  var links = config.links || {}, out = {};
  ['privacy', 'abuse', 'help', 'terms', 'security'].forEach(function (k) {
    var v = String(links[k] || '');
    if (/^https:\/\/[^\s"'<>`\\]+$/.test(v) || (k === 'abuse' && /^mailto:[^\s"'<>`\\@]+@[^\s"'<>`\\]+$/.test(v))) out[k] = v;
  });
  return out;
}
function init_defaults(config) {
  require('./mailing-list').check(config);
  // Service plans: validated here (a malformed plan stops the server), then shared by every module.
  require('./tiers').configure(config);
  config.path = config.path ? config.path : {};
  if (config.path && Object.prototype.hasOwnProperty.call(config.path, 'i'))
    throw new Error('path.i was renamed path.store; update server.conf');
  config.path.store = path.resolve(config.path.store || '../locker-store');
  config.path.client = path.resolve(config.path.client || '../client');
  config.path.reservations = path.resolve(config.path.reservations || path.join(path.dirname(config.path.store), 'locker-reservations'));
  // Keep incomplete uploads outside the publicly served ciphertext directory.
  // Both directories must share a filesystem for atomic hard-link publication.
  config.path.temp = path.resolve(config.path.temp || path.join(path.dirname(config.path.store), 'locker-temporary'));
  config.path.short_links = path.resolve(config.path.short_links || path.join(path.dirname(config.path.store), 'locker-short-links'));
  // Short links are on by default (the decryption secret stays in the link fragment; the server
  // keeps only an expiring lookup record). An explicit "short_links": {"enabled": false} is kept.
  if (config.short_links === undefined && typeof config.public_origin === 'string') {
    try { config.short_links = {enabled: true, domain: new URL(config.public_origin).hostname.toLowerCase()}; } catch (_) {}
  }
  for (var privateDir of [config.path.reservations, config.path.temp, config.path.short_links]) {
    if (privateDir === config.path.store || privateDir.startsWith(config.path.store + path.sep) ||
        privateDir === config.path.client || privateDir.startsWith(config.path.client + path.sep))
      throw new Error('Private directories must be outside public uploads and client assets');
  }
  if (config.path.temp === config.path.reservations ||
      config.path.temp.startsWith(config.path.reservations + path.sep) ||
      config.path.reservations.startsWith(config.path.temp + path.sep))
      throw new Error('Temporary and reservation directories must be distinct');
}

function init(config) {
  init_defaults(config)
  security.validateConfiguration(config);
  uploadLimit.validate(config);
  trafficGuard.settings(config);
  require('./abuse/report').settings(config);
  lifecycle.validate(config);
  require('./provisioning').validate(config);
  access.validate(config);
  shortLinks.validate(config);
  require('./market-data-route').validate(config);
  fs.mkdirSync(config.path.store, {recursive: true, mode: 0o700});
  fs.mkdirSync(config.path.reservations, {recursive: true, mode: 0o700});
  fs.mkdirSync(config.path.temp, {recursive: true, mode: 0o700});
  if (shortLinks.enabled(config)) fs.mkdirSync(config.path.short_links, {recursive: true, mode: 0o700});
  // A cross-device temporary path would make the atomic hard-link publication fail.
  if (fs.statSync(config.path.temp).dev !== fs.statSync(config.path.store).dev)
      throw new Error('Temporary and upload directories must use the same filesystem');
  storage.validateDirectories(config);
  // One serving process per storage folder: nothing below runs (no cleanup, no serving) unless this
  // process holds the storage (AUD-032). A second server on the same storage exits unchanged.
  require('./storage-lock').acquire(config, function (err) {
    if (err) { console.error(err.message); process.exitCode = 1; return; }
    import('./privacy-pass-lab/runtime.mjs').then(m=>m.configure(config)).then(runtime=>serve(config,runtime)).catch(()=>{console.error('Upload authorization startup failed (details withheld)'); process.exit(1);});
  });
}
function serve(config, privateUpload) {
  // Startup only, with the old writer stopped (guaranteed by the storage lock). Never remove live upload temps.
  storage.removeInterruptedUploads(config.path.temp);
  // Local administration (locker-admin) talks to this process over an owner-only Unix socket.
  var app = create_app(config, privateUpload);
  require('./admin-socket').listen(config, {freeGuard: app.locals.freeGuard});
  // Retention and size cleanup uses the same private settings as uploads and reads.
  // Prune only closed-namespace reservations. Single writer.
  // Each task runs on its own, credentials first, so one failure can't skip the others; a failed
  // task is retried at the next sweep (and expired access is refused and deleted on sight anyway).
  function sweep() {
    var tasks = [];
    if (require('./grants').enabled(config)) { var G = require('./grants'); tasks.push(function () { G.cleanupGrants(config); }, function () { G.cleanupInvites(config); }); }
    tasks.push(function () { lifecycle.removeExpired(config); }, function () { meta.eraseOrphans(config); }, function () { namespace.prune(config); }, function () { shortLinks.cleanup(config); });
    for (var t of tasks) { try { t(); } catch (err) { console.error('Locker cleanup step failed (details withheld); retrying at the next sweep'); } }
  }
  sweep();
  var cleanupTimer = setInterval(sweep, lifecycle.settings(config).cleanupIntervalSeconds*1000);
  cleanupTimer.unref();


  if (config.http.enabled) {
    serv(trafficGuard.applyServerTimeouts(http.createServer(app), config), config.http, function() {
      console.info('Started server at http://%s:%s', this.address().address, this.address().port);
    });
  }

  if (config.https.enabled) {
      var sec_creds = {
          key: fs.readFileSync(config.https.key),
          cert: fs.readFileSync(config.https.cert)
      };
      serv(trafficGuard.applyServerTimeouts(https.createServer(sec_creds, app), config), config.https, function() {
        console.info('Started server at https://%s:%s', this.address().address, this.address().port);
      });
  }
}

function main(configpath) {
  init(JSON.parse(fs.readFileSync(configpath)));
}

if (require.main === module) main('./server.conf')
module.exports = {create_app: create_app, init_defaults: init_defaults, operatorLinks: operatorLinks}
