"""Packet 33 browser test: the Daily Pick'em entry (side column, slim row), its quick window, the share card and every state
of the day, plus the feed standing first on the page. Reuses the packet 32 feed fixture.

Run: python -B tests/pro-packet33-client.py [--shots DIR] [engine] [width] [case names]
"""
from pathlib import Path

_p32 = (Path(__file__).with_name("pro-packet32-client.py")).read_text(encoding="utf-8")
exec(compile(_p32.split("def five_actions")[0].replace("__file__", repr(str(Path(__file__)))), "pro-packet32-client.py", "exec"))
DEFAULT.update(daily=True)
FRESH = {"wins": 0, "losses": 0, "pushes": 0, "streak": 0}
HOT = {"wins": 9, "losses": 4, "pushes": 0, "streak": 4}
COLD = {"wins": 2, "losses": 6, "pushes": 0, "streak": 0}
RAIL, STRIP, WINDOW = "#pickemRail .pkrail", "#daily .ditem", "dialog.quickpick[open]"
BUTTONS = "#daily button, #pickemRail button, dialog[open] button, dialog[open] a"


def slot(i, sport, away, home, hours, **k):
    lined = {"spread": {"away": -2.5, "home": 2.5, "my_call": None, "my_line": None, "my_call_at": None, "total": 0, "away_pct": None, "home_pct": None, "result": None},
             "totals": {"line": 47.5, "my_call": None, "my_line": None, "my_call_at": None, "total": 0, "over_pct": None, "under_pct": None, "result": None}}
    return {"id": i, "sport": sport, "away_team": away, "home_team": home, "starts_at": (NOW + timedelta(hours=hours)).isoformat(),
            "winner": None, "away_score": None, "home_score": None, "locked": hours <= 0, "total": 0, "away_pct": None, "home_pct": None,
            "my_call": None, "my_line": None, "my_call_at": None, "result": None, **(lined if sport != "NHL" else {}), **k}


def slate(hours=(3, 5, 6), me=FRESH):
    return {"date": TODAY, "me": dict(me), "today": {"picked": False, "locked": False, "shared": None}, "games": [
        slot("g2", "NFL", "Cincinnati Bengals", "Indianapolis Colts", hours[0]), slot("g1", "NBA", "Portland Trail Blazers", "Washington Wizards", hours[1]),
        slot("g9", "NHL", "Boston Bruins", "New York Rangers", hours[2])]}


def choose(d, body):
    """One pick a day: the new one replaces the old, at the line the member saw."""
    for g in d["games"]:
        g["my_call"] = None
        for m in ("spread", "totals"):
            if m in g:
                g[m].update(my_call=None, my_line=None, my_call_at=None)
    g = next(g for g in d["games"] if g["id"] == body["game_id"])
    kind = body.get("market_type")
    (g["spread"] if kind == "spread" else g["totals"] if kind == "total" else g).update(my_call=body["side"], my_line=body.get("line"), my_call_at=NOW.isoformat())
    d["today"].update(picked=True, shared=None)


def day(b, n, w, d=None, member=True, path="/root-zoo/", prefs=None):
    """The feed with today's card on it. Posting a pick puts a real card on the feed the way the server does."""
    t = Tab(b, n, w, member)
    watch(t.page)
    store, s, _ = account()
    store["prefs"].update(prefs or {})
    store["saved"] = bool(prefs)
    t.d = d or slate()
    feed = routes[("GET", "/root-zoo")][1]["items"]

    def pick(body):
        choose(t.d, body)
        return 200, json.loads(json.dumps(t.d))

    def publish(body):
        g = next(g for g in t.d["games"] if g["id"] == body["pickem_game_id"])
        m = g["spread"] if body["pickem_market"] == "spread" else g["totals"] if body["pickem_market"] == "total" else g
        feed.insert(0, {**post(900, "Fixture", body["content"], g["sport"]), "user_id": 7, "created_at": NOW.isoformat(), "can_remove": True,
                        "pickem": {**{k: g[k] for k in ("sport", "away_team", "home_team", "starts_at", "away_score", "home_score", "locked")}, "date": TODAY,
                                   "game_id": g["id"], "final": bool(g["winner"]), "market_type": body["pickem_market"], "side": m["my_call"], "line": m["my_line"], "result": None}})
        t.d["today"]["shared"] = 900
        return 201, {"id": 900}
    routes[("GET", "/root-zoo/daily-pickem")] = lambda _: (200, json.loads(json.dumps(t.d)))
    routes[("POST", "/root-zoo/daily-pickem/pick")] = pick
    routes[("POST", "/feed")] = publish
    p = t.go(path)
    p.wait_for_selector("#stream article, .pickem")
    p.wait_for_timeout(500)
    p.evaluate("""() => { window.seenEvents = []; const a = window.TMRAnalytics = window.TMRAnalytics || {}; const was = a.trackEvent;
        a.trackEvent = function (n, x) { window.seenEvents.push([n, x]); return was && was.apply(this, arguments); }; }""")
    return t, p


