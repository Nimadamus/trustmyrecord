"""Packet 30 browser test: tips in The Root Zoo, "+N TMR earned!", and the bonus simulator run.

Run: python -B tests/pro-packet30-client.py [--shots DIR] [case names]
"""
import importlib.util
import sys
from pathlib import Path

import client_harness as harness
from client_harness import *  # noqa: F401,F403

# The feed fixtures are packet 29's. Load them without running that file's cases.
_run, harness.run = harness.run, lambda *a, **k: None
_spec = importlib.util.spec_from_file_location("p29", Path(__file__).with_name("pro-packet29-client.py"))
p29 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(p29)
harness.run = _run

TERMS = ("These terms govern the TMR balance you earn inside TrustMyRecord: a free, closed-loop participation reward. "
         "That balance has no monetary value, cannot be bought or cashed out, and is not an investment. The separate TMR Coin token "
         "on the Base blockchain is not governed by these terms and is not connected to your balance.")
OFFER = {"cost": 25, "dailyLimit": 1, "canRedeem": True}
LINE = "Have 25+ TMR Coins? Redeem 1 bonus run"


def reply(i, uid, name, text, **k):
    return {"id": i, "user_id": uid, "username": name.lower(), "display_name": name, "content": text, "created_at": p29.ago(minutes=3),
            "parent_id": None, "likes_count": 0, "liked": False, "replies": [], **k}


def coins(balance=267, totals=None, tip=None):
    """The coin half of the server. A repeated key is a replay and moves nothing."""
    have = {"balance": balance, "keys": {}, "totals": dict(totals or {})}

    def send(body):
        key, spot = body["idempotencyKey"], "%s:%s" % (body["targetType"], body["targetId"])
        if tip:
            bad = tip(body)
            if bad:
                return bad
        replay = key in have["keys"]
        if not replay:
            have["keys"][key] = True
            have["balance"] -= body["amount"]
            have["totals"][spot] = have["totals"].get(spot, 0) + body["amount"]
        return 200, {"amount": body["amount"], "balance_after": have["balance"], "was_replay": replay, "tip_total": have["totals"][spot]}

    # The harness matches on the path alone, so every total is served and a card reads only its own id.
    routes.update({
        ("GET", "/coins/balance"): lambda b: (200, {"balance": have["balance"], "is_frozen": False}),
        ("GET", "/coins/terms"): (200, {"version": "1.1.0", "summary": TERMS}),
        ("GET", "/wallet/tips"): lambda b: (200, {"totals": {k.split(":")[1]: v for k, v in have["totals"].items()}}),
        ("POST", "/wallet/tip"): send,
    })
    return have


def feed():
    p29.zoo(saved={"polls": True})
    items = routes[("GET", "/root-zoo")][1]["items"]
    mine = p29.post(4, "Fixture", "My own take on the Colts.", "NFL")
    mine["user_id"] = 7
    bot = p29.post(5, "TMRBot", "Official note from the desk.", None)
    bot["author_is_official_bot"] = True
    items += [mine, bot]
    items[0]["comments_count"] = 3
    items[0]["replies"] = {"total": 3, "comments": [reply(301, 52, "Dana", "Corner depth is the issue."), reply(302, 7, "Fixture", "Agree."),
                                                      reply(303, 53, "Desk", "Noted.", is_official_bot=True)]}
    day = routes[("GET", "/root-zoo/pick-activity")][1]["items"]
    own = p29.picks(7, "Fixture", [("Hawks -3", "Spread", "NBA", "Charlotte Hornets at Atlanta Hawks")])
    day.append(own)


def open_zoo(t):
    p = t.go("/root-zoo/")
    p.wait_for_selector("#stream article")
    p.wait_for_function("!!window.TMRCoins && /Bengals secondary/.test(stream.textContent)")
    p.wait_for_timeout(700)
    return p


def card(p, text):
    return p.locator("#stream article", has_text=text).first


