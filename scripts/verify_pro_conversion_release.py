"""Three-proof production deployment verifier and CI release-record guard for TrustMyRecord Pro.

Enforces the mandatory three-proof release standard permanently in CI and post-deploy verification:
  1. Production commit hash verified on origin/main
  2. Successful deployment receipts (GitHub Pages deploy, Static Asset Versions, Checkout Regression)
     with fail-closed protection so automated or [skip ci] commits can NEVER bypass checkout safeguards
  3. Live production HTTP verification across every subscription entry point on https://trustmyrecord.com

Modes:
  python scripts/verify_pro_conversion_release.py --check-ledger
      Offline CI gate: fails if docs/PRO_CONVERSION_RELEASE_RECORD.md marks any row Deployed or
      Production-Verified without a valid Git commit SHA, a deployment receipt ID, and a live
      verification date (YYYY-MM-DD).

  python scripts/verify_pro_conversion_release.py --live [--sha <commit>] [--out receipt.json]
      Live 3-proof verifier: checks GitHub commit ancestry, GitHub Actions receipts, and live
      served bytes on every TMR Pro entry point. Exits non-zero if any proof fails.
"""
import argparse
import datetime
import fnmatch
import hashlib
import json
import os
import pathlib
import re
import subprocess
import sys
import time
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
LEDGER = ROOT / "docs" / "PRO_CONVERSION_RELEASE_RECORD.md"
REPO = "Nimadamus/trustmyrecord"
SITE = "https://trustmyrecord.com"
API = "https://api.trustmyrecord.com"
UA = {"User-Agent": "TMR-Release-Verifier/1.0"}

SHA_RE = re.compile(r"\b[0-9a-f]{7,40}\b")
RECEIPT_RE = re.compile(r"(?:run=\d+|ga4|vultr|applied)", re.IGNORECASE)
DATE_RE = re.compile(r"\b20\d{2}-\d{2}-\d{2}\b")

# Mirrors .github/workflows/pro-checkout-regression.yml paths.
# Any commit touching these paths (even with [skip ci]) MUST be covered by a passing
# TMR Pro Checkout & Entry Routing Regression run unless strictly proven to be a mechanical
# asset-pin or featured-menu-URL-only bot commit (verified line-by-line from git diff).
PROTECTED_CHECKOUT_PATTERNS = (
    "betlegend-pro/app/index.html",
    "betlegend-pro/index.html",
    "consensus/index.html",
    "static/css/tmr-betting-board.css",
    "static/data/pro-board-demo.json",
    "static/js/account-settings.js",
    "static/js/model-builder-shell.js",
    "static/js/tmr-betting-board.js",
    "static/js/tmr-profile-viewers.js",
    "static/js/trendspotter.js",
    "tests/cx-sprint12-test.js",
    "today/index.html",
    "premium/**",
    "pro/**",
    "around-the-web/index.html",
    "sportsbook/index.html",
    "web-watchdog/**",
    "root-zoo/zoo.js",
    "static/js/sim-auth-gate.js",
    "static/js/tmr-pro-funnel*.js",
    "static/js/tmr-ds-nav*.js",
    "static/js/tmr-web-watchdog.js",
    "static/ds-assets.json",
    "tests/checkout-recovery-dom-test.js",
    "tests/pro-entry-routing-regression.py",
    "tests/pro-packet27-client.py",
    "tests/pro-packet28-client.py",
    "tests/verify-pro-conversion-release-test.py",
    "scripts/verify_pro_conversion_release.py",
    "docs/PRO_CONVERSION_RELEASE_RECORD.md",
    ".github/workflows/public-pro-journey.yml",
    "register/**",
    "static/js/analytics.js",
    "tests/pro-funnel-local.py",
    "tests/pro-board-visible.py",
    "tests/studio-candidates/win32/**",
    "tests/fixtures/premium-rotation.json",
    "tests/pro-visual.spec.cjs",
    "tests/pro-journey-edge.py",
    ".github/workflows/pro-checkout-regression.yml",
    ".github/workflows/pro-checkout-live-verification.yml",
)

