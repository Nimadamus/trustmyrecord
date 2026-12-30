"""Packet 28 browser test: direct Pro checkout, both prices, one password sign up, email typo, home simulator button, sim gate.

Run: python -B tests/pro-packet28-client.py [--shots DIR] [case names]
"""
from client_harness import *  # noqa: F401,F403

CONTROLS = "#proHeroCta, #proHeroPrice .pmo-opt"


def checkout(plan):
    def case(b, n, w):
        t = Tab(b, n, w, True)
        p = t.go("/premium/")
        p.wait_for_selector("#proHeroPrice .pmo-opt:visible")
        t.layout(CONTROLS)
        assert "$49.99" in p.inner_text("#proHeroPrice") and "$500" in p.inner_text("#proHeroPrice")
        if plan == "annual":
            p.click("[data-hero-plan=annual]")
            assert "Renews at $500 a year" in p.inner_text("#cvRenewPrice")
        y = p.evaluate("scrollY")
        p.click("#proHeroCta")
        p.wait_for_url("**/__stripe")
        assert y < 5 and len(sent("/premium/upgrade")) == 1
        assert sent("/premium/upgrade")[0]["billing_period"] == {"monthly": "monthly", "annual": "yearly"}[plan], sent("/premium/upgrade")
        t.close()
    case.__name__ = "checkout_" + plan
    return case


def signed_out(plan):
    def case(b, n, w):
        t = Tab(b, n, w, False)
        p = t.go("/premium/")
        p.wait_for_selector("#proHeroPrice .pmo-opt:visible")
        if plan == "annual":
            p.click("[data-hero-plan=annual]")
        p.click("#proHeroCta")
        p.wait_for_url("**/register/**", wait_until="commit")
        assert "plan=" + plan in p.url and "return=%2Fpremium%2F" in p.url, p.url
        assert not sent("/premium/upgrade")
        t.close()
    case.__name__ = "signed_out_" + plan
    return case


def offer_unreadable(b, n, w):
    # The plan status cannot be read: the button must still lead to sign up, or for a member to checkout, never to a scroll.
    t = Tab(b, n, w, False, fail={"/premium/checkout-status": (500, {})})
    p = t.go("/premium/")
    until(lambda: any(x[1] == "/premium/checkout-status" for x in list(log)), "status read", p)
    p.wait_for_timeout(500)
    p.click("#proHeroCta")
    p.wait_for_url("**/register/**", wait_until="commit")
    t.ctx.close()
    t = Tab(b, n, w, True, fail={"/premium/me": (500, {})})
    p = t.go("/premium/")
    until(lambda: any(x[1] == "/premium/me" for x in list(log)), "membership read", p)
    p.wait_for_timeout(500)
    state.pop("fail")
    p.click("#proHeroCta")
    p.wait_for_url("**/__stripe")
    assert len(sent("/premium/upgrade")) == 1
    t.ctx.close()


def member_never_sees_prices(b, n, w):
    t = Tab(b, n, w, True, sub=sub(), pause=dict(NO_PAUSE))
    p = t.go("/premium/")
    p.wait_for_selector("#proCancel:visible")
    assert not p.locator("#proHeroCta").is_visible() and not p.locator("#proHeroPrice").is_visible()
    t.close()


def register_form(b, n, w):
    t = Tab(b, n, w, False)
    p = t.go("/register/")
    p.wait_for_selector("#passwordValue")
    assert p.locator("input[type=password]").count() == 1 and p.locator("#confirmValue").count() == 0
    t.layout("#usernameValue, #emailValue, #passwordValue, #heardAboutValue, .pw-toggle, #submitBtn")
    if w < 800:
        r = p.evaluate("['usernameValue','heardAboutValue','submitBtn'].map(i => document.getElementById(i).getBoundingClientRect().bottom)")
        assert r[1] < r[2], r
        assert r[2] <= 844, r
        assert p.evaluate("!(document.querySelector('#usernameValue').compareDocumentPosition(document.querySelector('.trust-list')) & 2)"
                          " || document.querySelector('.trust-list').getBoundingClientRect().top > document.querySelector('#submitBtn').getBoundingClientRect().top")
    p.fill("#usernameValue", "sample_member")
    p.fill("#emailValue", "sample@gmail.con")
    p.fill("#passwordValue", "Test1234!")
    p.click(".pw-toggle")
    assert p.get_attribute("#passwordValue", "type") == "text"
    p.click(".pw-toggle")
    assert p.get_attribute("#passwordValue", "type") == "password"
    p.click("#submitBtn")
    assert p.evaluate("document.querySelector('#heardAboutValue').validity.valid") is False and not sent("/auth/signup")
    p.select_option("#heardAboutValue", "x_twitter")
    p.click("#submitBtn")
    assert "Did you mean gmail.com?" in p.inner_text("#emailTypo") and not sent("/auth/signup")
    p.click("#emailTypo")
    assert p.input_value("#emailValue") == "sample@gmail.com"
    p.click("#submitBtn")
    until(lambda: sent("/auth/signup"), "sign up request", p)
    e = sent("/auth/signup")[0]
    assert e["email"] == "sample@gmail.com" and e["password"] == "Test1234!" and e["heardAbout"] == "x_twitter", sorted(e)
    t.ctx.close()