def seen_toast(p, text):
    p.wait_for_function("t => { const e = document.getElementById('tmrcToast'); return e && e.classList.contains('is-on') && e.textContent === t }", arg=text)


def total(p, spot):
    return p.evaluate("k => { const e = document.querySelector(`[data-tip-total=\"${k}\"]`); return e && !e.hidden ? e.textContent.trim() : null }", spot)


def popover(p, t):
    p.wait_for_selector("dialog.tmrc-tip [data-tip]:not(:disabled)")
    assert [x.strip() for x in p.locator("dialog.tmrc-tip [data-tip]").all_text_contents()] == ["5 TMR", "10 TMR", "25 TMR"]
    assert p.text_content(".tmrc-terms").startswith(TERMS), "the exact terms are not on the tip surface"
    t.layout("dialog.tmrc-tip button")
    box = p.locator("dialog.tmrc-tip").bounding_box()
    view = p.evaluate("[innerWidth, innerHeight]")
    assert box["x"] >= 0 and box["y"] >= 0 and box["x"] + box["width"] <= view[0] + 1 and box["y"] + box["height"] <= view[1] + 1, box


def tip_post(b, n, w):
    t = Tab(b, n, w, True)
    feed()
    coins(totals={"feed_post:2": 15})
    p = open_zoo(t)
    assert not card(p, "My own take").locator('[data-a="tip"]').count(), "a member can tip their own post"
    assert not card(p, "Official note").locator('[data-a="tip"]').count(), "an official account can be tipped"
    until(lambda: total(p, "feed_post:2") == "15 TMR", "saved tip total", p)
    assert total(p, "feed_post:3") is None, "a card with no tips shows a total"
    t.layout("#stream article .actions button")
    card(p, "Lakers bench").scroll_into_view_if_needed()
    t.shot(1, "root-zoo-tip-totals")
    card(p, "Bengals secondary").locator('.actions [data-a="tip"]').click()
    popover(p, t)
    assert p.text_content("#tmrcTitle") == "Tip @marcus" and "267 TMR" in p.text_content(".tmrc-bal")
    t.shot(2, "tip-popover")
    p.click('dialog.tmrc-tip [data-tip="10"]')
    seen_toast(p, "You tipped @marcus 10 TMR")
    assert total(p, "feed_post:1") == "10 TMR"
    body = sent("/wallet/tip")
    assert len(body) == 1 and (body[0]["targetType"], body[0]["targetId"], body[0]["amount"]) == ("feed_post", 1, 10), body
    assert not p.locator("dialog.tmrc-tip").count()
    pill = p.locator("#navCoinBalance")
    assert not pill.count() or pill.text_content() == "257", "the header count did not move"
    t.shot(3, "tip-sent")
    t.close()


def tip_pick_and_reply(b, n, w):
    t = Tab(b, n, w, True)
    feed()
    coins()
    p = open_zoo(t)
    # A day of picks opens on a tap.
    p.evaluate("document.querySelectorAll('#stream details').forEach(d => d.open = true)")
    p.wait_for_timeout(300)
    own = p.locator('#stream [data-a="tip"][data-v^="pick:9070"]')
    assert not own.count(), "a member can tip their own pick"
    pick = p.locator('#stream [data-a="tip"][data-v^="pick:9510"]').first
    pick.scroll_into_view_if_needed()
    t.layout(".qacts button")
    pick.click()
    popover(p, t)
    p.click('dialog.tmrc-tip [data-tip="5"]')
    seen_toast(p, "You tipped @dana 5 TMR")
    assert total(p, "pick:9510") == "5 TMR"
    t.shot(4, "pick-tip")
    rows = p.evaluate("[...document.querySelectorAll('[data-ic-tip]')].map(e => e.dataset.icTip)")
    assert rows == ["301"], rows
    p.locator('#stream button[aria-expanded="false"]', has_text="3").first.click()
    tip = p.locator('[data-ic-tip="301"]')
    tip.scroll_into_view_if_needed()
    t.layout("[data-ic-tip]")
    tip.click()
    popover(p, t)
    t.shot(5, "reply-tip-popover")
    p.click('dialog.tmrc-tip [data-tip="5"]')
    until(lambda: len(sent("/wallet/tip")) == 2, "reply tip", p)
    until(lambda: total(p, "feed_comment:301") == "5 TMR", "reply total", p)
    assert [(x["targetType"], x["targetId"]) for x in sent("/wallet/tip")] == [("pick", 9510), ("feed_comment", 301)]
    assert sent("/wallet/tip")[1]["amount"] == 5
    t.close()


