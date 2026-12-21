// PR-only harness. Keep the normal proof and its live market requests unchanged.
// A push, dispatch or scheduled run uses the original live URL without this harness.
const { test, expect } = require('@playwright/test');
const path = require('node:path');
const candidate = new Map([
  ['/sportsbook/', 'sportsbook/index.html'],
  ['/static/js/sportsbook-next.js', 'static/js/sportsbook-next.js'],
]);
const served = new WeakMap();

test.beforeEach(async ({ context }) => {
  const seen = new Set();
  served.set(context, seen);
  await context.route('https://trustmyrecord.com/**', async route => {
    const request = route.request();
    const file = candidate.get(new URL(request.url()).pathname);
    if (!file || request.method() !== 'GET') return route.fallback();
    await route.fulfill({ path: path.join(__dirname, '..', file) });
    seen.add(file);
  });
});

test.afterEach(async ({ context }) => {
  expect([...served.get(context)].sort(), 'Both candidate assets must be served').toEqual([...candidate.values()].sort());
});

require('./sportsbook-live-verification.spec.js');
