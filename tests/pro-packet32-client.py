"""Packet 32 browser test: the card menu and its Undo, reports, the tabbed Customize panel, guest choices, plain words
for casual fans, post tags and the Game Room in every state. Reuses the packet 29 feed fixture.

Run: python -B tests/pro-packet32-client.py [--shots DIR] [engine] [width] [case names]
"""
import re
import time
from pathlib import Path

_src = (Path(__file__).with_name("pro-packet29-client.py")).read_text(encoding="utf-8")
exec(compile(_src.split("def calm_default")[0], "pro-packet29-client.py", "exec"))

TAP = CONTROLS + ", #stream .actions button, #stream .actions a, #cardMenu button, #toast button, .report button, .seg button"
CATALOG = {"sports": [{"label": "NFL", "teams": [{"name": "Indianapolis Colts"}, {"name": "Cincinnati Bengals"}]},
                      {"label": "NCAAF", "teams": [{"name": "Georgia Bulldogs"}]}]}
SIM = "/nfl-simulator/?away=cincinnati-bengals&home=indianapolis-colts"


def reach(p, sel):
    """Small round buttons take a finger across 44px: ask the page what is really under it, point by point."""
    if p.viewport_size["width"] > 500:
        return
    missed = p.evaluate("""s => [...document.querySelectorAll(s)].filter(e => e.offsetParent !== null).slice(0, 8).map(e => {
        e.scrollIntoView({block: 'center', inline: 'center'});
        const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
        const run = (dx, dy) => { let n = 0; while (n < 40 && e.contains(document.elementFromPoint(x + dx * (n + 1), y + dy * (n + 1)))) n++; return n; };
        return [e.className, e.getAttribute('aria-label'), run(-1, 0) + run(1, 0) + 1, run(0, -1) + run(0, 1) + 1];
    }).filter(r => r[2] < 43 || r[3] < 43)""", sel)
    assert not missed, missed


def account(**start):
    """The feed plus an account that keeps the choices, answering the way the server does."""
    store = zoo()
    s = {"on": True, "hidden": [], "types": [], "fewer": [], "sports": [], "muted": [], **start}
    teams = set()

    def flat(name, key, on, item):
        s[name] = [x for x in s[name] if (x if isinstance(x, str) else x.get("key", x.get("user_id"))) != key] + ([item] if on else [])

    def put(b):
        log.append(("RULE", "", {k: v for k, v in b.items() if k != "_auth"}))
        a, key, turned = b["action"], b.get("key"), b.get("on", True)
        if a == "hide":
            flat("hidden", key, turned, {"key": key, "label": b.get("label"), "at": 1})
        elif a == "mute":
            flat("muted", key, turned, {"user_id": key, "username": b.get("label"), "display_name": b.get("label")})
        elif a == "fewer":
            flat("fewer", key, turned, key)
        elif a == "type" and key in DEFAULT:
            store["prefs"][key] = not turned
        elif a == "type":
            flat("types", key, turned, key)
        elif a == "sports":
            s["sports"] = key
        elif a == "reset":
            s.update(hidden=[], types=[], fewer=[], sports=[], muted=[])
            store["prefs"] = dict(DEFAULT)
        return 200, s

    def join(b):
        (teams.add if b["joined"] else teams.discard)(b["team"])
        return 200, {"ok": True}
    routes.update({
        ("GET", "/root-zoo/controls"): lambda b: (200, json.loads(json.dumps(s))),
        ("PUT", "/root-zoo/controls"): put,
        ("GET", "/teams/catalog"): (200, CATALOG),
        ("PUT", "/root-zoo/teams"): join,
        ("GET", "/root-zoo/teams"): lambda b: (200, {"teams": [{"team": t, "posts": 0, "joined": True} for t in sorted(teams)]}),
        ("GET", "/root-zoo/suggested-members"): (200, {"following": None, "members": []}),
        ("GET", "/social/following/7"): (200, {"following": [{"id": 102, "username": "renee", "display_name": "Renee"}], "total": 1}),
        ("GET", "/social/manage/blocked"): (200, {"blocked": []}),
    })
    return store, s, teams


def rules():
    return [b for m, p, b in list(log) if m == "RULE"]


def order(p):
    return p.evaluate("[...document.querySelectorAll('#stream [data-key]')].filter(e=>e.offsetParent!==null).map(e=>e.dataset.key)")