def typo_can_be_kept(b, n, w):
    t = Tab(b, n, w, False)
    p = t.go("/register/")
    p.fill("#usernameValue", "sample_member")
    p.fill("#emailValue", "sample@gmial.com")
    p.fill("#passwordValue", "short")
    p.click("#submitBtn")
    assert p.evaluate("document.querySelector('#passwordValue').validity.valid") is False
    p.fill("#passwordValue", "Test1234!")
    p.select_option("#heardAboutValue", "google_search")
    p.click("#submitBtn")
    assert "Did you mean gmail.com?" in p.inner_text("#emailTypo") and not sent("/auth/signup")
    p.click("#submitBtn")
    until(lambda: sent("/auth/signup"), "sign up request", p)
    assert sent("/auth/signup")[0]["email"] == "sample@gmial.com"
    t.ctx.close()


def home_sim_button(b, n, w):
    t = Tab(b, n, w, False)
    p = t.go("/")
    p.wait_for_selector(".hx-try:visible")
    r = p.evaluate("(() => { const b = document.querySelector('.hx-try').getBoundingClientRect(); return [b.top, b.bottom] })()")
    assert r[1] <= (844 if w < 800 else 900), r
    t.layout(".hx-try")
    assert p.get_attribute(".hx-try", "href") == "/sports-simulators/"
    t.ctx.close()


def anon_gate(b, n, w):
    t = Tab(b, n, w, False)
    p = t.go("/mlb-simulator/")
    p.wait_for_function("!!window.TMRSimGate")
    assert p.evaluate("TMRSimGate.authorizeRun({trigger: 'test'})") is True
    assert not p.locator(".tsg-overlay").count(), "first run was blocked"
    p.evaluate("TMRSimGate.markCompleted({simulation_type: 'mlb_game'})")
    p.evaluate("void TMRSimGate.authorizeRun({trigger: 'test'})")
    p.wait_for_selector("#tsgPro:visible")
    t.layout("#tsgPro, .tsg-overlay button")
    text = p.inner_text(".tsg-overlay")
    assert "$49.99/mo" in text and "$500/yr" in text and "Create Free Account" in text
    p.click("#tsgPro")
    p.wait_for_url("**/premium/**", wait_until="commit")
    t.ctx.close()


def failed_run_is_not_spent(b, n, w):
    t = Tab(b, n, w, False)
    p = t.go("/mlb-simulator/")
    p.wait_for_function("!!window.TMRSimGate")
    assert p.evaluate("TMRSimGate.authorizeRun({trigger: 'test'})") is True
    p.evaluate("TMRSimGate.runFailed('no result')")
    assert p.evaluate("TMRSimGate.authorizeRun({trigger: 'test'})") is True, "a failed run used the free run"
    t.ctx.close()


SIMS = {"nfl": ("americanfootball_nfl", "Cincinnati Bengals", "Indianapolis Colts", "CIN", "IND"),
        "nba": ("basketball_nba", "Boston Celtics", "New York Knicks", "BOS", "NYK"),
        "nhl": ("icehockey_nhl", "Ottawa Senators", "Nashville Predators", "OTT", "NSH"),
        "mlb": ("baseball_mlb", "New York Yankees", "Boston Red Sox", "NYY", "BOS")}


def board(sport, price=-140, start="2099-01-02T21:30:00.000Z"):
    key, away, home = SIMS[sport][:3]
    routes[("GET", "/games/board/" + key)] = 200, {"games": [{
        "id": "g1", "sport_key": key, "sport_title": sport.upper(), "home_team": home, "away_team": away, "commence_time": start,
        "bookmakers": [{"key": "dk", "title": "DraftKings", "markets": [{"key": "h2h", "outcomes": [
            {"name": home, "price": 120}, {"name": away, "price": price}]}]}], "market_groups": []}]}


