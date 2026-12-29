#!/usr/bin/env node
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

// 1. pro/index.html parity with tmr-ds-nav.js token key
const proHtml = fs.readFileSync(path.join(ROOT, 'pro', 'index.html'), 'utf8');
assert(proHtml.includes("'trustmyrecord_token'"), 'pro/index.html must check trustmyrecord_token');

// 2. feed/index.html unified Community Hub bar + expanded sidebar
const feedHtml = fs.readFileSync(path.join(ROOT, 'feed', 'index.html'), 'utf8');
assert(feedHtml.includes('SOCIAL_HUB_BAR_20261213'), 'feed/index.html must include Community Hub bar');
for (const href of ['/polls/', '/forum/', '/root-zoo/?board=chat', '/trivia/', '/leaderboards/', '/around-the-web/', '/pro/']) {
  assert(feedHtml.includes(`href="${href}"`), `feed/index.html missing unified social link: ${href}`);
}

// 3. premium/index.html live Watchdog coverage & product clarity strip (pricing untouched)
const premHtml = fs.readFileSync(path.join(ROOT, 'premium', 'index.html'), 'utf8');
assert(premHtml.includes('PRO_CLARITY_PROOF_20261213'), 'premium/index.html must include product clarity strip');
assert(premHtml.includes('/api/pro/watchdog/stats'), 'premium/index.html must hydrate live Watchdog stats');
assert(premHtml.includes('$49.99') && premHtml.includes('$99.99'), 'existing pricing must remain untouched');

console.log('PASS: phase2-ux-consolidation-test');