ASSET_BOT_SUBJECTS = {
    "chore(assets): publish new content-hashed builds [skip ci]",
    "chore(assets): re-pin static refs to content hashes [skip ci]",
}
HASHED_DS_ASSET_RE = re.compile(r"^static/(?:js|css)/tmr-ds[A-Za-z0-9._-]*\.[0-9a-f]{12}\.(?:js|css)$")
UNHASHED_STATIC_ASSET_RE = re.compile(r"^static/(?:js|css)/[A-Za-z0-9._-]+\.(?:js|css)$")
ANY_HASHED_STATIC_RE = re.compile(r"\.[0-9a-f]{12}\.(?:js|css)$")
PIN_TOKEN_RE = re.compile(
    r"(/static/(?:js|css)/[A-Za-z0-9._-]+?)(?:\.[0-9a-f]{12})?(\.(?:js|css))(?:\?v=[A-Za-z0-9._-]+)?"
)
FMENU_LINE_RE = re.compile(r"^\s*/\*FMENU\s+[A-Za-z0-9_-]+\*/\s*\[\s*['\"][^'\"]+['\"]")
# ATW publisher emits an empty block. Only the exact reviewed restoration
# in 277e152c284b3 qualifies. Changes to script or surrounding HTML need CI.
ATW_EMPTY = '    <meta charset="UTF-8"><!-- TMR_THEME_BOOT --><!-- /TMR_THEME_BOOT -->'
ATW_FILLED_SHA256 = "9525bef5cac892dd5c1bb40dc9840551c8506bd586a57cd9c80210db08ed2472"
APPROVED_ATW_HUB_CTA = 'href="/premium/?src=atw_directory&amp;return_to=%2Fpro%2Fpicks%2F#pricing"'


def path_matches_any(rel_path, patterns=PROTECTED_CHECKOUT_PATTERNS):
    norm = rel_path.replace("\\", "/").removeprefix("./")
    for pat in patterns:
        if pat.endswith("/**"):
            prefix = pat[:-3]
            if norm == prefix or norm.startswith(prefix + "/"):
                return True
        elif fnmatch.fnmatch(norm, pat):
            return True
    return False


def _parse_iso(ts):
    if not ts:
        return None
    try:
        return datetime.datetime.fromisoformat(ts.replace("Z", "+00:00"))
    except ValueError:
        return None


def _git_available(repo_dir):
    return bool(repo_dir and (pathlib.Path(repo_dir) / ".git").exists())


def _run_git(repo_dir, *args, timeout=15):
    env = dict(os.environ, GIT_TERMINAL_PROMPT="0", GCM_INTERACTIVE="never")
    try:
        return subprocess.run(
            ["git", "--no-optional-locks", "-C", str(repo_dir), *args],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
            env=env,
        )
    except subprocess.TimeoutExpired:
        return subprocess.CompletedProcess(["git", *args], 124, "", f"git timed out after {timeout}s")


def changed_files_between(base_sha, head_sha, repo_dir=ROOT, api_get=None):
    """Return (ok, changed_files, detail, used_local_git) between ancestor base_sha and head_sha.

    Uses local git diff first (100% untruncated). Falls back to GitHub compare API and
    fails closed if the API response hits its 300-file truncation limit.
    """
    if base_sha == head_sha:
        return True, [], "identical", True
    if _git_available(repo_dir):
        anc = _run_git(repo_dir, "merge-base", "--is-ancestor", base_sha, head_sha, timeout=20)
        if anc.returncode == 0:
            diff = _run_git(repo_dir, "diff", "--name-only", f"{base_sha}..{head_sha}", timeout=30)
            if diff.returncode == 0:
                files = [ln.strip() for ln in diff.stdout.splitlines() if ln.strip()]
                return True, files, f"git diff ({len(files)} file(s))", True
    if api_get is None:
        return False, [], f"unable to inspect diff {base_sha[:12]}..{head_sha[:12]} without local git or API", False
    cmp_data = api_get(f"https://api.github.com/repos/{REPO}/compare/{base_sha}...{head_sha}")
    status = cmp_data.get("status", "")
    if status not in ("identical", "ahead"):
        return False, [], f"{base_sha[:12]} is not an ancestor of {head_sha[:12]} (status={status})", False
    raw_files = cmp_data.get("files") or []
    if len(raw_files) >= 300:
        return False, [], f"GitHub compare hit 300-file truncation limit for {base_sha[:12]}..{head_sha[:12]}; local git history required", False
    files = [f["filename"] for f in raw_files if f.get("filename")]
    return True, files, f"github compare ({len(files)} file(s))", False