def tip_retry(b, n, w):
    """A refused tip explains itself, keeps the popover open, and trying again reuses the same key."""
    t = Tab(b, n, w, True)
    feed()
    tries = []

    def once(body):
        tries.append(body["idempotencyKey"])
        return (400, {"error": "You have reached today's tipping limit."}) if len(tries) == 1 else None
    coins(tip=once)
    p = open_zoo(t)
    card(p, "Bengals secondary").locator('.actions [data-a="tip"]').click()
    popover(p, t)
    p.click('dialog.tmrc-tip [data-tip="25"]')
    p.wait_for_function("document.querySelector('.tmrc-err')?.textContent")
    assert p.text_content(".tmrc-err") == "You have reached today's tipping limit." and total(p, "feed_post:1") is None
    p.click('dialog.tmrc-tip [data-tip="25"]')
    seen_toast(p, "You tipped @marcus 25 TMR")
    assert len(tries) == 2 and tries[0] == tries[1], tries
    p.locator("body").press("Escape")
    # A closed popover gives the button back.
    again = card(p, "Bengals secondary").locator('.actions [data-a="tip"]')
    again.click()
    popover(p, t)
    p.keyboard.press("Escape")
    p.wait_for_function("!document.querySelector('dialog.tmrc-tip')")
    assert again.is_enabled()
    t.errors[:] = [e for e in t.errors if "/wallet/tip" not in e]  # the refusal above is on purpose
    t.close()


def tip_short_balance(b, n, w):
    t = Tab(b, n, w, True)
    feed()
    coins(balance=7)
    p = open_zoo(t)
    card(p, "Bengals secondary").locator('.actions [data-a="tip"]').click()
    p.wait_for_selector("dialog.tmrc-tip [data-tip]:not(:disabled)")
    assert p.locator("dialog.tmrc-tip [data-tip]:not(:disabled)").count() == 1
    t.close()


def signed_out(b, n, w):
    t = Tab(b, n, w, False)
    feed()
    coins(totals={"feed_post:2": 15})
    p = open_zoo(t)
    assert not p.locator('[data-a="tip"], [data-ic-tip]').count(), "a guest sees Tip"
    until(lambda: total(p, "feed_post:2") == "15 TMR", "guest sees totals", p)
    t.layout("#stream article .actions button")
    t.close()


def earned_toast(b, n, w):
    t = Tab(b, n, w, True)
    feed()
    coins()
    routes[("POST", "/feed")] = (201, {"post": {"id": 99}, "earned": {"rule": "feed_post_daily", "amount": 5, "balance_after": 272}})
    p = open_zoo(t)
    p.evaluate("void api.request('/feed', {method: 'POST', body: {content: 'x'}})")
    seen_toast(p, "+5 TMR earned!")
    pill = p.locator("#navCoinBalance")
    assert not pill.count() or pill.text_content() == "272"
    t.shot(6, "earned-toast")
    p.wait_for_timeout(4200)
    assert not p.evaluate("document.getElementById('tmrcToast').classList.contains('is-on')")
    routes[("POST", "/feed")] = (201, {"post": {"id": 100}, "earned": None})
    p.evaluate("void api.request('/feed', {method: 'POST', body: {content: 'y'}})")
    p.wait_for_timeout(400)
    assert not p.evaluate("document.getElementById('tmrcToast').classList.contains('is-on')"), "a toast with nothing earned"
    t.close()


