# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""The About page (/about/) in a real browser against real Locker servers:
- from the app: About Locker opens the top, Plans & FAQ the plan comparison, Open Locker returns;
  with work in progress the page opens in a new tab and nothing from the app (fragment, referrer,
  storage) reaches it;
- direct links to #videos, #plans and #faq; the sticky navigation and the menu on phones;
- the plans, the announcement and Notify me as configured (PrivacySafe's official kind of free
  service, an independent one with nothing configured, a renamed plan with a longer retention);
- videos: native players, nothing preloaded, no autoplay, posters, captions, transcripts and
  downloads, range requests, playable over the onion host name;
- the share control shares only the canonical address; title, description, canonical and Open
  Graph data; robots.txt and the sitemap;
- PrivacySafe's team, ecosystem and footer, word for word, only where turned on;
- missing policy links are simply left out; nothing is requested from any other site;
- axe (WCAG 2.2 A and AA), keyboard focus, phone and desktop without sideways scrolling.
Uses ports ABOUT_PORT (8109) and the next two. Needs node, Chromium (CHROMIUM) and videos in
client/about/media (videos.json)."""
import http.client, json, os, re, shutil, subprocess, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
EXE = os.environ.get('CHROMIUM') or None; PORT0 = int(os.environ.get('ABOUT_PORT', '8109'))
SIGNUP = 'https://updates.example.test/locker-updates/'
ONION = 'a' * 56 + '.onion'
CANON_ORIGIN = 'https://locker.example.org'; CANON = CANON_ORIGIN + '/about/'
tmp = tempfile.mkdtemp(prefix='psl-about-'); procs = []; o = {'errors': []}
rec = json.loads(subprocess.check_output(['node', '-e', "process.stdout.write(JSON.stringify(require(process.argv[1]).recommended('test')))", os.path.join(ROOT, 'server', 'service-plans.js')]))
def server(port, extra):
    d = os.path.join(tmp, str(port)); run = os.path.join(d, 'run'); os.makedirs(run)
    paths = {k: os.path.join(d, k) for k in ('store', 'temp', 'res', 'short')}
    for p in paths.values(): os.makedirs(p)
    conf = {'delete_key': os.urandom(32).hex(), 'maximum_file_size': 27267528, 'maximum_plaintext_file_size': 26214400, 'deployment': 'test', 'display_file_size': {'value': 25, 'unit': 'MB', 'exact': True},
            'lifecycle': {'retention_seconds': 86400, 'max_retention_seconds': 864000},
            'path': {'store': paths['store'], 'client': os.path.join(ROOT, 'client'), 'temp': paths['temp'], 'reservations': paths['res'], 'short_links': paths['short']},
            'http': {'enabled': True, 'listen': '127.0.0.1:%d' % port}, 'https': {'enabled': False}, 'access': {'enabled': False},
            'public_origin': 'http://127.0.0.1:%d' % port, 'short_links': {'enabled': True, 'domain': '127.0.0.1'}}
    conf.update(extra); json.dump(conf, open(os.path.join(run, 'server.conf'), 'w'))
    procs.append(subprocess.Popen(['node', os.path.join(ROOT, 'server', 'server.js')], cwd=run, env=dict(os.environ, LOCKER_DEVELOPMENT='1'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
    base = 'http://127.0.0.1:%d/' % port
    for _ in range(100):
        try: urllib.request.urlopen(base + 'settings.json', timeout=1); break
        except Exception: time.sleep(0.2)
    return base
def get(port, path, headers=None):
    c = http.client.HTTPConnection('127.0.0.1', port, timeout=10); c.request('GET', path, headers=headers or {})
    r = c.getresponse(); b = r.read(); h = dict((k.lower(), v) for k, v in r.getheaders()); c.close(); return r.status, h, b
def ok(k, v, detail=None): o[k] = v if detail is None or v else [v, detail]
AXE = open(os.environ['AXE']).read() if os.environ.get('AXE') else None
def axe(p, name):
    if not AXE: return
    if not p.evaluate('!!window.axe'): p.evaluate(AXE)
    v = p.evaluate("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v => v.id + ': ' + v.nodes[0].target.join(' '))")
    ok('axe_' + name, not v, v)
videos = json.load(open(os.path.join(ROOT, 'client', 'about', 'media', 'videos.json')))['videos']
try:
    sp = json.loads(json.dumps(rec)); sp['paid_plans_announcement'] = True
    # The official kind of service: its public address is https (onion discovery needs one), served here over http.
    A = server(PORT0, {'public_origin': CANON_ORIGIN, 'service_plans': sp, 'mailing_list': {'enabled': True, 'url': SIGNUP}, 'about': {'enabled': True, 'privacysafe': True}, 'onion_service': {'hostname': ONION},
                       'links': {'privacy': 'https://ivycyber.com/privacy-policy/', 'terms': 'https://ivycyber.com/terms/', 'security': 'https://ivycyber.com/security-policy/', 'abuse': 'https://ivycyber.com/abuse'}})
    B = server(PORT0 + 1, {})
    cu = json.loads(json.dumps(rec)); cu['plans']['free'].update(name='Community', max_retention_seconds=10 * 86400)
    C = server(PORT0 + 2, {'service_plans': cu})
    # Plain HTTP facts first.
    st, h, body = get(PORT0, '/about/'); html = body.decode()
    ok('about_200', st == 200 and 'noindex' not in h.get('x-robots-tag', ''), [st, h.get('x-robots-tag')])
    ok('about_csp', "default-src 'none'" in h.get('content-security-policy', '') and 'unsafe-inline' not in h.get('content-security-policy', ''))
    ok('about_redirect', get(PORT0, '/about')[0] == 301)
    st, h, body = get(PORT0, '/about/', {'Host': ONION}); ok('about_onion_host', st == 200 and b'/about/about.css' in body)
    v0 = videos[0]
    st, h, body = get(PORT0, '/about/media/' + v0['file'], {'Range': 'bytes=0-99'})
    ok('video_range', st == 206 and len(body) == 100 and h.get('content-type', '').startswith('video/mp4'), [st, len(body)])
    ok('video_cache', 'max-age=604800' in get(PORT0, '/about/media/' + v0['poster'])[1].get('cache-control', ''))
    st, h, body = get(PORT0, '/about/media/' + v0['file'], {'Host': ONION, 'Range': 'bytes=0-9'}); ok('video_onion', st == 206)
    st, h, body = get(PORT0, '/robots.txt'); r = body.decode()
    ok('robots_about_only', 'User-agent: *\nAllow: /about/\nAllow: /sitemap.xml\nAllow: /llms.txt\nDisallow: /\n' in r and 'User-agent: GPTBot\n' in r and r.rstrip().endswith('Sitemap: ' + CANON_ORIGIN + '/sitemap.xml'))
    st, h, body = get(PORT0, '/llms.txt', {'User-Agent': 'GPTBot/1.2'}); ok('llms_for_agents', st == 200 and body.startswith(b'# PrivacySafe Locker') and b'Do not open' in body)
    st, h, body = get(PORT0, '/sitemap.xml'); ok('sitemap', st == 200 and body.count(b'<loc>') == 1 and b'/about/</loc>' in body)
    st, h, body = get(PORT0, '/about/', {'User-Agent': 'GPTBot/1.2'}); ok('ai_agents_refused', st == 403)
    st, h, body = get(PORT0, '/'); ok('app_stays_noindex', 'noindex' in h.get('x-robots-tag', ''))
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=EXE)
        external = []
        def ctx(**k):
            c = b.new_context(viewport=k.pop('viewport', {'width': 1440, 'height': 900}), **k)
            c.on('request', lambda r: external.append(r.url) if not r.url.startswith(('http://127.0.0.1', 'data:', 'blob:')) else None)
            c.add_init_script("try{sessionStorage.setItem('locker-updates-seen','1')}catch(e){}")
            return c
        def page(c):
            p = c.new_page(); p.on('pageerror', lambda e: o['errors'].append(str(e)[:160]))
            # (the app's market prices are not published on these test servers: their 404 is expected)
            p.on('response', lambda r: r.status >= 400 and 'market-prices.json' not in r.url and o['errors'].append('%d %s' % (r.status, r.url[:120])))
            return p
        # From the app (idle): same tab; Open Locker returns.
        c = ctx(permissions=['clipboard-read', 'clipboard-write']); p = page(c); p.goto(A); p.wait_for_selector('#usage-about')
        p.click('#usage-about'); p.wait_for_selector('#hero-title')
        ok('app_about_same_tab', p.url == A + 'about/', p.url)
        meta = p.evaluate("""() => ({title: document.title, desc: document.querySelector('meta[name=description]').content, canon: document.querySelector('link[rel=canonical]').href,
            og: document.querySelector('meta[property="og:title"]').content, ogurl: document.querySelector('meta[property="og:url"]').content, robots: document.querySelector('meta[name=robots]').content,
            ld: JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)})""")
        ok('meta_title', meta['title'] == 'PrivacySafe Locker | Private, Encrypted Sharing', meta['title'])
        ok('meta_desc', meta['desc'].startswith('Encrypt and share files, messages, recordings, contacts, and payment information with PrivacySafe Locker.'))
        ok('meta_canonical', meta['canon'] == CANON and meta['ogurl'] == CANON)
        ok('meta_structured', any(g.get('@type') == 'VideoObject' and g.get('contentUrl', '').endswith(v0['file']) for g in meta['ld']['@graph']))
        ok('hero', p.inner_text('#hero-title') == 'Share without worry.' and 'free to use' in p.inner_text('.hero').lower() and 'Encrypted on your device. Your decryption keys stay with you.' in p.inner_text('.hero'))
        vids = p.evaluate("() => [...document.querySelectorAll('video')].map(v => ({src: v.querySelector('source').getAttribute('src'), preload: v.preload, autoplay: v.autoplay, controls: v.controls, poster: v.getAttribute('poster'), track: !!v.querySelector('track[kind=captions]'), ready: v.readyState, w: v.width, h: v.height}))")
        ok('videos_three', len(vids) == 3 and all(v['preload'] == 'none' and not v['autoplay'] and v['controls'] and v['poster'] and v['track'] for v in vids), vids)
        ok('videos_not_loaded', all(v['ready'] == 0 for v in vids))
        ok('videos_aspect', [(v['w'] > v['h']) for v in vids] == [vv['width'] > vv['height'] for vv in videos])
        ok('videos_downloads', p.locator('a.video-download[download]').count() == 3)
        ok('videos_transcripts', p.locator('.transcripts details').count() == 3)
        ok('installer_secondary', p.locator('.video-secondary video').count() == 1 and 'Host your own Locker' in p.inner_text('.video-secondary'))
        # Play the first video for a moment: it plays from this server.
        p.locator('#videos video').first.scroll_into_view_if_needed()
        played = p.evaluate("async () => { const v = document.querySelector('#videos video'); v.muted = true; try { await v.play(); } catch (e) { return 'play: ' + e.message; } await new Promise(r => setTimeout(r, 1200)); const t = v.currentTime; v.pause(); return t; }")
        ok('video_plays', isinstance(played, (int, float)) and played > 0.3, played)
        # Plans, announcement, FAQ.
        t = p.inner_text('#paid-plans'); ok('announce', 'Paid plans coming soon.' in t and 'More uploads. Larger files. Longer retention.' in t)
        ok('notify_once', p.locator('#paid-plans a', has_text='Notify me').count() == 1 and p.locator('#paid-plans a').first.get_attribute('href') == SIGNUP)
        ok('plans_heads', p.locator('.plan-table thead .plan-col-name').all_inner_texts() == ['Free', 'Starter', 'Plus', 'Max', 'Pro'])
        ok('plans_free_action', p.locator('.action-row td').first.inner_text().strip() == 'Open Locker')
        ok('plans_feature_names', 'Included in Pro' in p.inner_text('.plan-table') and p.locator('.feature-row').count() == 9)
        ok('team', 'This team is in their own league.' in p.inner_text('#team').replace('\n', ' ') and "Sean O'Brien" in p.inner_text('#team') and 'Our Mission' in p.inner_text('#team'))
        ok('team_context', 'separate from Locker' in p.inner_text('.team-context'))
        ok('ecosystem', 'The PrivacySafe Ecosystem' in p.inner_text('#ecosystem') and '501(c)(3)' in p.inner_text('#ecosystem'))
        foot = p.inner_text('footer')
        ok('footer', all(s in foot for s in ('Subscribe to Our Newsletter', 'Bits On Tape', 'Read past issues', 'Join Telegram group', 'Donate', 'Security & Bug Bounty', 'Privacy Policy', 'Terms of Service', 'Source Code', 'Free/Libre and Open Source Software (FLOSS)')))
        hrefs = p.evaluate("() => [...document.querySelectorAll('footer a')].map(a => a.href)")
        ok('policy_links', 'https://ivycyber.com/privacy-policy/' in hrefs and 'https://ivycyber.com/terms/' in hrefs and 'https://ivycyber.com/security-policy/' in hrefs)
        ok('locker_repo', 'https://github.com/PrivacySafe/privacysafe-locker' in hrefs and not any('privacysafe-payments' in x for x in hrefs))
        ok('ext_links_safe', p.evaluate("() => [...document.querySelectorAll('a[target=_blank]')].every(a => /noopener/.test(a.rel) && /noreferrer/.test(a.rel))"))
        p.locator('.faq-item summary', has_text='Can I use Locker through Tor?').click()
        ok('faq_onion', ONION in p.inner_text('#faq'))
        ok('faq_groups', p.locator('.faq-group h3').all_inner_texts() == ['Getting started', 'Security and privacy', 'Sharing and expiration', 'Plans and limits', 'Local tools', 'Crypto & Payments', 'Self-hosting and support'])
        # Share: only the canonical address.
        p.evaluate("window.scrollTo(0, 0)"); p.click('.share-top .share-toggle'); p.click('.share-top [data-share=copy]'); p.wait_for_timeout(300)
        ok('share_canonical', p.evaluate("navigator.clipboard.readText()") == CANON)
        ok('share_links', all(CANON.replace(':', '%3A').replace('/', '%2F') in x for x in p.evaluate("() => [...document.querySelectorAll('.share-top a[data-share=x], .share-top a[data-share=telegram]')].map(a => a.href)")))
        axe(p, 'desktop')
        # Keyboard: the skip link first, then the navigation.
        p.goto(A + 'about/'); p.keyboard.press('Tab'); ok('skip_link_first', p.evaluate("document.activeElement.className") == 'skip-link')
        p.keyboard.press('Enter'); p.keyboard.press('Tab'); ok('focus_after_skip', p.evaluate("!!document.activeElement.closest('main')"))
        # Direct section links.
        for sec in ('videos', 'plans', 'faq'):
            p.goto(A + 'about/#' + sec); p.wait_for_timeout(1500)
            ok('direct_' + sec, p.evaluate("(id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.top < 200 && r.top > -50; }", sec))
        p.click('.top-try'); p.wait_for_selector('#hometiles'); ok('open_locker_returns', p.url == A)
        # From the app with work in progress: a new tab; nothing from the app goes with it.
        p.goto(A + '#'); p.wait_for_selector('#usage-plans'); p.click('#tilememo'); p.fill('#quickmemo', 'Keep this draft')
        with c.expect_page() as np: p.click('#usage-plans')
        q = np.value; q.wait_for_selector('#plans')
        ok('busy_new_tab', q.url == A + 'about/#plans' and p.input_value('#quickmemo') == 'Keep this draft', q.url)
        ok('nothing_from_app', q.evaluate("document.referrer") == '' and q.evaluate("Object.keys(sessionStorage).filter(k => k !== 'locker-updates-seen').length") == 0 and q.evaluate("window.opener") is None)
        q.close(); c.close()
        # Phone: the menu, cards, no sideways scrolling.
        c = ctx(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True); p = page(c); p.goto(A + 'about/'); p.wait_for_selector('#hero-title')
        ok('phone_no_hscroll', p.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
        p.click('.menu-toggle'); ok('phone_menu', p.is_visible('.menu-panel a[href="#plans"]') and p.is_visible('.menu-try a'))
        p.click('.menu-panel a[href="#plans"]'); p.wait_for_timeout(500); ok('phone_cards', p.is_visible('.plan-cards') and not p.is_visible('.plan-table-wrap'))
        axe(p, 'phone'); c.close()
        # B: an independent free server with nothing configured.
        c = ctx(); p = page(c); p.goto(B + 'about/'); p.wait_for_selector('#hero-title'); t = p.inner_text('body')
        ok('independent_no_privacysafe', p.locator('#team, #ecosystem, .footer-community, .top-social').count() == 0)
        ok('independent_no_announce', p.locator('#paid-plans').count() == 0 and 'Coming soon' not in t)
        ok('independent_missing_links', 'Privacy Policy' not in p.inner_text('footer') and 'Terms of Service' not in p.inner_text('footer') and 'This service has not published them.' in p.evaluate("document.getElementById('faq').textContent"))
        ok('independent_no_onion', 'This service has not enabled Tor access.' in p.evaluate("document.getElementById('faq').textContent"))
        c.close()
        # C: a renamed plan with a longer retention.
        c = ctx(); p = page(c); p.goto(C + 'about/#plans'); p.wait_for_selector('#plans')
        ok('custom_plan', p.locator('.plan-table thead .plan-col-name').all_inner_texts() == ['Community'] and '10 days' in p.inner_text('#plans'))
        c.close(); b.close()
    ok('no_external_requests', not external, external[:5])
finally:
    for pr in procs: pr.terminate()
    for pr in procs:
        try: pr.wait(timeout=10)
        except Exception: pr.kill()
    shutil.rmtree(tmp, ignore_errors=True)
bad = [k for k, v in o.items() if k != 'errors' and v is not True] + (['page errors'] if o['errors'] else [])
print(json.dumps(o, indent=1, ensure_ascii=False))
print('FAIL ' + ', '.join(bad) if bad else 'all About page checks passed')
raise SystemExit(1 if bad else 0)
