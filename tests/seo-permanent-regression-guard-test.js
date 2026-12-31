#!/usr/bin/env node
/**
 * seo-permanent-regression-guard-test.js — SEO_REGRESSION_GUARD_20261230
 *
 * Permanent offline regression prevention covering all seven failure classes
 * identified in the December 30, 2026 technical SEO audit:
 *
 *   1. Dual-sitemap & robots.txt contract (sitemap.xml + sitemap-root-zoo.xml,
 *      Allow: /, no unexpected Disallow, IndexNow key intact).
 *   2. Sitemap integrity: zero 404/missing files, zero redirecting/meta-refresh
 *      URLs, zero noindex URLs, exact self-canonical, non-empty <title> and <h1>.
 *   3. Canonical target validity: every canonical across public HTML uses the
 *      canonical https://trustmyrecord.com host, resolves to a real target (file
 *      or known edge route), and introduces ZERO new redirect-chain canonicals.
 *   4. Zero-new-debt ratchet for internal links to redirect stubs (prevents new
 *      links to /pro/, /polls/, /trivia/, /chat/, /contest/, /matchup-of-the-day/<sport>/).
 *   5. Zero-new-debt ratchet for duplicate <title>, duplicate <meta name="description">,
 *      missing <meta name="description">, missing canonical, and missing <h1>.
 *   6. Publishing-job overwrite protection: verifies automated workflows and
 *      generators preserve SEO gates, fail-closed pruning, and ATW isolation.
 *   7. Unintended noindex protection: verifies zero noindex in sitemap.xml and
 *      verifies public hubs (/around-the-web/, /affiliates/, /root-zoo/,
 *      /matchup-of-the-day/, /handicapping/, /sports-simulators/) stay indexable.
 *
 * Offline, zero network, fast. Does NOT alter any policy, sitemap, canonical,
 * or noindex directive.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://trustmyrecord.com';

const SKIP_DIRS = new Set([
  '.git', 'node_modules', '.github', 'tests', 'scripts',
  'docs', 'preview', 'approved', 'archive', 'workers',
  'admin', 'embed', 'static', 'test-results',
]);

// Known pre-existing debt baselines as of 2026-12-30 post AP-2/AP-4/AP-5
// (ratchet: count may only decrease or stay equal; any NEW regression fails CI immediately).
const KNOWN_MISSING_CANONICAL = new Set([
  SITE + '/404.html',
  SITE + '/google6f74b54ecd988601.html',
  SITE + '/offline.html',
]);

const KNOWN_MISSING_H1 = new Set([
  SITE + '/profile/',
]);

// Known legacy redirect-stub targets currently linked internally (note: /pro/ was
// fixed in feed/index.html so it is NO LONGER allowed here).
const KNOWN_LINKED_STUB_TARGETS = new Set([
  SITE + '/chat/',
  SITE + '/contest/',
  SITE + '/matchup-of-the-day/nba/',
  SITE + '/matchup-of-the-day/ncaab/',
  SITE + '/matchup-of-the-day/nfl/',
  SITE + '/matchup-of-the-day/nhl/',
  SITE + '/matchup-of-the-day/soccer/',
  SITE + '/matchup-of-the-day/tennis/',
  SITE + '/polls/',
  SITE + '/polls/history/',
  SITE + '/trivia/',
  SITE + '/trivia/history/',
]);

const MAX_KNOWN_DUP_TITLE_GROUPS = 0;
const MAX_KNOWN_DUP_DESC_GROUPS = 1; // Only Codex-owned /pro/board/ vs /pro/picks/ (AP-8 handoff)

let failures = 0;
function fail(msg) {
  failures += 1;
  console.error('  FAIL  ' + msg);
}
function ok(msg) {
  console.log('  ok    ' + msg);
}

const read = (p) => fs.readFileSync(p, 'utf8');

function walkHtml(dir, out) {
  out = out || [];
  for (const name of fs.readdirSync(dir)) {
    if (SKIP_DIRS.has(name) || name.startsWith('.') || name.startsWith('_')) continue;
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) walkHtml(full, out);
    else if (name.endsWith('.html')) out.push(full);
  }
  return out;
}

function urlFor(file) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  if (rel === 'index.html') return SITE + '/';
  if (rel.endsWith('/index.html')) return SITE + '/' + rel.slice(0, -'index.html'.length);
  return SITE + '/' + rel;
}

function resolves(sitePath) {
  let p = String(sitePath || '').split('#')[0].split('?')[0];
  if (p === '' || p === '/') return true;
  if (/^\/root-zoo\/(teams|games|stories|post|streaks|daily-pickem)(\/|$)/.test(p)) return true;
  p = p.replace(/^\//, '');
  const fsPath = path.join(ROOT, p.split('/').join(path.sep));
  if (fs.existsSync(fsPath)) {
    const st = fs.statSync(fsPath);
    if (st.isFile()) return true;
    if (st.isDirectory() && fs.existsSync(path.join(fsPath, 'index.html'))) return true;
  }
  return fs.existsSync(fsPath + '.html');
}

function extractTagAttr(html, tagRe, attrName) {
  const m = tagRe.exec(html);
  if (!m) return '';
  const a = new RegExp(attrName + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')', 'i').exec(m[0]);
  return a ? (a[1] !== undefined ? a[1] : a[2]) : '';
}

const metaRobots = (h) => extractTagAttr(h, /<meta[^>]+name=["']robots["'][^>]*>/i, 'content').trim().toLowerCase();
const metaDesc = (h) => extractTagAttr(h, /<meta[^>]+name=["']description["'][^>]*>/i, 'content').trim();
const canonicalHref = (h) => extractTagAttr(h, /<link[^>]+rel=["']canonical["'][^>]*>/i, 'href').trim();
const metaRefresh = (h) => extractTagAttr(h, /<meta[^>]+http-equiv=["']refresh["'][^>]*>/i, 'content').trim();
const titleText = (h) => {
  const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(h);
  return m ? m[1].replace(/\s+/g, ' ').trim() : '';
};

/* ---------------- 1. robots.txt, dual sitemaps & IndexNow key ---------------- */
console.log('1. robots.txt, dual sitemaps & IndexNow');
{
  const robots = read(path.join(ROOT, 'robots.txt'));
  if (!/^\s*Allow:\s*\/\s*$/mi.test(robots)) fail('robots.txt missing Allow: /');
  if (!/^\s*Sitemap:\s*https:\/\/trustmyrecord\.com\/sitemap\.xml\s*$/mi.test(robots))
    fail('robots.txt missing Sitemap: https://trustmyrecord.com/sitemap.xml');
  if (!/^\s*Sitemap:\s*https:\/\/trustmyrecord\.com\/sitemap-root-zoo\.xml\s*$/mi.test(robots))
    fail('robots.txt missing Sitemap: https://trustmyrecord.com/sitemap-root-zoo.xml');
  if (/^\s*Disallow:\s*\S+/mi.test(robots))
    fail('robots.txt contains an unexpected Disallow directive');
  if (!fs.existsSync(path.join(ROOT, '4f623a1ebf25c5359dc7bcbc36f6715f.txt')))
    fail('IndexNow key file 4f623a1ebf25c5359dc7bcbc36f6715f.txt is missing');
  ok('robots.txt advertises both sitemaps, Allow: /, and IndexNow key is intact');
}