def finish(p, sport):
    """Draws a finished result. On the NFL page the page's own code draws it; elsewhere its event is sent."""
    key, away, home, a, h = SIMS[sport]
    if sport == "nfl":
        p.wait_for_function("!!window.TMRSimLock && !!window.TMRSimShare")
        p.evaluate("""([away, home, a, h]) => { const d = {meta: {simulations: 10000}, game: {away, home, away_abbr: a, home_abbr: h},
            projection: {win_probability: {away: .64, home: .36}, score: {away: 27, home: 22}, score_simulated_mean: {away: 27.4, home: 21.8},
              median_score: {away: 27, home: 21}, median_margin: -5.6, margin: -5.6, median_total: 49.2, total: 49.2, average_total: 49.2}};
            const o = document.querySelector('#result'); try { renderResult(o, d) } catch (e) { window.drawError = String(e) } o.scrollIntoView() }""", [away, home, a, h])
    else:
        p.wait_for_function("!!window.TMRSimLock && !!window.TMRSimGate")
        p.evaluate("""([sport, away, home, a, h]) => { const x = document.createElement('div'); x.textContent = 'result'; x.id = 'fxResult'; document.querySelector('main').prepend(x);
            document.dispatchEvent(new CustomEvent('tmr:sim-result', {detail: {sport, away: {name: away, abbr: a}, home: {name: home, abbr: h},
              away_wp: .64, home_wp: .36, winner: 'away', simulations: 10000, anchor: x}})) }""", [sport, away, home, a, h])


def lock_member(b, n, w):
    for sport in SIMS:
        t = Tab(b, n, w, True)
        board(sport)
        routes[("POST", "/picks")] = 201, {"pick": {"id": 991}}
        p = t.go("/%s-simulator/" % sport)
        finish(p, sport)
        p.wait_for_selector("#simLockPick button:visible", timeout=15000)
        box, team = p.locator("#simLockPick"), SIMS[sport][1]
        assert "Lock This Sim Pick on My Verified Record (1 Click)" in box.inner_text()
        assert team + " moneyline \u2212140 (DraftKings), 1 unit" in box.inner_text(), box.inner_text()
        t.layout("#simLockPick button")
        assert not sent("/picks"), "nothing is saved before the click"
        if sport == "nfl":
            # the price line sits under the actions and the 10,000-game average, never right under the score
            assert p.evaluate("""() => { const y = q => document.querySelector(q).getBoundingClientRect(), lock = y('#simLockPick').top;
                return lock >= y('.bcr-actions').bottom && lock >= y(document.querySelector('.bcr-avg') ? '.bcr-avg' : '.bcr-prob').bottom }"""), "not below the model breakdown"
            p.evaluate("document.querySelector('#simHeadline').scrollIntoView()")
            t.shot(20, "lock-pick")
        p.click("#simLockPick button")
        p.wait_for_selector("#simLockPick a:visible")
        assert "Locked: " + team in box.inner_text(), box.inner_text()
        assert len(sent("/picks")) == 1
        body = sent("/picks")[0]
        assert (body["game_id"], body["selection"], body["market_type"], body["odds_snapshot"], body["units"], body["line_snapshot"]) == ("g1", team, "h2h", -140, 1, None), body
        t.layout("#simLockPick a")
        if sport == "nfl":
            t.shot(21, "lock-pick-done")
        t.ctx.close()


def lock_price_moved(b, n, w):
    t = Tab(b, n, w, True)
    board("nfl")
    routes[("POST", "/picks")] = 409, {"error": "You already have this pick", "code": "DUPLICATE_PICK"}
    p = t.go("/nfl-simulator/")
    finish(p, "nfl")
    p.wait_for_selector("#simLockPick button:visible")
    board("nfl", -155)
    p.click("#simLockPick button")
    p.wait_for_function("/price moved/.test(document.querySelector('#simLockPick').innerText)")
    assert "\u2212155" in p.inner_text("#simLockPick") and not sent("/picks")
    p.click("#simLockPick button")
    p.wait_for_function("/already have this pick/.test(document.querySelector('#simLockPick').innerText)")
    assert sent("/picks")[0]["odds_snapshot"] == -155
    t.ctx.close()