def wide(p):
    return p.viewport_size["width"] > 810


def home(p):
    return RAIL if wide(p) else STRIP


def surface(p):
    return "desktop_right_rail" if wide(p) else "mobile_strip"


def tracked(p):
    return [[n, x["surface"]] for n, x in p.evaluate("window.seenEvents") if n.startswith("pickem_")]


def open_quick(p):
    p.click(home(p) + " [data-a=quickPick]")
    p.wait_for_selector(WINDOW)
    p.wait_for_timeout(350)


def one_place(p):
    """Exactly one entry on the page, in the place this width calls for, and the slim row stays slim."""
    seen = p.evaluate("s => s.map(q => [...document.querySelectorAll(q)].filter(e => e.offsetParent !== null).length)", [RAIL, STRIP])
    assert seen == ([1, 0] if wide(p) else [0, 1]), seen
    assert not p.locator("#pickem").count(), "nothing left in the feed column"
    if not wide(p):
        h = p.locator("#daily .daily").bounding_box()["height"]
        assert h <= 68, h


def feed_first(b, n, w):
    t, p = day(b, n, w)
    one_place(p)
    top = p.locator("#stream article").first.bounding_box()["y"]
    fold = p.viewport_size["height"]
    print("   first post starts at", round(top), "of", fold, flush=True)
    assert top < fold - 80, top
    t.layout(BUTTONS)
    text = p.text_content(home(p))
    assert "Make Today" in text and "ocks" in text, text
    assert "0-0" not in text and "streak" not in text.lower() and "fans" not in text, text
    if wide(p):
        side = p.evaluate("document.querySelector('#pickemRail').parentElement.firstElementChild.id")
        assert side == "pickemRail", "first in the side column"
    assert not p.evaluate("[...document.querySelectorAll('#stream .pkrail, #stream .ditem, #stream .contest')].length"), "no promos between posts"
    t.shot(1, "feed-before-pick")
    t.close()


def pick_then_done(b, n, w):
    t, p = day(b, n, w)
    open_quick(p)
    assert p.locator(WINDOW + " .pickem li").count() == 3
    t.layout(BUTTONS)
    box = p.locator(WINDOW).bounding_box()
    if not wide(p):
        assert abs(box["y"] + box["height"] - 844) <= 1 or w >= 800, box
        assert box["x"] == 0 and box["width"] == w, box
    assert not p.evaluate("CSS.supports('overscroll-behavior', 'contain')") or p.evaluate("getComputedStyle(document.querySelector('dialog.quickpick')).overscrollBehaviorY") in ("contain", "none")
    t.shot(2, "quick-pick")
    # Keyboard stays inside the window.
    if wide(p):
        for _ in range(30):
            p.keyboard.press("Tab")
            assert p.evaluate("document.activeElement === document.body || document.querySelector('dialog[open]').contains(document.activeElement)")
    p.click(WINDOW + ' [data-v^="spread|away|-2.5|g2"]')
    until(lambda: "You’re on Bengals -2.5" in p.text_content(WINDOW), "the pick lands", p)
    assert sent("/root-zoo/daily-pickem/pick")[0]["line"] == -2.5 and not sent("/feed"), "nothing is posted"
    assert "Nothing is posted unless you choose to share" in p.text_content(WINDOW)
    t.layout(BUTTONS)
    t.shot(3, "pick-saved")
    p.click(WINDOW + ' .pkacts [data-a=close]')
    p.wait_for_timeout(300)
    one_place(p)
    text = p.text_content(home(p))
    assert "Bengals -2.5" in text and "Share" in text and "Make Today" not in text, text
    assert p.evaluate("document.activeElement?.dataset?.a") == "quickPick", "focus comes back"
    assert tracked(p) == [["pickem_entry_opened", surface(p)], ["pickem_submitted", surface(p)]], tracked(p)
    t.layout(BUTTONS)
    t.shot(4, "feed-after-pick")
    # Switch it: still one pick.
    open_quick(p)
    p.click(WINDOW + " [data-a=quickChange]")
    p.click(WINDOW + ' [data-v="home:g9"]')
    until(lambda: "You’re on Rangers" in p.text_content(WINDOW), "switched", p)
    assert "Bengals -2.5" not in p.text_content(home(p))
    t.close()


