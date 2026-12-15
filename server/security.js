/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

'use strict';

// 128-bit opaque locator, prefixed with the authenticated n1 namespace.
// Requiring the complete alphabet excludes extensions, traversal and slashes.
var IDENT_PATTERN = require('./identifier-namespace').IDENT;

function validIdent(ident) {
    return typeof ident === 'string' && IDENT_PATTERN.test(ident);
}

function setDownloadHeaders(res) {
    // Always treat an upload as opaque ciphertext, regardless of its name
    // or contents. Both direct navigation and browser downloads are safe.
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    // Never cached: view limits count downloads, and expired Lockers must disappear.
    res.setHeader('Cache-Control', 'no-store');
}

// The app page's policy. Nothing on the page is inline (no style attributes, inline
// scripts or event handlers), so neither 'unsafe-inline' nor 'unsafe-eval' is needed.
// blob: carries decrypted previews (images, video, audio, PDFs in the browser's PDF
// viewer) that never leave the browser.
function appPolicy(config) {
    return "default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; " +
        "img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; " +
        "connect-src 'self'; frame-src 'self' blob:; " +
        "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
}

// Headers for everything the Node server serves except /store/ (which has its own,
// stricter set above). nginx and Apache send the same set; duplicates are harmless.
// Browser features: the camera and microphone only for Locker's own capture tools,
// clipboard and share sheet only on a tap; everything else (sensors, USB, Bluetooth,
// screen capture, passkeys, ad and tracking APIs) is off. Same list in deploy/webservers.
var PERMISSIONS = 'camera=(self), microphone=(self), clipboard-read=(self), clipboard-write=(self), web-share=(self), fullscreen=(self), autoplay=(self), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=(), midi=(), accelerometer=(), gyroscope=(), magnetometer=(), ambient-light-sensor=(), display-capture=(), screen-wake-lock=(), xr-spatial-tracking=(), idle-detection=(), local-fonts=(), encrypted-media=(), publickey-credentials-create=(), publickey-credentials-get=(), otp-credentials=(), window-management=(), browsing-topics=(), attribution-reporting=(), join-ad-interest-group=(), run-ad-auction=(), private-state-token-issuance=(), private-state-token-redemption=(), interest-cohort=(), language-model=(), summarizer=(), writer=(), rewriter=(), proofreader=(), translator=(), language-detector=()';

function setAppHeaders(config) {
    var policy = appPolicy(config);
    return function (req, res, next) {
        res.setHeader('Content-Security-Policy', policy);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Referrer-Policy', 'no-referrer');
        res.setHeader('X-Frame-Options', 'DENY');
        res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
        res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
        res.setHeader('Permissions-Policy', PERMISSIONS);
        res.setHeader('X-DNS-Prefetch-Control', 'off');
        res.setHeader('Origin-Agent-Cluster', '?1');
        if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        next();
    };
}

