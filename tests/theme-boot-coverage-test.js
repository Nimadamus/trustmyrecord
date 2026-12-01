#!/usr/bin/env node
/* LIGHT_COVERAGE_20261130: every page that shows the shared site header must carry the
   light appearance boot snippet, or a member who chose Light gets a dark page there.

   Before this fix 1,105 tracked pages had no snippet:
   - 716 member profiles (u/), 27 handicapping pages and a few others carried the header
     but are rebaked by the prerender and sport hub workflows, which commit with
     [skip ci], so the push workflow that runs scripts/inject_theme_boot.py never saw them;
   - 182 link hub pages (168 forum threads, 13 forum boards, the user CP) draw their header
     with tmr-linkhub.js, and the injector only looked for tmr-ds-nav.

   Checks:
   1. every tracked .html with tmr-ds-nav or /static/js/tmr-linkhub.js has TMR_THEME_BOOT;
   2. forum threads, forum boards and the user CP load their own page light sheet, and
      that sheet exists;
   3. both bake workflows run the injector before they commit.
   4. BOOT_FILLED_20261130 (Review 4 D3): a block that is EMPTY or lacks the light boot
      (tmrThemeLight) counts as missing. The Watchdog builders stripped every <script>
      from the head they copy, so all 8,106 around-the-web pages shipped an empty block.
   5. PINS_CURRENT_20261130 (Review 4 D4): no stale ?v= pin anywhere. Every boot block
      must equal what scripts/inject_theme_boot.py builds now (current sheet hashes) and
      every /static/ JS/CSS ref must pass scripts/version_static_refs.py --check.

   node tests/theme-boot-coverage-test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SKIP = /^(node_modules|workers|artifacts|\.github)\//;
const fails = [];

const pages = execFileSync('git', ['-C', ROOT, 'ls-files', '-z', '--', '*.html'], { maxBuffer: 1 << 28 })
  .toString('utf8').split('\0').filter((f) => f && !SKIP.test(f));

function pageSheet(rel, html) {
  if (/^forum\/thread\/.+\/index\.html$/.test(rel)) return 'forum-thread';
  if (/^forum\/[^/]+\/index\.html$/.test(rel) && !html.includes('tmr-ds-nav')) return 'forum-cat';
  if (rel === 'usercp/index.html') return 'usercp';
  return null;
}

let header = 0, missing = 0, empty = 0;
const missingByDir = {}, emptyByDir = {};
const BOOT = /<!-- TMR_THEME_BOOT -->([\s\S]*?)<!-- \/TMR_THEME_BOOT -->/;
for (const rel of pages) {
  const f = path.join(ROOT, rel);
  if (!fs.existsSync(f)) continue;
  const html = fs.readFileSync(f, 'utf8');
  if (!html.includes('tmr-ds-nav') && !html.includes('/static/js/tmr-linkhub.js')) continue;
  if (!/<head\b/i.test(html)) continue;
  header++;
  if (!html.includes('<!-- TMR_THEME_BOOT -->')) {
    missing++;
    const d = rel.includes('/') ? rel.split('/')[0] : '(root)';
    missingByDir[d] = (missingByDir[d] || 0) + 1;
    continue;
  }
  const inner = (BOOT.exec(html) || [, ''])[1];
  if (!inner.includes('tmrThemeLight') || !inner.includes("K='tmr_theme'")) {
    empty++;
    const d = rel.includes('/') ? rel.split('/')[0] : '(root)';
    emptyByDir[d] = (emptyByDir[d] || 0) + 1;
    continue;
  }
  const slug = pageSheet(rel, html);
  if (slug && !html.includes(`/static/css/tmr-theme-light-${slug}.css`)) {
    fails.push(`${rel}: boot snippet does not load tmr-theme-light-${slug}.css`);
  }
  // threads and boards hydrate into the /forum/ app shell, so they need its sheet too
  if ((slug === 'forum-thread' || slug === 'forum-cat') && !html.includes('/static/css/tmr-theme-light-forum.css')) {
    fails.push(`${rel}: boot snippet does not load tmr-theme-light-forum.css (forum app shell)`);
  }
}
if (missing) {
  fails.push(`${missing} of ${header} header pages have no light boot snippet: ` +
    Object.entries(missingByDir).sort((a, b) => b[1] - a[1]).map(([d, n]) => `${d} ${n}`).join(', '));
}

if (empty) {
  fails.push(`${empty} of ${header} header pages have an EMPTY light boot block (no tmrThemeLight): ` +
    Object.entries(emptyByDir).sort((a, b) => b[1] - a[1]).map(([d, n]) => `${d} ${n}`).join(', '));
}

// 5. stale pins: the injector and the static ref pinner both in --check mode (read only)
const PY = process.env.PYTHON || 'python';
for (const [script, what] of [['scripts/inject_theme_boot.py', 'boot blocks'], ['scripts/version_static_refs.py', '/static/ ?v= refs']]) {
  const r = spawnSync(PY, [script, '--check'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) {
    fails.push(`stale ${what}: ${script} --check exit ${r.status}: ` + ((r.stderr || '') + (r.stdout || '')).trim().split('\n').slice(-2).join(' | '));
  }
}

for (const slug of ['forum-thread', 'forum-cat', 'usercp']) {
  if (!fs.existsSync(path.join(ROOT, `static/css/tmr-theme-light-${slug}.css`))) {
    fails.push(`static/css/tmr-theme-light-${slug}.css is missing (scripts/build_theme_light.py PAGES)`);
  }
}

for (const wf of ['prerender-directory-refresh.yml', 'sport-handicapping-hubs.yml']) {
  const txt = fs.readFileSync(path.join(ROOT, '.github/workflows', wf), 'utf8');
  const inj = txt.indexOf('python scripts/inject_theme_boot.py');
  const commit = txt.indexOf('git commit');
  if (inj < 0 || commit < 0 || inj > commit) {
    fails.push(`.github/workflows/${wf}: must run scripts/inject_theme_boot.py before it commits`);
  }
}

if (fails.length) {
  console.error(`FAIL theme-boot-coverage: ${fails.length} problem(s)`);
  for (const m of fails.slice(0, 25)) console.error('  ' + m);
  process.exit(1);
}
console.log(`PASS theme-boot-coverage: ${header} header pages all carry the light boot snippet; ` +
  'forum threads, boards and user CP load their page sheet; both bake workflows inject before committing; ' +
  'no empty boot block; no stale ?v= pin');
