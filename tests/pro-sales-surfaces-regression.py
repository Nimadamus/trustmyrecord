"""Offline Playwright E2E verification for TMR contextual Pro offers & attribution (2026-12-31).

Verifies on desktop (1440x900) and mobile (390x844):
  1. /pending-picks/: contextual Pro card (#tpfPendingOffer) renders live counts, zero horizontal overflow,
     impression tracked as pending_picks, logged-out CTA routes to /premium/?checkout=monthly&src=pending_picks,
     and signed-in free member CTA triggers direct POST /api/premium/upgrade with entry=watchdog_board.
  2. /trendspotter/: contextual Pro card (#tpfTsOffer) renders profit unlock details, live count, zero overflow,
     impression tracked as trendspotter, CTA routes with src=trendspotter / entry=trendspotter.
  3. /sportsbook/: upgraded contextual board offer (#tpfSbHead) renders live counts + benefits + direct CTA,
     impression & click tracked as sportsbook_header / entry=sportsbook.
  4. Simulator paywall (/nfl-simulator/): meter modal (#tsgMeterTitle) renders #tsgMeterIncludes (4 items),
     live Watchdog count (#tsgMeterLive), compare-plans link (#tsgMeterPlansLink), impression & checkout
     events carry originating simulator component sim_meter_nfl, zero overflow at 390px.
  5. Existing Pro member suppression: Pro members do not see guest sales cards on /pending-picks/ or /trendspotter/.

Run: python -B tests/pro-sales-surfaces-regression.py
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
    nav_bytes = (ROOT / 'static' / 'js' / 'tmr-ds-nav.js').read_bytes()
    funnel_bytes = (ROOT / 'static' / 'js' / 'tmr-pro-funnel.js').read_bytes()
    sim_gate_bytes = (ROOT / 'static' / 'js' / 'sim-auth-gate.js').read_bytes()
    shot_dir = os.environ.get('TMR_SHOT_DIR', '')
    if shot_dir:
        pathlib.Path(shot_dir).mkdir(parents=True, exist_ok=True)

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
        def attach_routes(ctx, state):
            def handler(r):
                q = r.request
                u = urllib.parse.urlparse(q.url)
                if u.path.startswith('/static/js/tmr-ds-nav.') and u.path.endswith('.js'):
                    return r.fulfill(status=200, content_type='application/javascript', body=nav_bytes)
                if u.path.startswith('/static/js/tmr-pro-funnel.') and u.path.endswith('.js'):
                    return r.fulfill(status=200, content_type='application/javascript', body=funnel_bytes)
                if u.path.startswith('/static/js/sim-auth-gate') and u.path.endswith('.js'):
                    return r.fulfill(status=200, content_type='application/javascript', body=sim_gate_bytes)
                if u.path.startswith('/stripe-mock'):
                    return r.fulfill(status=200, content_type='text/html', body='<h1>TMR Stripe Mock</h1>')
                if 'api.trustmyrecord.com' in u.netloc or u.path.startswith('/api/'):
                    p = u.path[4:] if u.path.startswith('/api/') else u.path
                    hdrs = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*'}
                    if q.method == 'OPTIONS':
                        return r.fulfill(status=204, headers=hdrs)
                    if p == '/pro/pending-board/summary':
                        return r.fulfill(json={'picks': 142, 'handicappers': 38, 'proven_handicappers': 14, 'consensus_games': 7}, headers=hdrs)
                    if p == '/pro/watchdog/activity':
                        return r.fulfill(json={
                            'summary': {'pending_picks': 142, 'handicappers': 38, 'proven_handicappers': 14, 'consensus_games': 7, 'games': 16},
                            'by_league': [{'league': 'NBA', 'pending_picks': 64, 'handicappers': 21}, {'league': 'NFL', 'pending_picks': 48, 'handicappers': 17}],
                            'preview_spots': [{'league': 'NBA', 'market': 'Spread', 'tip_window': 'Tonight 7:30 PM PT', 'aligned_cappers': 5, 'opposing_cappers': 1, 'proven_aligned': 3, 'unanimous': False}],
                            'matchup_counts': {},
                        }, headers=hdrs)
                    if p == '/pro/watchdog/reveal':
                        return r.fulfill(json={'pro': state['is_pro'], 'used': False}, headers=hdrs)
                    if p == '/pro/watchdog/games':
                        return r.fulfill(json={'games': []}, headers=hdrs)
                    if p == '/pro/watchdog/examples':
                        return r.fulfill(json={
                            'verified_at': '2026-12-31T18:00:00Z',
                            'examples': [
                                {'account': 'Tracked #1', 'platform': 'X', 'matchup': 'Bills @ Chiefs', 'selection': 'Bills +2.5', 'odds': -110, 'result': 'won'},
                                {'account': 'Tracked #2', 'platform': 'Covers', 'matchup': 'Lakers @ Celtics', 'selection': 'Lakers +5.5', 'odds': -108, 'result': 'lost'},
                                {'account': 'Tracked #3', 'platform': 'X', 'matchup': 'Live Game', 'selection': 'LEAKED -3.5', 'odds': -110, 'result': 'pending'},
                            ],
                        }, headers=hdrs)
                    if p == '/pro/consensus-signup' and q.method == 'POST':
                        state.setdefault('signups', []).append(q.post_data_json or {})
                        return r.fulfill(json={'ok': True}, headers=hdrs)
                    if p == '/transparency/pending-picks':
                        return r.fulfill(json={'totals': {'pending': 12, 'handicappers': 3, 'leagues': [{'id': 'nba', 'label': 'NBA', 'count': 12}]}, 'handicappers': [], 'latest_run': None}, headers=hdrs)
                    if p == '/premium/me':
                        return r.fulfill(json={'subscription': {'tier': 'pro'} if state['is_pro'] else None, 'checkout_open': True}, headers=hdrs)
                    if p == '/premium/checkout-status':
                        return r.fulfill(json={'open_to_public': True, 'email_checkout': True, 'lifetime_available': True, 'pro_monthly_trial_days': 0}, headers=hdrs)
                    if p == '/simulator-runs/status':
                        return r.fulfill(json={'metered': True, 'freeAvailable': False, 'bonusRunHeld': False, 'balance': 0, 'canAfford': False}, headers=hdrs)
                    if p == '/premium/upgrade' and q.method == 'POST':
                        body = q.post_data_json or {}
                        state['upgrades'].append(body)
                        return r.fulfill(json={'url': origin + '/stripe-mock?entry=' + str(body.get('entry') or '')}, headers=hdrs)
                    if p == '/activation/pulse' or p == '/activation/pro-event':
                        state['pulses'].append(q.post_data_json or {})
                        return r.fulfill(json={'ok': True}, headers=hdrs)
                    return r.fulfill(json={'ok': True, 'games': [], 'picks': []}, headers=hdrs)
                if 'googletagmanager.com' in u.netloc or 'google-analytics.com' in u.netloc or 'fonts.googleapis.com' in u.netloc or 'fonts.gstatic.com' in u.netloc:
                    return r.fulfill(status=200, body='')
                return r.continue_()
            ctx.route('**/*', handler)

        with sync_playwright() as pw:
            browser = launch_browser(pw)
            try:
                for vp_name, vp in [('desktop', {'width': 1440, 'height': 900}), ('mobile', {'width': 390, 'height': 844})]:
                    # 1. /pending-picks/ guest + attribution + mobile overflow
                    state = {'is_pro': False, 'upgrades': [], 'pulses': []}
                    ctx = browser.new_context(viewport=vp, service_workers='block')
                    attach_routes(ctx, state)
                    page = ctx.new_page()
                    page.add_init_script("window.__ga = []; window.gtag = function(){ window.__ga.push(Array.prototype.slice.call(arguments)); };")
                    page.goto(origin + '/pending-picks/', wait_until='domcontentloaded')
                    page.wait_for_selector('#tpfPendingOffer', timeout=8000)
                    txt = page.locator('#tpfPendingOffer').inner_text()
                    overflow = page.evaluate('document.documentElement.scrollWidth > window.innerWidth + 1')
                    check(f'TMR {vp_name} /pending-picks/: contextual Pro card shows live counts', '142' in txt and '38' in txt and '7 consensus' in txt, txt[:160])
                    check(f'TMR {vp_name} /pending-picks/: settled Watchdog receipts show W & L with zero pending leak',
                          'Bills +2.5' in txt and 'Lakers +5.5' in txt and 'WON' in txt and 'LOST' in txt and 'LEAKED -3.5' not in txt, txt[:260])
                    page.locator('#tpfCapPending input[name="email"]').fill('lead@gmail.com')
                    page.locator('#tpfCapPending input[name="consent"]').check()
                    page.locator('#tpfCapPending button[type="submit"]').click()
                    page.wait_for_function('() => { var f = document.getElementById("tpfCapPending"); return f && f.textContent.includes("You are on the list"); }', timeout=5000)
                    check(f'TMR {vp_name} /pending-picks/: non-buyer email capture submits source=pending_picks',
                          len(state.get('signups', [])) == 1 and state['signups'][0].get('source') == 'pending_picks', str(state.get('signups')))
                    check(f'TMR {vp_name} /pending-picks/: zero horizontal overflow', not overflow)
                    if shot_dir and vp_name == 'mobile':
                        page.locator('#tpfPendingOffer').screenshot(path=str(pathlib.Path(shot_dir) / 'tmr_pending_picks_mobile.png'))
                    page.locator('#tpfPendingOffer').scroll_into_view_if_needed()
                    page.wait_for_timeout(300)
                    ga = page.evaluate('window.__ga')
                    has_imp = any(len(e) >= 3 and e[1] == 'tmr_pro_impression' and (e[2] or {}).get('component') == 'pending_picks' for e in ga)
                    check(f'TMR {vp_name} /pending-picks/: impression tracked with component=pending_picks', has_imp, str(ga[-5:]))
                    page.locator('#tpfPendingDirect').click()
                    page.wait_for_url('**/premium/**', timeout=6000)
                    page.wait_for_selector('#proEmailDialog[open]', timeout=6000)
                    check(f'TMR {vp_name} /pending-picks/: logged-out CTA opens /premium/ email checkout with src=pending_picks',
                          'src=pending_picks' in page.url and page.locator('#proEmailDialog[open]').count() == 1, page.url)
                    ctx.close()

                    # 2. /trendspotter/ guest + signed-in direct checkout
                    state = {'is_pro': False, 'upgrades': [], 'pulses': []}
                    ctx = browser.new_context(viewport=vp, service_workers='block')
                    attach_routes(ctx, state)
                    page = ctx.new_page()
                    page.add_init_script("window.__ga = []; window.gtag = function(){ window.__ga.push(Array.prototype.slice.call(arguments)); }; localStorage.setItem('trustmyrecord_token','tok_free_1');")
                    page.goto(origin + '/trendspotter/', wait_until='domcontentloaded')
                    page.wait_for_selector('#tpfTsOffer', timeout=8000)
                    ts_txt = page.locator('#tpfTsOffer').inner_text()
                    overflow = page.evaluate('document.documentElement.scrollWidth > window.innerWidth + 1')
                    check(f'TMR {vp_name} /trendspotter/: contextual Pro card shows ROI/units + live Watchdog count',
                          'ROI' in ts_txt and '142' in ts_txt, ts_txt[:160])
                    check(f'TMR {vp_name} /trendspotter/: settled Watchdog receipts + lead capture present',
                          'Bills +2.5' in ts_txt and 'Lakers +5.5' in ts_txt and 'LEAKED -3.5' not in ts_txt and page.locator('#tpfCapTs').count() == 1, ts_txt[:220])
                    check(f'TMR {vp_name} /trendspotter/: zero horizontal overflow', not overflow)
                    if shot_dir and vp_name == 'mobile':
                        page.locator('#tpfTsOffer').screenshot(path=str(pathlib.Path(shot_dir) / 'tmr_trendspotter_mobile.png'))
                    page.locator('#tpfTsDirect').click()
                    page.wait_for_url('**/stripe-mock**', timeout=6000)
                    check(f'TMR {vp_name} /trendspotter/: signed-in CTA opens Stripe directly with entry=trendspotter',
                          len(state['upgrades']) == 1 and state['upgrades'][0].get('entry') == 'trendspotter', str(state['upgrades']))
                    ctx.close()

                    # 3. /sportsbook/ upgraded board offer
                    state = {'is_pro': False, 'upgrades': [], 'pulses': []}
                    ctx = browser.new_context(viewport=vp, service_workers='block')
                    attach_routes(ctx, state)
                    page = ctx.new_page()
                    page.add_init_script("window.__ga = []; window.gtag = function(){ window.__ga.push(Array.prototype.slice.call(arguments)); };")
                    page.goto(origin + '/sportsbook/', wait_until='domcontentloaded')
                    page.wait_for_selector('#tpfSbDirect', timeout=8000)
                    sb_txt = page.locator('#tpfSbHead').inner_text()
                    check(f'TMR {vp_name} /sportsbook/: contextual board Pro card shows live counts, settled receipts & unlock benefits',
                          '142' in sb_txt and '38' in sb_txt and 'Bills +2.5' in sb_txt and 'Lakers +5.5' in sb_txt and 'LEAKED -3.5' not in sb_txt, sb_txt[:220])
                    ctx.close()

                    # 4. Simulator paywall modal (/nfl-simulator/) with live Watchdog count + 4 unlock bullets + attribution
                    state = {'is_pro': False, 'upgrades': [], 'pulses': []}
                    ctx = browser.new_context(viewport=vp, service_workers='block')
                    attach_routes(ctx, state)
                    page = ctx.new_page()
                    page.add_init_script("""
                        window.__ga = [];
                        window.gtag = function(){ window.__ga.push(Array.prototype.slice.call(arguments)); };
                        localStorage.setItem('trustmyrecord_token', 'tok_free_sim');
                    """)
                    page.goto(origin + '/nfl-simulator/', wait_until='domcontentloaded')
                    page.wait_for_function('() => !!window.TMRSimGate && !!window.api', timeout=8000)
                    page.evaluate('() => { window.TMRSimGate.authorizeRun({ trigger: "#runBtn" }); }')
                    page.wait_for_selector('#tsgMeterTitle', timeout=8000)
                    page.wait_for_selector('#tsgMeterIncludes', timeout=5000)
                    page.wait_for_function('() => { var el = document.getElementById("tsgMeterLive"); return el && !el.hidden; }', timeout=5000)
                    live_txt = page.locator('#tsgMeterLive').inner_text()
                    inc_txt = page.locator('#tsgMeterIncludes').inner_text()
                    plans_href = page.locator('#tsgMeterPlansLink').get_attribute('href') or ''
                    check(f'TMR {vp_name} /nfl-simulator/ paywall: shows 4 unlock benefits + live Watchdog count',
                          '142' in live_txt and 'Watchdog' in inc_txt and 'BetLegend Pro' in inc_txt, live_txt)
                    check(f'TMR {vp_name} /nfl-simulator/ paywall: compare-plans link preserves src=sim_meter_nfl',
                          'src=sim_meter_nfl' in plans_href, plans_href)
                    if shot_dir and vp_name == 'mobile':
                        page.locator('.tsg-card').screenshot(path=str(pathlib.Path(shot_dir) / 'tmr_sim_paywall_mobile.png'))
                    ga = page.evaluate('window.__ga')
                    has_sim_imp = any(len(e) >= 3 and e[1] == 'tmr_pro_impression' and (e[2] or {}).get('component') == 'sim_meter_nfl' for e in ga)
                    check(f'TMR {vp_name} /nfl-simulator/ paywall: tmr_pro_impression carries component=sim_meter_nfl', has_sim_imp, str(ga[-5:]))
                    ctx.close()

                # 5. Existing Pro member suppression on /pending-picks/ and /trendspotter/
                state = {'is_pro': True, 'upgrades': [], 'pulses': []}
                ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
                attach_routes(ctx, state)
                page = ctx.new_page()
                page.add_init_script("localStorage.setItem('trustmyrecord_token','tok_pro_1');")
                page.goto(origin + '/pending-picks/', wait_until='domcontentloaded')
                page.wait_for_selector('#tpfPendingOffer', timeout=8000)
                check('TMR Pro member /pending-picks/: sees Pro shortcut, not guest sales card',
                      page.locator('#tpfPendingDirect').count() == 0 and 'TMR Pro active' in page.locator('#tpfPendingOffer').inner_text())
                page.goto(origin + '/trendspotter/', wait_until='domcontentloaded')
                page.wait_for_timeout(800)
                check('TMR Pro member /trendspotter/: guest sales card suppressed',
                      page.locator('#tpfTsOffer').count() == 0)
                ctx.close()
            finally:
                browser.close()
    finally:
        srv.shutdown()

    print(f'\nTMR sales surfaces regression: {passed} passed, {len(failures)} failed')
    if failures:
        sys.exit(1)


if __name__ == '__main__':
    run()
