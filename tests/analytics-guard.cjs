// Test contexts only. Keep site code, dataLayer and application requests intact.
const analyticsHosts = ['google-analytics.com', 'googletagmanager.com', 'analytics.google.com', 'stats.g.doubleclick.net'];

async function isolateAnalytics(context) {
  await context.addInitScript(() => {
    window['ga-disable-G-V5MCVXS2HE'] = true;
  });
  await context.route(url => {
    const host = url.hostname.replace(/\.$/, '');
    return analyticsHosts.some(domain => host === domain || host.endsWith('.' + domain));
  }, route => {
    // A blocked script tag emits a synthetic Chromium console error. Serve an
    // inert script locally. Collection requests and beacons still fail closed.
    if (route.request().resourceType() === 'script') {
      return route.fulfill({ contentType: 'application/javascript', body: '' });
    }
    return route.abort('blockedbyclient');
  });
}

module.exports = { isolateAnalytics };