def menu(p, key):
    p.locator('#stream [data-key="%s"] .dots' % key).first.click()
    p.wait_for_selector("#cardMenu [role=menuitem]")
    return p.locator("#cardMenu [role=menuitem] b").all_text_contents()


def act(p, what):
    p.click("#cardMenu [data-v=%s]" % what)


def toast(p, words):
    until(lambda: words in p.text_content("#toast") and p.locator("#toast button").count() == 1, "toast " + words, p)


def undo(p, before):
    p.click("#toast button")
    until(lambda: order(p) == before, "Undo puts everything back in place " + str(before), p)


def watch(p):
    """Keep a list of this site's requests still waiting for an answer, from before the page opens."""
    p.waiting = set()
    p.on("request", lambda r: p.waiting.add(r) if r.url.startswith(ORIGIN) else None)
    p.on("requestfinished", lambda r: p.waiting.discard(r))
    p.on("requestfailed", lambda r: p.waiting.discard(r))


def quiet(p):
    """Every answer is in, and stays in for a moment. WebKit logs a request as failed when a reload cuts it off."""
    since, end = time.time(), time.time() + 20
    while time.time() - since < .7:
        assert time.time() < end, [r.url for r in p.waiting]
        p.wait_for_timeout(50)
        if p.waiting:
            since = time.time()


def opened(b, n, w, member=True, path="/root-zoo/", **start):
    t = Tab(b, n, w, member)
    watch(t.page)
    kept = account(**start)
    p = t.go(path)
    ready(p)
    p.wait_for_timeout(300)
    return (t, p) + kept


def five_actions(b, n, w):
    t, p, store, s, _ = opened(b, n, w)
    day = [k for k in order(p) if k.startswith("day:")][0]
    before = order(p)
    reach(p, "#stream .dots, #games .dots")
    p.evaluate("scrollTo(0, 0)")
    names = menu(p, "post:1")
    assert names == ["Hide this post", "See fewer like this", "Hide all posts", "Mute @marcus", "Report post", "Block @marcus"], names
    t.layout(TAP)
    t.shot(1, "card-menu")
    act(p, "hide")
    until(lambda: "post:1" not in order(p), "hidden at once", p)
    toast(p, "Post hidden")
    t.layout(TAP)
    t.shot(2, "undo")
    until(lambda: [h["key"] for h in s["hidden"]] == ["post:1"], "kept on the account", p)
    undo(p, before)
    until(lambda: s["hidden"] == [], "and taken back there", p)
    menu(p, "post:1")
    act(p, "fewer")
    toast(p, "You will see less NFL")
    until(lambda: s["fewer"] == ["sport:NFL"], "fewer saved", p)
    undo(p, before)
    menu(p, "post:1")
    act(p, "mute")
    toast(p, "Muted @marcus")
    assert "post:1" not in order(p) and "post:2" in order(p)
    undo(p, before)
    until(lambda: s["muted"] == [], "unmuted", p)
    menu(p, "post:3")
    act(p, "type")
    toast(p, "Posts hidden")
    until(lambda: day in order(p) and not [k for k in order(p) if k.startswith("post:")], "no post is left, the picks are", p)
    undo(p, before)
    until(lambda: store["prefs"] == DEFAULT, "the kind is back on the account", p)
    names = menu(p, day)
    assert names[0] == "Hide these picks" and "Hide all verified picks" in names and "Report picks" in names, names
    act(p, "type")
    toast(p, "Verified picks hidden")
    assert day not in order(p)
    undo(p, before)
    t.close()


def every_kind(b, n, w):
    """Polls, trivia, games and streaks carry the menu too, each named for what it is."""
    t, p, store, s, _ = opened(b, n, w)
    store["prefs"].update(polls=True, daily=True)
    store["saved"] = True
    p.evaluate("for (const k of Object.keys(localStorage)) if (k.startsWith('tmr_zoo_prefs')) localStorage.removeItem(k)")
    quiet(p)
    p.reload(wait_until="domcontentloaded")
    ready(p)
    shows(p, {"polls": True, "daily": True}, "all cards on")
    for key, want in (("poll:77", "Hide all polls"), ("trivia:", "Hide all trivia")):
        full = [k for k in order(p) if k.startswith(key)][0]
        assert want in menu(p, full), want
        p.keyboard.press("Escape")
    before = p.locator("#games .gtile").count()
    p.locator("#games .dots").first.click()
    assert p.locator("#cardMenu b").all_text_contents() == ["Hide this game", "See fewer like this", "Hide Today\u2019s Games"]
    act(p, "hide")
    toast(p, "Game hidden")
    assert p.locator("#games .gtile").count() == before - 1
    p.click("#toast button")
    until(lambda: p.locator("#games .gtile").count() == before, "game back", p)
    p.locator("#pickemRail .dots, #daily .dots").locator("visible=true").first.click()
    assert "Hide Daily Pick\u2019em" in p.locator("#cardMenu b").all_text_contents()
    act(p, "type")
    shows(p, {"daily": False}, "pickem off")
    p.click("#toast button")
    shows(p, {"daily": True}, "pickem back")
    cards = p.evaluate("[...document.querySelectorAll('#stream article')].filter(e=>e.offsetParent!==null&&!e.querySelector('.dots')).length")
    assert cards == 0, "every card has a menu"
    t.close()


