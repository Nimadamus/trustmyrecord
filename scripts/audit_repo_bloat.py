#!/usr/bin/env python3
"""
Audit (and optionally prune) safely removable unreferenced static assets in
the TrustMyRecord frontend repository.

Default mode is DRY-RUN (read-only report). Pass --apply ONLY after explicit
approval to remove verified orphan files that:
  1. Match 12-hex content-hashed JS/CSS builds under static/js/ or static/css/
     with ZERO references anywhere in the tracked repository, AND are older
     than --min-age-days (default 7) in git history so in-flight CDN/browser
     caches cannot 404.
  2. Or match explicitly retired unreferenced media (e.g. steph-curry-hero.gif,
     retired per DEVELOPMENT_RULES.md:403) with ZERO references in live code.

Protected paths (NEVER touched): tests/visual-baselines/, around-the-web/,
handicapping/, u/, sitemap.xml, canonical HTML pages.
"""
import argparse
import os
import re
import subprocess
import sys
import time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
HASHED_RE = re.compile(r'^static/(js|css)/.+\.[0-9a-f]{12}\.(js|css)$')
RETIRED_MEDIA = ['static/media/steph-curry-hero.gif']


def git(*args):
    return subprocess.check_output(['git', '-C', ROOT, *args]).decode('utf-8', errors='replace')


def collect_referenced_hashed():
    res = subprocess.run(
        ['git', '-C', ROOT, 'grep', '-oE', r'static/(js|css)/[A-Za-z0-9_.-]+\.[0-9a-f]{12}\.(js|css)'],
        capture_output=True, text=True, encoding='utf-8', errors='replace',
    )
    refs = set()
    for line in res.stdout.splitlines():
        parts = line.split(':', 1)
        if len(parts) == 2:
            src, match = parts
            if src != match:
                refs.add(match)
    return refs


def collect_recently_touched(min_age_days):
    out = git('log', f'--since={min_age_days} days ago', '--name-only', '--format=')
    return {line.strip() for line in out.splitlines() if line.strip()}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--min-age-days', type=int, default=7)
    ap.add_argument('--apply', action='store_true', help='Actually git rm verified orphans (default: dry-run)')
    args = ap.parse_args()

    referenced = collect_referenced_hashed()
    recent = collect_recently_touched(args.min_age_days)

    tracked = git('ls-files', 'static/js/', 'static/css/').splitlines()
    hashed_orphans = []
    skipped_recent = []
    for p in tracked:
        if HASHED_RE.match(p) and p not in referenced:
            sz = os.path.getsize(os.path.join(ROOT, p)) if os.path.exists(os.path.join(ROOT, p)) else 0
            if p not in recent:
                hashed_orphans.append((sz, p))
            else:
                skipped_recent.append((sz, p))

    retired_orphans = []
    for p in RETIRED_MEDIA:
        full = os.path.join(ROOT, p)
        if not os.path.exists(full):
            continue
        # Only allow removal if zero references outside markdown docs
        res = subprocess.run(
            ['git', '-C', ROOT, 'grep', '-l', os.path.basename(p)],
            capture_output=True, text=True, encoding='utf-8', errors='replace',
        )
        code_refs = [f for f in res.stdout.splitlines() if not f.endswith('.md') and f != 'scripts/audit_repo_bloat.py']
        if not code_refs:
            retired_orphans.append((os.path.getsize(full), p))

    total_bytes = sum(s for s, _ in hashed_orphans) + sum(s for s, _ in retired_orphans)
    print(f'Verified referenced hashed JS/CSS kept: {len(referenced)}')
    print(f'Unreferenced hashed JS/CSS skipped (<{args.min_age_days}d buffer): {len(skipped_recent)} ({sum(s for s,_ in skipped_recent)/1024/1024:.2f} MB)')
    print(f'Safe removable hashed JS/CSS orphans: {len(hashed_orphans)} ({sum(s for s,_ in hashed_orphans)/1024/1024:.2f} MB)')
    print(f'Safe removable retired media: {len(retired_orphans)} ({sum(s for s,_ in retired_orphans)/1024/1024:.2f} MB)')
    print(f'TOTAL SAFE REDUCTION: {len(hashed_orphans) + len(retired_orphans)} files / {total_bytes/1024/1024:.2f} MB')

    if not args.apply:
        print('Mode: DRY-RUN (no files modified; pass --apply after approval).')
        return 0

    targets = [p for _, p in hashed_orphans] + [p for _, p in retired_orphans]
    for i in range(0, len(targets), 100):
        subprocess.check_call(['git', '-C', ROOT, 'rm', '-q', '--', *targets[i:i+100]])
    print(f'Removed {len(targets)} verified orphan files.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