def _diff_hunk_lines(repo_dir, commit_sha, rel_path):
    """Return (removed_lines, added_lines) for one file in one commit."""
    res = _run_git(repo_dir, "show", "--format=", "-U0", commit_sha, "--", rel_path, timeout=30)
    if res.returncode != 0:
        return None, None
    removed, added = [], []
    for ln in res.stdout.splitlines():
        if ln.startswith("---") or ln.startswith("+++") or ln.startswith("@@"):
            continue
        if ln.startswith("-"):
            removed.append(ln[1:])
        elif ln.startswith("+"):
            added.append(ln[1:])
    return removed, added


def _is_pure_asset_pin_diff(removed, added, rel=None):
    """True iff every changed line ONLY rewrites /static/ asset hashes/?v= stamps or injects theme-boot."""
    if not removed and not added:
        return True
    if (rel == "around-the-web/index.html" and removed == [ATW_EMPTY] and len(added) == 1
            and hashlib.sha256(added[0].encode()).hexdigest() == ATW_FILLED_SHA256):
        return True
    if len(removed) != len(added):
        return False
    for r, a in zip(removed, added):
        if PIN_TOKEN_RE.sub(r"\1__PIN__\2", r) != PIN_TOKEN_RE.sub(r"\1__PIN__\2", a):
            return False
    return True


def _is_pure_fmenu_diff(removed, added):
    """True iff every changed line is strictly an /*FMENU <sport>*/ featured-matchup menu URL swap."""
    if not removed and not added:
        return True
    if len(removed) != len(added):
        return False
    for r, a in zip(removed, added):
        if not (FMENU_LINE_RE.match(r) and FMENU_LINE_RE.match(a)):
            return False
        if "/premium" in a or "/pro/" in a or "FUNNEL" in a or "nav_pro" in a:
            return False
    return True


def _commit_meta(repo_dir, sha):
    r = _run_git(repo_dir, "show", "-s", "--format=%an%n%ae%n%cI%n%s", sha, timeout=15)
    if r.returncode != 0:
        return None
    parts = r.stdout.splitlines()
    if len(parts) < 4:
        return None
    return {"author_name": parts[0], "author_email": parts[1], "commit_date": parts[2], "subject": parts[3]}


def _has_backing_assets_run(commit_date_iso, assets_runs):
    cdt = _parse_iso(commit_date_iso)
    if not cdt:
        return False
    for w in assets_runs or []:
        if w.get("status") != "completed" or w.get("conclusion") != "success":
            continue
        start = _parse_iso(w.get("created_at"))
        end = _parse_iso(w.get("updated_at"))
        if start and end and (start - datetime.timedelta(seconds=60)) <= cdt <= (end + datetime.timedelta(seconds=180)):
            return True
    return False


def _is_verified_mechanical_bot_commit(repo_dir, sha, touched_protected, assets_runs):
    """Return (ok, reason). Only allows strictly verified mechanical bot edits; fails closed on everything else."""
    meta = _commit_meta(repo_dir, sha)
    if not meta:
        return False, f"unable to read metadata for {sha[:12]}"
    name, email, subj = meta["author_name"], meta["author_email"], meta["subject"]

    # Case 1: Genuine Static Asset Versions bot commit (content-hash publish / ?v= re-pin)
    if name == "tmr-asset-version-bot" and email == "github-actions[bot]@users.noreply.github.com" and subj in ASSET_BOT_SUBJECTS:
        if not _has_backing_assets_run(meta["commit_date"], assets_runs):
            return False, f"{sha[:12]} claims tmr-asset-version-bot without a backing completed/success Static Asset Versions run"
        for rel in touched_protected:
            if rel == "static/ds-assets.json" or HASHED_DS_ASSET_RE.match(rel):
                continue
            rem, add = _diff_hunk_lines(repo_dir, sha, rel)
            if rem is None or not _is_pure_asset_pin_diff(rem, add, rel):
                return False, f"{sha[:12]} modified non-pin content in protected file {rel}"
        return True, f"verified asset-pin bot commit {sha[:12]}"

    # Case 2: Genuine NHL Featured Game bot commit swapping ONLY /*FMENU ...*/ URL in tmr-ds-nav*.js
    if name == "tmr-nhl-featured-bot" and email == "github-actions[bot]@users.noreply.github.com" and subj.startswith("chore(nhl-featured):") and "[skip ci]" in subj:
        for rel in touched_protected:
            if not re.match(r"^static/js/tmr-ds-nav(?:\.[0-9a-f]{12})?\.js$", rel):
                return False, f"{sha[:12]} (tmr-nhl-featured-bot) touched non-nav protected file {rel}"
            rem, add = _diff_hunk_lines(repo_dir, sha, rel)
            if rem is None or not _is_pure_fmenu_diff(rem, add):
                return False, f"{sha[:12]} (tmr-nhl-featured-bot) modified non-FMENU lines in {rel}"
        return True, f"verified featured-menu-only bot commit {sha[:12]}"

    return False, f"{sha[:12]} ({name}: {subj}) modified protected checkout file(s): {', '.join(touched_protected[:4])}"


