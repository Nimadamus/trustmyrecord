"""Today's Games tiles: the live clock is short and stays inside its card at every width; the Game Room keeps the full words.

Run: python -B tests/pro-tile-clock-client.py [--shots DIR] [engine] [width] [case names]
"""
from pathlib import Path

_p33 = (Path(__file__).with_name("pro-packet33-client.py")).read_text(encoding="utf-8")
exec(compile(_p33.split("def feed_first")[0].replace("__file__", repr(str(Path(__file__)))), "pro-packet33-client.py", "exec"))


def live(text, state="live"):
    return {"state": state, "text": text, "away_score": 17, "home_score": 20, "at": NOW.isoformat()}


SAID = [("NFL", "2nd quarter \u00b7 2:00", "Q2 \u00b7 2:00"), ("NFL", "4th quarter \u00b7 12:45", "Q4 \u00b7 12:45"), ("NBA", "End of 3rd quarter", "End Q3"),
        ("NHL", "1st period \u00b7 19:56", "P1 \u00b7 19:56"), ("NFL", "OT \u00b7 10:00", "OT \u00b7 10:00"), ("NBA", "Halftime", "Halftime"),
        ("MLB", "Bottom 10th", "Bottom 10th"), ("College Football", "4th quarter \u00b7 12:45", "Q4 \u00b7 12:45"), ("NHL", "In progress", "In progress")]


def tiles_hold_the_clock(b, n, w):
    t = Tab(b, n, w, True)
    watch(t.page)
    account()
    routes[("GET", "/root-zoo/games")] = (200, {"games": [
        {**game(i, league, "Cincinnati Bengals", "Indianapolis Colts", 3), "status": "live", "starts_at": ago(hours=1), "clock": live(said)}
        for i, (league, said, _) in enumerate(SAID, 1)]})
    p = t.go("/root-zoo/")
    p.wait_for_selector("#games .gtile")
    more = p.locator("[data-a=gamesAll]")
    if more.count():
        more.first.click()
    p.wait_for_timeout(400)
    for width in ([375, 390, 430] if w < 800 else [w]):
        p.set_viewport_size({"width": width, "height": 850})
        p.wait_for_timeout(200)
        got = p.evaluate("""[...document.querySelectorAll('#games .gtile')].map(t => {
          const s = t.querySelector('.gstate'), a = t.getBoundingClientRect(), b = s.getBoundingClientRect(), l = t.querySelector('.sport').getBoundingClientRect();
          return {text: s.textContent, room: a.right - b.right, gap: b.left - l.right, cut: s.scrollWidth > s.clientWidth}})""")
        assert [g["text"] for g in got] == [x[2] for x in SAID], got
        for g, (league, _, _) in zip(got, SAID):
            assert g["room"] >= 8 and g["gap"] >= 0, (width, g)
            assert not g["cut"] or league == "College Football", (width, g)
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    t.close()


if "--no-run" not in sys.argv:
    run([tiles_hold_the_clock])