def lock_never_after_start(b, n, w):
    t = Tab(b, n, w, True)
    board("nfl")
    p = t.go("/nfl-simulator/")
    finish(p, "nfl")
    p.wait_for_selector("#simLockPick button:visible")
    board("nfl", start="2020-01-02T21:30:00.000Z")
    p.click("#simLockPick button")
    p.wait_for_function("/not saved/.test(document.querySelector('#simLockPick').innerText)")
    finish(p, "nfl")
    p.wait_for_timeout(1200)
    assert not p.locator("#simLockPick").count() and not sent("/picks")
    t.ctx.close()


def lock_signed_out(b, n, w):
    t = Tab(b, n, w, False)
    board("nfl")
    p = t.go("/nfl-simulator/")
    finish(p, "nfl")
    p.wait_for_selector("#simLockPick button:visible")
    p.click("#simLockPick button")
    p.wait_for_url("**/register/**", wait_until="commit")
    assert "return=%2Fsportsbook%2F%3Fsimpick%3D1" in p.url, p.url
    p.wait_for_load_state("domcontentloaded")
    assert p.evaluate("JSON.parse(localStorage.tmr_sim_pick_intent).selection") == SIMS["nfl"][1]
    assert not sent("/picks")
    t.ctx.close()


OPT = [{"key": "slate_pass_7d", "name": "7 Day Slate Pass", "amount": "$9.99", "unit": "for 7 days", "blurb": "Everything in TMR Pro for one week.", "cta": "Get 7 days"},
       {"key": "sim_monthly", "name": "Simulator Pass", "amount": "$14.99", "unit": "a month", "blurb": "Unlimited simulator runs.", "cta": "Get the Simulator Pass"},
       {"key": "pro_annual_349", "name": "TMR Pro Yearly", "amount": "$349", "unit": "a year", "blurb": "Everything in TMR Pro for a year.", "cta": "Go yearly"}]


def email_checkout(plan):
    def case(b, n, w):
        t = Tab(b, n, w, False, offer={"email_checkout": True})
        p = t.go("/premium/?ref=Marcus")
        p.wait_for_function("/Enter your email/.test(document.querySelector('#proSigninHow').textContent)")
        if plan == "annual":
            p.click("[data-hero-plan=annual]")
        p.click("#proHeroCta")
        p.wait_for_selector("#proEmailDialog[open]")
        assert {"monthly": "$49.99", "annual": "$500"}[plan] in p.inner_text("#pedPlan"), p.inner_text("#pedPlan")
        t.layout("#pedEmail, #pedGo, #pedLogin, #pedClose")
        t.shot(40, "checkout-first-" + plan)
        p.fill("#pedEmail", "buyer@gmail.con")
        p.click("#pedGo")
        p.wait_for_selector("#pedMsg button:visible")
        assert "buyer@gmail.com" in p.inner_text("#pedMsg") and not sent("/auth/pro-start")
        p.click("#pedMsg button")
        assert p.input_value("#pedEmail") == "buyer@gmail.com"
        p.click("#pedGo")
        p.wait_for_url("**/__stripe")
        s = sent("/auth/pro-start")
        assert len(s) == 1 and s[0]["email"] == "buyer@gmail.com" and s[0]["referredByUsername"] == "Marcus" and s[0]["company_website"] == "", s
        u = sent("/premium/upgrade")
        assert len(u) == 1 and u[0]["_auth"] and u[0]["billing_period"] == {"monthly": "monthly", "annual": "yearly"}[plan], u
        assert p.evaluate("localStorage.tmr_pro_setup") == "91"
        t.close()
    case.__name__ = "email_checkout_" + plan
    return case


def email_checkout_refused(b, n, w):
    # An address that already has an account signs in and keeps the plan. A closed door falls back to the ordinary sign up.
    t = Tab(b, n, w, False, offer={"email_checkout": True}, fail={"/auth/pro-start": (409, {"error": "x", "code": "ACCOUNT_EXISTS"})})
    p = t.go("/premium/")
    p.wait_for_function("/Enter your email/.test(document.querySelector('#proSigninHow').textContent)")
    p.click("#proHeroCta")
    p.fill("#pedEmail", "buyer@example.com")
    p.click("#pedGo")
    p.wait_for_selector("#pedMsg button:visible")
    assert "already has an account" in p.inner_text("#pedMsg") and not sent("/premium/upgrade")
    state["fail"]["/auth/pro-start"] = (409, {"error": "x", "code": "USE_SIGNUP"})
    p.click("#pedGo")
    p.wait_for_url("**/register/**", wait_until="commit")
    assert "plan=monthly" in p.url and not sent("/premium/upgrade"), p.url
    t.ctx.close()


