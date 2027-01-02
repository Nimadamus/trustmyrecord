"""Search pass over the generated /around-the-web/ pages.  ATW_SEO_20261226

  * a profile with fewer than MIN_INDEXED graded picks gets  <meta name="robots" content="noindex, follow">
    (the page itself stays, for people and for links); at MIN_INDEXED or more it says index, follow again
  * the hub gets plain HTML links to the top 200 active handicappers, fifty to a page, so a crawler reaches
    them without running the board's script

Used two ways: the Watchdog generator calls apply() on its staged folder at the end of every publish, and
    python scripts/atw_seo.py <folder that holds around-the-web>  [--dry]
does the same to a checkout. Running it twice changes nothing the second time.
"""
import datetime as dt
import html
import json
import os
import re
import sys

MIN_INDEXED = 100
TOP = 200
PER_PAGE = 50
ACTIVE_DAYS = 30
START, END = "<!-- atw-top:start -->", "<!-- atw-top:end -->"
ROBOTS = re.compile(r'<meta name="robots"[^>]*>')
CANON = re.compile(r'<link rel="canonical" href="https://trustmyrecord\.com/around-the-web/([^"/]+)/"')

CSS = ("<style>.atwtop{max-width:1200px;margin:40px auto 24px;padding:0 16px;color:#dbe6f3;font:400 14px/1.5 Inter,system-ui,sans-serif}"
       ".atwtop h2{margin:0 0 4px;font:700 22px/1.25 Inter,system-ui,sans-serif;color:#fff}.atwtop>p{margin:0 0 14px;color:#9fb3c8}"
       ".atwtop ol{display:none;list-style:none;margin:0;padding:0;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px;scroll-margin-top:110px}"
       ".atwtop ol:target,.atwtop ol:first-of-type{display:grid}.atwtop:has(ol:target) ol:first-of-type:not(:target){display:none}"
       ".atwtop li a{display:flex;align-items:center;gap:10px;min-height:44px;padding:6px 12px;border:1px solid #21384f;border-radius:10px;background:#0f1f30;color:#e8f1fa;text-decoration:none}"
       ".atwtop li a:hover,.atwtop li a:focus-visible{border-color:#5aa7ff}.atwtop li span{color:#8fa6bd;min-width:28px;font-variant-numeric:tabular-nums}"
       ".atwtop li b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}.atwtop li i{font-style:normal;color:#9fb3c8;white-space:nowrap}"
       ".atwtop nav{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 0}.atwtop nav a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;"
       "border:1px solid #21384f;border-radius:10px;color:#cfe3f7;text-decoration:none}</style>")


def _read(p):
    with open(p, encoding="utf-8", newline="") as f:
        return f.read()


def _write(p, t):
    with open(p, "w", encoding="utf-8", newline="") as f:
        f.write(t)


def _when(s):
    try:
        d = dt.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
        return d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)
    except ValueError:
        return None


def top_active(board, limit=TOP):
    """Active = a pick in the last ACTIVE_DAYS of the newest pick on the board. Order = units won, then sample."""
    seen = [(h, _when(h.get("last_pick_at"))) for h in board]
    newest = max((w for _, w in seen if w), default=None)
    if not newest:
        return []
    ok = [h for h, w in seen if w and (newest - w).days < ACTIVE_DAYS and (h.get("graded") or 0) >= MIN_INDEXED and h.get("slug")]
    ok.sort(key=lambda h: (-(h.get("units") or 0), -(h.get("graded") or 0), str(h.get("real") or h.get("handle") or "").lower()))
    return ok[:limit]


def links_html(rows, url_slug):
    if not rows:
        return ""
    pages = [rows[i:i + PER_PAGE] for i in range(0, len(rows), PER_PAGE)]
    out = [START, CSS, '<section class="atwtop" aria-labelledby="atwtop-h"><h2 id="atwtop-h">Top %d active handicappers</h2>' % len(rows),
           "<p>Ranked by units won. Every one has at least %d graded picks and a pick in the last %d days.</p>" % (MIN_INDEXED, ACTIVE_DAYS)]
    n = 0
    for i, page in enumerate(pages, 1):
        out.append('<ol id="top-page-%d" start="%d">' % (i, n + 1))
        for h in page:
            n += 1
            out.append('<li><a href="/around-the-web/%s/"><span>%d</span><b>%s</b><i>%s</i></a></li>' % (
                html.escape(url_slug(h["slug"]), quote=True), n, html.escape(str(h.get("real") or h.get("handle") or h["slug"])),
                html.escape(str(h.get("record") or ""))))
        out.append("</ol>")
    if len(pages) > 1:
        out.append('<nav aria-label="Handicapper pages">' + "".join(
            '<a href="#top-page-%d">%d to %d</a>' % (i, (i - 1) * PER_PAGE + 1, min(i * PER_PAGE, n)) for i in range(1, len(pages) + 1)) + "</nav>")
    out.append("</section>" + END)
    return "".join(out)


