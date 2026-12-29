const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const navigation = read('static/js/navigation.js');
const sportsbookReliability = read('static/js/sportsbook-production-fix-persist-reliability.js');
const sportsbookPersist = read('static/js/sportsbook-production-fix-persist.js');
const sportsbookLegacy = read('static/js/sportsbook-production-fix.js');

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

function assert(condition, message) {
  if (!condition) {
    console.error(`Route shim regression failed: ${message}`);
    process.exit(1);
  }
}

const shims = [
  {
    file: 'account/index.html',
    target: '/profile/',
    canonical: null,
    label: 'Profile',
    forbiddenTargets: []
  },
  {
    file: 'dashboard/index.html',
    target: '/profile/',
    canonical: null,
    label: 'Profile',
    forbiddenTargets: []
  },
  {
    file: 'directory/index.html',
    target: '/handicappers/',
    canonical: null,
    label: 'Handicappers',
    forbiddenTargets: []
  },
  {
    file: 'polls-trivia/index.html',
    target: '/root-zoo/?board=polls',
    canonical: 'https://trustmyrecord.com/root-zoo/?board=polls',
    label: 'Continue to Opinion Polls',
    scriptTarget: "var to='board=polls'",
    forbiddenTargets: ['/hangout/']
  },
  {
    file: 'groups/index.html',
    target: '/friends/',
    canonical: 'https://trustmyrecord.com/friends/',
    label: 'Continue',
    forbiddenTargets: []
  },
  {
    file: 'live/index.html',
    target: '/sportsbook/',
    canonical: 'https://trustmyrecord.com/sportsbook/',
    label: 'Continue',
    forbiddenTargets: []
  },
  {
    file: 'forums/index.html',
    target: '/forum/',
    canonical: 'https://trustmyrecord.com/forum/',
    label: 'Continue',
    forbiddenTargets: []
  },
  {
    file: 'leaderboard/index.html',
    target: '/leaderboards/',
    canonical: null,
    label: 'Leaderboards',
    forbiddenTargets: []
  },
  {
    file: 'make-picks/index.html',
    target: '/sportsbook/',
    canonical: null,
    label: 'Make Picks',
    forbiddenTargets: []
  },
  {
    file: 'cappers/index.html',
    target: '/handicappers/',
    canonical: null,
    label: 'Handicappers',
    forbiddenTargets: []
  },
  {
    file: 'members/index.html',
    target: '/handicappers/',
    canonical: null,
    label: 'Handicappers',
    forbiddenTargets: []
  },
  {
    file: 'my-record/index.html',
    // ROUTE FIX 2026-09-01: /my-record/ used to forward to the sportsbook board
    // with a #my-record anchor, so "My Record" opened the pick-entry screen.
    // /profile/ is the record page (record, win rate, units, ROI, advanced
    // metrics, pick history) and is where /dashboard/ and /account/ resolve.
    target: '/profile/',
    canonical: 'https://trustmyrecord.com/profile/',
    label: 'Continue',
    forbiddenTargets: ['/sportsbook/#my-record']
  },
  {
    file: 'mypicks/index.html',
    target: '/sportsbook/#mypicks',
    canonical: 'https://trustmyrecord.com/sportsbook/#mypicks',
    label: 'Continue',
    // Query-preserving JS redirect: keeps ?pick=<id> from notification deep
    // links AHEAD of the #mypicks fragment (the old form appended ?pick after
    // the hash, which the sportsbook page could never read).
    scriptTarget: "location.replace('/sportsbook/' + window.location.search + '#mypicks')",
    forbiddenTargets: []
  },
  {
    file: 'promos/index.html',
    target: '/sportsbook/#promos',
    canonical: 'https://trustmyrecord.com/sportsbook/#promos',
    label: 'Continue',
    forbiddenTargets: []
  },
  {
    file: 'signin/index.html',
    target: '/login/',
    canonical: null,
    label: 'Login',
    forbiddenTargets: []
  },
  {
    file: 'signup/index.html',
    target: '/register/',
    canonical: null,
    label: 'Register',
    forbiddenTargets: []
  },
  {
    file: 'submit/index.html',
    target: '/sportsbook/',
    canonical: null,
    label: 'Make Picks',
    forbiddenTargets: []
  },
  {
    file: 'submit-pick/index.html',
    target: '/sportsbook/',
    canonical: null,
    label: 'Make Picks',
    forbiddenTargets: []
  }
];

for (const shim of shims) {
  const html = read(shim.file);
  assert(html.includes(`url=${shim.target}`) || html.includes(`url=${shim.target.replace(/\/$/, '')}`), `${shim.file} refresh target is wrong`);
  assert(html.includes(`location.replace('${shim.target}'`) || html.includes(`location.replace("${shim.target}"`) || html.includes(`location.replace('${shim.target}' +`) || (shim.scriptTarget && html.includes(shim.scriptTarget)), `${shim.file} script target is wrong`);
  assert(html.includes(`href="${shim.target}"`), `${shim.file} fallback link is wrong`);
  assert(html.includes(shim.label), `${shim.file} fallback label is missing`);

  if (shim.canonical) {
    assert(html.includes(`href="${shim.canonical}"`), `${shim.file} canonical target is wrong`);
  }

  for (const forbidden of shim.forbiddenTargets) {
    assert(!html.includes(forbidden), `${shim.file} still references ${forbidden}`);
  }
}