def evaluate_regression_coverage(target_sha, reg_runs, assets_runs=None, repo_dir=ROOT, api_get=None):
    """Fail-closed check proving target_sha is covered by a passing TMR Pro Checkout Regression run.

    Automated or [skip ci] commits touching zero protected checkout files inherit the last passing
    ancestor run. Any commit touching a protected checkout file MUST have a passing regression run
    at or after it, with ONLY two line-diff-verified mechanical bot exceptions (Static Asset Versions
    pin-only commits backed by a passing Static Asset Versions run, and NHL Featured pure /*FMENU*/ swaps).
    """
    candidates = [
        w for w in reg_runs
        if w.get("status") == "completed" and w.get("conclusion") == "success" and w.get("head_sha")
    ]
    if not candidates:
        return False, "no completed/success TMR Pro Checkout & Entry Routing Regression run found on main"
    if not target_sha:
        w = candidates[0]
        return True, f"run={w['id']} sha={w['head_sha'][:12]} updated={w.get('updated_at', '')}"

    last_err = None
    for w in candidates[:5]:
        reg_sha = w["head_sha"]
        if reg_sha == target_sha or reg_sha.startswith(target_sha) or target_sha.startswith(reg_sha):
            return True, f"run={w['id']} sha={reg_sha[:12]} updated={w.get('updated_at', '')} (exact match)"
        ok, files, detail, used_git = changed_files_between(reg_sha, target_sha, repo_dir=repo_dir, api_get=api_get)
        if not ok:
            last_err = f"run={w['id']} sha={reg_sha[:12]}: {detail}"
            continue
        touched = sorted({f for f in files if path_matches_any(f)})
        if not touched:
            return (
                True,
                f"run={w['id']} sha={reg_sha[:12]} covers {target_sha[:12]} (0 protected checkout files changed; {detail})",
            )
        if not used_git:
            sample = ", ".join(touched[:5]) + (f" (+{len(touched) - 5} more)" if len(touched) > 5 else "")
            return (
                False,
                f"protected checkout files changed since last passing regression run={w['id']} sha={reg_sha[:12]} ({sample}); local git required to verify line diffs",
            )
        # Inspect EVERY commit in reg_sha..target_sha that touched any protected checkout file
        rev = _run_git(repo_dir, "rev-list", "--reverse", f"{reg_sha}..{target_sha}", timeout=30)
        if rev.returncode != 0:
            return False, f"git rev-list failed for {reg_sha[:12]}..{target_sha[:12]}"
        commits = [c.strip() for c in rev.stdout.splitlines() if c.strip()]
        verified_notes = []
        for csha in commits:
            cf = _run_git(repo_dir, "diff-tree", "--no-commit-id", "--name-only", "-r", csha, timeout=20)
            if cf.returncode != 0:
                return False, f"git diff-tree failed for {csha[:12]}"
            c_touched = sorted({ln.strip() for ln in cf.stdout.splitlines() if ln.strip() and path_matches_any(ln.strip())})
            if not c_touched:
                continue
            bot_ok, reason = _is_verified_mechanical_bot_commit(repo_dir, csha, c_touched, assets_runs)
            if not bot_ok:
                return (
                    False,
                    f"unverified protected checkout change after passing regression run={w['id']} sha={reg_sha[:12]}: {reason}",
                )
            verified_notes.append(reason)
        return (
            True,
            f"run={w['id']} sha={reg_sha[:12]} covers {target_sha[:12]} (+ {len(verified_notes)} verified mechanical bot commit(s))",
        )
    return False, last_err or f"no passing TMR Pro Checkout & Entry Routing Regression ancestor found for {target_sha[:12]}"


