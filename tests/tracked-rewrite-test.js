// Tracked handicapper (th-NNNN) request rewriting in static/js/backend-api.js.
// The member-only branch once carried two raw backspace bytes instead of \b and never matched.
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'static', 'js', 'backend-api.js'), 'utf8');
const start = src.indexOf('_trackedRewrite(endpoint) {');
const end = src.indexOf('async request(endpoint', start);
if (start < 0 || end < 0) { console.error('FAIL: _trackedRewrite not found'); process.exit(1); }
const body = src.slice(start, end).trim();
function make(loc) {
    return new Function('location', 'URLSearchParams', 'return ({ ' + body + ' })._trackedRewrite;')(loc, URLSearchParams);
}
const off = make({ pathname: '/feed/', search: '' });
const onProfile = make({ pathname: '/profile/', search: '?user=th-42' });
const memberProfile = make({ pathname: '/profile/', search: '?user=fade_my_picks' });
let fail = 0, n = 0;
function eq(got, want, label) { n++; if (got !== want) { fail++; console.error('FAIL ' + label + ': got ' + got + ' want ' + want); } else console.log('ok ' + label); }

eq(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(body), false, 'no control bytes in the function');
// tracked reads
eq(off('/users/th-42'), '/tracked/th-42', 'profile read');
eq(off('/users/TH-42/metrics?x=1'), '/tracked/th-42/metrics?x=1', 'metrics read, lower cased');
eq(off('/picks?username=th-42&limit=5'), '/tracked/th-42/picks?limit=5', 'picks by username');
eq(onProfile('/picks?limit=5'), '/tracked/th-42/picks?limit=5', 'bare picks on a tracked profile page');
// member-only features answer at once for a tracked id
eq(off('/social/follow/th-42'), '/tracked/none', 'follow');
eq(off('/social/followers/th-42?limit=20&offset=0'), '/tracked/none', 'followers');
eq(off('/gaming/profile/th-42'), '/tracked/none', 'gaming');
eq(off('/arena/user/TH-7/history'), '/tracked/none', 'arena');
eq(off('/tmr-challenges/user/th-123456'), '/tracked/none', 'challenges');
// members and everything else are untouched
eq(off('/users/fade_my_picks'), null, 'member profile');
eq(off('/users/fade_my_picks/metrics'), null, 'member metrics');
eq(off('/social/follow/564'), null, 'follow a member by id');
eq(off('/social/followers/564?limit=20&offset=0'), null, 'member followers');
eq(off('/social/follow/north-12'), null, 'name that only ends like a tracked id');
eq(off('/social/follow/th-1234567'), null, 'too many digits');
eq(off('/social/feed?user=th-42'), null, 'tracked id only in the query');
eq(off('/gaming/leaderboard'), null, 'gaming without an id');
eq(off('/picks?limit=5'), null, 'bare picks off the profile page');
eq(memberProfile('/picks?limit=5'), null, 'bare picks on a member profile');
eq(off('/picks?username=fade_my_picks'), null, 'member picks');
eq(off('/coins/balance'), null, 'unrelated read');
console.log(fail ? ('FAILED ' + fail + ' of ' + n) : ('PASS ' + n + ' checks'));
process.exit(fail ? 1 : 0);