def report_flow(b, n, w):
    t, p, store, s, _ = opened(b, n, w)
    before, got, taken = order(p), [], []

    def post_it(body):
        got.append({k: v for k, v in body.items() if k != "_auth"})
        return (201, {"ok": True}) if len(got) == 1 else (409, {"error": "duplicate"})
    routes[("POST", "/root-zoo/controls/report")] = post_it
    routes[("DELETE", "/root-zoo/controls/report")] = lambda b: (taken.append(b["key"]), (200, {"ok": True}))[1]
    menu(p, "post:2")
    act(p, "report")
    p.wait_for_selector("dialog[open] .report")
    words = [x.strip() for x in p.locator(".report .pickone").all_text_contents()]
    assert words == ["Spam", "Harassment or abuse", "Misleading or fake record claim", "Off topic", "Something else"], words
    t.layout(TAP)
    t.shot(3, "report")
    p.click("[data-a=sendReport]")
    until(lambda: "Choose a reason first" in p.text_content("body"), "a reason is needed", p)
    assert not got
    p.locator(".report .pickone").nth(2).click()
    p.fill(".report textarea", "Record looks made up")
    p.click("[data-a=sendReport]")
    toast(p, "Report sent and hidden")
    assert got[0]["key"] == "post:2" and got[0]["reason"] == "misleading" and got[0]["note"] == "Record looks made up", got
    assert "post:2" not in order(p)
    undo(p, before)
    assert taken == ["post:2"]
    menu(p, "post:2")
    act(p, "report")
    p.locator(".report .pickone").first.click()
    p.click("[data-a=sendReport]")
    until(lambda: "You already reported this" in p.text_content("body"), "one report each", p)
    t.errors[:] = [e for e in t.errors if "409" not in e]
    t.close()


def keyboard(b, n, w):
    t, p, *_ = opened(b, n, w)
    dots = p.locator('#stream [data-key="post:1"] .dots').first
    dots.focus()
    p.keyboard.press("Enter")
    p.wait_for_selector("#cardMenu")
    where = "document.activeElement.dataset.v"
    assert p.evaluate(where) == "hide" and dots.get_attribute("aria-expanded") == "true"
    p.keyboard.press("ArrowDown")
    assert p.evaluate(where) == "fewer"
    p.keyboard.press("End")
    assert p.evaluate(where) == "block"
    p.keyboard.press("ArrowDown")
    assert p.evaluate(where) == "hide"
    p.keyboard.press("Escape")
    assert not p.locator("#cardMenu").count() and dots.get_attribute("aria-expanded") == "false"
    assert p.evaluate("document.activeElement.classList.contains('dots')"), "focus goes back to the button"
    p.keyboard.press("Enter")
    p.wait_for_selector("#cardMenu")
    p.keyboard.press("Enter")
    toast(p, "Post hidden")
    assert p.evaluate("document.activeElement.closest('#toast') !== null"), "keyboard users land on Undo"
    p.keyboard.press("Enter")
    until(lambda: "post:1" in order(p), "undone from the keyboard", p)
    p.locator(".tune").focus()
    p.keyboard.press("Enter")
    p.locator("[role=tab][data-v=content]").focus()
    p.keyboard.press("ArrowRight")
    assert p.get_attribute("[role=tab][data-v=sports]", "aria-selected") == "true" and p.evaluate(where) == "sports"
    p.keyboard.press("Escape")
    until(lambda: not p.locator("dialog[open]").count(), "Escape closes Customize", p)
    until(lambda: p.evaluate("document.activeElement.dataset.a") == "customize", "focus returns", p)
    t.close()


