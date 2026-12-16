/* =============================================================================
   SIM AUTH GATE — static wiring lock                     SIM_AUTH_GATE_20260808
   -----------------------------------------------------------------------------
   Cheap, network-free guards for the simulator signup/activation funnel. These
   catch the failure modes that are invisible until a real visitor hits them:

   1. A simulator page that loads the gate adapter but not the gate core (or
      vice versa) — the gate silently no-ops and logged-out visitors run free.
   2. A missing kill switch — no way to roll back without a code change.
   3. The NFL page re-declaring a top-level `function api()`. That lands on
      window and CLOBBERS the sitewide backend client from backend-api.js, so
      window.api.isLoggedIn stops being a function and the gate treats every
      signed-in member as logged out. This actually happened during the build.
   4. Auth hand-off links that are not same-origin relative paths (open
      redirect) or that forget to ask for the resume.
   5. Any simulator page going noindex / losing its crawlable body.

   Run: node tests/sim-auth-gate-wiring-test.js
   ============================================================================= */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

let pass = 0, fail = 0;
function ok(name, cond, extra) {
    if (cond) { pass++; console.log('  ok  ' + name); }
    else { fail++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); }
}

const SIM_PAGES = [
    { path: 'mlb-simulator/index.html', label: 'MLB simulator' },
    { path: 'nfl-simulator/index.html', label: 'NFL simulator' },
    // SIM_RUN_METER_20260914: every simulator needs an account to run.
    { path: 'nba-simulator/index.html', label: 'NBA simulator' },
    { path: 'nhl-simulator/index.html', label: 'NHL simulator' },
    { path: 'nfl-playoff-simulator/index.html', label: 'NFL playoff simulator' }
];

// ---- 1 + 2: every gated simulator loads the core and declares kill switches
for (const page of SIM_PAGES) {
    const html = read(page.path);

    ok(page.label + ' loads the shared gate core',
        /\/static\/js\/sim-auth-gate\.js/.test(html));

    const flags = html.match(/window\.SIM_GATE_FLAGS\s*=\s*\{([^}]*)\}/);
    ok(page.label + ' declares SIM_GATE_FLAGS', !!flags);
    if (flags) {
        ['gate', 'resume', 'autoSave'].forEach(k =>
            ok(page.label + ' has a ' + k + ' kill switch', new RegExp('\\b' + k + '\\s*:').test(flags[1]), flags[1]));
        ok(page.label + ' ships with the gate ON', /\bgate\s*:\s*true\b/.test(flags[1]));
    }

    // The flags object must be parsed BEFORE the gate core runs, or the kill
    // switch silently does nothing.
    ok(page.label + ' sets flags before loading the gate',
        html.indexOf('SIM_GATE_FLAGS') < html.indexOf('sim-auth-gate.js'));

    // ---- 5: the gate must never cost us the crawl
    ok(page.label + ' is still indexable',
        !/name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html));
    ok(page.label + ' keeps its crawlable copy',
        html.length > 20000 && /<h1[\s>]/.test(html));
}

