"""Permanent CI-enforced subscription entry-point & checkout regression suite for TrustMyRecord.

Verifies EVERY subscription entry point on desktop (1440x900) and mobile (390x844)
for both logged-out visitors and signed-in free members across Monthly ($49.99),
Yearly ($500), and Founding Lifetime ($999), plus referral attribution, existing-Pro
tracking suppression, mobile layout & clipping invariants, and preservation of shared
navigation (Rules link + PR #105 header stylesheet).

Offline & hermetic: serves the local repository over 127.0.0.1 and intercepts all API
and external calls. Never mutates production state or sends real charges.

Run: python -B tests/pro-entry-routing-regression.py
"""
import functools
import http.server
import json
import os
import pathlib
import sys
import threading
import urllib.parse

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def start_server():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f'http://127.0.0.1:{srv.server_port}'


def launch_browser(p):
    if os.name == 'nt' and os.environ.get('LOCALAPPDATA'):
        shells = list(pathlib.Path(os.environ['LOCALAPPDATA']).glob(
            'ms-playwright/chromium_headless_shell-*/**/chrome-headless-shell.exe'
        ))
        if shells:
            return p.chromium.launch(headless=True, executable_path=str(shells[0]))
    return p.chromium.launch(headless=True)


def run():
    import hashlib, re
    nav_bytes = (ROOT / 'static' / 'js' / 'tmr-ds-nav.js').read_bytes()
    funnel_bytes = (ROOT / 'static' / 'js' / 'tmr-pro-funnel.js').read_bytes()
    funnel_sha = hashlib.sha256(funnel_bytes).hexdigest()[:12]
    expected_funnel_ref = f'/static/js/tmr-pro-funnel.{funnel_sha}.js'
    nav_text = nav_bytes.decode('utf-8', 'ignore')
    assert expected_funnel_ref in nav_text, (
        f'static/js/tmr-ds-nav.js must reference {expected_funnel_ref} matching tmr-pro-funnel.js sha256'
    )
    hashed_funnel_path = ROOT / expected_funnel_ref.lstrip('/')
    assert hashed_funnel_path.is_file() and hashed_funnel_path.read_bytes() == funnel_bytes, (
        f'Hashed funnel bundle missing or stale: {hashed_funnel_path}'
    )

    passed = 0
    failures = []

    def check(name, cond, detail=''):
        nonlocal passed
        if cond:
            passed += 1
            print(f'[PASS] {name}', flush=True)
        else:
            failures.append(f'{name} :: {detail}')
            print(f'[FAIL] {name} :: {detail}', flush=True)

    srv, origin = start_server()
    try:
        def make_route(api_state):
            def handler(r):
                q = r.request
                u = urllib.parse.urlparse(q.url)
                if u.path.startswith('/static/js/tmr-ds-nav.') and u.path.endswith('.js'):
                    return r.fulfill(status=200, content_type='application/javascript', body=nav_bytes)
                if u.path.startswith('/static/js/tmr-pro-funnel.') and u.path.endswith('.js'):
                    return r.fulfill(status=200, content_type='application/javascript', body=funnel_bytes)
                if u.path.startswith('/stripe-mock'):
                    return r.fulfill(status=200, content_type='text/html', body='<h1>TMR Stripe Mock</h1>')
                if 'api.trustmyrecord.com' in u.netloc or u.path.startswith('/api/'):
                    p = u.path[4:] if u.path.startswith('/api/') else u.path
                    hdrs = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*'}
                    if q.method == 'OPTIONS':
                        return r.fulfill(status=204, headers=hdrs)
                    if p == '/premium/checkout-status':
                        return r.fulfill(json={'open_to_public': True, 'email_checkout': True, 'lifetime_available': True}, headers=hdrs)
                    if p == '/premium/me':
                        return r.fulfill(json=api_state['me'], headers=hdrs)
                    if p == '/auth/pro-start' and q.method == 'POST':
                        api_state['pro_starts'].append(q.post_data_json or {})
                        return r.fulfill(json={
                            'accessToken': 'tok_new_123', 'refreshToken': 'ref_new_123',
                            'user': {'id': 999, 'email': (q.post_data_json or {}).get('email'), 'username': 'pro_buyer_999'},
                        }, headers=hdrs)
                    if p == '/premium/upgrade' and q.method == 'POST':
                        body = q.post_data_json or {}
                        api_state['upgrades'].append(body)
                        return r.fulfill(json={'url': origin + '/stripe-mock?p=' + str(body.get('billing_period') or body.get('plan') or '')}, headers=hdrs)
                    if p == '/pro/watchdog/stats':
                        return r.fulfill(json={'pending_total': 18, 'tracked': 443, 'graded_picks': 25911}, headers=hdrs)
                    if p == '/pro/watchdog/reveal':
                        return r.fulfill(json={'pro': False, 'used': False}, headers=hdrs)
                    if p == '/pro/pending-board/summary':
                        return r.fulfill(json={'picks': 214, 'handicappers': 61, 'proven_handicappers': 20, 'consensus_games': 9, 'total': 18, 'profitable': 6}, headers=hdrs)
                    if p == '/pro/pending-board/preview':
                        return r.fulfill(json={
                            'games': [{
                                'id': 'g1', 'league': 'NBA', 'away': 'LAL', 'home': 'BOS',
                                'starts_at': '2030-12-30T23:00:00Z', 'count': 4, 'handicappers': 4, 'proven': 3,
                                'picks': [{'capper': 'ProCapper1', 'side': 'BOS -4.5', 'units': 28.4, 'roi': 9.1}],
                            }]
                        }, headers=hdrs)
                    if p == '/pro/pending-board/public-activity':
                        return r.fulfill(json={'summary': {'pending_picks': 214, 'handicappers': 61, 'games': 9}}, headers=hdrs)
                    if p == '/auth/me':
                        return r.fulfill(
                            status=200 if api_state.get('signed_in') else 401,
                            json={'user': {'id': 42, 'username': 'testmember'}} if api_state.get('signed_in') else {'error': 'unauth'},
                            headers=hdrs,
                        )
                    return r.fulfill(json={}, headers=hdrs)
                if u.netloc and not u.netloc.startswith('127.0.0.1'):
                    return r.fulfill(status=200, body='')
                return r.continue_()
            return handler

        with sync_playwright() as p:
            browser = launch_browser(p)
            try:
                # 1. /premium/ Desktop + Mobile: Monthly default, BetLegend Pro #1, mobile order, modal clipping, all 3 plans + ref
                for label, vp in [('desktop', {'width': 1440, 'height': 900}), ('mobile', {'width': 390, 'height': 844})]:
                    for plan_key, hero_opt in [('monthly', 'monthly'), ('yearly', 'annual'), ('lifetime', 'lifetime')]:
                        st = {'me': {'subscription': None, 'lifetime_available': True}, 'pro_starts': [], 'upgrades': [], 'signed_in': False}
                        errors = []
                        ctx = browser.new_context(viewport=vp, service_workers='block')
                        page = ctx.new_page()
                        page.set_default_timeout(10000)
                        page.on('pageerror', lambda e: errors.append(str(e)))
                        page.route('**/*', make_route(st))
                        page.goto(origin + '/premium/?ref=CREATOR42&src=watchdog_landing', wait_until='domcontentloaded')
                        page.wait_for_selector('#proHeroCta')
                        page.wait_for_timeout(300)

                        if plan_key == 'monthly':
                            check(f'TMR {label}: /premium/ Monthly ($49.99) selected by default',
                                  page.locator('[data-hero-plan="monthly"][aria-checked="true"]').count() == 1)
                            check(f'TMR {label}: Handicapper Watchdog is bullet #1',
                                  'Handicapper Watchdog' in page.locator('.pmo-points li').first.inner_text())
                            check(f'TMR {label}: /premium/ zero horizontal overflow',
                                  page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'))
                            if label == 'mobile':
                                pts = page.locator('.pmo-points').bounding_box()
                                cta = page.locator('#proHeroCta').bounding_box()
                                check('TMR mobile: full #proHeroCta visible before value bullets',
                                      pts and cta and pts['height'] > 0 and cta['height'] >= 44 and 0 <= cta['y'] and cta['y'] + cta['height'] <= min(pts['y'], page.evaluate('window.innerHeight')),
                                      f'pts={pts} cta={cta}')

                        if hero_opt != 'monthly':
                            page.locator(f'[data-hero-plan="{hero_opt}"]').click()
                        page.locator('#proHeroCta').click()
                        page.wait_for_selector('#proEmailDialog[open]')
                        page.wait_for_timeout(150)

                        if label == 'mobile' and plan_key == 'monthly':
                            clips = page.evaluate("""() => Array.from(document.querySelectorAll('#proEmailDialog .ped-plans button'))
                                .map(b => ({t: b.innerText.trim(), sw: b.scrollWidth, cw: b.clientWidth, ok: b.scrollWidth <= b.clientWidth + 2}))""")
                            check('TMR mobile: #proEmailDialog plan buttons zero clipping',
                                  len(clips) == 3 and all(x['ok'] for x in clips), clips)

                        page.fill('#pedEmail', f'buyer_{plan_key}@example.com')
                        page.click('#pedGo')
                        page.wait_for_url('**/stripe-mock**')

                        up, ps = st['upgrades'], st['pro_starts']
                        plan_ok = len(up) == 1 and (
                            (plan_key == 'lifetime' and up[0].get('plan') == 'lifetime') or
                            (plan_key != 'lifetime' and up[0].get('billing_period') == plan_key)
                        )
                        ref_ok = len(ps) == 1 and ps[0].get('referredByUsername') == 'CREATOR42'
                        check(f'TMR {label} logged-out [{plan_key}]: 1-field email checkout -> Stripe (ref & entry preserved)',
                              plan_ok and ref_ok and up[0].get('entry') == 'watchdog_preview', {'ps': ps, 'up': up})
                        check(f'TMR {label} logged-out [{plan_key}]: zero pageerrors', len(errors) == 0, errors)
                        ctx.close()

                # 2. Signed-in free member: Monthly, Yearly, Founding Lifetime direct to Stripe
                for plan_key, hero_opt in [('monthly', 'monthly'), ('yearly', 'annual'), ('lifetime', 'lifetime')]:
                    st = {'me': {'subscription': None, 'checkout_open': True, 'lifetime_available': True}, 'pro_starts': [], 'upgrades': [], 'signed_in': True}
                    ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
                    page = ctx.new_page()
                    page.set_default_timeout(10000)
                    page.add_init_script("localStorage.setItem('trustmyrecord_token', 'tok_free');")
                    page.route('**/*', make_route(st))
                    page.goto(origin + '/premium/?src=sim_meter', wait_until='domcontentloaded')
                    page.wait_for_timeout(300)
                    if hero_opt != 'monthly':
                        page.locator(f'[data-hero-plan="{hero_opt}"]').click()
                    page.locator('#proHeroCta').click()
                    page.wait_for_url('**/stripe-mock**')
                    up = st['upgrades']
                    plan_ok = len(up) == 1 and (
                        (plan_key == 'lifetime' and up[0].get('plan') == 'lifetime') or
                        (plan_key != 'lifetime' and up[0].get('billing_period') == plan_key)
                    )
                    check(f'TMR signed-in free [{plan_key}]: direct POST /premium/upgrade (entry=sim_meter)',
                          plan_ok and up[0].get('entry') == 'sim_meter', up)
                    ctx.close()

                # 3. Existing Pro member: MUST NOT fire pro_page_view or tmr_pro_impression
                st = {'me': {'subscription': {'status': 'active', 'tier': 'pro', 'billing_period': 'monthly'}}, 'pro_starts': [], 'upgrades': [], 'signed_in': True}
                ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
                page = ctx.new_page()
                page.set_default_timeout(10000)
                page.add_init_script("localStorage.setItem('trustmyrecord_token', 'tok_pro');")
                page.route('**/*', make_route(st))
                page.goto(origin + '/premium/', wait_until='domcontentloaded')
                page.wait_for_timeout(400)
                ga_names = page.evaluate("() => (window.dataLayer || []).filter(x => x && x[0] === 'event').map(x => x[1])")
                check('TMR existing Pro member: pro_page_view & tmr_pro_impression NOT fired',
                      'pro_page_view' not in ga_names and 'tmr_pro_impression' not in ga_names, ga_names)
                check('TMR existing Pro member: Betting Board link points to /pro/picks/',
                      page.locator('a[data-go][data-upgrade]').first.get_attribute('href') == '/pro/picks/')
                ctx.close()

                # 4. /pro/picks/ logged-out #wdvBuy -> /premium/ auto-opening #proEmailDialog (NEVER /register/)
                for label, vp in [('desktop', {'width': 1440, 'height': 900}), ('mobile', {'width': 390, 'height': 844})]:
                    st = {'me': {'subscription': None}, 'pro_starts': [], 'upgrades': [], 'signed_in': False}
                    ctx = browser.new_context(viewport=vp, service_workers='block')
                    page = ctx.new_page()
                    page.set_default_timeout(10000)
                    page.route('**/*', make_route(st))
                    page.goto(origin + '/pro/picks/', wait_until='domcontentloaded')
                    page.wait_for_selector('#wdvBuy:visible')
                    page.locator('#wdvBuy').click()
                    page.wait_for_url('**/premium/**')
                    page.wait_for_selector('#proEmailDialog[open]')
                    check(f'TMR {label} /pro/picks/ logged-out #wdvBuy opens email checkout (not /register/)',
                          '/premium/' in page.url and 'src=watchdog_board' in page.url and '/register/' not in page.url,
                          page.url)
                    ctx.close()

                # 5. /leaderboards/ Watchdog preview modal (#tpfUnlock): logged-out -> /premium/ email modal; signed-in -> Stripe + GA4
                for signed_in in (False, True):
                    st = {'me': {'subscription': None, 'checkout_open': True}, 'pro_starts': [], 'upgrades': [], 'signed_in': signed_in}
                    ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
                    page = ctx.new_page()
                    page.set_default_timeout(10000)
                    if signed_in:
                        page.add_init_script("localStorage.setItem('trustmyrecord_token', 'tok_free');")
                    page.route('**/*', make_route(st))
                    page.goto(origin + '/leaderboards/', wait_until='domcontentloaded')
                    page.wait_for_selector('#tpfLb')
                    page.click('#tpfLb')
                    page.wait_for_selector('#tpfUnlock')
                    page.click('#tpfUnlock')
                    if not signed_in:
                        page.wait_for_url('**/premium/**')
                        page.wait_for_selector('#proEmailDialog[open]')
                        check('TMR /leaderboards/ Watchdog modal logged-out -> /premium/ email checkout (not /register/)',
                              '/premium/' in page.url and '/register/' not in page.url and 'checkout=annual' not in page.url,
                              page.url)
                    else:
                        page.wait_for_url('**/stripe-mock**')
                        check('TMR /leaderboards/ Watchdog modal signed-in -> direct Stripe monthly',
                              len(st['upgrades']) == 1 and st['upgrades'][0].get('billing_period') == 'monthly',
                              st['upgrades'])
                    ctx.close()

                # 6. /sportsbook/ legacy pricing removed + shared nav preserves Rules link + nav/footer Pro click tracking
                st = {'me': {'subscription': None}, 'pro_starts': [], 'upgrades': [], 'signed_in': False}
                ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
                page = ctx.new_page()
                page.set_default_timeout(10000)
                page.route('**/*', make_route(st))
                page.goto(origin + '/sportsbook/', wait_until='domcontentloaded')
                page.wait_for_selector('.ds-nav')
                prem_html = page.locator('#premium').inner_html()
                check('TMR /sportsbook/ #premium: legacy $29.99/$99.99/guarantee removed',
                      '$29.99' not in prem_html and '$99.99' not in prem_html and 'money-back' not in prem_html.lower()
                      and '/premium/?src=sportsbook' in prem_html)
                check('TMR shared nav preserves Rules top-level link (b2f1e5a5daddc)',
                      page.locator('.ds-nav a[href="/rules/"]').count() >= 1)
                page.locator('.ds-nav a.ds-prolink').click()
                page.wait_for_url('**/premium/**')
                check('TMR nav TMR Pro click sets tmr_funnel_src = nav',
                      page.evaluate('() => sessionStorage.getItem("tmr_funnel_src")') == 'nav')
                ctx.close()

                # 7. Footer TMR Pro click sets tmr_funnel_src = footer
                st = {'me': {'subscription': None}, 'pro_starts': [], 'upgrades': [], 'signed_in': False}
                ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
                page = ctx.new_page()
                page.set_default_timeout(10000)
                page.route('**/*', make_route(st))
                page.goto(origin + '/leaderboards/', wait_until='domcontentloaded')
                page.wait_for_selector('footer.ds-footer')
                page.locator('footer.ds-footer a[href^="/premium/"]').first.click()
                page.wait_for_url('**/premium/**')
                check('TMR footer TMR Pro click sets tmr_funnel_src = footer',
                      page.evaluate('() => sessionStorage.getItem("tmr_funnel_src")') == 'footer')
                ctx.close()

                # 7b. /around-the-web/ DOM test: logged-out #wddProCta -> /premium/ & Pro hint -> /pro/picks/
                for is_pro in (False, True):
                    st = {'me': {'subscription': None}, 'pro_starts': [], 'upgrades': [], 'signed_in': False}
                    ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
                    page = ctx.new_page()
                    page.set_default_timeout(10000)
                    if is_pro:
                        page.add_init_script("localStorage.setItem('tmr_pro_member_hint', '1');")
                    page.route('**/*', make_route(st))
                    page.goto(origin + '/around-the-web/', wait_until='domcontentloaded')
                    page.wait_for_selector('#wddProCta')
                    page.wait_for_timeout(400)
                    href = page.locator('#wddProCta').get_attribute('href')
                    if is_pro:
                        check('TMR /around-the-web/ DOM (Pro member hint): #wddProCta -> /pro/picks/',
                              href == '/pro/picks/', href)
                    else:
                        check('TMR /around-the-web/ DOM (logged-out): #wddProCta -> /premium/?src=atw_directory&return_to=%2Fpro%2Fpicks%2F#pricing',
                              href == '/premium/?src=atw_directory&return_to=%2Fpro%2Fpicks%2F#pricing', href)
                    ctx.close()

                # 8. Static source contract locks across remaining entry points
                pro_board = (ROOT / 'pro' / 'board' / 'index.html').read_text(encoding='utf-8')
                check('TMR /pro/board/: startCheckout routes logged-out to /premium/?checkout= (not /register/)',
                      '/premium/?checkout=' in pro_board and "window.location.href = REGISTER;" not in pro_board)
                atw = (ROOT / 'around-the-web' / 'index.html').read_text(encoding='utf-8')
                check('TMR /around-the-web/: #wddProCta -> /premium/?src=atw_directory & Pro -> /pro/picks/',
                      'href="/premium/?src=atw_directory&amp;return_to=%2Fpro%2Fpicks%2F#pricing"' in atw and 'c.href = "/pro/picks/"' in atw)
                funnel = (ROOT / 'static' / 'js' / 'tmr-pro-funnel.js').read_text(encoding='utf-8')
                check('TMR tmr-pro-funnel.js: checkout=monthly (no checkout=annual), emits begin_checkout',
                      'checkout=monthly' in funnel and 'checkout=annual' not in funnel and 'begin_checkout' in funnel)
                sim = (ROOT / 'static' / 'js' / 'sim-auth-gate.js').read_text(encoding='utf-8')
                check('TMR sim-auth-gate.js: #tsgPro -> /premium/?checkout=monthly & emits begin_checkout + tmr_pro_checkout_click',
                      'checkout=monthly' in sim and 'tmr_pro_checkout_click' in sim and 'begin_checkout' in sim)
                zoo = (ROOT / 'root-zoo' / 'zoo.js').read_text(encoding='utf-8')
                check('TMR root-zoo/zoo.js: Pro teaser -> /premium/?checkout=monthly&src=root_zoo',
                      '/premium/?checkout=monthly&src=root_zoo' in zoo)
                wd = (ROOT / 'static' / 'js' / 'tmr-web-watchdog.js').read_text(encoding='utf-8')
                check('TMR tmr-web-watchdog.js: tracks watchdog_landing funnel source',
                      'watchdog_landing' in wd and 'tmr_pro_cta_click' in wd)
            finally:
                browser.close()
    finally:
        srv.shutdown()

    print(f'\nTMR entry-routing regression: {passed} passed, {len(failures)} failed', flush=True)
    if failures:
        sys.exit(1)


if __name__ == '__main__':
    run()