def customize_tabs(b, n, w):
    t, p, store, s, teams = opened(b, n, w, hidden=[{"key": "post:3", "label": "@tomas: Who else is up early", "at": 1}],
                                   muted=[{"user_id": 102, "username": "renee", "display_name": "Renee"}], types=["streaks"])
    until(lambda: [k for k in order(p) if k.startswith("post:")] == ["post:1"], "choices from the account apply", p)
    p.click(".tune")
    names = p.locator(".moderow .modename").all_text_contents()
    assert names == ["Posts & Takes", "Verified Picks & Results", "Polls & Daily Trivia", "Today\u2019s Games Strip", "Daily Pick\u2019em Card", "Streak Alerts"], names
    t.layout(TAP)
    p.click('[data-a=prefMode][data-v="posts:fewer"]')
    until(lambda: s["fewer"] == ["type:posts"], "fewer posts", p)
    assert p.get_attribute('[data-a=prefMode][data-v="posts:fewer"]', "aria-pressed") == "true"
    p.click('[data-a=prefMode][data-v="picks:hide"]')
    shows(p, {"picks": False}, "picks off")
    p.click("[role=tab][data-v=sports]")
    assert p.locator(".prefsport button").all_text_contents() == ["All sports", "NFL", "NBA", "MLB", "NHL", "College Football", "College Basketball"]
    p.click(".prefsport [data-v=NFL]")
    p.click(".prefsport [data-v=NCAAF]")
    until(lambda: s["sports"] == ["NFL", "NCAAF"], "two sports", p)
    t.layout(TAP)
    p.click("[role=tab][data-v=teams]")
    p.wait_for_selector(".teamrow")
    t.shot(5, "customize-teams")
    p.fill("#prefTeamFind", "bulldog")
    assert p.locator(".teamrow").count() == 1
    p.click(".teamrow")
    until(lambda: teams == {"Georgia Bulldogs"} and p.get_attribute(".teamrow", "aria-pressed") == "true", "team saved to My Teams", p)
    t.layout(TAP + ", .teamrow")
    p.click("[role=tab][data-v=manage]")
    until(lambda: "Following" in p.text_content("#prefPanel"), "lists", p)
    text = p.text_content("#prefPanel")
    for part in ("Muted members", "@renee", "Hidden kinds of cards", "Streak alerts", "Verified picks", "Seeing less of", "Hidden items", "@tomas: Who else"):
        assert part in text, part
    t.layout(TAP + ", .mgr button")
    t.shot(4, "customize-manage")
    for v in ("mute|102", "hide|post:3", "type|streaks", "type|picks"):
        p.click('[data-a=unrule][data-v="%s"]' % v)
    until(lambda: not s["muted"] and not s["hidden"] and not s["types"] and store["prefs"]["picks"], "all taken back", p)
    p.click("[data-a=prefResetAsk]")
    assert p.locator("[role=alertdialog]").count() == 1 and not [r for r in rules() if r["action"] == "reset"]
    t.layout(TAP)
    p.click("[data-a=prefResetNo]")
    assert s["sports"] == ["NFL", "NCAAF"]
    p.click("[data-a=prefResetAsk]")
    p.click("[data-a=prefReset]")
    until(lambda: rules()[-1] == {"action": "reset"} and not s["sports"] and not s["fewer"], "reset", p)
    assert teams == {"Georgia Bulldogs"}, "teams stay"
    shows(p, {"posts": True, "nba": True, "picks": True, "games": 3}, "back to the start")
    t.close()


def another_device(b, n, w):
    """Nothing in this browser: the account alone decides, and a reload keeps it."""
    t, p, store, s, _ = opened(b, n, w)
    menu(p, "post:1")
    act(p, "hide")
    until(lambda: len(s["hidden"]) == 1, "saved", p)
    quiet(p)
    p.evaluate("for (const k of Object.keys(localStorage)) if (k.startsWith('tmr_zoo_')) localStorage.removeItem(k)")
    p.reload(wait_until="domcontentloaded")
    ready(p)
    until(lambda: "post:1" not in order(p) and "post:2" in order(p), "still hidden on a new device", p)
    t.close()


def guest(b, n, w):
    t, p, *_ = opened(b, n, w, member=False)
    before = order(p)
    names = menu(p, "post:1")
    assert names == ["Hide this post", "See fewer like this", "Hide all posts", "Mute @marcus", "Report post"], names
    t.layout(TAP)
    act(p, "mute")
    toast(p, "Muted @marcus")
    undo(p, before)
    menu(p, "post:2")
    act(p, "hide")
    toast(p, "Post hidden")
    quiet(p)
    p.reload(wait_until="domcontentloaded")
    ready(p)
    until(lambda: "post:2" not in order(p) and "post:1" in order(p), "kept in this browser", p)
    menu(p, "post:1")
    act(p, "report")
    p.wait_for_selector("dialog[open] a[href*='/register/']")
    assert not [x for x in list(log) if "/root-zoo/controls" in x[1]], "a visitor never calls the account routes"
    t.close()


