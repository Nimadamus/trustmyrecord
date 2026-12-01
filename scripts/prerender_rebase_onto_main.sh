#!/usr/bin/env bash
# PRERENDER_REBASE_20261102: put this run's single prerender commit on top of the latest
# origin/main, resolving the conflicts that used to fail ~1 in 4 runs.
#
# Why runs conflicted: Static Asset Versions (tmr-asset-version-bot) re-pins ?v= asset refs in
# every *.html, including u/<member>/index.html, while a bake is running. The bake's copy still
# carries the old pin on the line next to the data it changed, so `git pull --rebase` stopped on
# a content conflict and the run's pages were never published.
#
# Resolution rule (per file, consistent with CI_SYNC_MAIN_20260902's "never revert main"):
#   * files only this job generates (u/, forum/, static/prerender/): take THIS RUN's copy. The only
#     other writer is the asset re-pin, which is re-applied right after on the merged tree.
#   * every other file: MAIN wins (a human or another bot changed it; this job rebuilds its own
#     output on the next run, so dropping one run's copy loses nothing).
# Then version_static_refs.run(_no_sync=True) re-pins every asset ref against the merged tree and the
# result is folded into the same commit. Exit 0 = rebased and ready to push. Non-zero BEFORE the
# rebase finishes = gave up via `git rebase --abort` (tree restored to the pre-rebase state).
# Non-zero AFTER it finishes (re-pin, staging or amend failed) = the tree is NOT restored: HEAD is
# the rebased bake commit, possibly with an unfolded re-pin left in the index/worktree. Either
# way the caller must not push.
#
# REBASE_DIRT_20261130 (Review 4 D1): $1 is the bake's path list (scripts/bake_changed.py).
# The run's commit already holds everything it publishes, so any OTHER unstaged change
# (around-the-web, a page this job does not own) is dropped before rebasing. That dirt used
# to make `git rebase` refuse to start; the script then aborted and the bake was lost.
# The post-rebase re-pin is staged for the listed paths only, never repo wide.
set -u
LIST="${1:-}"
git fetch --quiet origin main || exit 1
git reset --quiet --hard HEAD
if git rebase --quiet origin/main >/dev/null 2>&1; then
  exit 0
fi
for i in 1 2 3; do
  conflicted=$(git diff --name-only --diff-filter=U)
  if [ -z "$conflicted" ]; then
    # a modify/delete or other non-content stop we do not auto-resolve
    git rebase --abort; exit 1
  fi
  while IFS= read -r f; do
    [ -z "$f" ] && continue
    case "$f" in
      u/*|forum/*|static/prerender/*)
        # during a rebase "theirs" = the commit being replayed = this run's bake.
        # MODDEL_20261201 (Review 6 D1): no stage 3 = the bake DELETED a page main modified
        # (modify/delete); checkout --theirs has nothing to take, so the deletion wins.
        if [ -n "$(git ls-files -u -- "$f" | awk '$3==3')" ]; then
          git checkout --theirs -- "$f" && git add -- "$f"
        else
          git rm -q -- "$f"
        fi ;;
      *)
        if [ -n "$(git ls-files -u -- "$f" | awk '$3==2')" ]; then
          git checkout --ours -- "$f" && git add -- "$f"
        else
          git rm -q -- "$f"
        fi
        echo "[prerender-rebase] main wins for $f (rebuilt next run)" ;;
    esac
  done <<< "$conflicted"
  echo "[prerender-rebase] resolved: $(echo "$conflicted" | wc -l) file(s)"
  if GIT_EDITOR=true git rebase --continue >/dev/null 2>&1; then
    # REPIN_STAGE_20261201 (Review 5 N1): every step of the re-pin fails loudly. A bake
    # that DELETED a tracked page lists that path; after the rebase the deletion is
    # already committed, so the path is neither on disk nor in the index and
    # `git add --pathspec-from-file` used to exit 128, stage nothing and silently drop
    # the re-pin. Only paths that exist or are still in the index are staged now.
    python -c "import sys; sys.path.insert(0, 'scripts'); import version_static_refs as v; v.run(False, _no_sync=True)" >/dev/null || { echo "[prerender-rebase] ERROR: re-pin (version_static_refs) failed" >&2; exit 1; }
    if [ -n "$LIST" ] && [ -s "$LIST" ]; then
      # stdin, not a temp file: the list must reach a native git.exe on Windows runners too
      STAGE=""
      while IFS= read -r p || [ -n "$p" ]; do
        p="${p%$'\r'}"
        [ -z "$p" ] && continue
        if [ -e "$p" ] || [ -n "$(git --literal-pathspecs ls-files -- "$p")" ]; then
          STAGE="$STAGE$p"$'\n'
        fi
      done < "$LIST"
      if [ -n "$STAGE" ]; then
        printf '%s' "$STAGE" | git --literal-pathspecs add --pathspec-from-file=-
        rc=$?
        [ "$rc" -eq 0 ] || { echo "[prerender-rebase] ERROR: staging the re-pin failed (git add exit $rc)" >&2; exit 1; }
      fi
    elif [ -z "$LIST" ]; then
      git add -u -- . ':(exclude)around-the-web' || { echo "[prerender-rebase] ERROR: staging the re-pin failed" >&2; exit 1; }
    fi
    if ! git diff --cached --quiet; then
      git commit --quiet --amend --no-edit || { echo "[prerender-rebase] ERROR: folding the re-pin into the bake commit failed" >&2; exit 1; }
      echo "[prerender-rebase] re-pinned asset refs on the merged tree"
    fi
    git reset --quiet --hard HEAD
    exit 0
  fi
done
git rebase --abort; exit 1
