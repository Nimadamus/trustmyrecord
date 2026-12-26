#!/usr/bin/env python3
"""ROOT_ZOO_STATIC_NAV_20261226: plain HTML main links on every page.

The top bar is drawn by a script, so a reader or crawler that does not run scripts sees no link
to The Root Zoo. This adds one <noscript> block right after <body>: no layout shift, nothing
drawn twice. Safe to run again (it replaces its own block and nothing else).

  python scripts/root_zoo_static_nav.py --dry        count what would change
  python scripts/root_zoo_static_nav.py [folder|file ...]   write (default: the whole site)
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LINKS = (("/", "TrustMyRecord"), ("/root-zoo/", "The Root Zoo"), ("/sportsbook/", "Make a Pick"),
         ("/handicappers/", "Handicappers"), ("/handicapping/", "Handicapping Hub"),
         ("/sports-simulators/", "Simulators"), ("/premium/", "TMR Pro"))
BLOCK = ('<noscript data-tmr-nav><nav aria-label="Main" style="padding:12px 16px;background:#fff;line-height:2.6">'
         + " ".join('<a href="%s" style="color:#0b3d75;margin-right:16px">%s</a>' % link for link in LINKS)
         + "</nav></noscript>")
MINE = re.compile(rb"<noscript data-tmr-nav>.*?</noscript>", re.S)
HIDE = re.compile(rb"<!--.*?-->|<script\b.*?</script>|<style\b.*?</style>", re.S | re.I)
BODY = re.compile(rb"<body\b[^>]*>", re.I)
# Locked hubs, the Profile pages, private tools, test pages and page fragments keep their own markup.
SKIP = {"handicapping", "profile", "u", "admin", "tests", "static", "node_modules", "preview", ".git", "partials", "templates"}


def change(raw):
    """The page with the block in place, or None when the page should be left alone."""
    if MINE.search(raw):
        return MINE.sub(lambda _: BLOCK.encode(), raw, count=1)
    if re.search(rb'http-equiv=["\']?refresh', raw, re.I):
        return None  # a redirect stub
    seen = HIDE.sub(lambda m: b" " * len(m.group(0)), raw)  # the real tag, not one named in a comment
    body = BODY.search(seen)
    if not body or b"tmr-ds-nav" not in raw:
        return None
    return raw[:body.end()] + BLOCK.encode() + raw[body.end():]


def pages(names):
    for name in names or ["."]:
        start = (ROOT / name).resolve()
        for f in [start] if start.is_file() else sorted(start.rglob("*.html")):
            if not SKIP & set(f.relative_to(ROOT).parts):
                yield f


def main(args):
    dry = "--dry" in args
    looked = changed = 0
    for f in pages([a for a in args if a != "--dry"]):
        looked += 1
        raw = f.read_bytes()
        new = change(raw)
        if new is not None and new != raw:
            changed += 1
            if not dry:
                f.write_bytes(new)
    print("%d pages looked at, %d %s" % (looked, changed, "would change" if dry else "changed"))


if __name__ == "__main__":
    main(sys.argv[1:])
