# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Runs any browser suite in the light or dark theme, so every check the suite makes
# (accessibility, layout, privacy) covers both:
#   python3 tests/browser/in_theme.py light tests/browser/audit_a11y_privacy.py
# Locker is dark by default; for light this also saves the Light choice (as Settings
# does) in every page and context the suite opens, then runs the suite unchanged.
import runpy, sys
from playwright.sync_api._generated import Browser, BrowserType
scheme, script = sys.argv[1], sys.argv[2]
assert scheme in ('light', 'dark')
CHOOSE = "try { localStorage.setItem('locker-theme', 'light') } catch (e) {}"
def wrap(fn):
    def inner(self, *a, **k):
        k.setdefault('color_scheme', scheme)
        r = fn(self, *a, **k)
        if scheme == 'light': r.add_init_script(CHOOSE)
        return r
    return inner
Browser.new_context = wrap(Browser.new_context)
Browser.new_page = wrap(Browser.new_page)
BrowserType.launch_persistent_context = wrap(BrowserType.launch_persistent_context)
sys.argv = [script] + sys.argv[3:]
runpy.run_path(script, run_name='__main__')