def meter(balance, offer, held=False, **k):
    return 200, {"metered": True, "freeAvailable": False, "remaining": 0, "cost": 5, "balance": balance, "bonusRunHeld": held,
                 "bonusRun": offer, "proRequired": True, **k}


def gate(p):
    p.wait_for_function("window.TMRSimGate && TMRSimGate.isLoggedIn()")
    p.evaluate("void TMRSimGate.authorizeRun({trigger: 'test'}).then(r => { window.answer = r })")


def bonus_redeem(b, n, w):
    t = Tab(b, n, w, True)
    coins(balance=267)
    routes[("GET", "/simulator-runs/status")] = meter(267, OFFER)
    tries = []

    def redeem(body):
        tries.append(body["idempotencyKey"])
        if len(tries) == 1:
            return 503, {"error": "Please try again in a moment."}
        return 200, {"redemption": {"id": 1}, "was_replay": False, "balance_after": 242}
    routes[("POST", "/coins/catalog/bonus_sim_run/redeem")] = redeem
    routes[("POST", "/simulator-runs/start")] = (200, {"runId": 41, "isFree": True, "isBonus": True, "balance": 242})
    p = t.go("/nba-simulator/")
    gate(p)
    p.wait_for_selector("#tsgBonusBtn")
    assert p.text_content("#tsgBonusBtn") == LINE and p.text_content(".tsg-bonus-terms") == TERMS
    p.locator("#tsgBonusBtn").scroll_into_view_if_needed()
    t.layout("#tsgBonusBtn, #tsgMeterPro")
    t.shot(7, "free-run-used-bonus-offer")
    p.click("#tsgBonusBtn")
    p.wait_for_selector("#tsgBonusErr:not([hidden])")
    assert "try again" in p.text_content("#tsgBonusErr").lower()
    p.click("#tsgBonusBtn")
    p.wait_for_function("window.answer !== undefined")
    assert len(sent("/simulator-runs/start")) == 1 and tries[0] == tries[1]
    start = {k: v for k, v in sent("/simulator-runs/start")[0].items() if k != "_auth"}
    assert not any(x in str(start).lower() for x in ("coin", "bonus", "tmr_")), start  # the simulator is told nothing about coins
    assert not p.locator("#tsgBonusBtn").count()
    t.errors[:] = [e for e in t.errors if "/redeem" not in e]
    t.close()


def bonus_states(b, n, w):
    for balance, offer, held, want in ((7, {**OFFER, "canRedeem": False}, False, "short"), (100, {**OFFER, "canRedeem": False}, False, "used"),
                                       (100, None, False, "off"), (242, {**OFFER, "canRedeem": False}, True, "held")):
        t = Tab(b, n, w, True)
        coins(balance=balance)
        routes[("GET", "/simulator-runs/status")] = meter(balance, offer, held)
        routes[("POST", "/simulator-runs/start")] = (200, {"runId": 42, "isFree": True, "isBonus": True, "balance": balance})
        p = t.go("/nba-simulator/")
        gate(p)
        if want == "held":
            p.wait_for_function("window.answer !== undefined")
            assert len(sent("/simulator-runs/start")) == 1 and not p.locator("#tsgMeterPro").count()
        else:
            p.wait_for_selector("#tsgMeterPro")
            p.wait_for_timeout(500)
            if want == "short":
                assert p.get_attribute("#tsgBonus a", "href") == "/wallet/rewards/" and "You have 7 TMR." in p.text_content("#tsgBonus")
            elif want == "used":
                assert "already redeemed today" in p.text_content("#tsgBonus") and not p.locator("#tsgBonusBtn").count()
            else:
                assert not p.locator("#tsgBonus").count()
            t.layout("#tsgBonus a, #tsgMeterPro")
        t.close()


