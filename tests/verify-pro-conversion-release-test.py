#!/usr/bin/env python3
"""Unit tests proving TMR's three-proof release verifier handles [skip ci] bot commits
cleanly WITHOUT allowing any automated or [skip ci] commit to bypass checkout safeguards.

Run: python tests/verify-pro-conversion-release-test.py
"""
import datetime
import os
import pathlib
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import verify_pro_conversion_release as vpr


# Preserve the leading dot in .github for local diffs and API comparisons.
for protected in vpr.PROTECTED_CHECKOUT_PATTERNS:
    sample = protected.replace("**", "index.html").replace("*", "test")
    for variant in (sample, "./" + sample, sample.replace("/", chr(92))):
        assert vpr.path_matches_any(variant), variant
assert not vpr.path_matches_any("github/workflows/unrelated.yml")


# Captured publisher pair from the failed production verification on Dec 30.
atw = "around-the-web/index.html"
empty = ['    <meta charset="UTF-8"><!-- TMR_THEME_BOOT --><!-- /TMR_THEME_BOOT -->']
filled = ['    <meta charset="UTF-8"><!-- TMR_THEME_BOOT --><script>(function(w,d){var K=\'tmr_theme\',S=[\'/static/css/tmr-theme-light.css?v=9d19c92e1b5c\'],e=d.documentElement,Q=\'(prefers-color-scheme: light)\';function g(){try{return localStorage.getItem(K)||\'dark\'}catch(_){return \'dark\'}}function f(t){return (t===\'light\'||(t===\'system\'&&w.matchMedia&&w.matchMedia(Q).matches))?\'light\':\'dark\'}function L(on){for(var i=0;i<S.length;i++){var l=d.getElementById(\'tmrThemeLight\'+i);if(on&&!l){l=d.createElement(\'link\');l.rel=\'stylesheet\';l.id=\'tmrThemeLight\'+i;l.href=S[i];(d.head||e).appendChild(l)}if(l)l.disabled=!on}}function a(t){if(f(t)===\'light\'){e.setAttribute(\'data-tmr-theme\',\'light\');L(1)}else{e.removeAttribute(\'data-tmr-theme\');L(0)}}w.TMRTheme={get:g,effective:function(){return f(g())},apply:a,set:function(v){try{localStorage.setItem(K,v)}catch(_){}a(v)}};if(f(g())===\'light\'){e.setAttribute(\'data-tmr-theme\',\'light\');for(var i=0;i<S.length;i++)d.write(\'<link rel="stylesheet" id="tmrThemeLight\'+i+\'" href="\'+S[i]+\'">\')}try{w.matchMedia(Q).addEventListener(\'change\',function(){if(g()===\'system\')a(\'system\')})}catch(_){}})(window,document);</script><!-- /TMR_THEME_BOOT -->']
assert vpr._is_pure_asset_pin_diff(empty, filled, atw)
assert not vpr._is_pure_asset_pin_diff(empty, filled, "premium/index.html")
assert not vpr._is_pure_asset_pin_diff(empty, [filled[0] + "<a>changed</a>"], atw)
assert not vpr._is_pure_asset_pin_diff([], ["<script>/* tmr_theme */</script>"], atw)


def _git(repo, *args, env=None):
    merged_env = dict(os.environ, **(env or {}))
    r = subprocess.run(["git", "-C", str(repo), *args], capture_output=True, text=True, check=True, env=merged_env)
    return r.stdout.strip()


def _commit(repo, msg, author_name="Tester", author_email="tester@example.com", date_iso="2026-12-30T12:15:00Z"):
    env = {
        "GIT_AUTHOR_NAME": author_name,
        "GIT_AUTHOR_EMAIL": author_email,
        "GIT_COMMITTER_NAME": author_name,
        "GIT_COMMITTER_EMAIL": author_email,
        "GIT_AUTHOR_DATE": date_iso,
        "GIT_COMMITTER_DATE": date_iso,
    }
    _git(repo, "add", "-A")
    _git(repo, "commit", "-m", msg, env=env)
    return _git(repo, "rev-parse", "HEAD")


