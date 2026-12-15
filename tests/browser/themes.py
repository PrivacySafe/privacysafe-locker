# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Light and dark themes: by default the theme follows the device (and its changes); Settings ->
# Appearance switches and is remembered; the right logo shows; the theme is set before
# the page is drawn; and the only thing stored is the preference itself.
import json, os
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/'); EXE = os.environ.get('CHROMIUM') or None
o = {'errors': []}
def state(p):
    return p.evaluate("""() => ({theme: document.documentElement.dataset.theme,
      darkLogo: getComputedStyle(document.querySelector('.brand-logo-dark')).display !== 'none',
      lightLogo: getComputedStyle(document.querySelector('.brand-logo-light')).display !== 'none',
      themeColor: document.querySelector('meta[name="theme-color"]').content,
      bg: getComputedStyle(document.body).backgroundColor})""")
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    c = b.new_context(viewport={'width': 390, 'height': 844}, color_scheme='light'); p = c.new_page()
    p.on('pageerror', lambda e: o['errors'].append(str(e)[:120]))
    # The theme is applied before first paint: check it as soon as the head has run.
    p.add_init_script("document.addEventListener('readystatechange',()=>{ if(document.readyState==='interactive') window.__themeAtInteractive = document.documentElement.dataset.theme; });")
    p.goto(BASE); p.wait_for_selector('#hometiles')
    # By default the theme follows the device: light here, before the page is drawn, nothing stored.
    s = state(p); o['follows_light_device_by_default'] = s['theme'] == 'light' and s['lightLogo'] and not s['darkLogo'] and s['themeColor'] == '#FAF9F5'
    o['set_before_page_is_drawn'] = p.evaluate('window.__themeAtInteractive') == 'light'
    o['nothing_stored_by_default'] = p.evaluate("localStorage.getItem('locker-theme')") is None
    p.emulate_media(color_scheme='dark'); p.wait_for_timeout(200)
    o['default_follows_device_change'] = state(p)['theme'] == 'dark'
    p.emulate_media(color_scheme='light'); p.wait_for_timeout(200)
    p.click('#locker-settings-open'); p.wait_for_timeout(200)
    o['settings_shows_automatic'] = p.is_checked('input[name="locker-theme"][value="auto"]')
    # Choosing Dark keeps it, even on a light device, and is remembered.
    p.check('input[name="locker-theme"][value="dark"]'); p.wait_for_timeout(150)
    o['choosing_dark_works'] = state(p)['theme'] == 'dark' and state(p)['themeColor'] == '#1A1916'
    p.keyboard.press('Escape'); p.reload(); p.wait_for_selector('#hometiles')
    o['choice_remembered_after_reload'] = state(p)['theme'] == 'dark'
    o['only_the_preference_is_stored'] = p.evaluate("Object.keys(localStorage).filter(k=>/theme/i.test(k))") == ['locker-theme'] and p.evaluate("localStorage.getItem('locker-theme')") == 'dark'
    # Light can be chosen on a dark device too.
    p.emulate_media(color_scheme='dark'); p.click('#locker-settings-open'); p.check('input[name="locker-theme"][value="light"]'); p.wait_for_timeout(150)
    o['choosing_light_on_dark_device'] = state(p)['theme'] == 'light' and state(p)['themeColor'] == '#FAF9F5'
    # Automatic returns to the default: follows the device again, nothing stored.
    p.check('input[name="locker-theme"][value="auto"]'); p.wait_for_timeout(150)
    o['automatic_stores_nothing_and_follows'] = state(p)['theme'] == 'dark' and p.evaluate("localStorage.getItem('locker-theme')") is None
    b.close()
print(json.dumps(o, indent=1))