def evaluate_static_asset_coverage(target_sha, assets_runs, repo_dir=ROOT, api_get=None):
    """Fail-closed check proving Static Asset Versions covers target_sha (handles [skip ci] commits safely)."""
    candidates = [
        w for w in assets_runs
        if w.get("status") == "completed" and w.get("conclusion") == "success" and w.get("head_sha")
    ]
    if not candidates:
        return False, "no completed/success Static Asset Versions run found on main"
    if not target_sha:
        w = candidates[0]
        return True, f"run={w['id']} sha={w['head_sha'][:12]} updated={w.get('updated_at', '')}"

    last_err = None
    for w in candidates[:5]:
        asha = w["head_sha"]
        if asha == target_sha or asha.startswith(target_sha) or target_sha.startswith(asha):
            return True, f"run={w['id']} sha={asha[:12]} updated={w.get('updated_at', '')} (exact match)"
        ok, files, detail, used_git = changed_files_between(asha, target_sha, repo_dir=repo_dir, api_get=api_get)
        if not ok:
            last_err = f"run={w['id']} sha={asha[:12]}: {detail}"
            continue
        unhashed_static = sorted({
            f for f in files
            if UNHASHED_STATIC_ASSET_RE.match(f) and not ANY_HASHED_STATIC_RE.search(f)
        })
        if not unhashed_static:
            return True, f"run={w['id']} sha={asha[:12]} covers {target_sha[:12]} (0 unhashed static assets changed; {detail})"
        if not used_git:
            return False, f"unhashed static assets changed after Static Asset Versions run={w['id']}: {', '.join(unhashed_static[:5])}"
        # Allow if the only commits touching unhashed static assets are tmr-asset-version-bot's own commits for this run or verified FMENU swaps
        rev = _run_git(repo_dir, "rev-list", "--reverse", f"{asha}..{target_sha}", timeout=30)
        if rev.returncode != 0:
            return False, f"git rev-list failed for {asha[:12]}..{target_sha[:12]}"
        for csha in [c.strip() for c in rev.stdout.splitlines() if c.strip()]:
            cf = _run_git(repo_dir, "diff-tree", "--no-commit-id", "--name-only", "-r", csha, timeout=20)
            c_static = sorted({
                ln.strip() for ln in cf.stdout.splitlines()
                if ln.strip() and UNHASHED_STATIC_ASSET_RE.match(ln.strip()) and not ANY_HASHED_STATIC_RE.search(ln.strip())
            })
            if not c_static:
                continue
            bot_ok, reason = _is_verified_mechanical_bot_commit(repo_dir, csha, c_static, assets_runs)
            if not bot_ok:
                return False, f"unhashed static assets changed without Static Asset Versions run after {asha[:12]}: {reason}"
        return True, f"run={w['id']} sha={asha[:12]} covers {target_sha[:12]} (only verified mechanical bot static updates)"
    return False, last_err or f"no passing Static Asset Versions ancestor found for {target_sha[:12]}"