def share_with_take(b, n, w):
    d = slate(me=HOT)
    choose(d, {"game_id": "g2", "side": "away", "market_type": "spread", "line": -2.5})
    t, p = day(b, n, w, d)
    before = order(p)
    p.click(home(p) + " [data-a=sharePick]")
    p.wait_for_selector("#sharePick")
    p.wait_for_timeout(350)
    assert "Verified pick" in p.text_content(WINDOW) and not sent("/feed")
    assert not p.locator(WINDOW + " .pcard input, " + WINDOW + " .pcard textarea, " + WINDOW + " .pcard [contenteditable]").count()
    p.fill("#quickTake", "Burrow in a dome. <b>Give me the points.</b>")
    t.layout(BUTTONS)
    t.shot(5, "share-pick")
    # Leaving posts nothing, and the words are kept.
    p.click(WINDOW + " [data-a=quickDone]")
    p.click(WINDOW + " .pkacts [data-a=close]")
    p.wait_for_timeout(200)
    assert not sent("/feed") and order(p) == before
    p.click(home(p) + " [data-a=sharePick]")
    p.wait_for_selector("#sharePick")
    assert p.input_value("#quickTake").startswith("Burrow in a dome")
    p.evaluate("() => { const b = document.querySelector('#sharePick .gold'); b.click(); b.click(); }")
    until(lambda: p.locator('#stream [data-key="post:900"] .pcard').count() == 1, "the card is on the feed", p)
    assert len(sent("/feed")) == 1, "a double tap is one post"
    x = {k: v for k, v in sent("/feed")[0].items() if k != "_auth"}
    assert x == {"content": "Burrow in a dome. <b>Give me the points.</b>", "context_source": "feed", "pickem_game_id": "g2", "pickem_market": "spread", "pickem_side": "away"}, x
    card = p.text_content('#stream [data-key="post:900"]')
    assert "Bengals -2.5" in card and "Verified pick" in card and "<b>Give me" in card, card
    until(lambda: "View" in p.text_content(home(p)), "the entry links the post", p)
    assert tracked(p)[-1] == ["pickem_shared_to_feed", surface(p)], tracked(p)
    p.wait_for_timeout(300)
    t.layout(BUTTONS + ", #stream .pcard a")
    p.evaluate("scrollTo(0,0)")
    t.shot(6, "shared-on-feed")
    p.locator('#stream [data-key="post:900"]').scroll_into_view_if_needed()
    p.evaluate("document.querySelector('#toast').style.visibility = 'hidden'")
    t.shot(7, "shared-card")
    p.evaluate("document.querySelector('#toast').style.visibility = ''")
    t.close()


def share_without_take(b, n, w):
    t, p = day(b, n, w)
    open_quick(p)
    p.click(WINDOW + ' [data-v="total|over|47.5|g2"]')
    p.wait_for_selector(WINDOW + " [data-a=sharePick]")
    p.click(WINDOW + " [data-a=sharePick]")
    p.click("#sharePick .gold")
    p.wait_for_selector('#stream [data-key="post:900"] .pcard')
    assert sent("/feed")[0]["content"] == "" and "Over 47.5" in p.text_content('#stream [data-key="post:900"]')
    assert "undefined" not in p.text_content("body") and "null" not in p.text_content('#stream [data-key="post:900"]')
    # Quoting a pick with no words still names it.
    p.click('#stream [data-key="post:900"] [data-a=quotePost]')
    p.wait_for_selector("#writer")
    assert "Over 47.5" in p.text_content("dialog[open]") and "undefined" not in p.text_content("dialog[open]"), p.text_content("dialog[open]")
    t.shot(16, "quote-a-pick")
    t.close()