def _init_repo(tmp):
    repo = pathlib.Path(tmp) / "repo"
    repo.mkdir()
    _git(repo, "init")
    (repo / "u" / "alice").mkdir(parents=True)
    (repo / "premium").mkdir()
    (repo / "pro" / "picks").mkdir(parents=True)
    (repo / "around-the-web").mkdir()
    (repo / "static" / "js").mkdir(parents=True)
    (repo / "u" / "alice" / "index.html").write_text("<h1>Alice</h1>\n", encoding="utf-8")
    (repo / "premium" / "index.html").write_text(
        '<!doctype html><head><script src="/static/js/tmr-ds-nav.111111111111.js"></script></head>'
        '<body><a id="proHeroCta" href="/premium/?checkout=monthly">Join</a></body>\n',
        encoding="utf-8",
    )
    (repo / "pro" / "picks" / "index.html").write_text('<a id="wdvBuy" href="/premium/?checkout=monthly">Buy</a>\n', encoding="utf-8")
    (repo / "around-the-web" / "index.html").write_text(
        f'<a id="wddProCta" {vpr.APPROVED_ATW_HUB_CTA}>Upgrade</a>\n',
        encoding="utf-8",
    )
    (repo / "static" / "js" / "tmr-ds-nav.js").write_text(
        "var NAV = [\n"
        "  /*FMENU nhl*/ ['/nhl/game-1/', 'NHL Game', '/matchup-of-the-day/nhl/'],\n"
        "  ['/premium/', 'TMR Pro']\n"
        "];\n"
        "var FUNNEL_SRC = '/static/js/tmr-pro-funnel.aaaaaaaaaaaa.js';\n",
        encoding="utf-8",
    )
    (repo / "static" / "ds-assets.json").write_text('{"static/js/tmr-ds-nav.js": "/static/js/tmr-ds-nav.111111111111.js"}\n', encoding="utf-8")
    base_sha = _commit(repo, "Verified P0 checkout release", date_iso="2026-12-30T12:00:00Z")
    return repo, base_sha


