#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

// 1. /pro/index.html exists and safely routes Pro members vs visitors
const proRootPath = path.join(ROOT, 'pro', 'index.html');
assert(fs.existsSync(proRootPath), 'pro/index.html must exist to prevent /pro/ 404');
const proRoot = fs.readFileSync(proRootPath, 'utf8');
assert(proRoot.includes('href="https://trustmyrecord.com/premium/"'), 'pro/index.html must canonicalize to /premium/');
assert(proRoot.includes('name="robots" content="index, follow"'), 'pro/index.html must match owner redirect-stub rule (index, follow)');
assert(proRoot.includes("'/pro/picks/'") && proRoot.includes("'/premium/'"), 'pro/index.html must route Pro members to /pro/picks/ and visitors to /premium/');
assert(proRoot.includes('tmr_pro_member_hint'), 'pro/index.html must check tmr_pro_member_hint');
assert(proRoot.includes('<noscript><meta http-equiv="refresh" content="0; url=/premium/"></noscript>'), 'pro/index.html must include noscript fallback');

// 2. index.html Concept A Google Fonts must be non-blocking and not duplicate Barlow Condensed normal weights
const homeHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const blockingFontLinks = (homeHtml.match(/<link\b[^>]*rel=["']stylesheet["'][^>]*fonts\.googleapis\.com[^>]*>/gi) || [])
  .filter((tag) => !/media=["']print["']/i.test(tag))
  .filter((tag) => !homeHtml.includes(`<noscript>${tag}</noscript>`));
assert.strictEqual(
  blockingFontLinks.length,
  0,
  `index.html must have 0 render-blocking Google Fonts stylesheets, found: ${blockingFontLinks.join(' | ')}`
);
assert(
  homeHtml.includes('family=Anton&family=Barlow+Condensed:ital,wght@1,600;1,700;1,800;1,900&display=swap'),
  'index.html must load Anton + Barlow Condensed italic weights non-blocking without duplicating normal weights'
);

// 3. workers/home-ssr/worker.mjs attaches baseline security headers while preserving embed framing
const workerSrc = fs.readFileSync(path.join(ROOT, 'workers', 'home-ssr', 'worker.mjs'), 'utf8');
assert(workerSrc.includes('function withSecurityHeaders(response, pathname)'), 'worker.mjs must define withSecurityHeaders');
for (const hdr of [
  'strict-transport-security',
  'x-content-type-options',
  'referrer-policy',
  'permissions-policy',
  'x-frame-options',
]) {
  assert(workerSrc.includes(hdr), `worker.mjs must set ${hdr}`);
}
assert(workerSrc.includes('EMBED_PATH_RE'), 'worker.mjs must exempt /embed/ and /profile-widget.html from X-Frame-Options');

console.log('PASS: pro-root-and-security-fixes-test');