def optional_plans(b, n, w):
    t = Tab(b, n, w, True)
    p = t.go("/premium/")
    until(lambda: any(x[1] == "/premium/checkout-status" for x in list(log)), "plan list read", p)
    p.wait_for_timeout(400)
    assert not p.locator("#pmOptPlans").is_visible()
    t.close()
    t = Tab(b, n, w, True, offer={"optional_plans": OPT})
    p = t.go("/premium/")
    p.wait_for_selector("[data-opt-plan]:visible")
    assert p.locator("[data-opt-plan]").count() == 3
    t.layout("[data-opt-plan]")
    p.locator("#pmOptPlans").scroll_into_view_if_needed()
    t.shot(41, "optional-plans")
    p.click("[data-opt-plan=slate_pass_7d]")
    p.wait_for_url("**/__stripe")
    assert sent("/premium/upgrade")[0]["plan"] == "slate_pass_7d", sent("/premium/upgrade")
    t.close()


def finish_account(b, n, w):
    t = Tab(b, n, w, False)
    p = t.go("/account/finish/")
    p.wait_for_selector("#finLogin:visible")
    assert not p.locator("#finForm").is_visible()
    t.close()
    t = Tab(b, n, w, True)
    t.ctx.add_init_script("localStorage.tmr_pro_setup = '7'")
    p = t.go("/account/finish/?next=" + "https%3A%2F%2Fevil.example%2Fx")
    p.wait_for_selector("#finForm:visible")
    t.layout("#finName, #finPass, #finShow, #finGo, #finLater")
    t.shot(42, "finish-account")
    p.fill("#finName", "no spaces")
    p.click("#finGo")
    assert "3 to 50" in p.inner_text("#finMsg") and not sent("/auth/pro-start/finish")
    p.fill("#finName", "Marcus_1")
    p.fill("#finPass", "long enough 1")
    p.click("#finShow")
    assert p.get_attribute("#finPass", "type") == "text"
    state["fail"] = {"/auth/pro-start/finish": (409, {"error": "That username is taken. Try another.", "code": "USERNAME_TAKEN"})}
    p.click("#finGo")
    p.wait_for_function("/taken/.test(document.querySelector('#finMsg').textContent)")
    t.shot(43, "finish-name-taken")
    state.pop("fail")
    t.errors[:] = [e for e in t.errors if "409" not in e]
    p.click("#finGo")
    p.wait_for_url("**/premium/", wait_until="commit")
    assert p.url.startswith(ORIGIN), p.url
    assert sent("/auth/pro-start/finish")[-1]["username"] == "Marcus_1"
    p.wait_for_load_state("domcontentloaded")
    assert p.evaluate("JSON.parse(localStorage.currentUser).username") == "Marcus_1"
    t.close()


def unit_calculator(b, n, w):
    t = Tab(b, n, w, False)
    p = t.go("/premium/")
    p.wait_for_selector("#proHeroPrice .pmo-opt:visible")
    p.click(".cost-check summary")
    for stake in ("10", "25", "50", "100", "250"):
        p.click("[data-unit-btn='%s']" % stake)
        note = p.inner_text("#pmUnitNote").lower()
        assert "free" not in note and "\u2014" not in note and len(note) > 40, note
        if stake == "10":
            assert p.inner_text("#pmUnitMo").startswith("5.00")
            p.locator("#pmValueCalc").scroll_into_view_if_needed()
            t.shot(44, "unit-calculator")
    t.layout("#pmValueCalc [data-unit-btn], #pmUnitInput")
    t.close()


def card_link(b, n, w):
    t = Tab(b, n, w, True, sub=sub())
    p = t.go("/premium/?card=updated")
    p.wait_for_function("/Your card is updated/.test(document.body.innerText)")
    t.close()
    t = Tab(b, n, w, True, sub=sub())
    p = t.go("/premium/?card=update")
    p.wait_for_function("/last payment did not go through/.test(document.body.innerText)")
    routes[("POST", "/premium/portal")] = (200, {"url": "/__stripe"})
    p.click("text=Update my card")
    p.wait_for_url("**/__stripe")
    t.close()


run([email_checkout("monthly"), email_checkout("annual"), email_checkout_refused, optional_plans, finish_account, unit_calculator, card_link,
     checkout("monthly"), checkout("annual"), signed_out("monthly"), signed_out("annual"), offer_unreadable, member_never_sees_prices,
     register_form, typo_can_be_kept, home_sim_button, anon_gate, failed_run_is_not_spent, lock_member,
     lock_price_moved, lock_never_after_start, lock_signed_out])