def check_ledger():
    if not LEDGER.is_file():
        print(f"[FAIL] Release record missing: {LEDGER}")
        return False
    lines = LEDGER.read_text(encoding="utf-8").splitlines()
    in_table = False
    headers = []
    errors = []
    checked = 0
    for lineno, line in enumerate(lines, 1):
        s = line.strip()
        if s.startswith("|") and "ID" in s and "Deployed" in s:
            headers = [c.strip().lower() for c in s.strip("|").split("|")]
            in_table = True
            continue
        if in_table:
            if not s.startswith("|"):
                in_table = False
                continue
            if set(s.replace("|", "").replace("-", "").replace(":", "").strip()) == set():
                continue
            cols = [c.strip() for c in re.split(r"(?<!\\)\|", s.strip("|"))]
            if len(cols) != len(headers):
                errors.append(f"L{lineno}: column count mismatch ({len(cols)} != {len(headers)})")
                continue
            row = dict(zip(headers, cols))
            rid = row.get("id", f"L{lineno}")
            deployed = row.get("deployed", "").lower()
            verified = row.get("production-verified", "").lower()
            combined_proof = " ".join([
                row.get("branch / base", ""),
                row.get("merged to `main`", ""),
                row.get("deployed", ""),
                row.get("production-verified", ""),
                row.get("deploy receipt", ""),
            ])
            checked += 1
            claims_live = deployed.startswith("yes") or verified.startswith("yes")
            if claims_live:
                is_external_tool = "live ga4" in row.get("branch / base", "").lower() or "local scheduled tool" in row.get("branch / base", "").lower()
                if not is_external_tool and not SHA_RE.search(combined_proof):
                    errors.append(f"{rid} (L{lineno}): marked Deployed/Verified without a production commit SHA")
                if not RECEIPT_RE.search(combined_proof):
                    errors.append(f"{rid} (L{lineno}): marked Deployed/Verified without a deployment receipt (run=<id> / GA4 / Vultr)")
                if verified.startswith("yes") and not DATE_RE.search(combined_proof):
                    errors.append(f"{rid} (L{lineno}): marked Production-Verified without a YYYY-MM-DD live verification date")
    if checked == 0:
        print("[FAIL] No release ledger rows parsed from docs/PRO_CONVERSION_RELEASE_RECORD.md")
        return False
    if errors:
        for e in errors:
            print(f"[FAIL] {e}")
        return False
    print(f"[PASS] Release ledger 3-proof policy verified ({checked} rows checked)")
    return True


def http_get(url, timeout=20):
    hdrs = dict(UA)
    tok = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if tok and "api.github.com" in url:
        hdrs["Authorization"] = f"Bearer {tok}"
    req = urllib.request.Request(url, headers=hdrs)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.status, resp.read().decode("utf-8", "ignore")


def api_json(url):
    _, body = http_get(url, timeout=20)
    return json.loads(body)