def set_robots(page, indexed):
    tag = '<meta name="robots" content="%s, follow">' % ("index" if indexed else "noindex")
    page = ROBOTS.sub("", page)
    return page.replace("</head>", tag + "</head>", 1)


def apply(folder, board=None, dry=False):
    """folder = the around-the-web folder itself. Returns counts."""
    if board is None:
        board = json.loads(_read(os.path.join(folder, "atw-board.json")))["handicappers"]
    graded = {h["slug"]: int(h.get("graded") or 0) for h in board if h.get("slug")}
    # Two independent records can share a public handle. Qualify only collisions
    # among indexable profiles, keeping ID aliases and named pages consistent.
    groups = {}
    for h in board:
        name = str(h.get("real") or h.get("handle") or "").strip()
        if name and graded.get(h.get("slug"), 0) >= MIN_INDEXED:
            groups.setdefault(name.casefold(), {})[h["slug"]] = h
    qualifiers = {}
    for group in groups.values():
        if len(group) < 2:
            continue
        for slug, h in group.items():
            source = str(h.get("source_label") or h.get("source") or slug)
            qualifiers[slug] = html.escape(source)
    named = {}                                       # public id slug -> the address its page calls canonical
    for slug in graded:
        p = os.path.join(folder, slug, "index.html")
        if os.path.exists(p):
            m = CANON.search(_read(p))
            if m and m.group(1) != slug and os.path.exists(os.path.join(folder, m.group(1), "index.html")):
                named[slug] = m.group(1)
    count = {"noindex": 0, "index": 0, "changed": 0, "links": 0}
    for slug, g in graded.items():
        for s in {slug, named.get(slug, slug)}:
            p = os.path.join(folder, s, "index.html")
            if not os.path.exists(p):
                continue
            old = _read(p)
            new = set_robots(old, g >= MIN_INDEXED)
            if slug in qualifiers:
                suffix = " Betting Record, ROI &amp; Pick History | TMR"
                label = " on " + qualifiers[slug] + " |" + suffix
                if label not in new:
                    new = new.replace(suffix, label)
            count["index" if g >= MIN_INDEXED else "noindex"] += 1
            if new != old:
                count["changed"] += 1
                if not dry:
                    _write(p, new)
    hub = os.path.join(folder, "index.html")
    if os.path.exists(hub):
        old = _read(hub)
        rows = top_active(board)
        new = re.sub(re.escape(START) + ".*?" + re.escape(END), "", old, flags=re.S)
        if "</main>" not in new:
            raise SystemExit("around-the-web hub has no </main>")
        new = new.replace("</main>", links_html(rows, lambda s: named.get(s, s)) + "</main>", 1)
        count["links"] = len(rows)
        if new != old and not dry:
            _write(hub, new)
    return count


def indexed_slugs(board):
    """Public ids that belong in the sitemap."""
    return {h["slug"] for h in board if h.get("slug") and int(h.get("graded") or 0) >= MIN_INDEXED}


def trim_sitemap(root, dry=False):
    """Take addresses whose page says noindex out of the Watchdog block of sitemap.xml."""
    p = os.path.join(root, "sitemap.xml")
    if not os.path.exists(p):
        return 0
    old = _read(p)
    gone = []

    def keep(m):
        f = os.path.join(root, "around-the-web", m.group(1), "index.html")
        if os.path.exists(f) and 'content="noindex' in _read(f):
            gone.append(m.group(1))
            return ""
        return m.group(0)
    new = re.sub(r'[ \t]*<url><loc>https://trustmyrecord\.com/around-the-web/([^<"/]+)/</loc>.*?</url>\r?\n', keep, old)
    if new != old and not dry:
        _write(p, new)
    return len(gone)


if __name__ == "__main__":
    root = [a for a in sys.argv[1:] if not a.startswith("--")]
    base = root[0] if root else "."
    dry = "--dry" in sys.argv
    print(apply(os.path.join(base, "around-the-web"), dry=dry), "sitemap addresses removed:", trim_sitemap(base, dry))
