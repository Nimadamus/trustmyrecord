/**
 * BAKE_PATHS_20261130 (Review 4 D1, D2, D7).
 *
 * 1. Reproduces the push-rejected-then-rebase failure in throwaway git repos:
 *    the bake commits its pages, an unrelated tracked file (around-the-web) is
 *    left dirty, origin/main moves on, the push is rejected and
 *    scripts/prerender_rebase_onto_main.sh runs. Before the fix `git rebase`
 *    refused to start on the dirty tree, the script aborted and the bake was lost.
 * 2. scripts/bake_changed.py lists only what the bake rebuilt.
 * 3. Both bake workflows inject and stage only that list (no repo wide inject,
 *    no `git add -A`, no `git add -u -- .`).
 * 4. inject_theme_boot.py strips a "./" prefix, not a character set (D7).
 *
 *   node tests/bake-paths-test.js
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? '  ok   ' : '  FAIL ') + name + (detail ? '  (' + detail + ')' : ''));
  if (!ok) failures++;
}
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const write = (dir, rel, text) => { const f = path.join(dir, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
const PY = process.env.PYTHON || 'python';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tmr-bake-paths-'));
function setup(name) {
  const origin = path.join(tmp, name + '-origin.git');
  const seed = path.join(tmp, name + '-seed');
  git(tmp, 'init', '-q', '--bare', '-b', 'main', origin);
  git(tmp, 'clone', '-q', '-c', 'core.autocrlf=false', origin, seed);
  for (const d of [seed]) { git(d, 'config', 'user.email', 't@example.invalid'); git(d, 'config', 'user.name', 't'); git(d, 'config', 'core.autocrlf', 'false'); }
  write(seed, 'u/alice/index.html', '<p>alice 10-4</p>\n');
  write(seed, 'forum/thread/1/a/index.html', '<p>thread</p>\n');
  write(seed, 'around-the-web/x/index.html', '<p>atw fresh</p>\n');
  write(seed, 'about.html', '<p>about</p>\n');
  write(seed, 'u/carol/index.html', '<p>carol</p>\n');
  write(seed, 'static/css/x.css', 'a{color:red}\n');
  fs.mkdirSync(path.join(seed, 'scripts'), { recursive: true });
  for (const s of ['prerender_rebase_onto_main.sh', 'bake_changed.py', 'version_static_refs.py', 'ci_sync_main.py']) fs.copyFileSync(path.join(ROOT, 'scripts', s), path.join(seed, 'scripts', s));
  git(seed, 'add', '-A'); git(seed, 'commit', '-qm', 'seed'); git(seed, 'push', '-q', 'origin', 'main');
  const ci = path.join(tmp, name + '-ci');
  const other = path.join(tmp, name + '-other');
  for (const d of [ci, other]) {
    git(tmp, 'clone', '-q', '-c', 'core.autocrlf=false', origin, d);
    git(d, 'config', 'user.email', 't@example.invalid'); git(d, 'config', 'user.name', 't'); git(d, 'config', 'core.autocrlf', 'false');
  }
  return { origin, ci, other };
}

/* One CI run: the bake rewrites its pages, an unrelated tracked file is left dirty,
   the bake list is snapshotted and staged, and origin moves on before the push. */
