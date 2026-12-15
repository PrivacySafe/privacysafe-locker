#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# AUD-027: the voice changer never records audio that differs from what the screen shows. With a fake
# microphone: a disguise chosen during a recording is still applied after "Record again" (the audio
# path matches the list), and if the voice changer can't start while a disguise is selected, nothing
# is recorded and the person is told (no fallback to the natural microphone).
#   BASE=... CHROMIUM=... python3 tests/browser/voice_disguise.py
import json, os
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
HOOK = """(() => { let v; Object.defineProperty(window, 'lockerVoice', {configurable: true, get() { return v; }, set(x) {
  const orig = x.create; x.create = function (c, s) { if (window.__failVoice) throw Error('test: voice changer fails'); const r = orig(c, s); window.__voice = r; return r; }; v = x; }}); })();"""
o = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE, args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
    p = b.new_context(viewport={'width': 390, 'height': 844}, permissions=['microphone']).new_page(); p.add_init_script(HOOK)
    p.goto(BASE); p.wait_for_function('window.lockerRecorder && window.lockerVoice'); p.wait_for_timeout(500)
    p.evaluate("window.lockerRecorder.record({kind: 'voice'}); null")   # don't wait: it resolves when the recorder closes
    p.wait_for_selector('.rec-voice-select', state='visible', timeout=15000); p.wait_for_timeout(800)
    p.select_option('.rec-voice-select', 'lower'); p.wait_for_timeout(300)
    o['change_applies_disguise'] = p.evaluate("window.__voice.current()") == 'lower'
    p.locator('button.rec-stop').click(); p.wait_for_timeout(1200)
    p.get_by_role('button', name='Record again').click(); p.wait_for_timeout(1500)
    o['record_again_keeps_disguise'] = p.evaluate("window.__voice.current()") == 'lower' and p.input_value('.rec-voice-select') == 'lower'
    p.locator('button.rec-stop').click(); p.wait_for_timeout(1200)
    p.evaluate("window.__failVoice = true")
    p.get_by_role('button', name='Record again').click(); p.wait_for_timeout(1500)
    txt = p.inner_text('.rec-card') if p.locator('.rec-card').count() else p.inner_text('body')
    o['fails_closed_with_message'] = 'Nothing was recorded' in txt
    o['nothing_recording'] = p.locator('button.rec-stop').is_hidden()
    b.close()
print(json.dumps(o, indent=1))
