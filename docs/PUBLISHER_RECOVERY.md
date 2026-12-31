# Recovering a rejected automated publication

The main-branch publishers use scripts/publish_checked.py on every push attempt. A generated commit must directly follow the remote tip. The script compares committed objects without a path count limit, then pushes only the inspected object without force. The main release workflow for reviewed product changes stays separate. IndexNow writes a separate state branch.

1. Read the failed step and record the publisher, run link, parent and path. Verify the previous live checkout and the last successful Pages revision. Do not disable the check.
2. If main moved, let the existing retry logic regenerate or rebase. If it stops, rerun the same publisher from current main after the other publication completes. Do not replay an older output tree.
3. For a blocked file, inspect the full diff against main with rename detection off. Correct the generator or stage only its own output. Ship any intended product change in a reviewed PR with checkout and normal regression checks. Never add an exception for an author name or commit subject.
4. Run the offline guard tests and existing SEO and asset tests applicable to the generator. Use a clean checkout, then rerun the publisher. Confirm Pages, visible board checkout and checkout live verification all reference the published build. An unrelated job passing is insufficient.
5. If a critical defect is already live, revert only the offending change via the approved rollback path. Preserve later work and monitor the new Pages deployment. For a false positive, correct the narrow comparison with both positive and negative tests. Do not force a push.

    python3 -B tests/publisher_guard_test.py
    git diff --no-renames origin/main HEAD -- premium pro register login account static/js
    python3 -B tests/pro-board-visible.py --live

Only static asset jobs may repin protected assets and only featured menu publishers may swap supported article paths. Review release verification patterns alongside authentication and account paths when new surfaces are added. External publishers require their own enforcement. These controls do not change repository permissions or branch protection.
