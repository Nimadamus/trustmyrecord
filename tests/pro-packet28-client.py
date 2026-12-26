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
    t.layout("#usernameValue, #emailValue, #passwordValue, .pw-toggle, #submitBtn")
    if w < 800:
        r = p.evaluate("['usernameValue','submitBtn'].map(i => document.getElementById(i).getBoundingClientRect().bottom)")
        assert r[1] <= 844, r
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
    assert "Did you mean gmail.com?" in p.inner_text("#emailTypo") and not sent("/auth/signup")
    p.click("#emailTypo")
    assert p.input_value("#emailValue") == "sample@gmail.com"
    p.click("#submitBtn")
    until(lambda: sent("/auth/signup"), "sign up request", p)
    e = sent("/auth/signup")[0]
    assert e["email"] == "sample@gmail.com" and e["password"] == "Test1234!", sorted(e)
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


run([checkout("monthly"), checkout("annual"), signed_out("monthly"), signed_out("annual"), offer_unreadable, member_never_sees_prices,
     register_form, typo_can_be_kept, home_sim_button, anon_gate, failed_run_is_not_spent])
