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

   node tests/theme-boot-coverage-test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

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

let header = 0, missing = 0;
const missingByDir = {};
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
  'forum threads, boards and user CP load their page sheet; both bake workflows inject before committing');
