#!/usr/bin/env python3
"""BAKE_PATHS_20261130 (Review 4 D1/D2): list exactly the files a bake rebuilt.

Run right after a bake step and before anything else writes to the tree. Prints
(or writes with --out) one repo relative path per line: every tracked file the
bake modified or deleted, plus untracked files the bake created. The bake
workflows then inject the light boot snippet into ONLY these files
(inject_theme_boot.py --from-file) and stage ONLY these files
(git add --pathspec-from-file), so nothing repo wide is touched and no unrelated
unstaged change is left behind to break the push-rejected rebase.

  python scripts/bake_changed.py --out <list>
      [--untracked-in <path> ...]   only count NEW files under these paths (default: anywhere)
      [--exclude <path> ...]        never list these paths (e.g. around-the-web)
"""
from __future__ import annotations

import argparse
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def under(path: str, prefixes) -> bool:
    for p in prefixes:
        p = p.rstrip("/")
        if path == p or path.startswith(p + "/"):
            return True
    return False


def changed(untracked_in=None, exclude=()):
    out = subprocess.run(["git", "status", "--porcelain=v1", "-z", "-uall", "--no-renames"],
                         cwd=ROOT, check=True, capture_output=True).stdout.decode("utf-8", "surrogateescape")
    paths = []
    for rec in out.split("\0"):
        if len(rec) < 4:
            continue
        xy, path = rec[:2], rec[3:]
        if under(path, exclude):
            continue
        if xy == "??" and untracked_in is not None and not under(path, untracked_in):
            continue
        # STAGED_DELETE_20261228: prerender_run.py stages each good stage as it goes, so a page it
        # pruned (deleted account) is already gone from disk AND index ("D "). Naming it made the
        # commit step's `git add --pathspec-from-file` exit 128 and the whole bake was thrown away,
        # every run. The deletion is already staged, so the commit carries it without being listed.
        if xy == "D " and not os.path.lexists(os.path.join(ROOT, path)):
            continue
        paths.append(path)
    return sorted(set(paths))


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out")
    ap.add_argument("--untracked-in", nargs="*")
    ap.add_argument("--exclude", nargs="*", default=[])
    a = ap.parse_args(argv)
    paths = changed(a.untracked_in, a.exclude)
    text = "".join(p + "\n" for p in paths)
    if a.out:
        with open(a.out, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(text)
    else:
        sys.stdout.write(text)
    sys.stderr.write(f"bake_changed: {len(paths)} file(s)\n")


if __name__ == "__main__":
    main()
