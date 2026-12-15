// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
'use strict';
// Segmented upload (D55): one Locker sent as a session of bounded requests, so no client
// (browser, extension or the future Android WebView) ever holds the whole encrypted file.
// The session runs the SAME chain as /up (rate limit, Privacy Pass admission or development
// direct authorization, allowance hold, concurrency slot, deadline, size and format checks,
// publication): its body is the concatenation of the segments, fed in order into the
// existing upload handler. Not resumable: the session capability is random, lives only in
// memory, is never stored or logged, and dies with the session. One token per Locker.
const crypto = require('crypto'), {PassThrough} = require('stream'), EventEmitter = require('events');
const SEGMENT_MAX = 8 * 1048576, IDLE_MS = 120000, MAX_SESSIONS = 64;
const key = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const ended = (res, status, code, error) => res.status(status).json({error: error || 'Upload session ended. Please start again.', code: code || 20});

// The response the upload chain sees. During "begin" it forwards to the real response;
// afterwards it captures the handler's answer for /up/finish. 'finish' and 'close' fire once,
// when the session ends, so holds, slots and the Privacy Pass gate last exactly as long.
function sessionResponse(real) {
  const ee = new EventEmitter(); let phase = 'begin', code = 200, over = false, outcome = null; const waiters = [];
  const end = () => { if (over) return; over = true; ee.emit('finish'); ee.emit('close'); };
  const deliver = (status, body) => { if (outcome) return; outcome = {code: status, body: body || {}}; waiters.splice(0).forEach((w) => w(outcome)); };
  const r = {
    get headersSent() { return phase === 'begin' ? real.headersSent : !!outcome; },
    on(e, f) { ee.on(e, f); return r; }, once(e, f) { ee.once(e, f); return r; },
    setHeader(k, v) { if (phase === 'begin') real.setHeader(k, v); return r; },
    type(t) { if (phase === 'begin') real.type(t); return r; },
    status(c) { code = c; return r; },
    json(b) { if (phase === 'begin') { real.status(code).json(b); end(); } else deliver(code, b); return r; },
    sendStatus(c) { if (phase === 'begin') { real.sendStatus(c); end(); } else deliver(c, {}); return r; },
    session() { phase = 'session'; }, end, outcome: () => outcome,
    result: () => outcome ? Promise.resolve(outcome) : new Promise((ok) => waiters.push(ok))
  };
  return r;
}

function install(app, express, {chain, handle, limit}) {
  const sessions = new Map();
  const noStore = (res) => res.setHeader('Cache-Control', 'no-store');
  function drop(k, s) { if (sessions.get(k) === s) sessions.delete(k); clearTimeout(s.idle); }
  function abort(k, s) {
    if (!sessions.has(k)) return; drop(k, s);
    s.body.emit('aborted'); s.body.destroy(); s.sres.end();   // the handler deletes its temporary file
  }
  function touch(k, s) { clearTimeout(s.idle); s.idle = setTimeout(() => abort(k, s), IDLE_MS); s.idle.unref(); }
  app.post('/up/begin', function (req, res, next) {
    noStore(res);
    const length = String(req.get('X-Locker-Upload-Length') || ''), type = String(req.get('X-Locker-Upload-Type') || '');
    if (!/^[0-9]{1,11}$/.test(length) || Number(length) < 1) return res.status(411).json({error: 'Upload size required', code: 5});
    // Refused before any allowance, token or slot is spent, exactly like one request to /up.
    if (limit && Number(length) > limit()) return res.status(413).json({error: 'File too large', code: 1});
    if (!/^multipart\/form-data; boundary=[A-Za-z0-9'()+_,.\/:=?-]{1,70}$/.test(type)) return res.status(400).json({error: 'Invalid upload', code: 5});
    if (sessions.size >= MAX_SESSIONS) return res.status(503).json({error: 'Please try again in a moment.', code: 15});
    const sres = sessionResponse(res);
    let i = 0;
    const run = (err) => {
      if (err) { sres.end(); return next(err); }
      const step = chain[i++];
      if (step) return step(req, sres, run);
      // Authorized and admitted: start the existing handler on the session's body.
      const body = new PassThrough({highWaterMark: SEGMENT_MAX});
      Object.assign(body, {headers: {'content-type': type, 'content-length': length}, app: req.app,
        lockerQuota: req.lockerQuota, lockerAnonymous: req.lockerAnonymous});
      const secret = crypto.randomBytes(32).toString('base64url'), k = key(secret);
      const s = {body, sres, expected: Number(length), received: 0, idle: null};
      sessions.set(k, s); touch(k, s); sres.session();
      handle(body, sres);
      // A failure inside the handler (size, format, deadline) ends the session at once.
      const early = sres.outcome();
      if (early && early.code >= 400) { drop(k, s); body.destroy(); sres.end(); return res.status(early.code).json(early.body); }
      sres.result().then((o) => { if (o.code >= 400) { drop(k, s); s.body.destroy(); sres.end(); } });
      res.status(200).json({session: secret, segment: SEGMENT_MAX});
    };
    run();
  });
  app.post('/up/segment', express.raw({type: 'application/octet-stream', limit: SEGMENT_MAX}), function (req, res) {
    noStore(res);
    const k = key(req.get('X-Locker-Upload-Session')), s = sessions.get(k);
    if (!s) return ended(res, 404);
    const done = s.sres.outcome(); if (done) return res.status(done.code).json(done.body);
    const offset = String(req.get('X-Locker-Upload-Offset') || ''), b = req.body;
    if (!/^[0-9]{1,11}$/.test(offset) || Number(offset) !== s.received) { abort(k, s); return ended(res, 409, 20, 'Upload segments out of order. Please start again.'); }
    if (!Buffer.isBuffer(b) || !b.length || s.received + b.length > s.expected) { abort(k, s); return res.status(413).json({error: 'File too large', code: 1}); }
    s.received += b.length; touch(k, s);
    const reply = () => { const o = s.sres.outcome(); return o && o.code >= 400 ? res.status(o.code).json(o.body) : res.sendStatus(204); };
    if (s.body.write(b)) reply(); else s.body.once('drain', reply);
  });
  app.post('/up/finish', function (req, res) {
    noStore(res);
    const k = key(req.get('X-Locker-Upload-Session')), s = sessions.get(k);
    if (!s) return ended(res, 404);
    if (s.received !== s.expected) { abort(k, s); return ended(res, 409, 20, 'Upload incomplete. Please start again.'); }
    clearTimeout(s.idle); s.body.end();
    s.sres.result().then((o) => { drop(k, s); res.status(o.code).json(o.body); s.sres.end(); });
  });
  app.post('/up/abort', function (req, res) {
    noStore(res);
    const k = key(req.get('X-Locker-Upload-Session')), s = sessions.get(k);
    if (s) abort(k, s);
    res.sendStatus(204);
  });
  return {size: () => sessions.size};
}
module.exports = {install, SEGMENT_MAX, IDLE_MS, MAX_SESSIONS};
