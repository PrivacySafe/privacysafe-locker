/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Ultrasonic guard. Near-ultrasonic tones (17.8 to 24.2 kHz) are inaudible to most
 * adults but microphones pick them up. They are used for cross-device tracking
 * beacons and can carry data as a side channel. While Locker's microphone is open,
 * every analyser frame is checked here; a tone that stands well above the rest of
 * that band for several frames in a row turns the microphone off.
 *
 *   frame(db, sampleRate, fftSize) -> {peakHz, peakDb, prominence, tone}
 *        db: Float32Array from AnalyserNode.getFloatFrequencyData (dBFS per bin)
 *   guard(opts) -> {push(db) -> null | {hz, db}, canHear}
 *        a tone must persist for opts.frames frames (default 4) before it counts
 *
 * Runs only in this browser. Nothing is recorded or sent while checking.
 */
(function (root) {
  'use strict';
  // The band checked, up to the highest frequency the microphone delivers (about 24 kHz
  // at the usual 48 kHz sample rate).
  var LOW = 17800, HIGH = 24200, EDGE = 150;
  var MIN_DB = -82;        // quieter than this is noise, whatever its shape
  var PROMINENCE = 18;     // dB above the band's median: a tone, not hiss

  function canHear(sampleRate) { return sampleRate / 2 >= LOW + 1500; }
  // The highest frequency this sample rate lets the guard check.
  function topHz(sampleRate) { return Math.min(HIGH, sampleRate / 2 - EDGE); }

  function frame(db, sampleRate, fftSize) {
    var binHz = sampleRate / fftSize, lo = Math.ceil(LOW / binHz), hi = Math.min(Math.floor(topHz(sampleRate) / binHz), db.length - 1);
    if (hi - lo < 8) return {peakHz: 0, peakDb: -Infinity, prominence: 0, tone: false};
    var band = [], peak = -Infinity, at = lo;
    for (var i = lo; i <= hi; i++) {
      var v = db[i]; if (!isFinite(v)) v = -160;
      band.push(v);
      if (v > peak) { peak = v; at = i; }
    }
    band.sort(function (a, b) { return a - b; });
    var median = band[band.length >> 1];
    // A tone is narrow: a few bins either side should already be well below the peak.
    var side = Math.max(db[at - 4] || -160, db[at + 4] || -160);
    var narrow = peak - side >= 6;
    var prominence = peak - median;
    return {peakHz: Math.round(at * binHz), peakDb: peak, prominence: prominence, tone: peak >= MIN_DB && prominence >= PROMINENCE && narrow};
  }

  function guard(opts) {
    opts = opts || {};
    var need = opts.frames || 4, run = 0, sr = opts.sampleRate || 48000, n = opts.fftSize || 8192;
    return {
      canHear: canHear(sr),
      push: function (db) {
        if (!canHear(sr)) return null;
        var f = frame(db, sr, n);
        run = f.tone ? run + 1 : 0;
        return run >= need ? {hz: f.peakHz, db: f.peakDb} : null;
      }
    };
  }

  var api = {frame: frame, guard: guard, canHear: canHear, topHz: topHz, LOW: LOW, HIGH: HIGH};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.lockerUltrasonic = api;
}(typeof self !== 'undefined' ? self : this));
