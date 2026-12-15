/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const U = require('./ultrasonic.js');
// A spectrum like AnalyserNode returns: noise floor plus optional tones (dBFS per bin).
function spectrum({sr = 48000, n = 8192, floor = -110, jitter = 4, tones = [], speech = false, seed = 1} = {}) {
  const bins = n / 2, db = new Float32Array(bins); let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < bins; i++) {
    const hz = i * sr / n;
    db[i] = floor + (rnd() - 0.5) * jitter * 2 + (speech && hz < 4000 ? 60 : speech && hz < 12000 ? 30 : 0);
  }
  for (const [hz, level] of tones) { const b = Math.round(hz * n / sr); db[b] = level; db[b - 1] = level - 8; db[b + 1] = level - 8; }
  return db;
}

test('a near-ultrasonic beacon tone is found, at its frequency', () => {
  for (const hz of [18200, 19000, 20500, 21500]) {
    const f = U.frame(spectrum({tones: [[hz, -60]]}), 48000, 8192);
    assert.ok(f.tone, hz); assert.ok(Math.abs(f.peakHz - hz) < 10, f.peakHz + ' vs ' + hz);
  }
  assert.ok(U.frame(spectrum({sr: 44100, tones: [[19500, -65]]}), 44100, 8192).tone, '44.1 kHz devices too');
});

test('ordinary sound is not flagged: silence, speech, loud audible tones, broadband hiss', () => {
  assert.ok(!U.frame(spectrum(), 48000, 8192).tone, 'silence');
  assert.ok(!U.frame(spectrum({speech: true}), 48000, 8192).tone, 'speech');
  assert.ok(!U.frame(spectrum({tones: [[1000, -10], [8000, -20], [15000, -30], [17500, -40]]}), 48000, 8192).tone, 'audible tones below 17.8 kHz');
  assert.ok(!U.frame(spectrum({floor: -70, jitter: 6}), 48000, 8192).tone, 'loud broadband noise');
  assert.ok(!U.frame(spectrum({tones: [[19000, -95]]}), 48000, 8192).tone, 'a tone too faint to matter');
});

test('the guard needs the tone to persist, and resets on a clean frame', () => {
  const g = U.guard({sampleRate: 48000, fftSize: 8192, frames: 4}), tone = spectrum({tones: [[19000, -60]]}), clean = spectrum();
  assert.strictEqual(g.push(tone), null); assert.strictEqual(g.push(tone), null); assert.strictEqual(g.push(clean), null);
  assert.strictEqual(g.push(tone), null); assert.strictEqual(g.push(tone), null); assert.strictEqual(g.push(tone), null);
  const hit = g.push(tone); assert.ok(hit && Math.abs(hit.hz - 19000) < 10);
});

test('microphones that cannot hear above 18 kHz are reported as unable to check', () => {
  assert.ok(!U.canHear(16000)); assert.ok(!U.canHear(32000)); assert.ok(U.canHear(44100)); assert.ok(U.canHear(48000));
  assert.strictEqual(U.guard({sampleRate: 16000}).canHear, false);
  assert.strictEqual(U.guard({sampleRate: 16000, fftSize: 2048}).push(new Float32Array(1024)), null);
});

test('the band is 17.8 to 24.2 kHz, up to what the sample rate delivers (about 24 kHz at 48 kHz)', () => {
  assert.strictEqual(U.LOW, 17800); assert.strictEqual(U.HIGH, 24200);
  assert.strictEqual(U.topHz(96000), 24200); assert.strictEqual(U.topHz(48000), 23850); assert.strictEqual(U.topHz(44100), 21900);
  const at = (sr, n, hz) => U.frame(spectrum({sr, n, tones: [[hz, -60]]}), sr, n);
  for (const hz of [17900, 21000, 24100]) { const f = at(96000, 16384, hz); assert.ok(f.tone && Math.abs(f.peakHz - hz) < 10, '96k ' + hz); }
  for (const hz of [17900, 23700]) assert.ok(at(48000, 8192, hz).tone, '48k ' + hz);
  assert.ok(!at(96000, 16384, 17600).tone, 'below the band');
  assert.ok(!at(96000, 16384, 25000).tone, 'above the band');
});
