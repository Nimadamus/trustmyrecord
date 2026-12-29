#!/usr/bin/env python3
"""ZOO_DOORS_20261228: the old Polls and Trivia addresses, kept as doors into The Root Zoo.

Opinion Polls live in the Clubhouse and Sports Trivia lives in Contests. Every old
address, bookmark and #link opens the matching view there. Edit the map below and
run this file; never edit a generated page by hand (tests/root-zoo-doors-test.js
compares them).

Run: python scripts/build_zoo_doors.py [--check]
"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://trustmyrecord.com"
ZOO = "/root-zoo/"

# folder -> (where it opens, page name)
DOORS = {
    "polls": ("board=polls", "Opinion Polls"),
    "polls/history": ("board=polls&show=closed", "Finished Polls"),
    "polls/preview": ("board=polls", "Opinion Polls"),
    "polls-trivia": ("board=polls", "Opinion Polls"),
    "trivia": ("board=trivia", "Sports Trivia"),
    "trivia/history": ("board=trivia&tab=history", "Trivia History"),
    "trivia/nfl": ("board=trivia&play=nfl", "NFL Trivia"),
    "trivia/nba": ("board=trivia&play=nba", "NBA Trivia"),
    "trivia/mlb": ("board=trivia&play=mlb", "MLB Trivia"),
    "trivia/nhl": ("board=trivia&play=nhl", "NHL Trivia"),
}

# One script on every door. `to` is where the plain address goes; the rest maps the
# old deep links. Campaign tags and the like ride along untouched.
SCRIPT = """(function(l){
var to='%s',q=new URLSearchParams(l.search),h=l.hash.slice(1),m,trivia=/^board=trivia/.test(to);
var id=(m=/^poll-(\\d{1,12})$/.exec(h))?m[1]:/^\\d{1,12}$/.test(q.get('poll')||'')?q.get('poll'):'';
var who=q.get('user')||q.get('username')||'';
if(!trivia){
if(id)to='board=polls&poll='+id;
else if(h==='today')to='board=polls&poll=today';
else if(h==='create-fantasy')to='board=polls&make=fantasy';
}else{
if((m=/^play=([a-z0-9-]{1,60})$/i.exec(h)))to='board=trivia&play='+m[1].toLowerCase();
else if(h==='leaderboard')to='board=pickem&tab=leaders&of=trivia';
else if(h==='history'||h==='stats')to='board=trivia&tab=history';
if(who&&/tab=history/.test(to))to+='&user='+encodeURIComponent(who);
}
['board','tab','of','play','make','show','poll','user','username'].forEach(function(k){q.delete(k)});
q=q.toString();
l.replace('/root-zoo/?'+to+(q?'&'+q:''));
})(window.location);"""


def page(folder):
    to, name = DOORS[folder]
    href = (ZOO + "?" + to).replace("&", "&amp;")
    return """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>%(name)s | The Root Zoo | TrustMyRecord</title>
<link rel="canonical" href="%(site)s%(href)s">
<meta name="robots" content="index, follow">
<link rel="icon" type="image/svg+xml" href="/static/favicon.svg">
<script>%(script)s</script>
<noscript><meta http-equiv="refresh" content="0; url=%(href)s"></noscript>
<style>html{background:#0b0d10}body{margin:0;min-height:100vh;display:grid;place-items:center;font:600 17px/1.4 Inter,Arial,sans-serif}a{color:#f5c542}</style>
</head>
<body><a href="%(href)s">Continue to %(name)s in The Root Zoo</a></body>
</html>
""" % {"name": name, "site": SITE, "href": href, "script": SCRIPT % to}


def main():
    check, bad = "--check" in sys.argv, []
    for folder in DOORS:
        path, want = os.path.join(ROOT, folder, "index.html"), page(folder)
        if check:
            have = open(path, encoding="utf-8", newline="").read().replace("\r\n", "\n") if os.path.exists(path) else ""
            if have != want:
                bad.append(folder)
            continue
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8", newline="\n") as f:
            f.write(want)
    if bad:
        raise SystemExit("Out of date: %s. Run: python scripts/build_zoo_doors.py" % ", ".join(bad))
    print("%d doors %s" % (len(DOORS), "match" if check else "written"))


if __name__ == "__main__":
    main()