function run(name, otherEdits, bake) {
  const r = setup(name);
  write(r.ci, 'u/alice/index.html', '<p>alice 11-4</p>\n');
  write(r.ci, 'u/bob/index.html', '<p>bob new</p>\n');
  if (bake) bake(r.ci);
  write(r.ci, 'around-the-web/x/index.html', '<p>atw STALE checkout + snippet</p>\n');
  write(r.ci, 'scratch-cache.json', '{}\n');
  const list = path.join(tmp, name + '-baked.txt');
  const snap = spawnSync(PY, ['scripts/bake_changed.py', '--out', list, '--exclude', 'around-the-web', '--untracked-in', 'u', 'forum'], { cwd: r.ci, encoding: 'utf8' });
  const listed = fs.existsSync(list) ? read(path.dirname(list), path.basename(list)).split('\n').filter(Boolean) : [];
  git(r.ci, '-c', 'core.quotepath=off', '--literal-pathspecs', 'add', '--pathspec-from-file=' + list);
  git(r.ci, 'commit', '-qm', 'bake');
  for (const [rel, text] of Object.entries(otherEdits)) write(r.other, rel, text);
  git(r.other, 'add', '-A'); git(r.other, 'commit', '-qm', 'main moved'); git(r.other, 'push', '-q', 'origin', 'main');
  const push1 = spawnSync('git', ['push', '-q', 'origin', 'HEAD:main'], { cwd: r.ci, encoding: 'utf8' });
  const reb = spawnSync('bash', ['scripts/prerender_rebase_onto_main.sh', list], { cwd: r.ci, encoding: 'utf8' });
  const push2 = reb.status === 0 ? spawnSync('git', ['push', '-q', 'origin', 'HEAD:main'], { cwd: r.ci, encoding: 'utf8' }) : { status: -1 };
  return { r, snap, listed, push1, reb, push2 };
}