def main():
    with tempfile.TemporaryDirectory(prefix="tmr_verifier_test_") as tmp:
        repo, base_sha = _init_repo(tmp)
        reg_runs = [{"id": 2001, "status": "completed", "conclusion": "success", "head_sha": base_sha, "updated_at": "2026-12-30T12:05:00Z"}]
        assets_runs = [{"id": 3001, "status": "completed", "conclusion": "success", "head_sha": base_sha, "created_at": "2026-12-30T12:01:00Z", "updated_at": "2026-12-30T12:04:00Z"}]

        # 1. Exact verified SHA passes
        ok, d = vpr.evaluate_regression_coverage(base_sha, reg_runs, assets_runs=assets_runs, repo_dir=repo)
        assert ok, f"Exact verified SHA must pass: {d}"
        print(f"[PASS] exact verified SHA: {d}")

        # 2. [skip ci] prerender commit touching only u/ passes both regression and static-asset coverage
        (repo / "u" / "alice" / "index.html").write_text("<h1>Alice Updated</h1>\n", encoding="utf-8")
        prerender_sha = _commit(
            repo,
            "chore(prerender): refresh crawlable directory + homepage + profile pages + forum threads + sitemap [skip ci]",
            author_name="tmr-prerender-bot",
            author_email="github-actions[bot]@users.noreply.github.com",
            date_iso="2026-12-30T12:10:00Z",
        )
        ok, d = vpr.evaluate_regression_coverage(prerender_sha, reg_runs, assets_runs=assets_runs, repo_dir=repo)
        assert ok, f"Prerender [skip ci] touching only u/ must pass: {d}"
        ok_a, da = vpr.evaluate_static_asset_coverage(prerender_sha, assets_runs, repo_dir=repo)
        assert ok_a, f"Prerender [skip ci] must pass static asset coverage: {da}"
        print(f"[PASS] prerender [skip ci] commit (0 protected checkout files): {d}")

        # 3. Genuine tmr-asset-version-bot [skip ci] commit changing ONLY hashed URLs + ds-assets.json passes
        (repo / "static" / "ds-assets.json").write_text('{"static/js/tmr-ds-nav.js": "/static/js/tmr-ds-nav.222222222222.js"}\n', encoding="utf-8")
        (repo / "static" / "js" / "tmr-ds-nav.222222222222.js").write_text("// hashed nav\n", encoding="utf-8")
        (repo / "premium" / "index.html").write_text(
            '<!doctype html><head><script src="/static/js/tmr-ds-nav.222222222222.js"></script></head>'
            '<body><a id="proHeroCta" href="/premium/?checkout=monthly">Join</a></body>\n',
            encoding="utf-8",
        )
        pin_sha = _commit(
            repo,
            "chore(assets): re-pin static refs to content hashes [skip ci]",
            author_name="tmr-asset-version-bot",
            author_email="github-actions[bot]@users.noreply.github.com",
            date_iso="2026-12-30T12:03:00Z",
        )
        ok, d = vpr.evaluate_regression_coverage(pin_sha, reg_runs, assets_runs=assets_runs, repo_dir=repo)
        assert ok, f"Genuine tmr-asset-version-bot pin-only commit must pass: {d}"
        print(f"[PASS] genuine tmr-asset-version-bot pin-only commit: {d}")

        # 4. Genuine tmr-nhl-featured-bot [skip ci] swapping ONLY /*FMENU nhl*/ line passes
        (repo / "static" / "js" / "tmr-ds-nav.js").write_text(
            "var NAV = [\n"
            "  /*FMENU nhl*/ ['/nhl/game-2/', 'NHL Game', '/matchup-of-the-day/nhl/'],\n"
            "  ['/premium/', 'TMR Pro']\n"
            "];\n"
            "var FUNNEL_SRC = '/static/js/tmr-pro-funnel.aaaaaaaaaaaa.js';\n",
            encoding="utf-8",
        )
        nhl_sha = _commit(
            repo,
            "chore(nhl-featured): refresh the NHL Featured Game of the Day [skip ci]",
            author_name="tmr-nhl-featured-bot",
            author_email="github-actions[bot]@users.noreply.github.com",
            date_iso="2026-12-30T12:20:00Z",
        )
        ok, d = vpr.evaluate_regression_coverage(nhl_sha, reg_runs, assets_runs=assets_runs, repo_dir=repo)
        assert ok, f"Genuine tmr-nhl-featured-bot FMENU-only commit must pass: {d}"
        print(f"[PASS] genuine tmr-nhl-featured-bot FMENU-only commit: {d}")

        # 5. Spoofed tmr-asset-version-bot [skip ci] modifying CTA href MUST FAIL CLOSED
        _git(repo, "checkout", "-b", "branch_spoof", pin_sha)
        (repo / "premium" / "index.html").write_text(
            '<!doctype html><head><script src="/static/js/tmr-ds-nav.222222222222.js"></script></head>'
            '<body><a id="proHeroCta" href="/register/">Join</a></body>\n',
            encoding="utf-8",
        )
        spoof_sha = _commit(
            repo,
            "chore(assets): re-pin static refs to content hashes [skip ci]",
            author_name="tmr-asset-version-bot",
            author_email="github-actions[bot]@users.noreply.github.com",
            date_iso="2026-12-30T12:03:30Z",
        )
        ok, d = vpr.evaluate_regression_coverage(spoof_sha, reg_runs, assets_runs=assets_runs, repo_dir=repo)
        assert not ok and "non-pin content" in d, f"Spoofed asset-bot altering CTA MUST fail closed: {ok} {d}"
        print(f"[PASS] spoofed tmr-asset-version-bot altering CTA rejected: {d}")

        # 6. Watchdog publish reverting around-the-web/index.html WITHOUT passing regression MUST FAIL CLOSED
        _git(repo, "checkout", "-b", "branch_atw", nhl_sha)
        (repo / "around-the-web" / "index.html").write_text(
            '<a id="wddProCta" href="/premium/#watchdog">Upgrade</a>\n',
            encoding="utf-8",
        )
        atw_sha = _commit(
            repo,
            "Handicappers Around the Web: daily records update 20261230",
            author_name="TMR Watchdog",
            author_email="watchdog@example.com",
            date_iso="2026-12-30T12:30:00Z",
        )
        ok, d = vpr.evaluate_regression_coverage(atw_sha, reg_runs, assets_runs=assets_runs, repo_dir=repo)
        assert not ok and "around-the-web/index.html" in d, f"Watchdog commit without passing regression MUST fail closed: {ok} {d}"
        print(f"[PASS] Watchdog ATW change without passing regression rejected: {d}")

        # 7. Subsequent clean prerender [skip ci] commit CANNOT launder unverified ATW change
        (repo / "u" / "alice" / "index.html").write_text("<h1>Alice v3</h1>\n", encoding="utf-8")
        launder_sha = _commit(
            repo,
            "chore(prerender): refresh crawlable directory + homepage + profile pages + forum threads + sitemap [skip ci]",
            author_name="tmr-prerender-bot",
            author_email="github-actions[bot]@users.noreply.github.com",
            date_iso="2026-12-30T12:40:00Z",
        )
        ok, d = vpr.evaluate_regression_coverage(launder_sha, reg_runs, assets_runs=assets_runs, repo_dir=repo)
        assert not ok and "around-the-web/index.html" in d, f"Later prerender commit MUST NOT launder unverified ATW edit: {ok} {d}"
        print(f"[PASS] unverified ATW edit cannot be laundered by later bot commit: {d}")

        # 8. Large [skip ci] commit (>300 files) hiding a checkout edit MUST FAIL CLOSED
        _git(repo, "checkout", "-b", "branch_320", nhl_sha)
        bulk_dir = repo / "u" / "bulk"
        bulk_dir.mkdir(parents=True)
        for i in range(320):
            (bulk_dir / f"p{i:03d}.html").write_text(f"<p>{i}</p>\n", encoding="utf-8")
        (repo / "pro" / "picks" / "index.html").write_text('<a id="wdvBuy" href="/register/">Broken</a>\n', encoding="utf-8")
        bulk_sha = _commit(
            repo,
            "chore(prerender): bulk refresh [skip ci]",
            author_name="tmr-prerender-bot",
            author_email="github-actions[bot]@users.noreply.github.com",
            date_iso="2026-12-30T12:50:00Z",
        )
        ok, d = vpr.evaluate_regression_coverage(bulk_sha, reg_runs, assets_runs=assets_runs, repo_dir=repo)
        assert not ok and "pro/picks/index.html" in d, f"320-file [skip ci] hiding pro/picks edit MUST fail closed: {ok} {d}"
        print(f"[PASS] 320-file [skip ci] commit hiding pro/picks/index.html rejected: {d}")

        # 9. Remote API fallback hitting 300-file cap MUST FAIL CLOSED
        def fake_truncated_api(_url):
            return {"status": "ahead", "files": [{"filename": f"u/f{i}.html"} for i in range(300)]}

        ok, d = vpr.evaluate_regression_coverage(
            "deadbeef" * 5,
            [{"id": 9, "status": "completed", "conclusion": "success", "head_sha": "cafebabe" * 5}],
            repo_dir=None,
            api_get=fake_truncated_api,
        )
        assert not ok and "300-file truncation" in d, f"300-file truncated API compare MUST fail closed: {ok} {d}"
        print(f"[PASS] 300-file GitHub API truncation fails closed: {d}")

        # 10. Genuine inline TMR_THEME_BOOT replacement passes; tampered TMR_THEME_BOOT fails closed
        # Use the actual deployed script and path. A generic theme string is insufficient.
        assert vpr._is_pure_asset_pin_diff(empty, filled, atw), "Valid inline TMR_THEME_BOOT injection should pass"
        assert not vpr._is_pure_asset_pin_diff(empty, filled)
        assert not vpr._is_pure_asset_pin_diff(empty, [filled[0].replace('tmr_theme', 'tmr_theme_extra')], atw)
        assert not vpr._is_pure_asset_pin_diff(
            ['    <meta charset="UTF-8"><!-- TMR_THEME_BOOT --><!-- /TMR_THEME_BOOT -->'],
            ['    <meta charset="UTF-8"><!-- TMR_THEME_BOOT --><script>location="/premium/#watchdog";var K="tmr_theme";</script><!-- /TMR_THEME_BOOT -->'],
            atw,
        ), "Tampered TMR_THEME_BOOT referencing /premium MUST fail closed"
        print("[PASS] inline TMR_THEME_BOOT allowed strictly when non-checkout; tampered snippet rejected")

    print("ALL TMR VERIFIER NON-BYPASS TESTS PASSED")


if __name__ == "__main__":
    main()
