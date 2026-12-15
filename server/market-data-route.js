// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Serves the public market-price file written by the separate market-data service
// (tools/market-data) as /public-data/market-prices.json. The response is the same
// for every visitor and holds nothing about anyone. Nothing is logged, and nothing
// from the request (address, headers, cookies, query) is read or kept.
//
// Hardening (AUD-082 review):
// - One fixed file name (market-prices.json), opened without following a symbolic
//   link; a link, a non-regular file or one over 64 KiB is never read.
// - The file is checked against the public schema with the same reader the browser
//   uses (client/payments/src/prices.mjs). Only that validated snapshot is served,
//   re-serialized, so unknown fields or anything else in the file never reach a page.
// - The snapshot is kept in memory and refreshed when the file changes; its ETag is
//   derived from the served content alone, so it's the same for everyone.
// Disabled (404) unless market_data.file is set. The market-data service publishes
// only when its operator confirms they may publish the normalized feed
// (MD_PUBLISH_CONFIRMED; docs/CRYPTO_PAYMENTS.md, "Licensing").
'use strict';
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var MAX = 65536, NAME = 'market-prices.json', ROUTE = '/public-data/' + NAME;
var NOFOLLOW = fs.constants.O_NOFOLLOW || 0;

var reader = null;   // readPrices from the shared ESM module, loaded once
function loadReader() {
  if (!reader) reader = import(path.join(__dirname, '..', 'client', 'payments', 'src', 'prices.mjs')).then(function (m) { return m.readPrices; });
  return reader;
}

// Reads and validates the file. Resolves to {body, etag} or null.
function readSnapshot(file, readPrices) {
  return new Promise(function (done) {
    fs.open(file, fs.constants.O_RDONLY | NOFOLLOW, function (err, fd) {
      if (err) return done(null);
      fs.fstat(fd, function (err, st) {
        if (err || !st.isFile() || st.size > MAX || st.size < 2) { fs.close(fd, function () {}); return done(null); }
        var buf = Buffer.alloc(st.size);
        fs.read(fd, buf, 0, st.size, 0, function (err, n) {
          fs.close(fd, function () {});
          if (err || n !== st.size) return done(null);
          var checked = readPrices(buf.toString('utf8'));
          if (!checked || !Object.keys(checked.assets).length) return done(null);
          var body = Buffer.from(JSON.stringify(checked), 'utf8');
          done({body: body, etag: '"' + crypto.createHash('sha256').update(body).digest('hex').slice(0, 32) + '"', stamp: st.ino + ':' + st.size + ':' + st.mtimeMs});
        });
      });
    });
  });
}

function install(app, config) {
  var file = config.market_data && config.market_data.file;
  var current = null, pending = null;
  // Re-read only when the file changes (checked with lstat, which never follows a link).
  function snapshot() {
    if (pending) return pending;
    pending = new Promise(function (done) {
      fs.lstat(file, function (err, st) {
        if (err && err.code === 'ENOENT') { current = null; return done('missing'); }
        if (err || !st.isFile()) { current = null; return done(null); }
        var stamp = st.ino + ':' + st.size + ':' + st.mtimeMs;
        if (current && current.stamp === stamp) return done(current);
        loadReader().then(function (readPrices) { return readSnapshot(file, readPrices); }).then(function (s) { current = s; done(s); }, function () { current = null; done(null); });
      });
    }).then(function (s) { pending = null; return s; });
    return pending;
  }
  app.get(ROUTE, function (req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (!file) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
    snapshot().then(function (s) {
      // No file yet (market data off): 404, so pages stop asking until reloaded.
      if (s === 'missing') { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
      if (!s) { res.setHeader('Cache-Control', 'no-store'); return res.status(503).end(); }
      res.setHeader('ETag', s.etag);
      res.setHeader('Cache-Control', 'public, max-age=30');
      if (req.headers['if-none-match'] === s.etag) return res.status(304).end();
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(s.body);
    });
  });
}

// market_data: {file: "<dir>/market-prices.json"} (optional). The file must have that
// exact name, sit outside Locker storage, and its folder must not be a symbolic link.
function validate(config) {
  var m = config.market_data; if (m === undefined) return;
  if (!m || typeof m !== 'object' || Object.keys(m).some(function (k) { return k !== 'file'; }) || typeof m.file !== 'string' || !m.file)
    throw new Error('market_data must be {"file": "<path to market-prices.json>"}');
  m.file = path.resolve(m.file);
  if (path.basename(m.file) !== NAME) throw new Error('market_data.file must be named ' + NAME);
  var p = config.path || {};
  [p.store, p.temp, p.reservations, p.short_links, p.reports].filter(Boolean).forEach(function (d) {
    d = path.resolve(d);
    if (m.file === d || m.file.startsWith(d + path.sep)) throw new Error('market_data.file must be outside Locker storage');
  });
  try { if (fs.lstatSync(path.dirname(m.file)).isSymbolicLink()) throw new Error('market_data.file must not be in a symbolically linked folder'); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
}
module.exports = {install: install, validate: validate, MAX: MAX, ROUTE: ROUTE};
