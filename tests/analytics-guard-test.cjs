// Offline: a catch-all fixture serves every request the guard lets through.
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');
const { isolateAnalytics } = require('./analytics-guard.cjs');

async function check(browser, device, viewport) {
  const context = await browser.newContext({ ...devices[device], viewport, serviceWorkers: 'block' });
  const passed = [];
  const blocked = [];
  await context.route('**/*', route => {
    passed.push(route.request().url());
    return route.fulfill({ contentType: 'text/html', body: '<title>Offline QA</title>' });
  });
  await isolateAnalytics(context);
  context.on('requestfailed', req => blocked.push(req.url()));
  const page = await context.newPage();
  await page.goto('https://site.invalid/');
  const targets = [
    'https://www.googletagmanager.com/gtag/js?id=G-V5MCVXS2HE',
    'https://www.google-analytics.com/g/collect',
    'https://region1.google-analytics.com/g/collect',
    'https://analytics.google.com/g/collect',
    'https://stats.g.doubleclick.net/g/collect'
  ];
  const beacon = targets.pop();
  const failure = page.waitForEvent('requestfailed', { predicate: r => r.url() === beacon, timeout: 5000 });
  const result = await page.evaluate(async ({ targets, beacon }) => {
    await Promise.all(targets.map(url => fetch(url, { mode: 'no-cors' }).catch(() => null)));
    navigator.sendBeacon(beacon, 'test');
    const api = await fetch('/api/fixture');
    return [window['ga-disable-G-V5MCVXS2HE'], api.ok];
  }, { targets, beacon });
  await failure;
  assert.deepEqual(result, [true, true]);
  assert.deepEqual(passed, ['https://site.invalid/', 'https://site.invalid/api/fixture']);
  assert.deepEqual(blocked.sort(), [...targets, beacon].sort());
  await context.close();
  console.log(device, 'passed');
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--disable-background-networking'] });
  try {
    await check(browser, 'Desktop Chrome', { width: 1440, height: 1000 });
    await check(browser, 'Pixel 7', { width: 390, height: 900 });
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
