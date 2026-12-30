"""Guard a generated TMR publication. Compare Git objects, never a working tree diff."""
import hashlib
import json
import os
import re
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

import verify_pro_conversion_release as release

EXTRA = (
    "login/**", "join/**", "signup/**", "activation/**", "account/**",
    "reset-password/**", "reset-password.html", "auth/**", "checkout/**",
    "subscription/**", "billing/**", "static/js/*auth*.js", "static/js/*session*.js",
    "static/js/*login*.js", "static/js/*pro-*.js", "static/js/backend-api.js",
    "static/js/tmr-activation-funnel.js", "static/js/tmr-sitewide.js",
    "static/js/member-home.js", "static/css/*premium*.css", "static/css/*pro-*.css",
    ".github/workflows/**", "scripts/publish_checked.py", "tests/publisher_guard_test.py",
)
BUILD = re.compile(r"(static/(?:css|js)/[\w.-]+)\.([0-9a-f]{12})(\.(?:js|css))$")
MENU = re.compile(r"""(/\*FMENU [\w-]+\*/\s*\[\s*['"])/(?:nhl|matchup-of-the-day|handicapping/[a-z0-9-]+)/[a-z0-9-]+/(?=['"])""")
ENTRY = re.compile(r"""<(?:a|button|form|script|input)\b[^>]*(?:/premium|/pro/|/register|/login|/signup|/account|checkout|data-pro-|tmr-session|auth-persistent|tmr-pro-|backend-api)[^>]*>""", re.I)


def git(*args):
    return subprocess.check_output(["git", *args])


@lru_cache(maxsize=128)
def blob(sha, path):
    return git("cat-file", "blob", sha + ":" + path)


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def verify_build(sha, src, path):
    m = BUILD.fullmatch(path)
    require(m and m[1] + m[3] == src, "unexpected build path " + path)
    data = blob(sha, src)
    require(hashlib.sha256(data).hexdigest()[:12] == m[2] and data == blob(sha, path),
            "incorrect or stale build " + path)


def pins(before, after, sha):
    def normalized(value):
        return release.PIN_TOKEN_RE.sub(r"\1\2", value)
    if normalized(before) != normalized(after):
        return False
    old = list(release.PIN_TOKEN_RE.finditer(before))
    new = list(release.PIN_TOKEN_RE.finditer(after))
    if len(old) != len(new):
        return False
    for x, y in zip(old, new):
        if x[0] == y[0]:
            continue
        src = (y[1]+y[2]).lstrip("/")
        path, _, query = y[0].lstrip("/").partition("?")
        if src != path:
            verify_build(sha, src, path)
        if query:
            require(query == "v="+hashlib.sha256(blob(sha, path)).hexdigest()[:12],
                    "stale version " + path)
    return True


def validate(base, head, mode):
    require(mode in ("data", "assets", "features"), "unknown publisher type")
    require(git("rev-list", "--parents", "-n", "1", head).decode().split() == [head, base],
            "expected one generated commit directly above current main")
    parts = git("diff", "--raw", "-z", "--no-renames", "--no-abbrev", base, head, "--").split(b"\0")
    for raw, name in zip(parts[0::2], parts[1::2]):
        path = name.decode()
        old, new, _, _, change = raw.decode().split()
        hashed = BUILD.fullmatch(path)
        protected = release.path_matches_any(path) or release.path_matches_any(path, EXTRA)
        if not protected and not hashed and path != "index.html":
            continue
        require(new == "100644" and old in (":100644", ":000000"), "removed or non-file " + path)
        if mode == "assets" and hashed:
            verify_build(head, hashed[1]+hashed[3], path)
            continue
        require(change == "M", "unexpected protected change " + path)
        a = blob(base, path).decode()
        b = blob(head, path).decode()
        if path == "index.html" and mode != "assets":
            require(ENTRY.findall(a) == ENTRY.findall(b), "homepage entry points changed")
            continue
        if mode == "assets" and path == "static/ds-assets.json":
            old_map, new_map = json.loads(a), json.loads(b)
            require(old_map.keys() <= new_map.keys(), "asset manifest entry removed")
            for src, url in new_map.items():
                if old_map.get(src) != url:
                    require(url.startswith("/static/"), "non-local build")
                    verify_build(head, src, url[1:])
            continue
        if mode == "assets" and path.endswith((".html", ".js", ".css")) and not path.startswith("tests/"):
            if pins(a, b, head):
                continue
            if path == "around-the-web/index.html":
                removed, added = release._diff_hunk_lines(Path.cwd(), head, path)
                if removed == [release.ATW_EMPTY] and len(added) == 1 and hashlib.sha256(added[0].encode()).hexdigest() == release.ATW_FILLED_SHA256:
                    continue
        if mode == "features" and re.fullmatch(r"static/js/(?:tmr-sitewide|tmr-ds-nav(?:\.[0-9a-f]{12})?)\.js", path):
            if MENU.sub(r"\1/", a) == MENU.sub(r"\1/", b):
                continue
        raise ValueError("protected content changed in " + path)
    print("Publisher verified", mode, base[:12], head[:12], flush=True)


def publish(mode, remote="origin"):
    require(os.getenv("GITHUB_REF", "refs/heads/main") == "refs/heads/main", "only main may publish")
    head = git("rev-parse", "HEAD").decode().strip()
    base = git("ls-remote", "--exit-code", remote, "refs/heads/main").decode().split()[0]
    if base == head:
        return
    validate(base, head, mode)
    # Send exactly the inspected object. A racing fast-forward rejects the push.
    subprocess.run(["git", "push", remote, head+":refs/heads/main"], check=True)


if __name__ == "__main__":
    try:
        publish(*sys.argv[1:])
    except (ValueError, subprocess.CalledProcessError) as exc:
        sys.exit("Publication blocked: " + str(exc))