def top(p, sel):
    """Bring a section under the fixed header."""
    p.evaluate("s => { const e = document.querySelector(s); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 150); }", sel)
    p.wait_for_timeout(200)


def catalog():
    routes[("GET", "/coins/catalog")] = (200, {"redemption_available": True, "items": [
        {"key": "bonus_sim_run", "label": "Bonus Simulator Run", "coins_cost": 25, "category": "simulator", "daily_limit": 1, "is_available": True, "status": "available",
         "description": "One extra run on any TMR simulator after your free run is used. It stays in your wallet until you use it. One per day."}]})
    routes[("GET", "/coins/redemptions")] = (200, {"redemptions": []})
    routes[("GET", "/coins/rewards")] = (200, {"rewards": [{"key": k, "label": k, "coins": c, "daily_limit": 1, "repeating": True} for k, c in (
        ("pick_first_daily", 5), ("pickem_entry", 5), ("pickem_win", 10), ("trivia_session_completed", 5), ("poll_vote_daily", 2), ("feed_post_daily", 5))]})


def store(b, n, w):
    t = Tab(b, n, w, True)
    coins()
    catalog()
    routes[("POST", "/coins/catalog/bonus_sim_run/redeem")] = (200, {"redemption": {"id": 1}, "was_replay": False, "balance_after": 242})
    p = t.go("/wallet/rewards/")
    p.on("dialog", lambda d: d.accept())
    p.wait_for_selector(".catalog-card")
    p.wait_for_selector("#coinTerms:not([hidden])")
    assert p.text_content("#coinTerms") == TERMS and "25 coins" in p.text_content(".catalog-card")
    p.wait_for_timeout(600)
    t.layout(".redeem-btn")
    top(p, ".catalog-card")
    t.shot(8, "tmr-store-bonus-run")
    p.click(".redeem-btn")
    p.wait_for_selector("text=Your bonus run is ready.")
    assert p.get_attribute(".catalog-card a.redeem-btn", "href") == "/sports-simulators/"
    assert len(sent("/coins/catalog/bonus_sim_run/redeem")) == 1
    pill = p.locator("#navCoinBalance")
    assert not pill.count() or pill.text_content() == "242"
    t.layout(".redeem-btn")
    t.close()


def wallet(b, n, w):
    t = Tab(b, n, w, True)
    coins()
    catalog()
    p = t.go("/wallet/")
    p.click('.tab[data-pane="earn"]')
    p.wait_for_selector("#earnList [data-daily]")
    assert p.locator("#earnList [data-daily]").count() == 6
    p.wait_for_selector("#coinTerms:not([hidden])")
    assert p.text_content("#coinTerms") == TERMS
    p.wait_for_timeout(600)
    t.layout("#earnList .btn")
    top(p, "#pane-earn")
    t.shot(9, "wallet-daily-rewards")
    p.click('.tab[data-pane="spend"]')
    p.wait_for_selector("#spendBonusRun:not([hidden])")
    t.layout("#spendBonusRun .btn")
    p.locator("#spendBonusRun").scroll_into_view_if_needed()
    t.shot(10, "wallet-spend")
    t.close()
    # With the rules and the item switched off the page says nothing about them.
    t = Tab(b, n, w, True)
    coins()
    routes[("GET", "/coins/rewards")] = (200, {"rewards": []})
    routes[("GET", "/coins/catalog")] = (200, {"items": []})
    p = t.go("/wallet/")
    p.wait_for_selector("#coinTerms:not([hidden])")
    p.wait_for_timeout(500)
    assert not p.locator("#earnList [data-daily]").count()
    p.click('.tab[data-pane="spend"]')
    assert p.locator("#spendBonusRun").is_hidden()
    t.close()


if __name__ == "__main__":
    harness.run([tip_post, tip_pick_and_reply, tip_retry, tip_short_balance, signed_out, earned_toast, bonus_redeem, bonus_states, store, wallet])