def verify_live(sha=None, out_path=None):
    results = {
        "checked_at_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "repo": REPO,
        "target_sha": sha,
        "proof1_commit": {},
        "proof2_receipts": {},
        "proof3_live": {},
        "ok": False,
    }
    failures = []

    def record(bucket, key, ok, detail):
        bucket[key] = {"ok": bool(ok), "detail": detail}
        tag = "PASS" if ok else "FAIL"
        print(f"[{tag}] {key}: {detail}", flush=True)
        if not ok:
            failures.append(f"{key}: {detail}")

    # PROOF 1: Production commit hash on origin/main
    main_sha = None
    try:
        main_commit = api_json(f"https://api.github.com/repos/{REPO}/commits/main")
        main_sha = main_commit["sha"]
        record(results["proof1_commit"], "github_main_head", True, main_sha)
        if sha:
            cmp_data = api_json(f"https://api.github.com/repos/{REPO}/compare/{sha}...main")
            st = cmp_data.get("status", "")
            ok = st in ("identical", "ahead")
            record(results["proof1_commit"], "sha_in_origin_main", ok, f"{sha[:12]} vs main ({main_sha[:12]}): status={st}")
    except Exception as e:
        record(results["proof1_commit"], "github_main_head", False, str(e))

    # PROOF 2: Successful GitHub Actions deployment receipts (workflow-specific queries + non-bypassable diff check)
    try:
        target = sha or main_sha
        cutoff = None
        if target:
            try:
                cinfo = api_json(f"https://api.github.com/repos/{REPO}/commits/{target}")
                cutoff = cinfo["commit"]["committer"]["date"]
            except Exception:
                cutoff = None

        all_runs = api_json(f"https://api.github.com/repos/{REPO}/actions/runs?branch=main&per_page=40").get("workflow_runs", [])
        pages_run = next(
            (w for w in all_runs
             if w["name"] in {"pages build and deployment", "pages-build-deployment"}
             and w["status"] == "completed" and w["conclusion"] == "success"
             and ((target and w["head_sha"].startswith(target[:12])) or (cutoff and w["created_at"] >= cutoff) or (not target and not cutoff))),
            None,
        )
        record(
            results["proof2_receipts"],
            "gh_pages_deploy",
            pages_run is not None,
            f"run={pages_run['id']} sha={pages_run['head_sha'][:12]} updated={pages_run['updated_at']}" if pages_run else "no completed/success pages deploy covering target SHA",
        )

        assets_runs = api_json(
            f"https://api.github.com/repos/{REPO}/actions/workflows/static-asset-versions.yml/runs?branch=main&per_page=20"
        ).get("workflow_runs", [])
        assets_ok, assets_detail = evaluate_static_asset_coverage(target, assets_runs, repo_dir=ROOT, api_get=api_json)
        record(results["proof2_receipts"], "gh_static_asset_versions", assets_ok, assets_detail)

        reg_runs = api_json(
            f"https://api.github.com/repos/{REPO}/actions/workflows/pro-checkout-regression.yml/runs?branch=main&per_page=20"
        ).get("workflow_runs", [])
        reg_ok, reg_detail = evaluate_regression_coverage(target, reg_runs, assets_runs=assets_runs, repo_dir=ROOT, api_get=api_json)
        record(results["proof2_receipts"], "gh_pro_checkout_regression", reg_ok, reg_detail)
    except Exception as e:
        record(results["proof2_receipts"], "gh_actions_query", False, str(e))

    # PROOF 3: Live production URL verification across EVERY subscription entry point
    try:
        st, prem = http_get(f"{SITE}/premium/")
        m_hero = "heroPlan = 'monthly'" in prem
        m_email = "emailPlan = 'monthly'" in prem
        blp_ok = "BetLegend Pro included" in prem
        dlg_ok = "pro_email_dialog_open" in prem
        ok = st == 200 and m_hero and m_email and blp_ok and dlg_ok
        record(results["proof3_live"], "live_premium_page", ok,
               f"HTTP {st}, monthly_hero={m_hero}, monthly_email={m_email}, blp_anchor={blp_ok}, dialog_events={dlg_ok}")
    except Exception as e:
        record(results["proof3_live"], "live_premium_page", False, str(e))

    try:
        st, sim = http_get(f"{SITE}/static/js/sim-auth-gate.js")
        ok = st == 200 and "/premium/?checkout=monthly" in sim and "begin_checkout" in sim
        record(results["proof3_live"], "live_sim_auth_gate", ok,
               f"HTTP {st}, checkout_monthly={'/premium/?checkout=monthly' in sim}, begin_checkout={'begin_checkout' in sim}")
    except Exception as e:
        record(results["proof3_live"], "live_sim_auth_gate", False, str(e))

    try:
        st, ds_txt = http_get(f"{SITE}/static/ds-assets.json")
        ds = json.loads(ds_txt)
        nav_url = ds["static/js/tmr-ds-nav.js"]
        st2, nav_js = http_get(SITE + nav_url)
        m = re.search(r"/static/js/tmr-pro-funnel\.[0-9a-f]{12}\.js", nav_js)
        funnel_url = m.group(0) if m else ""
        ok_nav = st == 200 and st2 == 200 and "nav_pro" in nav_js and "footer_pro" in nav_js and "/rules/" in nav_js and bool(funnel_url)
        record(results["proof3_live"], "live_ds_nav_bundle", ok_nav,
               f"nav={nav_url} HTTP {st2}, nav_pro={'nav_pro' in nav_js}, rules={'/rules/' in nav_js}, funnel={funnel_url}")
        if funnel_url:
            st3, fun_js = http_get(SITE + funnel_url)
            ok_fun = (
                st3 == 200
                and "checkout=monthly" in fun_js
                and "checkout=annual" not in fun_js
                and "begin_checkout" in fun_js
            )
            record(results["proof3_live"], "live_pro_funnel_bundle", ok_fun,
                   f"funnel={funnel_url} HTTP {st3}, monthly={'checkout=monthly' in fun_js}, no_annual={'checkout=annual' not in fun_js}, begin_checkout={'begin_checkout' in fun_js}")
        else:
            record(results["proof3_live"], "live_pro_funnel_bundle", False, "no hashed tmr-pro-funnel URL in live nav")
    except Exception as e:
        record(results["proof3_live"], "live_ds_nav_bundle", False, str(e))

    for key, path, checks in [
        ("live_pro_picks", "/pro/picks/", ["/premium/?checkout=monthly"]),
        ("live_pro_board", "/pro/board/", ["/premium/?checkout="]),
        ("live_around_the_web", "/around-the-web/", [APPROVED_ATW_HUB_CTA, 'c.href = "/pro/picks/"']),
        ("live_sportsbook", "/sportsbook/", ["/premium/?src=sportsbook"]),
        ("live_root_zoo_js", "/root-zoo/zoo.js", ["/premium/?checkout=monthly"]),
    ]:
        try:
            st, body = http_get(SITE + path)
            if key == "live_sportsbook":
                ok = st == 200 and "/premium/?src=sportsbook" in body and "$29.99" not in body and "30-day money-back" not in body.lower()
                detail = f"HTTP {st}, ptr={'/premium/?src=sportsbook' in body}, no_2999={'$29.99' not in body}"
            elif key == "live_around_the_web":
                has_cta = APPROVED_ATW_HUB_CTA in body
                has_picks = 'c.href = "/pro/picks/"' in body
                no_legacy = 'href="/premium/#watchdog"' not in body and 'c.href = "/pro/board/"' not in body
                ok = st == 200 and has_cta and has_picks and no_legacy
                detail = f"HTTP {st}, approved_cta={has_cta}, member_picks={has_picks}, no_legacy={no_legacy}"
            else:
                ok = st == 200 and all(tok in body for tok in checks)
                detail = f"HTTP {st}, tokens_ok={ok}"
            record(results["proof3_live"], key, ok, detail)
        except Exception as e:
            record(results["proof3_live"], key, False, str(e))

    try:
        st, api_body = http_get(f"{API}/api/premium/checkout-status")
        d = json.loads(api_body)
        ok = st == 200 and d.get("open_to_public") is True and d.get("email_checkout") is True
        record(results["proof3_live"], "live_api_checkout_status", ok, f"HTTP {st} body={api_body.strip()}")
    except Exception as e:
        record(results["proof3_live"], "live_api_checkout_status", False, str(e))

    # Cross-service Watchdog publisher health + generated profile CTA guard
    try:
        st, wd_body = http_get("https://wd.trustmyrecord.com/healthz")
        wd_json = json.loads(wd_body)
        record(results["proof3_live"], "live_watchdog_healthz",
               st == 200 and wd_json.get("ok") is True,
               f"HTTP {st} body={wd_body.strip()}")
    except Exception as e:
        record(results["proof3_live"], "live_watchdog_healthz", False, str(e))

    try:
        st, board_body = http_get(f"{SITE}/around-the-web/atw-board.json")
        bd = json.loads(board_body)
        slug = ((bd.get("handicappers") or [{}])[0]).get("slug", "")
        if slug:
            st2, prof_html = http_get(f"{SITE}/around-the-web/{slug}/")
            has_attr = "src=atw_profile" in prof_html
            no_old_board = 'href="/pro/board/"' not in prof_html
            record(results["proof3_live"], "live_atw_profile_cta",
                   st == 200 and st2 == 200 and has_attr and no_old_board,
                   f"slug={slug} HTTP {st2}, src_atw_profile={has_attr}, no_legacy_pro_board={no_old_board}")
        else:
            record(results["proof3_live"], "live_atw_profile_cta", False, "no handicapper slug found in atw-board.json")
    except Exception as e:
        record(results["proof3_live"], "live_atw_profile_cta", False, str(e))

    results["ok"] = len(failures) == 0
    if out_path:
        pathlib.Path(out_path).write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    return results["ok"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check-ledger", action="store_true")
    ap.add_argument("--live", action="store_true")
    ap.add_argument("--sha", default=None)
    ap.add_argument("--attempts", type=int, default=1)
    ap.add_argument("--delay", type=int, default=15)
    ap.add_argument("--out", default=None)
    args = ap.parse_args()
    ok = True
    if args.check_ledger:
        ok = check_ledger() and ok
    if args.live:
        live_ok = False
        for attempt in range(1, max(1, args.attempts) + 1):
            if attempt > 1:
                print(f"\n--- Retry {attempt}/{args.attempts} after {args.delay}s ---", flush=True)
                time.sleep(args.delay)
            if verify_live(sha=args.sha, out_path=args.out):
                live_ok = True
                break
        ok = live_ok and ok
    if not args.check_ledger and not args.live:
        ap.error("Specify --check-ledger and/or --live")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