// /community/ was a redirect stub to /feed/ when this guard was written
// (2026-05-09). It was deliberately rebuilt into a real, indexed Community Hub
// on 2026-06-03 by the GSC noindex/404/redirect cleanup, and it is listed in
// sitemap.xml -- so the shim assertions above no longer describe it. Guard what
// it actually is now: a canonical page that must never regress back into a
// redirect stub.
const challengesHtml = read('root-zoo/challenges/index.html');
assert(challengesHtml.includes('href="https://trustmyrecord.com/root-zoo/challenges/"'), 'open challenges canonical should be /root-zoo/challenges/');
assert(!/http-equiv="refresh"/.test(challengesHtml), 'open challenges must not regress into a redirect stub');

const consensusHtml = read('consensus/index.html');
assert(consensusHtml.includes('href="https://trustmyrecord.com/consensus/"'), 'consensus canonical should stay on /consensus/');
assert(!/http-equiv="refresh"/.test(consensusHtml), 'consensus must not regress into a redirect stub');

// /pick/ renders a single pick by ?id=; the only /sportsbook/ hop left is its
// missing-or-malformed-id fallback, which must stay a fallback and never
// become the page's unconditional target.
const pickHtml = read('pick/index.html');
assert(pickHtml.includes('id="pkRoot"'), 'pick page must keep its renderer host');
assert(!/http-equiv="refresh"/.test(pickHtml), 'pick page must not regress into a redirect stub');

const communityHtml = read('community/index.html');
assert(communityHtml.includes('href="https://trustmyrecord.com/community/"'), 'community hub canonical should stay on /community/');
assert(!/http-equiv="refresh"/.test(communityHtml), 'community hub must not regress into a redirect stub');
assert(!communityHtml.includes('url=/feed/'), 'community hub must not regress into the feed shim');

const predictionsHtml = read('predictions/index.html');
// PREDICTIONS_REMOVED_20261113 (Nima: "remove the page"). The MLB Run Prediction Model page showed a
// May 10, 2026 slate and was never asked for. The address now forwards to the MLB simulator.
assert(!predictionsHtml.includes('MLB Run Prediction Model'), 'the removed prediction model page must not come back');
assert(predictionsHtml.includes('<link rel="canonical" href="https://trustmyrecord.com/mlb-simulator/">'), 'predictions stub canonical points at the MLB simulator');
assert(!/noindex/.test(predictionsHtml), 'owner rule: a redirect stub is never noindex; the canonical does the work');
assert(predictionsHtml.includes('url=/mlb-simulator/'), 'predictions stub forwards to the MLB simulator');
assert(!predictionsHtml.includes('url=/polls/'), 'predictions page must not regress into the polls shim');
assert(!predictionsHtml.includes('url=/hangout/'), 'predictions page must not regress into the hangout shim');

[
  "leaderboards: 'leaderboards/'",
  "forums: 'forum/'",
  "'polls-trivia': 'polls/'"
].forEach((token) => {
  assert(navigation.includes(token), `navigation legacy route target missing: ${token}`);
});

[
  "leaderboards: 'handicappers/'",
  "forums: 'forums/'",
  "'polls-trivia': 'polls-trivia/'"
].forEach((token) => {
  assert(!navigation.includes(token), `navigation legacy route drift returned: ${token}`);
});

// Root-absolute since 2026-11-02 (relative polls.html/hangout.html resolved under /sportsbook/ and 404ed).
assert(sportsbookReliability.includes("'polls-trivia': '/polls/'"), 'sportsbook legacy polls-trivia route must target polls');
assert(!/routeMap = \{[^}]*: '[a-z-]+\.html'/.test(sportsbookReliability), 'sportsbook legacy routes must be root-absolute, never relative .html');
assert(!sportsbookReliability.includes("'polls-trivia': 'hangout.html'"), 'sportsbook legacy polls-trivia route regressed to hangout');
assert(sportsbookReliability.includes("predictions: '/polls/'"), 'sportsbook legacy predictions route must target polls');
assert(!sportsbookReliability.includes("predictions: 'hangout.html'"), 'sportsbook legacy predictions route regressed to hangout');

[sportsbookReliability, sportsbookPersist, sportsbookLegacy].forEach((script, index) => {
  // Map 0 (the live reliability runtime) is root-absolute; maps 1-2 are retired
  // scripts no page includes and keep their old relative form.
  assert(script.includes("'polls-trivia': 'polls.html'") || script.includes("'polls-trivia': '/polls/'"), `sportsbook route map ${index} must keep polls-trivia on polls`);
  assert(script.includes("predictions: 'polls.html'") || script.includes("predictions: '/polls/'"), `sportsbook route map ${index} must keep predictions on polls`);
  assert(!script.includes("'polls-trivia': 'hangout.html'"), `sportsbook route map ${index} regressed polls-trivia to hangout`);
  assert(!script.includes("predictions: 'hangout.html'"), `sportsbook route map ${index} regressed predictions to hangout`);
});

console.log('route shim regression test passed');
