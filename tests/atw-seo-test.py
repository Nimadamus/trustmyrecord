"""Around the web crawl rules: thin records are noindex, the hub links the top active ones, the sitemap follows. Run: python -B tests/atw-seo-test.py"""
import importlib.util
import json
import re
import tempfile
from pathlib import Path

spec = importlib.util.spec_from_file_location("atw_seo", Path(__file__).resolve().parents[1] / "scripts" / "atw_seo.py")
atw = importlib.util.module_from_spec(spec)
spec.loader.exec_module(atw)
PAGE = '<html><head><meta name="robots" content="index, follow"><link rel="canonical" href="https://trustmyrecord.com/around-the-web/%s/"></head><body></body></html>'
board = [{"slug": "id%d" % i, "real": "Name <%d>" % i, "graded": 60 + i, "units": i, "record": "9-1", "last_pick_at": "2026-12-20T00:00:00Z"} for i in range(1, 301)]
board.append({"slug": "stale", "real": "Stale", "graded": 900, "units": 999, "record": "1-1", "last_pick_at": "2026-01-01T00:00:00Z"})

with tempfile.TemporaryDirectory() as d:
    root = Path(d)
    f = root / "around-the-web"
    for h in board:
        s = h["slug"]
        for name in (s, "named-" + s) if s == "id300" else (s,):  # id300 also has a readable address, the canonical one
            (f / name).mkdir(parents=True)
            (f / name / "index.html").write_text(PAGE % ("named-id300" if s == "id300" else s), encoding="utf-8")
    (f / "index.html").write_text("<html><head></head><body><main>x</main></body></html>", encoding="utf-8")
    (f / "atw-board.json").write_text(json.dumps({"handicappers": board}), encoding="utf-8")
    urls = "".join("  <url><loc>https://trustmyrecord.com/around-the-web/%s/</loc></url>\n" % h["slug"] for h in board)
    (root / "sitemap.xml").write_text("<urlset>\n  <url><loc>https://trustmyrecord.com/around-the-web/</loc></url>\n" + urls + "</urlset>\n", encoding="utf-8")

    first = atw.apply(str(f))
    robots = lambda s: re.findall(r'<meta name="robots" content="([^"]+)"', (f / s / "index.html").read_text(encoding="utf-8"))
    assert robots("id39") == ["noindex, follow"], "99 graded picks is thin"
    assert robots("id40") == ["index, follow"], "100 graded picks is indexed"
    assert robots("named-id300") == ["index, follow"] and robots("stale") == ["index, follow"]
    hub = (f / "index.html").read_text(encoding="utf-8")
    links = re.findall(r'<a href="/around-the-web/([^"]+)/"', hub)
    assert len(links) == len(set(links)) == 200 and first["links"] == 200
    assert links[0] == "named-id300" and links[1] == "id299" and "stale" not in links
    assert hub.count("<ol ") == 4 and "Name &lt;299&gt;" in hub and "Name <299>" not in hub
    assert all((f / s / "index.html").exists() for s in links), "a hub link leads nowhere"
    assert atw.trim_sitemap(str(root)) == 39
    left = (root / "sitemap.xml").read_text(encoding="utf-8")
    assert left.count("<url>") == 1 + 262 and "/around-the-web/id39/" not in left and "/around-the-web/id40/" in left
    again = atw.apply(str(f))
    assert again["changed"] == 0 and (f / "index.html").read_text(encoding="utf-8") == hub and atw.trim_sitemap(str(root)) == 0
site = Path(__file__).resolve().parents[1]
for p in ("login", "register", "signin", "signup", "reset-password"):
    assert 'content="noindex, follow"' in (site / p / "index.html").read_text(encoding="utf-8")[:9000], p
llms = (site / "llms.txt").read_text(encoding="utf-8")
assert llms.startswith("# TrustMyRecord\n") and "\u2014" not in llms and "\u2013" not in llms
print("atw-seo-test: all pass")