def casual_words(b, n, w):
    for member in (True, False):
        t, p, *_ = opened(b, n, w, member=member)
        body = p.text_content("body")
        assert "Fan hubs" in body and "Fan groups" not in body
        if not member:
            assert "No betting needed" in body
        for link in ("[data-a=pickemView]", "[data-a=clubs]", 'a[href="/polls/"]', 'a[href="/trivia/"]'):
            assert p.locator(link + ":visible").count(), link
        why = p.locator("#stream article .why:visible").first
        why.click()
        text = p.text_content("#cardMenu")
        for part in ("Verified Record", "+5.20u", "ROI", "110", "never have to bet"):
            assert part in text, part
        t.layout(TAP)
        p.keyboard.press("Escape")
        assert not p.locator("#cardMenu").count() and p.evaluate("document.activeElement.classList.contains('why')")
        t.layout(TAP)
        reach(p, "#stream .why")
        t.close()


def tags(b, n, w):
    t, p, *_ = opened(b, n, w)
    routes[("GET", "/root-zoo")][1]["items"][1]["tag"] = {"key": "rivalry", "label": "Rivalry"}
    routes[("POST", "/feed")] = (201, {"post": {"id": 50}})
    p.click("[data-a=write].prompt")
    p.wait_for_selector(".tagpick")
    assert p.locator(".tagpick button").all_text_contents() == ["Game Take", "Prediction", "Rivalry", "News", "Question"]
    assert "Drop a game take, prediction, or rivalry question" in (p.get_attribute("#writer textarea", "placeholder") or "")
    t.layout(".tagpick button, #writer button")
    p.click(".tagpick [data-v=news]")
    p.click(".tagpick [data-v=news]")
    assert p.input_value("#writer [name=tag]") == "", "a second tap takes it off"
    p.click(".tagpick [data-v=question]")
    p.fill("#writer textarea", "Best rivalry in college football?")
    p.click("#writer [value=publish]")
    until(lambda: len(sent("/feed")) == 1, "posted", p)
    assert sent("/feed")[0].get("tag") == "question", sent("/feed")
    until(lambda: "Rivalry" in p.text_content("#post-2 .posttag"), "the label shows on a card", p)
    t.close()


def live(state="live", text="3rd quarter \u00b7 8:42", **k):
    return {"state": state, "text": text, "away_score": 17, "home_score": 20, "at": NOW.isoformat(), **k}


def room(b, n, w, member=True, rows=3, **g):
    t = Tab(b, n, w, member)
    account()
    info = {**game(2, "NFL", "Cincinnati Bengals", "Indianapolis Colts", 3 if rows else 0), "posts": rows, "simulator": {"open": SIM}, **g}
    routes[("GET", "/root-zoo/game")] = (200, {"game": info})
    routes[("GET", "/root-zoo")][1]["items"][:] = routes[("GET", "/root-zoo")][1]["items"][:rows]
    if not rows:
        routes[("GET", "/root-zoo/pick-activity")] = (200, {"items": [], "more": False, "as_of": 1})
    p = t.go("/root-zoo/?game=g2")
    p.wait_for_selector(".gamehub .gmatch")
    p.wait_for_timeout(500)
    return t, p


def mid(p):
    return " ".join(p.inner_text(".gmid").split())


ROOM_TAP = ".gamehub button, .gamehub a, .gamehub summary, .gamehub input, .brief button, .brief .btn"