try {
  // --- 1a. main moved on an unrelated file (plain rebase) ----------------------------
  const a = run('plain', { 'about.html': '<p>about v2</p>\n' });
  check('bake_changed lists only the bake: u/alice, u/bob', JSON.stringify(a.listed) === JSON.stringify(['u/alice/index.html', 'u/bob/index.html']), a.listed.join(',') || a.snap.stderr);
  check('first push is rejected (origin moved)', a.push1.status !== 0);
  check('rebase script succeeds with an unrelated dirty tracked file present', a.reb.status === 0, (a.reb.stderr || a.reb.stdout || '').trim().slice(0, 200));
  check('retried push succeeds', a.push2.status === 0);
  if (a.push2.status === 0) {
    const log = git(a.r.other, 'pull', '-q', 'origin', 'main') || '';
    check('origin has the bake (alice 11-4, bob)', read(a.r.other, 'u/alice/index.html').includes('11-4') && fs.existsSync(path.join(a.r.other, 'u/bob/index.html')), log);
    check('origin keeps main\'s about.html', read(a.r.other, 'about.html').includes('v2'));
    check('around-the-web was never published from the bake', read(a.r.other, 'around-the-web/x/index.html').includes('atw fresh'));
    check('untracked cache outside the publish paths was not committed', !fs.existsSync(path.join(a.r.other, 'scratch-cache.json')));
  }

  // --- 1b. main also re-pinned a page the bake rebuilt (conflict path) ----------------
  const b = run('conflict', { 'u/alice/index.html': '<p>alice 10-4 repinned</p>\n', 'about.html': '<p>about v3</p>\n' });
  check('conflict: rebase script resolves with dirt present', b.reb.status === 0, (b.reb.stderr || b.reb.stdout || '').trim().slice(0, 200));
  check('conflict: retried push succeeds', b.push2.status === 0);
  if (b.push2.status === 0) {
    git(b.r.other, 'pull', '-q', 'origin', 'main');
    check('conflict: this run wins for u/ (alice 11-4)', read(b.r.other, 'u/alice/index.html').includes('11-4'));
    check('conflict: around-the-web untouched on origin', read(b.r.other, 'around-the-web/x/index.html').includes('atw fresh'));
  }

  // --- 1c. N1 (Review 5): the bake DELETED a tracked page, then the rebase re-pins --------
  // Main re-pinned alice (conflict) and changed x.css, so the merged tree needs a fresh
  // ?v= on alice. The bake list holds the deleted u/carol path, which is neither on disk
  // nor in the index after the rebase; `git add --pathspec-from-file` used to exit 128,
  // stage nothing, and the re-pin was dropped while the script still exited 0.
  const c = run('deleted', { 'u/alice/index.html': '<p>alice 10-4 repinned <link href="/static/css/x.css?v=main"></p>\n', 'static/css/x.css': 'a{color:blue}\n' },
    (ci) => { fs.rmSync(path.join(ci, 'u/carol/index.html')); write(ci, 'u/alice/index.html', '<p>alice 11-4 <link href="/static/css/x.css?v=old"></p>\n'); });
  const want = require('crypto').createHash('sha256').update('a{color:blue}\n').digest('hex').slice(0, 12);
  check('deleted: bake list carries the deleted u/carol path', c.listed.includes('u/carol/index.html'), c.listed.join(','));
  check('deleted: rebase script exits 0', c.reb.status === 0, (c.reb.stderr || c.reb.stdout || '').trim().slice(0, 300));
  check('deleted: retried push succeeds', c.push2.status === 0);
  if (c.push2.status === 0) {
    git(c.r.other, 'pull', '-q', 'origin', 'main');
    const alice = read(c.r.other, 'u/alice/index.html');
    check('deleted: origin has the bake (alice 11-4)', alice.includes('11-4'), alice.trim());
    check('deleted: the re-pin was kept (alice pins x.css?v=' + want + ')', alice.includes('/static/css/x.css?v=' + want), alice.trim());
    check('deleted: u/carol is deleted on origin', !fs.existsSync(path.join(c.r.other, 'u/carol/index.html')));
  }
  // --- 1d. D1 (Review 6): the bake DELETED a page that main just re-pinned ----------------
  // modify/delete conflict: the replayed bake commit has no "theirs" stage for u/carol, so
  // `git checkout --theirs` failed, the loop retried 3 times and the bake was lost (exit 1).
  const d = run('moddel', { 'u/carol/index.html': '<p>carol repinned</p>\n', 'about.html': '<p>about v4</p>\n' },
    (ci) => { fs.rmSync(path.join(ci, 'u/carol/index.html')); });
  check('moddel: rebase script exits 0', d.reb.status === 0, (d.reb.stderr || d.reb.stdout || '').trim().slice(0, 300));
  check('moddel: retried push succeeds', d.push2.status === 0);
  if (d.push2.status === 0) {
    git(d.r.other, 'pull', '-q', 'origin', 'main');
    check('moddel: the bake deletion wins (u/carol gone on origin)', !fs.existsSync(path.join(d.r.other, 'u/carol/index.html')));
    check('moddel: origin has the bake (alice 11-4) and main\'s about v4', read(d.r.other, 'u/alice/index.html').includes('11-4') && read(d.r.other, 'about.html').includes('v4'));
  }

  // --- 1e. STAGED_DELETE_20261228: the bake deleted a page and prerender_run.py already STAGED it
  // ("D ": not on disk, not in the index). Listing it made `git add --pathspec-from-file` exit 128
  // in the commit step, so every run from 12/27 with a pruned member published nothing.
  const e = run('stageddel', { 'about.html': '<p>about v5</p>\n' },
    (ci) => { git(ci, 'rm', '-q', '--', 'u/carol/index.html'); });
  check('staged delete: the gone path is not listed, the bake is', JSON.stringify(e.listed) === JSON.stringify(['u/alice/index.html', 'u/bob/index.html']), e.listed.join(','));
  check('staged delete: retried push succeeds', e.reb.status === 0 && e.push2.status === 0, (e.reb.stderr || '').trim().slice(0, 300));
  if (e.push2.status === 0) {
    git(e.r.other, 'pull', '-q', 'origin', 'main');
    check('staged delete: u/carol is deleted on origin and alice 11-4 shipped', !fs.existsSync(path.join(e.r.other, 'u/carol/index.html')) && read(e.r.other, 'u/alice/index.html').includes('11-4'));
  }

  // a failed re-pin or staging step must fail the script, never exit 0 with the re-pin lost
  const sh = fs.readFileSync(path.join(ROOT, 'scripts/prerender_rebase_onto_main.sh'), 'utf8');
  check('rebase script: the re-pin is not followed by "|| true"', !/version_static_refs[^\n]*\|\|\s*true/.test(sh));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

// --- 3. workflows inject and stage only the bake list -------------------------------
for (const wf of ['prerender-directory-refresh.yml', 'sport-handicapping-hubs.yml']) {
  const y = fs.readFileSync(path.join(ROOT, '.github', 'workflows', wf), 'utf8');
  const lines = y.split(/\r?\n/).filter((l) => !/^\s*#/.test(l));
  const code = lines.join('\n');
  check(wf + ': snapshots the bake with bake_changed.py', /python scripts\/bake_changed\.py --out "\$RUNNER_TEMP\/baked\.txt" --exclude around-the-web/.test(code));
  check(wf + ': injects only the list', /inject_theme_boot\.py --from-file="\$RUNNER_TEMP\/baked\.txt"/.test(code)
    && !lines.some((l) => /inject_theme_boot\.py\s*$/.test(l)));
  check(wf + ': stages only the list', /git --literal-pathspecs add --pathspec-from-file="\$RUNNER_TEMP\/baked\.txt"/.test(code));
  check(wf + ': no git add -A / -u / repo wide add', !lines.some((l) => /\bgit add\b.*(\s-A\b|\s-u\b|\s--all\b|\s\.(\s|$))/.test(l)));
  // N3 (Review 5): each marker must exist, or an indexOf of -1 passes the order check vacuously
  const iSnap = code.indexOf('python scripts/bake_changed.py'), iInj = code.indexOf('inject_theme_boot.py --from-file'), iCommit = code.indexOf('git commit');
  check(wf + ': snapshot, inject and commit steps all exist', iSnap >= 0 && iInj >= 0 && iCommit >= 0, `snapshot ${iSnap}, inject ${iInj}, commit ${iCommit}`);
  check(wf + ': snapshot runs right after the bake, before any gate', iSnap >= 0 && iInj >= 0 && iCommit >= 0 && iSnap < iInj && iInj < iCommit);
}
check('prerender passes the list to the rebase script', /prerender_rebase_onto_main\.sh "\$RUNNER_TEMP\/baked\.txt"/.test(fs.readFileSync(path.join(ROOT, '.github/workflows/prerender-directory-refresh.yml'), 'utf8')));
check('hubs drops unrelated dirt before git pull --rebase', /git reset --quiet --hard HEAD[ \t]*\n(?:[ \t]*#[^\n]*\n)*[ \t]*(?:git pull --rebase origin main|if ! git pull --rebase origin main; then)[ \t]*(?=\n|$)/.test(fs.readFileSync(path.join(ROOT, '.github/workflows/sport-handicapping-hubs.yml'), 'utf8').replace(/\r/g, '')));

// --- 4. D7: "./" prefix strip, not lstrip("./") ---------------------------------------
const py = spawnSync(PY, ['-c', "import sys,json; sys.path.insert(0,'scripts'); import inject_theme_boot as m; print(json.dumps([m.norm(a) for a in sys.argv[1:]]))",
  './.well-known/a.html', '.github-pages/b.html', '././forum/c.html', '.\\u\\d.html', '..hidden/e.html'], { cwd: ROOT, encoding: 'utf8' });
let got = []; try { got = JSON.parse(py.stdout); } catch (e) { /* reported below */ }
check('norm keeps leading dots that are part of the name', JSON.stringify(got) === JSON.stringify(['.well-known/a.html', '.github-pages/b.html', 'forum/c.html', 'u/d.html', '..hidden/e.html']), py.stdout.trim() || py.stderr.trim().slice(-200));
check('inject_theme_boot.py no longer calls .lstrip("./")', !/\)\.lstrip\(["']\.\/["']\)/.test(fs.readFileSync(path.join(ROOT, 'scripts/inject_theme_boot.py'), 'utf8')));

console.log(failures ? failures + ' failure(s)' : 'all bake path checks passed');
process.exit(failures ? 1 : 0);