/* --------------- 2. Sitemap, canonical, metadata & stub ratchets ------------- */
console.log('\n2. Sitemap, canonical, metadata & stub-link ratchets');
{
  const smXml = read(path.join(ROOT, 'sitemap.xml'));
  const locs = [...smXml.matchAll(/<loc>\s*([^<\s]+)\s*</g)].map((m) => m[1]);
  const locSet = new Set(locs);
  if (locs.length !== locSet.size) fail('sitemap.xml contains duplicate <loc> entries');

  const htmlFiles = walkHtml(ROOT);
  const pages = new Map();
  const stubs = new Set();

  for (const file of htmlFiles) {
    const u = urlFor(file);
    const h = read(file);
    const rob = metaRobots(h);
    const can = canonicalHref(h);
    const ref = metaRefresh(h);
    const ttl = titleText(h);
    const dsc = metaDesc(h);
    const hasH1 = /<h1[\s>]/i.test(h);
    pages.set(u, { file, rob, can, ref, ttl, dsc, hasH1 });
    if (ref) stubs.add(u);
  }

  // Every sitemap URL must exist, be indexable, non-redirect, self-canonical, with title+h1 and valid JSON-LD
  let jsonLdChecked = 0;
  for (const loc of locs) {
    const p = pages.get(loc);
    if (!p) { fail('sitemap URL missing on disk (404): ' + loc); continue; }
    if (p.rob.includes('noindex')) fail('sitemap URL has noindex: ' + loc);
    if (p.ref) fail('sitemap URL is a meta-refresh redirect: ' + loc);
    if (p.can !== loc) fail('sitemap URL not self-canonical: ' + loc + ' -> ' + p.can);
    if (!p.ttl) fail('sitemap URL missing <title>: ' + loc);
    if (!p.hasH1) fail('sitemap URL missing <h1>: ' + loc);
    const rawHtml = read(p.file);
    for (const m of rawHtml.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      jsonLdChecked += 1;
      try { JSON.parse(m[1]); }
      catch (err) { fail(`invalid JSON-LD on sitemap URL ${loc}: ${err.message}`); }
    }
  }

  // AP-2: verify Root Zoo hub has crawlable server-rendered directory + JSON-LD and no canonical chains on /polls/, /trivia/, /chat/
  const rzHtml = read(path.join(ROOT, 'root-zoo', 'index.html'));
  if (!rzHtml.includes('<!-- RZ_HUB_SSR -->') || !rzHtml.includes('/root-zoo/daily-pickem/') || !rzHtml.includes('/root-zoo/streaks/') || !rzHtml.includes('/root-zoo/teams/nfl/')) {
    fail('/root-zoo/index.html lost its server-rendered crawlable hub directory (AP-2)');
  }
  for (const relDoor of [
    'polls/index.html', 'polls/history/index.html', 'polls/preview/index.html', 'polls-trivia/index.html',
    'trivia/index.html', 'trivia/history/index.html', 'trivia/nfl/index.html', 'trivia/nba/index.html',
    'trivia/mlb/index.html', 'trivia/nhl/index.html', 'sports-talk/index.html', 'chat/index.html',
  ]) {
    const doorPath = path.join(ROOT, relDoor);
    const doorCan = fs.existsSync(doorPath) ? canonicalHref(read(doorPath)) : 'missing';
    if (doorCan !== SITE + '/root-zoo/') {
      fail(`canonical chain regression on ${relDoor}: expected ${SITE}/root-zoo/, got ${doorCan}`);
    }
  }
  // AP-4: verify /affiliates/ is in sitemap.xml
  if (!locSet.has(SITE + '/affiliates/')) {
    fail('/affiliates/ missing from sitemap.xml (AP-4)');
  }

  // Key public hubs must never become noindex
  for (const hub of [
    SITE + '/',
    SITE + '/around-the-web/',
    SITE + '/affiliates/',
    SITE + '/root-zoo/',
    SITE + '/matchup-of-the-day/',
    SITE + '/handicapping/',
    SITE + '/sports-simulators/',
    SITE + '/handicappers/',
    SITE + '/leaderboards/',
    SITE + '/premium/',
  ]) {
    const p = pages.get(hub);
    if (!p) fail('core public hub missing: ' + hub);
    else if (p.rob.includes('noindex')) fail('core public hub is noindex: ' + hub);
  }

  const titles = new Map();
  const descs = new Map();
  let newMissingDesc = 0;
  let newMissingCanon = 0;
  let newMissingH1 = 0;
  let badCanonTargets = 0;

  for (const [u, p] of pages) {
    if (p.rob.includes('noindex')) continue;
    if (!p.can) {
      if (!KNOWN_MISSING_CANONICAL.has(u)) {
        newMissingCanon += 1;
        fail('NEW page missing canonical: ' + u);
      }
      continue;
    }
    if (!p.can.startsWith(SITE + '/')) {
      badCanonTargets += 1;
      fail('canonical uses wrong host/scheme: ' + u + ' -> ' + p.can);
    } else {
      const targetPath = p.can.slice(SITE.length);
      if (!resolves(targetPath)) {
        badCanonTargets += 1;
        fail('canonical points to non-existent target (404): ' + u + ' -> ' + p.can);
      }
    }
    if (p.ref || p.can !== u) continue; // redirect stub or non-self canonical

    if (!p.dsc) {
      newMissingDesc += 1;
      fail('indexable page missing <meta name="description">: ' + u);
    } else {
      const dk = p.dsc.toLowerCase();
      if (!descs.has(dk)) descs.set(dk, []);
      descs.get(dk).push(u);
    }
    if (!p.hasH1 && !KNOWN_MISSING_H1.has(u)) {
      newMissingH1 += 1;
      fail('NEW indexable page missing <h1>: ' + u);
    }
    if (p.ttl) {
      const tk = p.ttl.toLowerCase();
      if (!titles.has(tk)) titles.set(tk, []);
      titles.get(tk).push(u);
    }
  }

  const dupTitleGroups = [...titles.entries()].filter(([, us]) => us.length > 1);
  const dupDescGroups = [...descs.entries()].filter(([, us]) => us.length > 1);
  if (dupTitleGroups.length > MAX_KNOWN_DUP_TITLE_GROUPS) {
    fail(`duplicate <title> groups increased: ${dupTitleGroups.length} > baseline ${MAX_KNOWN_DUP_TITLE_GROUPS}`);
  }
  if (dupDescGroups.length > MAX_KNOWN_DUP_DESC_GROUPS) {
    fail(`duplicate <meta description> groups increased: ${dupDescGroups.length} > baseline ${MAX_KNOWN_DUP_DESC_GROUPS}`);
  }

  // Check for NEW internal links pointing to redirect stubs
  const linkedStubs = new Map();
  for (const [u, p] of pages) {
    if (u.startsWith(SITE + '/around-the-web/')) continue; // 9k generated ATW profiles
    const h = read(p.file);
    for (const m of h.matchAll(/<a\b[^>]*\bhref\s*=\s*["'](\/[^"'?#\s]+)["']/gi)) {
      const target = SITE + m[1];
      if (stubs.has(target)) {
        if (!linkedStubs.has(target)) linkedStubs.set(target, []);
        linkedStubs.get(target).push(u);
      }
    }
  }
  for (const [target, srcs] of linkedStubs) {
    if (!KNOWN_LINKED_STUB_TARGETS.has(target)) {
      fail(`NEW internal link to redirect stub ${target} (from ${srcs.slice(0, 3).join(', ')})`);
    }
  }

  ok(`scanned ${pages.size} HTML pages, ${locs.length} sitemap URLs: 0 new missing desc/canon/h1, 0 invalid canonical targets, ${dupTitleGroups.length}/${MAX_KNOWN_DUP_TITLE_GROUPS} dup titles, ${dupDescGroups.length}/${MAX_KNOWN_DUP_DESC_GROUPS} dup descs, ${linkedStubs.size} legacy stub targets`);
}