def room_clock(b, n, w):
    split = {"community": {"side": {"away": 6, "home": 13}}, "profitable": None}
    t, p = room(b, n, w, status="live", starts_at=ago(hours=2), picks=19, clock=live(), consensus=split)
    assert re.search(r"live.*3rd quarter . 8:42", mid(p), re.I), mid(p)
    assert p.locator(".gmatch em").all_text_contents() == ["17", "20"] and p.locator(".gmatch img").count() == 2
    assert p.text_content(".board summary span") == "68% Colts \u00b7 19 verified picks"
    assert not p.locator(".brief").count(), "a busy room has no briefing"
    talk, board = p.locator(".gtalk").bounding_box()["y"], p.locator(".board").bounding_box()["y"]
    assert talk < board, "the talk comes first"
    p.click(".board summary")
    assert p.locator(".insight .split").count() and "Zero sportsbook input" in p.text_content(".insight.sim")
    t.layout(ROOM_TAP)
    t.close()
    # No clock: the start time stands in, and no score or quarter is made up.
    t, p = room(b, n, w, status="live", starts_at=ago(hours=2))
    assert "Kickoff" in mid(p) and "quarter" not in mid(p) and not p.locator(".gmatch em").count(), mid(p)
    t.layout(ROOM_TAP)
    t.close()
    t, p = room(b, n, w)
    assert re.search(r"pre.game.*kickoff in \d+h \d+m", mid(p), re.I), mid(p)
    t.close()
    t, p = room(b, n, w, status="final", starts_at=ago(hours=5), away_score=24, home_score=31)
    assert "final" in mid(p).lower() and p.locator(".gmatch em").all_text_contents() == ["24", "31"]
    assert not p.locator(".scorecall").count(), "no calls after the game"
    t.close()


def stale_clock(b, n, w):
    """The server stopped answering: the score leaves the page instead of standing still."""
    t, p = room(b, n, w, status="live", starts_at=ago(hours=2), clock=live())
    assert "8:42" in mid(p)
    routes[("GET", "/root-zoo/game")] = (500, {"error": "down"})
    # Three minutes pass; the page's own refresh then finds the reading too old.
    p.evaluate("const real=Date.now;Date.now=()=>real()+180000")
    p.click(".board summary") if p.locator(".board").count() else None
    p.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    until(lambda: "8:42" not in mid(p) and not p.locator(".gmatch em").count(), "the old clock is gone", p, 100)
    assert "Kickoff" in mid(p)
    t.errors.clear()
    t.close()


def quiet_room(b, n, w):
    few = {"community": {"side": {"away": 1, "home": 1}}, "profitable": None}
    t, p = room(b, n, w, rows=0, consensus=few, starts_at=(NOW + timedelta(minutes=50)).isoformat())
    text = p.text_content(".brief")
    for part in ("Matchup Briefing", "Not enough verified picks yet (2 so far)", "Be the first to weigh in", "TMR Independent Simulator"):
        assert part in text, part
    assert p.get_attribute(".insight.sim a", "href") == SIM
    chips = p.locator(".brief [data-a=starter]")
    assert chips.count() == 2 and chips.first.inner_text().strip() == "Predict the final score" and "X-factor" in chips.nth(1).inner_text()
    t.layout(ROOM_TAP)
    chips.first.click()
    p.wait_for_selector("#writer")
    assert p.input_value("#writer textarea") == "My final score prediction: " and p.input_value("#writer [name=tag]") == "prediction"
    assert p.evaluate("document.activeElement.tagName") == "TEXTAREA" and not sent("/feed"), "nothing is posted for them"
    t.close()
    t, p = room(b, n, w, member=False, rows=0)
    p.locator(".brief [data-a=starter]").first.click()
    p.wait_for_selector("dialog[open] a[href*='/register/']")
    t.close()


def score_call(b, n, w):
    t, p = room(b, n, w)
    p.click("[data-a=callScore]")
    until(lambda: "Enter a score for both teams first" in p.text_content("body"), "both scores", p)
    p.fill("[data-a=scoreNum][data-v=away]", "2x0")
    p.fill("[data-a=scoreNum][data-v=home]", "27")
    p.click("[data-a=callScore]")
    p.wait_for_selector("#writer")
    assert p.input_value("#writer textarea") == "My final score call: Colts 27, Bengals 20. ", p.input_value("#writer textarea")
    assert p.input_value("#writer [name=tag]") == "prediction"
    t.close()


def phone_nav(b, n, w):
    if w > 500:
        return
    for member in (True, False):
        t, p, *_ = opened(b, n, w, member=member)
        nav = "#dock a, #dock button"
        assert p.locator(nav).count() >= 4, "bottom bar"
        t.layout(nav)
        p.evaluate("scrollTo(0, 600)")
        p.wait_for_timeout(300)
        box = p.locator(nav).first.bounding_box()
        assert 844 - 90 < box["y"] + box["height"] <= 845, box
        t.close()


run([five_actions, every_kind, report_flow, keyboard, customize_tabs, another_device, guest, casual_words, tags,
     room_clock, stale_clock, quiet_room, score_call, phone_nav])