// ---- 3: the NFL page must not clobber the sitewide backend client
{
    const html = read('nfl-simulator/index.html');
    const inline = html.split('<script>').pop();
    ok('NFL page does not declare a global function api()',
        !/^\s*(?:async\s+)?function\s+api\s*\(/m.test(inline),
        'a top-level function api(){} overwrites window.api from backend-api.js');
    ok('NFL page still has its own namespaced API helper',
        /function\s+nflApi\s*\(/.test(inline));
    ok('NFL page loads backend-api.js (gate needs window.api)',
        /\/static\/js\/backend-api\.js/.test(html));
    ok('NFL page loads config.js before backend-api.js',
        html.indexOf('/static/js/config.js') > -1 &&
        html.indexOf('/static/js/config.js') < html.indexOf('/static/js/backend-api.js'));
}

// ---- 4: auth hand-off is relative-only and always asks for the resume
{
    const gate = read('static/js/sim-auth-gate.js');

    ok('gate sends signups to /register/ with a return path',
        /\/register\/\?return=' \+ encodeURIComponent\(rp\)/.test(gate));
    ok('gate sends logins to /login/ with a next path',
        /\/login\/\?next=' \+ encodeURIComponent\(rp\)/.test(gate));
    ok('return path is rejected unless it is a single-slash relative path',
        /\/\^\\\/\(\?!\\\/\)\//.test(gate) && /indexOf\(':\/\/'\)/.test(gate));
    ok('return path always carries the resume flag',
        /simResume=1/.test(gate));

    ['simulator_page_viewed', 'simulator_configured', 'simulator_run_clicked_logged_out',
        'simulator_signup_started', 'simulator_signup_completed', 'simulator_login_completed',
        'simulator_state_restored', 'simulator_simulation_completed',
        'simulator_first_simulation_completed', 'simulator_return_visit'
    ].forEach(ev => ok('funnel event ' + ev + ' is emitted', gate.indexOf(ev) !== -1));

    ok('gate never blocks the page itself, only the run',
        !/display\s*:\s*none/.test(gate) && /requireAuth/.test(gate));
}

// ---- activation funnel: the two milestones that happen off the simulator
{
    const funnel = read('static/js/tmr-activation-funnel.js');
    const gate = read('static/js/sim-auth-gate.js');

    ok('gate stamps an attribution origin for the later funnel steps',
        /tmr_sim_funnel_origin/.test(gate) && /stampFunnelOrigin\(\)/.test(gate));
    ok('funnel reads the same origin key the gate writes',
        /tmr_sim_funnel_origin/.test(funnel));
    ok('gate impression is tracked when the panel renders',
        /simulator_gate_impression/.test(gate));

    ['activation_first_pick_after_signup', 'activation_first_coin_after_signup']
        .forEach(ev => ok('funnel event ' + ev + ' is emitted', funnel.indexOf(ev) !== -1));

    ok('funnel milestones are fire-once (markers persisted before tracking)',
        /tmr_funnel_first_pick_done/.test(funnel) && /tmr_funnel_first_coin_done/.test(funnel));
    ok('funnel records a coin baseline so pre-existing balances are not counted',
        /tmr_funnel_coin_baseline/.test(funnel));
    ok('funnel bounds attribution to a window', /ATTRIBUTION_WINDOW_MS/.test(funnel));
    ok('funnel has a kill switch', /TMR_FUNNEL_FLAGS/.test(funnel));
    ok('funnel forwards api.request untouched (read-only observer)',
        /window\.api\.request\.bind\(window\.api\)/.test(funnel) && /return result;/.test(funnel));

    // It must load where picks are actually submitted, or step 9 never fires.
    ['mlb-simulator/index.html', 'nfl-simulator/index.html', 'sportsbook/index.html']
        .forEach(page => ok(page + ' loads the activation funnel',
            /\/static\/js\/tmr-activation-funnel\.js/.test(read(page))));
}

// ---- adapters agree with the core on the storage contract
{
    const gate = read('static/js/sim-auth-gate.js');
    const mlb = read('static/js/mlb-simulator-gate.js');
    ok('MLB adapter registers with the core', /TMRSimGate\.register\(/.test(mlb));
    ok('MLB adapter supplies capture/restore/run',
        /captureState\s*:/.test(mlb) && /restoreState\s*:/.test(mlb) && /runNow\s*:/.test(mlb));
    ok('gate owns a single storage key', (gate.match(/tmr_sim_gate_pending/g) || []).length >= 1);
}

// ---- SIM_RUN_METER_20260914: one free run per simulator per day, then TMR
{
    const gate = read('static/js/sim-auth-gate.js');
    const adapter = read('static/js/sim-run-gate.js');
    ok('gate asks the server before a signed-in run', /\/simulator-runs\/status\?sim=/.test(gate) && /\/simulator-runs\/start/.test(gate));
    ok('gate exposes authorizeRun', /authorizeRun: authorizeRun/.test(gate));
    ok('gate has a meter kill switch', /FLAGS\.meter === false/.test(gate));
    ok('gate sends a short balance to the buy page', /\/wallet\/get-tmr\/#buy/.test(gate));
    ok('gate never tells members runs are unlimited', !/unlimited simulations/i.test(gate));
    for (const page of SIM_PAGES) {
        const html = read(page.path);
        const flags = html.match(/window\.SIM_GATE_FLAGS\s*=\s*\{([^}]*)\}/);
        ok(page.label + ' ships with the meter ON', !!flags && /\bmeter\s*:\s*true\b/.test(flags[1]));
        ok(page.label + ' loads backend-api.js (meter needs window.api)', /\/static\/js\/backend-api\.js/.test(html));
    }
    [['nba-simulator/index.html', 'nba'], ['nhl-simulator/index.html', 'nhl'], ['nfl-playoff-simulator/index.html', 'nfl_playoff']]
        .forEach(([path, sport]) => {
            const html = read(path);
            ok(path + ' loads the run gate adapter for ' + sport,
                // Asset refs carry a content hash (?v=...) since the 2026-09-14 build.
                new RegExp('sim-run-gate\\.js(\\?v=[0-9a-f]+)?" data-sport="' + sport + '"').test(html));
            ok(path + ' loads the gate core before the adapter',
                html.indexOf('sim-auth-gate.js') > -1 && html.indexOf('sim-auth-gate.js') < html.indexOf('sim-run-gate.js'));
        });
    ok('NBA/NHL adapter loads after tmr-sim-core and before the app',
        ['nba', 'nhl'].every(sp => {
            const html = read(sp + '-simulator/index.html');
            const core = html.search(/tmr-sim-core(?:\.[0-9a-f]+\.js|\.js\?v=[0-9a-f]+)/), ad = html.indexOf('sim-run-gate.js'), app = html.indexOf(sp + '-simulator-app.js');
            return core > -1 && core < ad && ad < app;
        }));
    ok('adapter meters a new draw and lets a same-seed re-run through', /opts && opts\.seed/.test(adapter) && /authorizeRun\(/.test(adapter));
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
console.log('sim-auth-gate-wiring-test: ok');
