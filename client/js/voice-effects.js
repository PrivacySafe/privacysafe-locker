/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Voice changer for voice memos and videos, entirely on this device, with standard Web Audio
 * nodes (no extra code to load, no network, lowest latency). Only the changed voice reaches the
 * recorder: the original is never stored or sent. A disguise makes casual recognition harder;
 * it is not a guarantee against expert analysis, and the person is told so.
 *
 * The pitch shifter uses the well-known pair of modulated delay lines (delay times sweep as
 * sawtooth ramps half a period apart, cross-faded with sin^2 windows that sum to one), the
 * technique also used by the MIT-licensed EchoShift and Web Audio "Jungle" examples; this is an
 * independent implementation.
 */
(function (global) {
  'use strict';
  // id, semitones (pitch presets), and whether it is meant for privacy or fun.
  var PRESETS = [
    {id: 'natural', label: 'vcNatural'},
    {id: 'lower', label: 'vcLower', semitones: -4, privacy: true},
    {id: 'higher', label: 'vcHigher', semitones: 4, privacy: true},
    {id: 'robot', label: 'vcRobot', privacy: true},
    {id: 'radio', label: 'vcRadio'},
    {id: 'chipmunk', label: 'vcChipmunk', semitones: 8},
    {id: 'giant', label: 'vcGiant', semitones: -8},
    {id: 'cave', label: 'vcCave'}
  ];

  function loopBuffer(ctx, seconds, fill) {
    var n = Math.max(2, Math.round(seconds * ctx.sampleRate)), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = fill(i / n);
    return b;
  }

  // Pitch by `ratio` (> 1 higher). Delay changing at rate -(ratio - 1) shifts pitch by `ratio`.
  function pitchShift(ctx, ratio) {
    var period = 0.08, depth = Math.min(0.06, Math.abs(ratio - 1) * period);
    var input = ctx.createGain(), output = ctx.createGain(), sources = [], nodes = [input, output];
    var up = ratio > 1;
    var ramp = loopBuffer(ctx, period, function (p) { return up ? 1 - p : p; });
    var fade = loopBuffer(ctx, period, function (p) { var s = Math.sin(Math.PI * p); return s * s; });
    var t0 = ctx.currentTime + 0.02;
    [0, 0.5].forEach(function (offset) {
      var delay = ctx.createDelay(0.2), amount = ctx.createGain(), mix = ctx.createGain();
      mix.gain.value = 0; amount.gain.value = depth;
      var r = ctx.createBufferSource(), f = ctx.createBufferSource();
      r.buffer = ramp; f.buffer = fade; r.loop = f.loop = true;
      r.connect(amount); amount.connect(delay.delayTime); f.connect(mix.gain);
      input.connect(delay); delay.connect(mix); mix.connect(output);
      r.start(t0 + offset * period); f.start(t0 + offset * period);
      sources.push(r, f); nodes.push(delay, amount, mix);
    });
    return {input: input, output: output, sources: sources, nodes: nodes};
  }

  function chain(ctx, id) {
    var p = PRESETS.filter(function (x) { return x.id === id; })[0] || PRESETS[0];
    var input = ctx.createGain(), output = ctx.createGain(), sources = [], nodes = [input, output];
    if (p.semitones) {
      var ps = pitchShift(ctx, Math.pow(2, p.semitones / 12));
      input.connect(ps.input); ps.output.connect(output); sources = ps.sources; nodes = nodes.concat(ps.nodes);
    } else if (id === 'robot') {
      // Ring modulation: the voice multiplied by a low tone. Strong disguise, still understandable.
      var ring = ctx.createGain(), osc = ctx.createOscillator(), lp = ctx.createBiquadFilter();
      ring.gain.value = 0; osc.type = 'sine'; osc.frequency.value = 55; lp.type = 'lowpass'; lp.frequency.value = 3800;
      osc.connect(ring.gain); input.connect(ring); ring.connect(lp); lp.connect(output); output.gain.value = 1.6;
      osc.start(); sources = [osc]; nodes.push(ring, lp);
    } else if (id === 'radio') {
      var hp = ctx.createBiquadFilter(), lp2 = ctx.createBiquadFilter(), shaper = ctx.createWaveShaper();
      hp.type = 'highpass'; hp.frequency.value = 450; lp2.type = 'lowpass'; lp2.frequency.value = 3200;
      var curve = new Float32Array(1024); for (var i = 0; i < curve.length; i++) { var x = i / 512 - 1; curve[i] = Math.tanh(3 * x); }
      shaper.curve = curve; output.gain.value = 0.8;
      input.connect(hp); hp.connect(lp2); lp2.connect(shaper); shaper.connect(output); nodes.push(hp, lp2, shaper);
    } else if (id === 'cave') {
      var delay = ctx.createDelay(1), feedback = ctx.createGain(), wet = ctx.createGain();
      delay.delayTime.value = 0.22; feedback.gain.value = 0.42; wet.gain.value = 0.55;
      input.connect(output); input.connect(delay); delay.connect(feedback); feedback.connect(delay); delay.connect(wet); wet.connect(output);
      nodes.push(delay, feedback, wet);
    } else {
      input.connect(output);
    }
    return {
      id: p.id, input: input, output: output,
      dispose: function () {
        sources.forEach(function (s) { try { s.stop(); } catch (_) {} });
        nodes.forEach(function (n) { try { n.disconnect(); } catch (_) {} });
      }
    };
  }

  // A live voice path: source -> chosen chain -> destination, switchable while recording.
  function create(ctx, source) {
    var dest = ctx.createMediaStreamDestination(), current = null;
    function use(id) {
      var next = chain(ctx, id);
      next.output.connect(dest); source.connect(next.input);
      if (current) { try { source.disconnect(current.input); } catch (_) {} current.dispose(); }
      current = next; return next.id;
    }
    use('natural');
    return {
      stream: dest.stream, use: use,
      current: function () { return current.id; },
      dispose: function () { if (current) { try { source.disconnect(current.input); } catch (_) {} current.dispose(); current = null; } }
    };
  }

  global.lockerVoice = {presets: PRESETS, create: create, chain: chain};
  if (typeof module !== 'undefined') module.exports = global.lockerVoice;
})(typeof window !== 'undefined' ? window : globalThis);
