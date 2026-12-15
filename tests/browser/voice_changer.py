# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Voice changer: eight voices in the recorder (Natural first), switchable while recording; the
# recording really is changed (Chromium's fake microphone plays a steady tone: "Higher" must
# raise its dominant frequency by about 2^(4/12) = 1.26); the choice is not stored; the level
# meter and ultrasonic guard still run on the raw microphone.
# Run: BASE=http://127.0.0.1:8090/ CHROMIUM=/path/to/chrome python3 tests/browser/voice_changer.py
import json, os
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
o = {'errors': []}
DOMINANT = """async () => {
  const blob = window.__lastRecording; if (!blob) return null;
  const ctx = new OfflineAudioContext(1, 48000, 48000);
  const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
  const d = buf.getChannelData(0), sr = buf.sampleRate, n = 4096;
  // The fake microphone beeps with silence between: analyse only the loudest windows.
  const wins = [];
  for (let s = 0; s + n < d.length; s += n) { let e = 0; for (let i = 0; i < n; i++) e += d[s + i] * d[s + i]; wins.push([e, s]); }
  wins.sort((a, b) => b[0] - a[0]);
  const sum = new Map();
  for (const [, start] of wins.slice(0, 4)) for (let f = 150; f < 4000; f += 4) {
    const w = 2 * Math.PI * f / sr, c = 2 * Math.cos(w); let s1 = 0, s2 = 0;
    for (let i = 0; i < n; i++) { const s0 = d[start + i] + c * s1 - s2; s2 = s1; s1 = s0; }
    sum.set(f, (sum.get(f) || 0) + s1 * s1 + s2 * s2 - c * s1 * s2);
  }
  let bestF = 0, best = -1; for (const [f, v] of sum) if (v > best) { best = v; bestF = f; }
  return bestF;
}"""
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE, args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, permissions=['microphone', 'camera'])
    # Keep the recorded blob for analysis (test only): wrap URL.createObjectURL.
    ctx.add_init_script("(()=>{const o=URL.createObjectURL;URL.createObjectURL=function(x){if(x instanceof Blob&&/^audio\\//.test(x.type))window.__lastRecording=x;return o.call(URL,x)}})()")
    p = ctx.new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
    freqs = {}
    for voice in ('natural', 'higher'):
        p.goto(BASE); p.wait_for_selector('#hometiles'); p.click('#hometoolsbtn'); p.wait_for_selector('#takevoice:visible'); p.click('#takevoice')
        p.wait_for_selector('.rec-voices:not([hidden])', timeout=10000)
        if voice == 'natural':
            o['voices'] = p.evaluate("[...document.querySelectorAll('.rec-voices option')].map(i=>i.value)")
            o['eight_voices_natural_first'] = len(o['voices']) == 8 and o['voices'][0] == 'natural' and p.input_value('.rec-voices select') == 'natural'
            o['grouped_disguise_and_fun'] = p.evaluate("[...document.querySelectorAll('.rec-voices optgroup')].map(g => g.children.length)") == [4, 4]
            o['labelled_for_screen_readers'] = p.evaluate("(() => { const s = document.querySelector('.rec-voices select'); return !!(s.labels && s.labels.length && s.labels[0].textContent.trim()); })()")
            o['note_shown'] = len(p.inner_text('.rec-voice-note')) > 40
            o['meter_and_guard_present'] = p.locator('.rec-guard').count() == 1
        else:
            p.select_option('.rec-voices select', 'robot'); p.wait_for_timeout(300)        # switch while recording
            p.select_option('.rec-voices select', 'higher')
            o['switch_while_recording'] = p.locator('.rec-stop:visible').count() == 1
        p.wait_for_timeout(2500); p.click('.rec-stop'); p.wait_for_selector('.rec-preview:not([hidden])', timeout=10000); p.wait_for_timeout(500)
        freqs[voice] = p.evaluate(DOMINANT)
    o['dominant_hz'] = freqs
    ratio = (freqs['higher'] or 0) / (freqs['natural'] or 1)
    o['higher_raises_pitch_about_1_26'] = 1.18 < ratio < 1.34
    o['choice_not_stored'] = not any('voice' in k.lower() for k in p.evaluate("Object.keys(localStorage).concat(Object.keys(sessionStorage))"))
    b.close()
print(json.dumps(o, indent=1))