function validDeleteKey(key) {
    return typeof key === 'string' && /^[0-9a-f]{64}$/.test(key);
}
// Refuse cross-site state-changing requests and cross-site downloads (which can use up a view).
// This is cross-site request protection, not authentication: uploads still need their access
// token and the provisioning API its own credentials. Browsers say where a request comes from:
// Sec-Fetch-Site, or Origin on older browsers. Only Locker's own pages (same origin) and
// direct actions ("none") may change anything. Requests with neither header are not browser
// cross-site requests (for example, the shop's server calling the provisioning API) and are
// left to their own authentication. This replaces the public upload "API key" inherited from
// earlier code, which every visitor could read and so protected nothing.
function crossSiteGuard(config) {
    var own = new Set();
    try { if (config.public_origin) own.add(new URL(config.public_origin).origin); } catch (e) {}
    var onion = (config.onion_service || {}).hostname;
    if (onion) { own.add('http://' + onion); own.add('https://' + onion); }
    return function (req, res, next) {
        var m = req.method;
        // Reading changes nothing, except a download: fetching /store/<id> can use up a view,
        // so a cross-site page must not be able to trigger it either.
        var reading = m === 'GET' || m === 'HEAD' || m === 'OPTIONS';
        if (reading && !isDownloadPath(req.path)) return next();
        var site = req.get('Sec-Fetch-Site'), origin = req.get('Origin');
        if (site) {
            if (site === 'same-origin' || site === 'none') return next();
            return res.status(403).type('text/plain').send('Cross-site request refused');
        }
        if (origin === undefined) return next();
        if (own.has(origin) || origin === req.protocol + '://' + req.get('host')) return next();
        return res.status(403).type('text/plain').send('Cross-site request refused');
    };
}
function validateConfiguration(config) {
    if (!config) throw new Error('Missing configuration');
    if (typeof config.delete_key !== 'string' || !/^[0-9a-fA-F]{64,}$/.test(config.delete_key))
        throw new Error('delete_key must contain at least 32 bytes of random hex; generate with openssl rand -hex 32');
    if (!Number.isSafeInteger(config.maximum_file_size) || config.maximum_file_size <= 0)
        throw new Error('Invalid maximum_file_size');
    if (config.maximum_plaintext_file_size !== undefined && (!Number.isSafeInteger(config.maximum_plaintext_file_size) || config.maximum_plaintext_file_size < 1 || config.maximum_plaintext_file_size >= config.maximum_file_size))
        throw new Error('Invalid maximum_plaintext_file_size');
    if (config.display_file_size !== undefined) {
        const d = config.display_file_size;
        let expected;
        try { expected = require('./size-policy').limits(d && d.value, d && d.unit, d && d.exact); }
        catch (_) { throw new Error('Invalid display_file_size or encrypted overhead allowance'); }
        if (config.maximum_plaintext_file_size !== expected.maxPlain ||
            config.maximum_file_size !== expected.maxCipher)
            throw new Error('Invalid display_file_size or encrypted overhead allowance');
    }
    if (config.display_file_size_mb !== undefined) throw new Error('display_file_size_mb is not supported; use display_file_size');
    // TEST is open to everyone: it must not carry access or anonymous-authorization settings.
    // A configuration without the field is an older install and keeps its behavior unchanged.
    if (config.deployment !== undefined) {
        if (config.deployment !== 'test' && config.deployment !== 'production') throw new Error('deployment must be "test" or "production"');
        if (config.deployment === 'test' && ((config.access && config.access.enabled) || config.upload_authorization === 'private-token'))
            throw new Error('deployment "test" is open to everyone: turn access off, or set deployment to "production"');
        if (config.deployment === 'production' && config.upload_authorization !== 'private-token' && !(config.access && config.access.enabled))
            throw new Error('deployment "production" requires access (invitations) and anonymous upload authorization; use deployment "test" for an open service');
    }
}
// A download path in any spelling the router or a proxy might accept (case, repeated slashes).
function isDownloadPath(p) { return /^\/+store\//i.test(String(p || '')); }
// The download route's own check (not only middleware): refuse a request a browser marks as
// cross-site, embedded (no-cors: img, script, link), a navigation, or a prefetch, so none of
// them can use up a view. Locker's page and extension download with fetch or XHR (mode cors).
// Requests without browser signals (scripts) are not browser cross-site requests.
function downloadRefusal(req) {
  var site = req.get('Sec-Fetch-Site'), mode = req.get('Sec-Fetch-Mode');
  var purpose = String(req.get('Sec-Purpose') || req.get('Purpose') || req.get('X-Moz') || '').toLowerCase();
  if (site && site !== 'same-origin' && site !== 'none') return 'cross-site';
  if (mode && mode !== 'cors' && mode !== 'same-origin') return 'mode';
  if (purpose.indexOf('prefetch') >= 0 || purpose.indexOf('prerender') >= 0) return 'prefetch';
  return null;
}
module.exports = {isDownloadPath: isDownloadPath, downloadRefusal: downloadRefusal, 
    crossSiteGuard: crossSiteGuard,validIdent: validIdent, validDeleteKey: validDeleteKey, setDownloadHeaders: setDownloadHeaders,
    validateConfiguration: validateConfiguration, appPolicy: appPolicy, setAppHeaders: setAppHeaders};