/* --------------- 3. Publishing-job overwrite protection ---------------------- */
console.log('\n3. Publishing-job SEO safeguard verification');
{
  // Every scheduled/automated workflow that writes sitemap.xml or HTML must keep its SEO gate
  const gatedWorkflows = [
    '.github/workflows/prerender-directory-refresh.yml',
    '.github/workflows/league-sim-bake.yml',
    '.github/workflows/matchup-of-the-day.yml',
    '.github/workflows/matchup-finals.yml',
    '.github/workflows/nhl-featured-game.yml',
    '.github/workflows/mlb-matchup-pages.yml',
    '.github/workflows/sport-handicapping-hubs.yml',
    '.github/workflows/watchdog-publish-guard.yml',
    '.github/workflows/regression-lock.yml',
    '.github/workflows/static-asset-versions.yml',
    '.github/workflows/mlb-rotation-weekly-refresh.yml',
    '.github/workflows/seo-fast-guard.yml',
  ];
  for (const rel of gatedWorkflows) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) { fail('missing SEO-gated workflow: ' + rel); continue; }
    const src = read(full);
    const hasGate = /seo-indexability-regression-test\.js|seo-permanent-regression-guard-test\.js|seo_gate_new_only\.sh|npm run test:seo|prerender_run\.py/.test(src);
    if (!hasGate) fail('publishing workflow lost its SEO gate: ' + rel);
  }

  // prerender-directory-refresh.yml must keep excluding around-the-web from staging
  const preWf = read(path.join(ROOT, '.github/workflows/prerender-directory-refresh.yml'));
  if (!preWf.includes('--exclude around-the-web'))
    fail('prerender-directory-refresh.yml no longer excludes around-the-web (ATW overwrite hazard)');

  // prerender_run.py must keep running seo_indexability gate
  const preRun = read(path.join(ROOT, 'scripts/prerender_run.py'));
  if (!preRun.includes('tests/seo-indexability-regression-test.js'))
    fail('scripts/prerender_run.py no longer runs seo-indexability-regression-test.js');

  // build_profile_pages.py must keep fail-closed pruning (only on 404/410) & u-fallback generation
  const profBuild = read(path.join(ROOT, 'scripts/build_profile_pages.py'));
  if (!profBuild.includes('write_edge_fallback_template'))
    fail('scripts/build_profile_pages.py lost write_edge_fallback_template');
  if (!/404.*410|410.*404/.test(profBuild))
    fail('scripts/build_profile_pages.py lost fail-closed 404/410 pruning guard');

  // build_matchup_articles.py must keep its never-delete rule
  const motdBuild = read(path.join(ROOT, 'scripts/build_matchup_articles.py'));
  if (!motdBuild.includes('NEVER DELETED'))
    fail('scripts/build_matchup_articles.py lost permanence guard');

  ok(`${gatedWorkflows.length} workflows and 4 core publishers verified for SEO gates and overwrite guards`);
}

console.log('');
if (failures) {
  console.error('PERMANENT SEO REGRESSION GUARD FAILED: ' + failures + ' issue(s)');
  process.exit(1);
}
console.log('ALL PERMANENT SEO REGRESSION GUARDS PASSED');