def streaks(b, n, w):
    for me, want in ((HOT, True), (COLD, False), (FRESH, False), ({**HOT, "streak": 1}, False)):
        t, p = day(b, n, w, slate(me=me))
        text = p.text_content(home(p))
        assert bool(p.locator(home(p) + " [aria-label='4-win streak'], " + home(p) + " .pkrun").count()) == want, (me, text[:300])
        assert "2-6" not in text and "0-0" not in text
        if want:
            t.shot(8, "winning-run")
        t.close()


def closed_days(b, n, w):
    t, p = day(b, n, w, slate((-1, -2, -1)))
    assert "locked" in p.text_content(home(p)) and "Make Today" not in p.text_content(home(p))
    one_place(p)
    t.layout(BUTTONS)
    t.shot(9, "locked")
    t.close()
    d = slate((-1, 3, 4))
    choose(d, {"game_id": "g2", "side": "away", "market_type": "spread", "line": -2.5})
    d["today"]["locked"] = True
    t, p = day(b, n, w, d)
    assert "Locked in" in p.text_content(home(p))
    open_quick(p)
    assert not p.locator(WINDOW + " [data-a=quickChange]").count() and not p.locator(WINDOW + " [data-a=call]").count(), "a started pick cannot move"
    t.close()
    d = slate((-6, -5, -4), HOT)
    choose(d, {"game_id": "g2", "side": "away", "market_type": "spread", "line": -2.5})
    for g in d["games"]:
        g.update(winner="away", away_score=27, home_score=20, locked=True)
    d["games"][0]["spread"]["result"] = "won"
    d["today"]["locked"] = True
    t, p = day(b, n, w, d)
    assert "Won" in p.text_content(home(p)) and "Final 27-20" in p.text_content(home(p)), p.text_content(home(p))
    one_place(p)
    t.layout(BUTTONS)
    t.shot(10, "graded")
    t.close()
    t, p = day(b, n, w, {**slate(), "games": []})
    assert not p.evaluate("s => [...document.querySelectorAll(s)].some(e => e.offsetHeight)", RAIL + ", " + STRIP + ", #daily .daily"), "a day off hides it"
    t.shot(11, "day-off")
    t.close()


def errors(b, n, w):
    t, p = day(b, n, w)
    good = routes[("POST", "/root-zoo/daily-pickem/pick")]
    routes[("POST", "/root-zoo/daily-pickem/pick")] = (500, {"error": "We could not save that pick. Try again."})
    open_quick(p)
    p.click(WINDOW + ' [data-v="home:g9"]')
    until(lambda: "could not save" in p.text_content(WINDOW + " .error"), "says so", p)
    assert p.locator(WINDOW + " .error").is_visible() and p.locator(WINDOW + ' [aria-pressed=true]').count() == 0, "and shows no pick"
    t.shot(12, "error")
    routes[("POST", "/root-zoo/daily-pickem/pick")] = good
    p.click(WINDOW + ' [data-v="home:g9"]')
    until(lambda: "You’re on Rangers" in p.text_content(WINDOW), "the retry works", p)
    ok = routes[("POST", "/feed")]
    routes[("POST", "/feed")] = (409, {"error": "Your pick changed. Look at it again before sharing.", "code": "PICKEM_CHANGED"})
    p.click(WINDOW + " [data-a=sharePick]")
    p.fill("#quickTake", "Keep me")
    p.click("#sharePick .gold")
    until(lambda: "pick changed" in p.text_content(WINDOW + " .error"), "the share says why", p)
    assert p.input_value("#quickTake") == "Keep me"
    routes[("POST", "/feed")] = ok
    p.click("#sharePick .gold")
    p.wait_for_selector('#stream [data-key="post:900"]')
    t.errors[:] = [e for e in t.errors if "daily-pickem/pick" not in e and "/feed" not in e]
    t.close()


def ways_out(b, n, w):
    t, p = day(b, n, w)
    for how in ("escape", "backdrop", "button") + (() if wide(p) else ("swipe",)):
        open_quick(p)
        if how == "escape":
            p.keyboard.press("Escape")
        elif how == "backdrop":
            p.mouse.click(5, 5)
        elif how == "button":
            p.click(WINDOW + " .spread [data-a=close]")
        else:
            p.evaluate("""() => { const d = document.querySelector('dialog.quickpick'), f = (type, y) => {
                const e = new Event(type, {bubbles: true, cancelable: true}); e.touches = type === 'touchend' ? [] : [{clientX: 100, clientY: y}];
                d.querySelector('h2,h3').dispatchEvent(e); }; f('touchstart', 300); f('touchmove', 330); f('touchmove', 460); f('touchend', 460); }""")
        until(lambda: not p.locator(WINDOW).count(), how + " closes it", p)
        p.wait_for_timeout(150)
        assert p.evaluate("document.activeElement?.dataset?.a") == "quickPick", how + " gives focus back"
        assert not p.evaluate("document.querySelector('dialog').style.transform")
    assert not sent("/feed") and not sent("/root-zoo/daily-pickem/pick")
    t.close()


def visitor(b, n, w):
    t, p = day(b, n, w, member=False)
    assert "Make Today" in p.text_content(home(p))
    open_quick(p)
    p.click(WINDOW + ' [data-v="home:g9"]')
    p.wait_for_selector(".savepick a[href*='/register/']")
    assert not sent("/root-zoo/daily-pickem/pick"), "a visitor's pick waits for an account"
    t.shot(13, "visitor")
    t.close()


def full_page(b, n, w):
    """The dedicated page keeps its tabs, and the menu item still opens it."""
    t, p = day(b, n, w)
    open_quick(p)
    p.click(WINDOW + " .pkmore [data-v=history]")
    until(lambda: not p.locator(WINDOW).count() and "tab=history" in p.url and "Best streak" in p.text_content("#stream"), "history is on the page", p)
    t.close()
    t, p = day(b, n, w, path="/root-zoo/?board=pickem")
    until(lambda: p.locator("#pickemNow .pickem li").count() == 3, "the full slate", p)
    assert not p.evaluate("s => [...document.querySelectorAll(s)].some(e => e.offsetHeight)", STRIP), "no second entry on its own page"
    p.click('#pickemNow [data-v="home:g9"]')
    until(lambda: len(sent("/root-zoo/daily-pickem/pick")) == 1, "a pick works there", p)
    t.shot(14, "pickem-page")
    t.close()
    if w >= 1100:
        t, p = day(b, n, w)
        p.locator("[data-a=pickemView]:visible", has_text="Daily Pick").first.click()
        p.wait_for_selector("#pickemNow")
        assert tracked(p)[0] == ["pickem_entry_opened", "left_nav"], tracked(p)
        t.close()


def switched_off(b, n, w):
    t, p = day(b, n, w, prefs={"daily": False})
    assert not p.evaluate("s => [...document.querySelectorAll(s)].some(e => e.offsetHeight)", RAIL + ", " + STRIP), "the member's switch is kept"
    t.close()
    t, p = day(b, n, w)
    p.click(home(p) + " .dots")
    p.wait_for_selector("#cardMenu [role=menuitem]")
    t.shot(15, "entry-menu")
    act(p, "type")
    until(lambda: not p.evaluate("s => [...document.querySelectorAll(s)].some(e => e.offsetHeight)", RAIL + ", " + STRIP), "hidden from its own menu", p)
    p.click("#toast button")
    until(lambda: p.locator(home(p)).count() and p.locator(home(p)).first.is_visible(), "and back with Undo", p)
    t.close()


run([feed_first, pick_then_done, share_with_take, share_without_take, streaks, closed_days, errors, ways_out, visitor, full_page, switched_off],
    widths=(1440, 1000, 768, 390))
