(() => {
    // Login/register navigation routes directly to /login/ and /register/.
    // Canonical sitewide nav (one set of labels, one set of paths).
    // After the Apr 30 directory migration, .html roots are 30x redirect stubs;
    // every nav target should hit its directory route directly to avoid a
    // pointless redirect hop on every click.
    const sportsbookPicksHref = "/sportsbook/";
    // Sportsbook is now a dropdown (Make Picks + Handicapping Hub), an EXPANSION
    // of Sportsbook rather than a new permanent top-level item.
    // SPORTSBOOK MENU. Two submenus, in step with SPORTSBOOK in
    // static/js/tmr-ds-nav.js -- these two tables render the same menu on
    // different halves of the site and must agree, or a member sees a
    // different Sportsbook menu depending on which page they are standing on.
    //
    // Restructured 2026-09-08. This list was going to grow one row per sport
    // forever, and worse, "MLB Matchups Today" sat as a SIBLING of
    // "Handicapping Hub" when the MLB page IS the hub's baseball room. Both
    // families are now one row each that opens a submenu: Featured Matchups
    // for the games we spotlight, Handicapping Hub for researching every game
    // on the board. Nothing was removed; the leaf URLs are unchanged.
    //
    // A submenu row is ["@sub", label, items]. See renderSportsbookRows().
    const sportsbookMenuRoutes = [
        ["/sportsbook/", "Make Picks"],
        // The per-sport doors. Each is a stable address that bakes with its own
        // sport's newest Game File, so two lanes can never collapse onto the
        // same page. The rows are the sport name alone because the row that
        // opens them already says Featured Matchups; NFL Game of the Week keeps
        // its full name because that lane is a weekly deep dive and the name is
        // the product.
        ["@sub", "Featured Matchups", [
            /*FMENU nfl-gotw*/ ["/handicapping/nfl/washington-commanders-vs-minnesota-vikings-291061/", "NFL Game of the Week", "/nfl-game-of-the-week/"],
            /*FMENU ncaaf*/ ["/matchup-of-the-day/texas-georgia-two-ranked-teams-meet/", "NCAAF", "/matchup-of-the-day/ncaaf/"],
            /*FMENU mlb*/ ["/matchup-of-the-day/rays-brewers-bats-feast-on-righties/", "MLB", "/matchup-of-the-day/mlb/"],
            /*FMENU nhl*/ ["/nhl/oilers-blue-jackets-draisaitl-vs-nichushkin/", "NHL", "/matchup-of-the-day/nhl/"],
            /*FMENU tennis*/ ["/matchup-of-the-day/oz-pigossi-the-games-say-something-else/", "Tennis", "/matchup-of-the-day/tennis/"],
            /*FMENU soccer*/ ["/matchup-of-the-day/celta-vigo-barcelona-the-table-says-one-side/", "Soccer", "/matchup-of-the-day/soccer/"]
        ]],
        // Each row lands on that league's research page, and each of those
        // pages opens on today's board for its league. All seven leagues since
        // 2026-09-08: NCAAF and Soccer had no hub, so their hubs were built and
        // both rows went in with them. Those two are board-only pages -- the
        // graded game database behind the matchup pages carries MLB, NBA, NFL
        // and NHL and nothing else -- so they list the day's fixtures and
        // markets and mint no per-matchup pages.
        ["@sub", "Handicapping Hub", [
            ["/handicapping/mlb/", "MLB"],
            ["/handicapping/nfl/", "NFL"],
            ["/handicapping/ncaaf/", "NCAAF"],
            ["/handicapping/nba/", "NBA"],
            ["/handicapping/nhl/", "NHL"],
            ["/handicapping/tennis/", "Tennis"],
            ["/handicapping/soccer/", "Soccer"]
        ]],
        // Added here 2026-09-08. tmr-ds-nav.js has carried it since 2026-09-06,
        // so on the ~300 pages that render their nav from THIS script the
        // affiliate reviews had no nav entry at all.
        ["/best-online-sportsbooks/", "Best Sportsbooks"]
    ];
    // Kept in sync with static/js/tmr-ds-nav.js's route tables so every page
    // shows the identical, simplified menu regardless of which nav script it
    // loads. Verified Records dropped (already reachable via handicapper
    // profiles/discovery/leaderboards).
    const handicappersMenuRoutes = [
        ["/handicappers/", "Find Handicappers"],
        // PICK_INTEGRITY_20261001, kept in sync with tmr-ds-nav.js.
        ["/pending-picks/", "Pending Picks"],
        ["/leaderboards/", "Leaderboards"],
        // One marketplace, two payment methods (Cash / TMR Coin tabs), kept in
        // sync with static/js/tmr-ds-nav.js.
        ["/marketplace/", "Pick Marketplace"],
        ["/marketplace/sell/", "Sell Your Picks"]
    ];
    // SPORTS GAMING, added 2026-08-27. Kept in step with tmr-ds-nav.js, which
    // carries the same menu: this table serves the ~140 pages that still render
    // their nav from this script. See the long note in tmr-ds-nav.js for why the
    // video-game section left Compete.
    // ONE small section, consolidated 2026-08-28. See the long note in
    // tmr-ds-nav.js: the hub, the directory, the Arena and the open board were
    // four rows over one area, so /online-gaming/ became the single destination
    // carrying the games and the live challenge board together. Rankings and
    // leagues are different screens and stay. Nothing was retired; the Arena,
    // the hub and the game pages are linked from the page body.
    const sportsGamingRoutes = [
        ["/online-gaming/", "Online Gaming"],
        ["/arena/rankings/", "Gaming Rankings"],
        ["/arena/leagues/", "Gaming Leagues"]
    ];
    const competeMenuRoutes = [
        /* CONTEST_RETIRED_20261029: the JustBet MLB contest is over; its pages stay
           live at their URLs but the menu no longer promotes it. */
        ["/challenges/", "Handicapper Challenges"],
        // TMR Challenges was in tmr-ds-nav.js from 2026-08-18 and never added
        // here, so half the site had no nav route to it. Added 2026-08-27.
        ["/tmr-challenges/", "TMR Challenges"],
        ["/tmr-match/", "TMR Match"],
        ["/trivia/", "Trivia"],
        ["/polls/", "Polls"]
    ];
    const communityRoutes = [
        ["/community/", "Community Home"],
        ["/root-zoo/", "The Root Zoo"],
        ["/feed/", "TMR Activity"],
        ["/forum/", "Forums"],
        ["/sports-talk/", "Sports Talk"],
        ["/chat/", "Chat"],
        ["/messages/", "Messages"]
    ];
    const toolsMenuRoutes = [
        ["/tools/", "Tools Hub"],
        // One row for the whole simulator suite (MLB, NFL, NBA, NHL and
        // whatever follows). Mirrors TOOLS in tmr-ds-nav.js - these two tables
        // render the same menu on different halves of the site and must agree.
        ["/sports-simulators/", "Sports Simulators"],
        ["/trendspotter/", "TrendSpotter"],
        ["/betlegend-pro/", "BetLegend Pro"],
        // Model Builder rejoined the Tools menu on 2026-09-08. It was absent
        // from BOTH nav tables, so it appeared in no dropdown anywhere.
        ["/model-builder/", "Model Builder"],
        // Was missing here while the DS nav has carried it since 2026-08-11.
        ["/handicapping/mlb/", "MLB Matchups"],
        ["/handicapping/", "Handicapping Hub"]
    ];
    // TMR Coin is the only remaining flat top-level link (still called
    // "primaryRoutes" to match the template's existing flat-link loop).
    const primaryRoutes = [
        ["/tmr-coin/", "TMR Coin"]
    ];

    // Pages that should highlight each dropdown's trigger even when the page
    // itself isn't one of the dropdown's own links.
    const HANDICAPPERS_GROUP = new Set(["handicappers.html", "leaderboards.html", "verified-handicapper-records.html", "marketplace.html"]);
    const COMPETE_GROUP = new Set(["challenges.html", "tmr-challenges.html", "tmr-match.html", "trivia.html", "polls.html", "contests.html"]);
    const SPORTS_GAMING_GROUP = new Set(["sports-gaming.html", "arena.html", "online-gaming.html", "mlb-the-show-stat-league.html", "rankings.html", "leagues.html", "mlb-the-show.html", "madden.html", "nba-2k.html", "ea-fc.html", "nhl.html"]);
    const COMMUNITY_GROUP = new Set(["forum.html", "community.html", "members.html", "feed.html", "sports-talk.html", "chat.html", "hangout.html"]);
    const TOOLS_GROUP = new Set(["tools.html", "sports-simulators.html", "mlb-simulator.html", "nfl-simulator.html", "nba-simulator.html", "nhl-simulator.html", "trendspotter.html", "betlegend-pro.html", "model-builder.html"]);
    // --- Sportsbook dropdown rows ------------------------------------------
    // A plain row is [href, label]; a submenu row is ["@sub", label, items].
    // Mirrors .ds-sub in static/js/tmr-ds-nav.js so both nav scripts render the
    // same menu with the same behaviour.
    function sportsbookLeaves(rows) {
        const out = [];
        rows.forEach((r) => {
            if (r[0] === "@sub") { sportsbookLeaves(r[2]).forEach((k) => out.push(k)); }
            else { out.push(r); }
        });
        return out;
    }
    // ONE aria-current per menu. The path test is a prefix match, so on
    // /handicapping/mlb/ both that row and any ancestor row would match; only
    // the LONGEST matching href is the page you are standing on. The legacy
    // currentFile test is limited to one-segment hrefs on purpose: two rows now
    // end in the same segment (/matchup-of-the-day/mlb/ and /handicapping/mlb/)
    // and a filename-only comparison lights both.
    function sportsbookCurrentHref() {
        const path = (location.pathname || "/").toLowerCase();
        let best = null;
        sportsbookLeaves(sportsbookMenuRoutes).forEach((r) => {
            const h = r[0].split("#")[0].toLowerCase();
            const segs = h.split("/").filter(Boolean);
            const file = segs.length
                ? (segs[segs.length - 1].endsWith(".html")
                    ? segs[segs.length - 1]
                    : segs[segs.length - 1] + ".html")
                : "index.html";
            const hit = path === h
                || (h !== "/" && path.indexOf(h) === 0)
                || (segs.length === 1 && currentFile === file);
            if (hit && (best === null || h.length > best.length)) best = h;
        });
        return best;
    }
    function renderSportsbookRows(rows, current) {
        return rows.map((r) => {
            if (r[0] === "@sub") {
                const kids = sportsbookLeaves(r[2]);
                const on = kids.some((k) => k[0].split("#")[0].toLowerCase() === current);
                return `<div class="tmr-sportsbook-sub${on ? " is-current" : ""}">`
                    + `<button type="button" class="tmr-sportsbook-sub__trigger" aria-haspopup="true" aria-expanded="false">${r[1]}</button>`
                    + `<div class="tmr-sportsbook-sub__panel" role="menu" aria-label="${r[1]} links">`
                    + kids.map((k) => {
                        const active = k[0].split("#")[0].toLowerCase() === current;
                        const door = typeof k[2] === "string" ? ` data-tmr-door="${k[2]}"` : "";
                        return `<a href="${k[0]}"${door} role="menuitem"${active ? ' aria-current="page"' : ""}>${k[1]}</a>`;
                    }).join("")
                    + `</div></div>`;
            }
            const active = r[0].split("#")[0].toLowerCase() === current;
            return `<a href="${r[0]}" role="menuitem"${active ? ' aria-current="page"' : ""}>${r[1]}</a>`;
        }).join("");
    }

    const SPORTSBOOK_GROUP = new Set(["sportsbook.html", "handicapping.html"]);

    const routeMeta = {
        "sportsbook.html": ["Sportsbook", "Lock picks before games start. Build a public, permanent record."],
        "leaderboards.html": ["Leaderboards", "Handicapping records, trivia points, polls, online challenges, and handicapper challenges &mdash; every leaderboard in one hub."],
        "handicappers.html": ["Find Handicappers", "Search members, compare verified records, follow cappers, and open public profiles."],
        "arena.html": ["The TMR Arena", "Run your head-to-head sports gaming challenges: create a match, track your own, and confirm results with your opponent."],
        "sports-gaming.html": ["Sports Gaming", "Head-to-head sports video game challenges with verified records: MLB The Show, Madden NFL, NBA 2K, EA Sports FC, and NHL."],
        "challenges.html": ["Handicapper Challenges", "Pick against pick on real sporting events. Public competition, head-to-head challenges, and rivalry loops."],
        "feed.html": ["TMR Activity", "Tracked picks, verified records, milestones, and handicapping analysis from people with a record."],
        "online-gaming.html": ["Online Gaming", "Play MLB The Show, Madden NFL, NBA 2K, EA SPORTS FC and EA SPORTS NHL head-to-head. The games, the live open-challenge board and the create form on one page."],
        "hangout.html": ["Hangout", "Off-topic chatter and life conversations &mdash; not sports polls."],
        "polls.html": ["Polls", "Sports polls, prediction polls, debates, and community calls."],
        "trivia.html": ["Trivia", "Sports trivia, custom questions, leaderboards, and reputation."],
        "profile.html": ["Profile", "Verified pick record, posts, splits, marketplace, polls, trivia, and challenges."],
        "sports-talk.html": ["Sports Talk", "General sports fandom: teams, players, trades, rivalries, fantasy, and collectibles. No betting record required."],
        "forum.html": ["Forums", "Hardcore sports discussion. Threads tied to verified profiles and locked records."],
        "chat.html": ["Chat", "Open community chat room. Talk sports, picks, or anything else in real time."],
        "premium.html": ["Premium", "Optional membership tiers with extra analytics and limits beyond the free public-record product."],
        "marketplace.html": ["Sell Your Picks", "Buy and sell picks once a public record is built to back them up."],
        "about.html": ["About", "Why TrustMyRecord exists: no edits, no deletions, no record resets."],
        "friends.html": ["Friends", "Follow real records. Build a sports social graph tied to public performance."],
        "messages.html": ["Messages", "Direct messages for matchups, picks, rivalries, and follow-up receipts."],
        "notifications.html": ["Notifications", "Replies, follows, pick grades, challenge alerts, and platform signals."],
        "terms.html": ["Terms", "The rules for using TrustMyRecord as a sports social record platform."],
        "rules.html": ["Platform Rules", "One account per person, one per household, locked picks, and fair contests. The rules that protect every verified record."],
        "privacy.html": ["Privacy", "How TrustMyRecord handles account, profile, and platform data."],
        "reset-password.html": ["Reset Password", "Recover account access without leaving the product shell."],
        "verify-email.html": ["Verify Email", "Confirm account ownership before using record and social features."],
        "report-bug.html": ["Report a Bug", "Spot something broken on TrustMyRecord? Send it straight to the team."]
    };

    // Derive the current "file" key for routeMeta. After the directory
    // migration ("/sportsbook/" instead of "/sportsbook.html") the simple
    // split-pop returns "" for trailing-slash routes, so we infer from the
    // path segment and append ".html" to keep routeMeta keys stable.
    const currentFile = (function() {
        const parts = location.pathname.split("/").filter(Boolean);
        const last = parts.length ? parts[parts.length - 1].toLowerCase() : "";
        if (!last) return "index.html";
        if (last.endsWith(".html")) return last;
        return last + ".html";
    })();
    if (document.querySelector(".tmr-global-nav")) return;

    function escapeHtml(value) {
        return String(value == null ? "" : value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function getSessionUser() {
        try {
            if (window.auth && typeof window.auth.getCurrentUser === "function") {
                const authUser = window.auth.getCurrentUser();
                if (authUser && (authUser.username || authUser.email)) {
                    return authUser;
                }
            }
        } catch (error) {
            // Fall through to storage-backed checks.
        }

        try {
            if (window.auth && window.auth.currentUser && (window.auth.currentUser.username || window.auth.currentUser.email)) {
                return window.auth.currentUser;
            }
        } catch (error) {
            // Ignore auth cache access failures.
        }

        try {
            if (window.api && window.api._cachedUser && (window.api._cachedUser.username || window.api._cachedUser.email)) {
                return window.api._cachedUser;
            }
        } catch (error) {
            // Ignore API cache access failures.
        }

        try {
            // Only ask the server who we are when we have something to ask with.
            // api.getCurrentUser() hits /auth/me unconditionally, so on every
            // logged-out page view this fired a credential-less request that can
            // only ever 401 and logs a console error the page cannot suppress.
            // A token that IS present and gets rejected still reaches the 401
            // path below, so an expired session is not hidden by this guard.
            // The canonical nav (tmr-ds-nav.js) already gates the same call.
            const hasCredentials = !window.api
                || typeof window.api.isLoggedIn !== "function"
                || window.api.isLoggedIn();
            if (window.api && typeof window.api.getCurrentUser === "function" && hasCredentials) {
                const apiUser = window.api.getCurrentUser();
                if (apiUser && typeof apiUser.then === "function") {
                    apiUser.catch(() => {});
                } else if (apiUser && (apiUser.username || apiUser.email)) {
                    return apiUser;
                }
            }
        } catch (error) {
            // Ignore API accessor failures.
        }

        const keys = ["trustmyrecord_session", "tmr_current_user", "currentUser"];
        const stores = [];
        try {
            stores.push(localStorage);
        } catch (error) {}
        try {
            stores.push(sessionStorage);
        } catch (error) {}

        for (const store of stores) {
            for (const key of keys) {
                try {
                    const raw = store.getItem(key);
                    if (!raw) continue;
                    const parsed = JSON.parse(raw);
                    const user = parsed && (parsed.user || parsed);
                    if (user && (user.username || user.email)) {
                        return user;
                    }
                } catch (error) {
                    // Ignore malformed session values and keep scanning.
                }
            }
        }
        return null;
    }

    function getUserAvatar(user) {
        if (!user) return "";
        if (user.avatar || user.avatarUrl || user.avatar_url) {
            return user.avatar || user.avatarUrl || user.avatar_url;
        }
        /* ONE RESOLVER (2026-09-05). tmr-ds-avatar.js owns what a member with
           no picture looks like, so the nav, the feeds and the member lists all
           show the same face for the same person: the API's avatar route
           resolves their favourite-team badge, and the generated initials mark
           is what paints if it never arrives. The letter tile below is the
           pre-2026-09-05 fallback, kept for a page without the resolver. */
        if (window.TMRAvatar) return window.TMRAvatar.src(user);
        const seed = String(user.username || user.displayName || user.email || "U");
        const colors = ["0ea5e9", "22c55e", "ef4444", "f59e0b", "8b5cf6"];
        const color = colors[seed.length % colors.length];
        const letter = escapeHtml(seed.charAt(0).toUpperCase() || "U");
        return `data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><circle cx=%2250%22 cy=%2250%22 r=%2250%22 fill=%22%23${color}%22/><text x=%2250%22 y=%2264%22 font-size=%2248%22 text-anchor=%22middle%22 fill=%22white%22 font-family=%22Arial,sans-serif%22>${letter}</text></svg>`;
    }

    /* An avatar_url is not a guarantee of an image. A member whose avatar lives
       in the DB as a data URI is handed back as the API's own /users/:id/avatar
       proxy, and that route answers 204 for an empty avatar and 404 on any query
       error, which paints the browser's broken-image glyph. Every <img> built
       from getUserAvatar carries this onerror, so a bad or unreachable URL falls
       back to the very same generated initials tile an avatar-less member
       already gets - never to a broken image. */
    function avatarFallbackAttr(user) {
        const seed = Object.assign({}, user || {}, { avatar: null, avatarUrl: null, avatar_url: null });
        return ` onerror="this.onerror=null;this.src='${getUserAvatar(seed)}'"`;
    }

    function buildLoggedOutActions() {
        return `
                <a class="tmr-global-nav__button" href="/login/" data-tmr-auth-route="login">Log In</a>
                <a class="tmr-global-nav__button tmr-global-nav__button--primary" href="/register/" data-tmr-auth-route="signup">Join Free</a>
        `;
    }

    // May 29, 2026 — auth-hydration flash fix.
    // Returns true when auth credentials exist in storage. If so, the user IS
    // logged in; the user object is just still resolving (async /auth/me, which
    // can be slow on a cold backend). We must NOT show "Log In / Join Free" in
    // that window — that is the persistent-login regression users reported.
    function hasAuthTokens() {
        const keys = [
            "trustmyrecord_token", "accessToken", "access_token", "token", "tmr_token",
            "trustmyrecord_refresh_token", "refreshToken", "refresh_token", "tmr_refresh_token"
        ];
        try {
            for (const key of keys) {
                if (localStorage.getItem(key)) return true;
            }
        } catch (error) {}
        try {
            if (window.api && typeof window.api.isLoggedIn === "function" && window.api.isLoggedIn()) {
                return true;
            }
        } catch (error) {}
        return false;
    }

    // Neutral placeholder shown while a known session hydrates. Carries the
    // tmr-global-nav__user class so cleanupNavActions does not scrub it, and
    // never renders login buttons.
    function buildPendingActions() {
        return `
            <span class="tmr-user-chip-wrap">
                <span class="tmr-global-nav__user tmr-user-menu-trigger" data-tmr-auth-pending aria-busy="true" aria-label="Loading account" style="opacity:.55;pointer-events:none;">
                    <span class="tmr-global-nav__user-avatar" style="width:32px;height:32px;border-radius:50%;background:rgba(148,163,184,.35);display:inline-block;"></span>
                </span>
            </span>
        `;
    }

    let authHydrationStarted = false;
    // Bounded retries. A token the backend rejects left this in an infinite
    // hydrate -> renderActions -> hydrate cycle that hammered /auth/me ~10x a
    // second for as long as the page stayed open (measured: 102 calls in 6s).
    // A 401 never clears the session (see backend-api.js handleResponse), so
    // hasAuthTokens() stayed true and nothing ever broke the cycle. Retry a few
    // times — spaced out, so a Render cold start still resolves — then stop.
    const AUTH_HYDRATION_MAX_ATTEMPTS = 3;
    const AUTH_HYDRATION_RETRY_MS = 2000;
    let authHydrationAttempts = 0;
    function hydrateAuthThenRerender() {
        if (authHydrationStarted) return;
        if (authHydrationAttempts >= AUTH_HYDRATION_MAX_ATTEMPTS) return;
        authHydrationAttempts += 1;
        authHydrationStarted = true;
        // auth-persistent.js normally restores the backend session and fires
        // tmr-auth-changed. This is a self-contained safety net for pages where
        // that path is slow or absent: pull the user, persist it, re-render.
        try {
            if (window.api && typeof window.api.getCurrentUser === "function") {
                Promise.resolve(window.api.getCurrentUser())
                    .then((data) => {
                        const user = data && (data.user || data);
                        if (user && (user.username || user.email)) {
                            try { localStorage.setItem("tmr_current_user", JSON.stringify(user)); } catch (error) {}
                            // Resolved — the re-render below picks the user up from
                            // storage, so no further hydration attempts are needed.
                            authHydrationAttempts = AUTH_HYDRATION_MAX_ATTEMPTS;
                        }
                    })
                    .catch(() => {})
                    .finally(() => {
                        authHydrationStarted = false;
                        if (authHydrationAttempts >= AUTH_HYDRATION_MAX_ATTEMPTS) renderActions();
                        else setTimeout(renderActions, AUTH_HYDRATION_RETRY_MS);
                    });
                return;
            }
        } catch (error) {}
        authHydrationStarted = false;
    }

    function buildLoggedInActions(user) {
        const username = String(user.username || user.handle || user.slug || user.displayName || user.display_name || user.email || "user");
        const displayName = String(user.displayName || user.display_name || user.name || user.username || user.handle || user.email || "User");
        const avatar = getUserAvatar(user);
        const profileHref = "/profile/?user=" + encodeURIComponent(username);
        // Account-management controls live ONLY in this top-right dropdown
        // (see profile/index.html — body cards retired May 22, 2026).
        return `
            <span class="tmr-user-chip-wrap">
                <button type="button" class="tmr-global-nav__user tmr-user-menu-trigger" data-tmr-user-menu aria-haspopup="true" aria-expanded="false"${currentFile === "profile.html" ? ' aria-current="page"' : ""}>
                    <img class="tmr-global-nav__user-avatar" src="${avatar}" alt="${escapeHtml(displayName)} avatar"${avatarFallbackAttr(user)}>
                    <span class="tmr-global-nav__user-copy">
                        <strong>${escapeHtml(displayName)}</strong>
                        <span>@${escapeHtml(username)}</span>
                    </span>
                    <span class="tmr-user-menu-caret" aria-hidden="true">▾</span>
                </button>
                <div class="tmr-user-menu-panel" role="menu" aria-label="Account menu" hidden>
                    <a class="tmr-user-menu-item" role="menuitem" href="${profileHref}"><i class="fas fa-user" aria-hidden="true"></i> My Profile</a>
                    <a class="tmr-user-menu-item" role="menuitem" href="/account/settings/"><i class="fas fa-gear" aria-hidden="true"></i> Account Settings</a>
                    <a class="tmr-user-menu-item" role="menuitem" href="/contact/"><i class="fas fa-circle-question" aria-hidden="true"></i> Help &amp; Support</a>
                    <div class="tmr-user-menu-divider" role="separator"></div>
                    <button class="tmr-user-menu-item tmr-user-menu-item--logout" role="menuitem" type="button" data-tmr-logout><i class="fas fa-sign-out-alt" aria-hidden="true"></i> Log Out</button>
                </div>
                <a href="/wallet/" id="navCoinChip" class="tmr-global-nav__coins" data-tmr-coin-balance aria-label="${(window.TMR_TERMINOLOGY && window.TMR_TERMINOLOGY.full) || 'TMR Coin'} balance" title="${(window.TMR_TERMINOLOGY && window.TMR_TERMINOLOGY.full) || 'TMR Coin'} balance" hidden>
                    <img class="tmr-global-nav__coins-icon" src="/static/branding/tmr-coin/tmr-coin-logo.svg" alt="" aria-hidden="true"><span id="navCoinBalance">0</span>
                </a>
                <a href="/notifications/" id="notificationsBtn" class="tmr-global-nav__bell" data-tmr-notifications aria-label="Notifications" title="Notifications" onclick="if(typeof toggleNotifications==='function'){toggleNotifications(event);return false;}">
                    <svg class="tmr-global-nav__bell-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 2a6 6 0 0 0-6 6v3.6L4.3 15a1 1 0 0 0 .9 1.4h13.6a1 1 0 0 0 .9-1.4L18 11.6V8a6 6 0 0 0-6-6Zm0 20a3 3 0 0 0 2.83-2H9.17A3 3 0 0 0 12 22Z"/></svg>
                    <span id="notifBadge" class="tmr-global-nav__bell-badge" style="display:none;"></span>
                </a>
                <!-- Jul 23, 2026: the red pulsing .tmr-mailbox-indicator that used to sit
                     here was removed. It rendered as a SECOND round badge-bearing control
                     immediately beside the alerts bell, so a user with 1 unread notification
                     and 1 unread message saw two near-identical red "1" buttons and read the
                     header as having duplicate notification tabs. Unread messages now surface
                     on the "Messages" item inside the account menu (nav-badges.js badges every
                     a[href="/messages/"]). Exactly ONE bell lives in the header. -->
            </span>
        `;
    }

    function clearAuthStorage() {
        [
            "trustmyrecord_session",
            "currentUser",
            "trustmyrecord_remember",
            "tmr_is_logged_in",
            "tmr_current_user",
            "trustmyrecord_token",
            "trustmyrecord_refresh_token",
            "token",
            "tmr_token",
            "refreshToken",
            "refresh_token"
        ].forEach((key) => localStorage.removeItem(key));
    }

    document.body.classList.add("tmr-site-shell");
    document.body.setAttribute("data-tmr-route", currentFile.replace(/\.html$/, ""));

    const legacyNavStyle = document.createElement("style");
    legacyNavStyle.id = "tmr-legacy-nav-kill-switch";
    legacyNavStyle.textContent = `
        body.tmr-site-shell [data-tmr-legacy-nav="hidden"],
        body.tmr-site-shell > header:not(.tmr-global-nav):not(.tmr-global-footer),
        body.tmr-site-shell > nav.main-nav:not(.tmr-global-nav),
        body.tmr-site-shell > nav.nav:not(.tmr-global-nav),
        body.tmr-site-shell nav.main-nav:not(.tmr-global-nav),
        body.tmr-site-shell nav.nav:not(.tmr-global-nav),
        body.tmr-site-shell nav.nav-links:not(.tmr-global-nav),
        body.tmr-site-shell .messages-top-strip,
        body.tmr-site-shell .sportsbook-top-strip,
        body.tmr-site-shell .notifications-top-strip,
        body.tmr-site-shell .profile-top-strip,
        body.tmr-site-shell .friends-top-strip {
            display: none !important;
            visibility: hidden !important;
            height: 0 !important;
            min-height: 0 !important;
            max-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            overflow: hidden !important;
        }
    `;
    document.head.appendChild(legacyNavStyle);

    function hideLegacyNav(el) {
        if (!el || el.classList.contains("tmr-global-nav")) return;
        el.setAttribute("data-tmr-legacy-nav", "hidden");
        el.style.setProperty("display", "none", "important");
        el.style.setProperty("visibility", "hidden", "important");
        el.style.setProperty("height", "0", "important");
        el.style.setProperty("min-height", "0", "important");
        el.style.setProperty("max-height", "0", "important");
        el.style.setProperty("margin", "0", "important");
        el.style.setProperty("padding", "0", "important");
        el.style.setProperty("border", "0", "important");
        el.style.setProperty("overflow", "hidden", "important");
    }

    document.querySelectorAll("body > header, body > nav.nav, body > nav.main-nav, nav.main-nav, nav.nav, nav.nav-links, body > .messages-top-strip, body > .sportsbook-top-strip, body > .notifications-top-strip, body > .profile-top-strip, body > .friends-top-strip, .messages-top-strip, .sportsbook-top-strip, .notifications-top-strip, .profile-top-strip, .friends-top-strip").forEach((el) => {
        if (!el.classList.contains("tmr-global-nav")) {
            hideLegacyNav(el);
        }
    });

    document.querySelectorAll("body > footer").forEach((el) => {
        if (!el.classList.contains("tmr-global-footer")) {
            el.setAttribute("data-tmr-legacy-footer", "hidden");
            el.style.display = "none";
        }
    });

    if (currentFile === "index.html") {
        document.querySelectorAll(".shell > .nav").forEach((el) => {
            hideLegacyNav(el);
        });
    }

    const legacyNavObserver = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            mutation.addedNodes.forEach((node) => {
                if (!(node instanceof Element)) return;
                if (node.matches("body > header, nav.nav, nav.main-nav, nav.nav-links, .messages-top-strip, .sportsbook-top-strip, .notifications-top-strip, .profile-top-strip, .friends-top-strip")) {
                    hideLegacyNav(node);
                }
                node.querySelectorAll?.("nav.nav, nav.main-nav, nav.nav-links, .messages-top-strip, .sportsbook-top-strip, .notifications-top-strip, .profile-top-strip, .friends-top-strip").forEach(hideLegacyNav);
            });
        });
    });
    legacyNavObserver.observe(document.body, { childList: true, subtree: true });

    const nav = document.createElement("nav");
    nav.className = "tmr-global-nav";
    nav.innerHTML = `
        <div class="tmr-global-nav__inner">
            <a class="tmr-global-nav__brand" href="/">
                <span class="tmr-global-nav__mark">TMR</span>
                <span>TRUST<span>MY</span>RECORD</span>
            </a>
            <button class="tmr-global-nav__toggle" type="button" aria-expanded="false" aria-label="Toggle navigation">
                <span></span>
                <span></span>
                <span></span>
            </button>
            <div class="tmr-global-nav__panel">
                <div class="tmr-sportsbook-menu${(SPORTSBOOK_GROUP.has(currentFile) || (location.pathname || "").indexOf("/handicapping") === 0) ? " is-current" : ""}">
                    <button class="tmr-sportsbook-menu__trigger" type="button" aria-expanded="false" aria-haspopup="true">
                        Picks Board
                    </button>
                    <div class="tmr-sportsbook-menu__panel" role="menu" aria-label="Picks Board links">
                        ${renderSportsbookRows(sportsbookMenuRoutes, sportsbookCurrentHref())}
                    </div>
                </div>
                <div class="tmr-support-menu tmr-handicappers-menu${HANDICAPPERS_GROUP.has(currentFile) ? " is-current" : ""}">
                    <button class="tmr-support-menu__trigger" type="button" aria-expanded="false" aria-haspopup="true">
                        Handicappers
                    </button>
                    <div class="tmr-support-menu__panel" role="menu" aria-label="Handicappers links">
                        ${handicappersMenuRoutes.map(([href, label]) => {
                            const hrefPath = href.split("#")[0].toLowerCase();
                            const segs = hrefPath.split("/").filter(Boolean);
                            const hrefFile = segs.length
                                ? (segs[segs.length - 1].endsWith(".html")
                                    ? segs[segs.length - 1]
                                    : segs[segs.length - 1] + ".html")
                                : "index.html";
                            const active = currentFile === hrefFile;
                            return `<a href="${href}" role="menuitem"${active ? ' aria-current="page"' : ""}>${label}</a>`;
                        }).join("")}
                    </div>
                </div>
                <div class="tmr-support-menu tmr-sports-gaming-menu${SPORTS_GAMING_GROUP.has(currentFile) ? " is-current" : ""}">
                    <button class="tmr-support-menu__trigger" type="button" aria-expanded="false" aria-haspopup="true">
                        Online Gaming
                    </button>
                    <div class="tmr-support-menu__panel" role="menu" aria-label="Online Gaming links">
                        ${sportsGamingRoutes.map(([href, label]) => {
                            const hrefPath = href.split("#")[0].toLowerCase();
                            const segs = hrefPath.split("/").filter(Boolean);
                            const hrefFile = segs.length
                                ? (segs[segs.length - 1].endsWith(".html")
                                    ? segs[segs.length - 1]
                                    : segs[segs.length - 1] + ".html")
                                : "index.html";
                            const active = currentFile === hrefFile;
                            return `<a href="${href}" role="menuitem"${active ? ' aria-current="page"' : ""}>${label}</a>`;
                        }).join("")}
                    </div>
                </div>
                <div class="tmr-support-menu tmr-compete-menu${COMPETE_GROUP.has(currentFile) ? " is-current" : ""}">
                    <button class="tmr-support-menu__trigger" type="button" aria-expanded="false" aria-haspopup="true">
                        Compete
                    </button>
                    <div class="tmr-support-menu__panel" role="menu" aria-label="Compete links">
                        ${competeMenuRoutes.map(([href, label]) => {
                            const hrefPath = href.split("#")[0].toLowerCase();
                            const segs = hrefPath.split("/").filter(Boolean);
                            const hrefFile = segs.length
                                ? (segs[segs.length - 1].endsWith(".html")
                                    ? segs[segs.length - 1]
                                    : segs[segs.length - 1] + ".html")
                                : "index.html";
                            const active = currentFile === hrefFile;
                            return `<a href="${href}" role="menuitem"${active ? ' aria-current="page"' : ""}>${label}</a>`;
                        }).join("")}
                    </div>
                </div>
                <div class="tmr-community-menu${COMMUNITY_GROUP.has(currentFile) ? " is-current" : ""}">
                    <button class="tmr-community-menu__trigger" type="button" aria-expanded="false" aria-haspopup="true">
                        Community
                    </button>
                    <div class="tmr-community-menu__panel" role="menu" aria-label="Community links">
                        ${communityRoutes.map(([href, label]) => {
                            const hrefPath = href.split("#")[0].toLowerCase();
                            const segs = hrefPath.split("/").filter(Boolean);
                            const hrefFile = segs.length
                                ? (segs[segs.length - 1].endsWith(".html")
                                    ? segs[segs.length - 1]
                                    : segs[segs.length - 1] + ".html")
                                : "index.html";
                            const active = currentFile === hrefFile;
                            return `<a href="${href}" role="menuitem"${active ? ' aria-current="page"' : ""}>${label}</a>`;
                        }).join("")}
                    </div>
                </div>
                <div class="tmr-support-menu tmr-tools-menu${TOOLS_GROUP.has(currentFile) ? " is-current" : ""}">
                    <button class="tmr-support-menu__trigger" type="button" aria-expanded="false" aria-haspopup="true">
                        Tools
                    </button>
                    <div class="tmr-support-menu__panel" role="menu" aria-label="Tools links">
                        ${toolsMenuRoutes.map(([href, label]) => {
                            const hrefPath = href.split("#")[0].toLowerCase();
                            const segs = hrefPath.split("/").filter(Boolean);
                            const hrefFile = segs.length
                                ? (segs[segs.length - 1].endsWith(".html")
                                    ? segs[segs.length - 1]
                                    : segs[segs.length - 1] + ".html")
                                : "index.html";
                            const active = currentFile === hrefFile;
                            return `<a href="${href}" role="menuitem"${active ? ' aria-current="page"' : ""}>${label}</a>`;
                        }).join("")}
                    </div>
                </div>
                <div class="tmr-global-nav__links">
                    ${/* TODAY_20260809: the one authenticated-only primary link.
                          hasAuthTokens() answers synchronously from storage, so it
                          is present in the nav's first paint rather than appearing
                          late and shifting the bar. A logged-out visitor - and
                          therefore every crawler - gets the nav exactly as it was
                          before this release, so the crawlable link graph is
                          unchanged. Asserted in tests/today-card-test.js. */ ""}
                    ${hasAuthTokens()
                        ? `<a class="tmr-global-nav__today" href="/today/"${currentFile === "today.html" ? ' aria-current="page"' : ""}>Today</a>`
                        : ""}
                    ${primaryRoutes.map(([href, label]) => {
                        const hrefPath = href.split("#")[0].toLowerCase();
                        const segs = hrefPath.split("/").filter(Boolean);
                        const hrefFile = segs.length
                            ? (segs[segs.length - 1].endsWith(".html")
                                ? segs[segs.length - 1]
                                : segs[segs.length - 1] + ".html")
                            : "index.html";
                        const active = href.includes("#") ? location.hash === href.slice(href.indexOf("#")) : currentFile === hrefFile;
                        // TMR Coin carries the official coin mark (same asset as
                        // the balance chip) so it reads as one intentional button.
                        const icon = href === "/tmr-coin/"
                            ? '<img class="tmr-global-nav__coin-ico" src="/static/branding/tmr-coin/tmr-coin-logo.svg" alt="" aria-hidden="true">'
                            : "";
                        return `<a href="${href}"${active ? ' aria-current="page"' : ""}>${icon}${label}</a>`;
                    }).join("")}
                </div>
                <div class="tmr-global-nav__actions"></div>
            </div>
        </div>
    `;
    /* ONE NAVBAR (2026-08-31). tmr-ds-nav.js renders the approved .ds-nav, and
       every page that loads this file loads that one too, so prepending this
       bar as well put TWO differently-styled navigations on the page. It is
       still BUILT, because the wiring below queries its nodes for the coin
       balance, alerts and menus, but it is no longer inserted where the shared
       component is present. The .ds-nav carries the same controls. */
    var __tmrHasSharedNav = document.querySelector('.ds-nav')
        || document.querySelector('script[src*="tmr-ds-nav."]');
    if (__tmrHasSharedNav) {
        nav.setAttribute('data-tmr-legacy-nav', 'suppressed');
    } else {
        document.body.prepend(nav);
    }
    const actions = nav.querySelector(".tmr-global-nav__actions");
    const toggleButton = nav.querySelector(".tmr-global-nav__toggle");
    const communityMenu = nav.querySelector(".tmr-community-menu");
    const communityTrigger = nav.querySelector(".tmr-community-menu__trigger");
    const sportsbookMenu = nav.querySelector(".tmr-sportsbook-menu");
    const sportsbookTrigger = nav.querySelector(".tmr-sportsbook-menu__trigger");
    // Closing the dropdown must also collapse whatever submenu was open inside
    // it, or the next open re-renders with the submenu already expanded.
    function closeSportsbookSubs() {
        if (!sportsbookMenu) return;
        sportsbookMenu.querySelectorAll(".tmr-sportsbook-sub.is-open").forEach((sub) => {
            sub.classList.remove("is-open");
            const trigger = sub.querySelector(".tmr-sportsbook-sub__trigger");
            if (trigger) trigger.setAttribute("aria-expanded", "false");
        });
    }
    function closeSportsbookMenu() {
        if (sportsbookMenu && sportsbookTrigger) {
            sportsbookMenu.classList.remove("is-open");
            sportsbookTrigger.setAttribute("aria-expanded", "false");
        }
        closeSportsbookSubs();
    }
    function closeCommunityMenu() {
        if (communityMenu && communityTrigger) {
            communityMenu.classList.remove("is-open");
            communityTrigger.setAttribute("aria-expanded", "false");
        }
    }
    // Handicappers/Compete/Tools/Support all share the .tmr-support-menu /
    // .tmr-support-menu__trigger classes (reusing the same dropdown styling
    // "More" used to), so they're handled as a group rather than one variable
    // per dropdown -- closeAllSupportMenus(except) closes every one of them
    // except the dropdown currently being opened (or all, if none given).
    function closeAllSupportMenus(except) {
        nav.querySelectorAll(".tmr-support-menu").forEach((menu) => {
            if (menu === except) return;
            menu.classList.remove("is-open");
            const trigger = menu.querySelector(".tmr-support-menu__trigger");
            if (trigger) trigger.setAttribute("aria-expanded", "false");
        });
    }

    function setNavOpen(isOpen) {
        if (!toggleButton) return;
        nav.classList.toggle("is-open", isOpen);
        toggleButton.setAttribute("aria-expanded", isOpen ? "true" : "false");
    }

    function wireUserMenuTrigger() {
        if (!actions) return;
        const trigger = actions.querySelector("[data-tmr-user-menu]");
        if (!trigger || trigger.dataset.tmrWired === "1") return;
        trigger.dataset.tmrWired = "1";
        trigger.addEventListener("click", function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            toggleUserMenu();
        });
        actions.querySelectorAll("[data-tmr-account-action]").forEach((btn) => {
            if (btn.dataset.tmrWired === "1") return;
            btn.dataset.tmrWired = "1";
            btn.addEventListener("click", function (ev) {
                ev.preventDefault();
                ev.stopPropagation();
                const action = btn.getAttribute("data-tmr-account-action");
                const username = btn.getAttribute("data-tmr-username") || "";
                closeUserMenu();
                handleAccountAction(action, username);
            });
        });
    }

    function renderActions() {
        // May 29, 2026 — keep the page-baked static auth header (homepage
        // `.tmr-premium-actions` "Log in / Sign up") in sync too. It lives
        // inside <main>, so the legacy-nav kill-switch never hid it, and no
        // other script updated it — so a logged-in user still saw "Log in /
        // Sign up" in the homepage header even though the injected global nav
        // showed their account. That was the real persistent-login symptom.
        syncStaticAuthHeader();
        if (!actions) return;
        const user = getSessionUser();
        if (user) {
            actions.innerHTML = buildLoggedInActions(user);
        } else if (hasAuthTokens()) {
            // Logged in, user object still resolving — never flash logged-out.
            actions.innerHTML = buildPendingActions();
            hydrateAuthThenRerender();
        } else {
            actions.innerHTML = buildLoggedOutActions();
        }
        cleanupNavActions();
        wireUserMenuTrigger();
    }

    // Sync any static, page-baked auth header (currently the homepage premium
    // header) with the real session. Logged in -> swap "Log in / Sign up" for a
    // profile link; tokens present but user not yet resolved -> hide the
    // login/signup so it never flashes logged-out; logged out -> restore the
    // original markup.
    function syncStaticAuthHeader() {
        const boxes = document.querySelectorAll(".tmr-premium-actions");
        if (!boxes.length) return;
        const user = getSessionUser();
        const pending = !user && hasAuthTokens();
        boxes.forEach((box) => {
            if (typeof box._tmrOriginalActions !== "string") {
                box._tmrOriginalActions = box.innerHTML;
            }
            if (user) {
                const username = String(user.username || user.handle || user.slug || user.displayName || user.display_name || user.email || "account");
                const display = String(user.displayName || user.display_name || user.name || user.username || user.handle || "My Account");
                const href = "/profile/?user=" + encodeURIComponent(username);
                const avatar = getUserAvatar(user);
                const next = '<a class="tmr-premium-login auth-link" href="' + href + '" style="display:inline-flex;align-items:center;gap:8px;">'
                           + '<img class="tmr-premium-avatar" src="' + avatar + '" alt="' + escapeHtml(display) + ' avatar" style="width:30px;height:30px;border-radius:50%;object-fit:cover;flex:0 0 auto;border:1px solid rgba(148,163,184,.45);"' + avatarFallbackAttr(user) + '>'
                           + '<span>' + escapeHtml(display) + '</span></a>'
                           // Sitewide alerts bell for the homepage baked header. The global-nav
                           // bell is display:none on the homepage, so mirror it here between the
                           // account chip and My Record. Reuses .tmr-global-nav__bell styling;
                           // notifications.js wires the dropdown to #homeNotifBtn / badges #homeNotifBadge.
                           + '<a href="/notifications/" id="homeNotifBtn" class="tmr-global-nav__bell tmr-premium-bell" data-tmr-notifications aria-label="Alerts" title="Alerts" onclick="if(typeof toggleNotifications===\'function\'){toggleNotifications(event);return false;}">'
                           + '<svg class="tmr-global-nav__bell-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 2a6 6 0 0 0-6 6v3.6L4.3 15a1 1 0 0 0 .9 1.4h13.6a1 1 0 0 0 .9-1.4L18 11.6V8a6 6 0 0 0-6-6Zm0 20a3 3 0 0 0 2.83-2H9.17A3 3 0 0 0 12 22Z"/></svg>'
                           + '<span id="homeNotifBadge" class="tmr-global-nav__bell-badge" style="display:none;"></span></a>'
                           + '<a class="tmr-premium-signup auth-link" href="' + href + '">My Record</a>';
                if (box.getAttribute("data-tmr-auth-state") !== "in:" + username) {
                    box.innerHTML = next;
                    box.setAttribute("data-tmr-auth-state", "in:" + username);
                    box.style.visibility = "";
                }
            } else if (pending) {
                // Don't show login/signup while a known session is resolving.
                box.style.visibility = "hidden";
                box.setAttribute("data-tmr-auth-state", "pending");
            } else {
                if (box.getAttribute("data-tmr-auth-state") && box.getAttribute("data-tmr-auth-state") !== "out") {
                    box.innerHTML = box._tmrOriginalActions;
                }
                box.style.visibility = "";
                box.setAttribute("data-tmr-auth-state", "out");
            }
        });
    }

    function cleanupNavActions() {
        if (!actions) return;
        const legacyActionSelector = [
            ".tmr-global-nav__icon",
            "[data-tmr-search]",
            "[data-tmr-notifications]",
            "[data-tmr-messages]",
            'a[href="/notifications/"]',
            'a[href="notifications.html"]',
            'a[href="/notifications.html"]',
            'a[href="/messages/"]',
            'a[href="messages.html"]',
            'a[href="/messages.html"]',
            '[aria-label="Search"]',
            '[aria-label="Notifications"]',
            '[aria-label="Messages"]'
        ].join(",");

        actions.querySelectorAll(legacyActionSelector).forEach((element) => {
            // May 22, 2026: protect the authenticated user-menu dropdown contents
            // (Messages link, mailbox indicator) from the legacy nav-icon scrubber.
            if (element.closest(".tmr-user-chip-wrap")) return;
            element.remove();
        });

        actions.querySelectorAll(":scope > a, :scope > button").forEach((element) => {
            const text = (element.textContent || "").replace(/\s+/g, " ").trim();
            const isAllowedAuth =
                element.matches("[data-tmr-logout]") ||
                element.matches('[data-tmr-auth-route="login"]') ||
                element.matches('[data-tmr-auth-route="signup"]') ||
                element.classList.contains("tmr-global-nav__user");
            if (!text && !isAllowedAuth) {
                element.remove();
            }
        });
    }

    const actionsObserver = actions ? new MutationObserver(cleanupNavActions) : null;
    if (actionsObserver) {
        actionsObserver.observe(actions, { childList: true, subtree: true });
    }

    async function handleLogout() {
        const logoutButton = nav.querySelector("[data-tmr-logout]");
        if (logoutButton) {
            logoutButton.disabled = true;
            logoutButton.textContent = "Logging Out...";
        }

        try {
            if (window.auth && typeof window.auth.logout === "function") {
                await window.auth.logout();
            } else if (window.api && typeof window.api.logout === "function" && typeof window.api.isLoggedIn === "function" && window.api.isLoggedIn()) {
                await window.api.logout();
            } else {
                clearAuthStorage();
            }
        } catch (error) {
            clearAuthStorage();
        }

        try {
            window.sessionStorage.removeItem("tmr_contest_promo_justbet_mlb_v2_session");
        } catch (error) {
            // ignore sessionStorage failures
        }
        renderActions();
        window.dispatchEvent(new CustomEvent("tmr-auth-changed", { detail: { loggedIn: false } }));
        if (currentFile === "profile.html" || currentFile === "notifications.html" || currentFile === "messages.html" || currentFile === "friends.html") {
            window.location.href = "/";
        }
    }

    function getUserMenuParts() {
        if (!actions) return { trigger: null, panel: null };
        return {
            trigger: actions.querySelector("[data-tmr-user-menu]"),
            panel: actions.querySelector(".tmr-user-menu-panel")
        };
    }

    function toggleUserMenu(force) {
        const { trigger, panel } = getUserMenuParts();
        if (!trigger || !panel) return;
        const shouldOpen = typeof force === "boolean" ? force : panel.hasAttribute("hidden");
        if (shouldOpen) {
            panel.removeAttribute("hidden");
            panel.classList.add("is-open");
            trigger.setAttribute("aria-expanded", "true");
        } else {
            panel.setAttribute("hidden", "");
            panel.classList.remove("is-open");
            trigger.setAttribute("aria-expanded", "false");
        }
    }

    function closeUserMenu() {
        toggleUserMenu(false);
    }

    function handleAccountAction(action, username) {
        const userParam = username ? ("?user=" + encodeURIComponent(username)) : "";
        const onProfile = currentFile === "profile.html" || currentFile === "index.html" && location.pathname.indexOf("/profile/") !== -1;
        if (action === "edit-profile") {
            if (typeof window.openEditModal === "function") {
                try { window.openEditModal(); return; } catch (e) { /* fall through */ }
            }
            window.location.href = "/profile/" + userParam + (userParam ? "&" : "?") + "action=edit";
            return;
        }
        if (action === "change-avatar") {
            const picker = document.getElementById("profileAvatarFile");
            if (picker && typeof picker.click === "function") {
                try { picker.click(); return; } catch (e) { /* fall through */ }
            }
            window.location.href = "/profile/" + userParam + (userParam ? "&" : "?") + "action=change-avatar";
            return;
        }
        if (action === "change-password") {
            openChangePasswordModal();
            return;
        }
    }

    function openChangePasswordModal() {
        // Self-contained modal — works on any TMR page (matches /api/auth/change-password).
        const existing = document.getElementById("tmrChangePasswordModal");
        if (existing) existing.remove();
        const modal = document.createElement("div");
        modal.id = "tmrChangePasswordModal";
        modal.className = "tmr-account-modal";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.setAttribute("aria-label", "Change password");
        modal.innerHTML = `
            <div class="tmr-account-modal__panel">
                <button type="button" class="tmr-account-modal__close" data-tmr-account-close aria-label="Close">&times;</button>
                <h2 class="tmr-account-modal__title"><i class="fas fa-key" aria-hidden="true"></i> Change Password</h2>
                <p class="tmr-account-modal__sub">Update your TrustMyRecord login password. You stay signed in on this device.</p>
                <form id="tmrChangePasswordForm" class="tmr-account-modal__form" autocomplete="off">
                    <label class="tmr-account-modal__label">Current password
                        <input type="password" id="tmrCpwCurrent" name="currentPassword" autocomplete="current-password" required minlength="1">
                    </label>
                    <label class="tmr-account-modal__label">New password
                        <input type="password" id="tmrCpwNew" name="newPassword" autocomplete="new-password" required minlength="8" placeholder="Min 8 characters">
                    </label>
                    <label class="tmr-account-modal__label">Confirm new password
                        <input type="password" id="tmrCpwConfirm" name="confirmPassword" autocomplete="new-password" required minlength="8">
                    </label>
                    <div class="tmr-account-modal__msg" id="tmrCpwMsg" role="status" aria-live="polite"></div>
                    <div class="tmr-account-modal__actions">
                        <button type="button" class="tmr-account-modal__btn tmr-account-modal__btn--ghost" data-tmr-account-close>Cancel</button>
                        <button type="submit" class="tmr-account-modal__btn tmr-account-modal__btn--primary" id="tmrCpwSubmit">Update Password</button>
                    </div>
                </form>
            </div>
        `;
        document.body.appendChild(modal);
        requestAnimationFrame(() => modal.classList.add("is-open"));

        function getApiBase() {
            try { if (window.api && window.api.baseUrl) return String(window.api.baseUrl).replace(/\/$/, ""); } catch (e) {}
            return (window.TMR_API_BASE || window.API_BASE_URL || "https://api.trustmyrecord.com").replace(/\/$/, "");
        }
        function getToken() {
            try { if (window.api && window.api.token) return window.api.token; } catch (e) {}
            const keys = ["trustmyrecord_token", "tmr_auth_token", "accessToken", "access_token", "token", "tmr_token"];
            for (let i = 0; i < keys.length; i++) {
                try { const v = localStorage.getItem(keys[i]); if (v) return v; } catch (_) {}
            }
            return null;
        }
        function setMsg(text, ok) {
            const m = modal.querySelector("#tmrCpwMsg");
            if (!m) return;
            m.textContent = text || "";
            m.style.color = ok ? "#34d399" : "#f87171";
        }
        function closeModal() {
            modal.classList.remove("is-open");
            setTimeout(() => modal.remove(), 160);
        }
        modal.addEventListener("click", (ev) => {
            if (ev.target === modal || ev.target.closest("[data-tmr-account-close]")) closeModal();
        });
        document.addEventListener("keydown", function escClose(ev) {
            if (ev.key === "Escape") { closeModal(); document.removeEventListener("keydown", escClose); }
        });

        modal.querySelector("#tmrChangePasswordForm").addEventListener("submit", async function (ev) {
            ev.preventDefault();
            const cur = modal.querySelector("#tmrCpwCurrent").value;
            const nw = modal.querySelector("#tmrCpwNew").value;
            const cf = modal.querySelector("#tmrCpwConfirm").value;
            if (nw !== cf) { setMsg("New password and confirmation do not match.", false); return; }
            if (nw === cur) { setMsg("New password must differ from current password.", false); return; }
            const btn = modal.querySelector("#tmrCpwSubmit");
            btn.disabled = true; const orig = btn.textContent; btn.textContent = "Updating...";
            setMsg("", true);
            try {
                const token = getToken();
                if (!token) { setMsg("You must be logged in.", false); btn.disabled = false; btn.textContent = orig; return; }
                const resp = await fetch(getApiBase() + "/api/auth/change-password", {
                    method: "POST",
                    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
                    body: JSON.stringify({ currentPassword: cur, newPassword: nw })
                });
                let data = {};
                try { data = await resp.json(); } catch (_) {}
                if (!resp.ok) {
                    const err = data.error || (data.errors && data.errors[0] && (data.errors[0].msg || data.errors[0].message)) || ("HTTP " + resp.status);
                    setMsg(err, false);
                } else {
                    setMsg("Password updated. You can use the new password next time you log in.", true);
                    ev.target.reset();
                    setTimeout(closeModal, 1400);
                }
            } catch (e) {
                setMsg("Network error: " + (e && e.message ? e.message : e), false);
            } finally {
                btn.disabled = false; btn.textContent = orig;
            }
        });

        const firstInput = modal.querySelector("#tmrCpwCurrent");
        if (firstInput) setTimeout(() => firstInput.focus(), 30);
    }

    document.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape") {
            closeUserMenu();
            closeSportsbookMenu();
            closeCommunityMenu();
            closeAllSupportMenus();
        }
    });

    function routeToSportsbookAuth(section) {
        const target = section === "signup" ? "signup" : "login";
        try {
            sessionStorage.setItem("tmr_force_section", target);
        } catch (error) {
            // Ignore sessionStorage failures and continue with navigation.
        }
            window.location.href = target === "signup" ? "/register/" : "/login/";
    }

    nav.addEventListener("click", (event) => {
        const authRoute = event.target.closest("[data-tmr-auth-route]");
        if (authRoute) {
            // Do NOT preventDefault and do NOT stash anything in sessionStorage.
            // The anchor's href takes the user to /login/ or /register/ natively.
            // The legacy tmr_force_section handoff used to steer /sportsbook/ to
            // its inline auth section, but it persists across navigations and
            // can poison a later /sportsbook/ load -- clicking Log In, then Make
            // Picks, would bounce you onto the login section instead of the
            // picks board. Dedicated /login/ and /register/ pages exist now,
            // so no sessionStorage relay is needed.
            setNavOpen(false);
            return;
        }
        const toggle = event.target.closest(".tmr-global-nav__toggle");
        if (toggle) {
            event.preventDefault();
            setNavOpen(!nav.classList.contains("is-open"));
            return;
        }
        const sportsbookToggle = event.target.closest(".tmr-sportsbook-menu__trigger");
        if (sportsbookToggle) {
            event.preventDefault();
            const isOpen = sportsbookMenu && sportsbookMenu.classList.toggle("is-open");
            sportsbookToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
            if (isOpen) {
                closeCommunityMenu();
                closeAllSupportMenus();
                const first = sportsbookMenu.querySelector(".tmr-sportsbook-menu__panel a");
                if (first) { try { first.focus(); } catch (e) {} }
            }
            return;
        }
        // Featured Matchups / Handicapping Hub. On a pointer device the submenu
        // opens on hover (CSS); this is the tap path and the keyboard path.
        const sportsbookSubToggle = event.target.closest(".tmr-sportsbook-sub__trigger");
        if (sportsbookSubToggle) {
            event.preventDefault();
            event.stopPropagation();
            const sub = sportsbookSubToggle.closest(".tmr-sportsbook-sub");
            const wasOpen = sub.classList.contains("is-open");
            closeSportsbookSubs();
            if (!wasOpen) {
                sub.classList.add("is-open");
                sportsbookSubToggle.setAttribute("aria-expanded", "true");
            }
            return;
        }
        const supportToggle = event.target.closest(".tmr-support-menu__trigger");
        if (supportToggle) {
            event.preventDefault();
            const menu = supportToggle.closest(".tmr-support-menu");
            const isOpen = menu && menu.classList.toggle("is-open");
            supportToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
            if (isOpen) {
                closeSportsbookMenu();
                closeCommunityMenu();
                closeAllSupportMenus(menu);
            }
            return;
        }
        const communityToggle = event.target.closest(".tmr-community-menu__trigger");
        if (communityToggle) {
            event.preventDefault();
            const isOpen = communityMenu && communityMenu.classList.toggle("is-open");
            communityToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
            if (isOpen) {
                closeSportsbookMenu();
                closeAllSupportMenus();
            }
            return;
        }
        const logoutButton = event.target.closest("[data-tmr-logout]");
        if (logoutButton) {
            event.preventDefault();
            closeUserMenu();
            handleLogout();
            return;
        }
        const userMenuTrigger = event.target.closest("[data-tmr-user-menu]");
        if (userMenuTrigger) {
            event.preventDefault();
            event.stopPropagation();
            toggleUserMenu();
            return;
        }
        const accountAction = event.target.closest("[data-tmr-account-action]");
        if (accountAction) {
            event.preventDefault();
            const action = accountAction.getAttribute("data-tmr-account-action");
            const username = accountAction.getAttribute("data-tmr-username") || "";
            closeUserMenu();
            handleAccountAction(action, username);
            return;
        }
        const searchBtn = event.target.closest("[data-tmr-search]");
        if (searchBtn) {
            event.preventDefault();
            openSearchOverlay();
            return;
        }
        const navLink = event.target.closest(".tmr-global-nav__links a, .tmr-global-nav__actions a, .tmr-community-menu__panel a, .tmr-support-menu__panel a, .tmr-sportsbook-menu__panel a");
        if (navLink) {
            setNavOpen(false);
            closeSportsbookMenu();
            closeCommunityMenu();
            closeAllSupportMenus();
        }
    });

    document.addEventListener("click", (event) => {
        const userChip = event.target.closest(".tmr-user-chip-wrap");
        if (!userChip) closeUserMenu();
        if (communityMenu && communityTrigger && !communityMenu.contains(event.target)) {
            closeCommunityMenu();
        }
        nav.querySelectorAll(".tmr-support-menu").forEach((menu) => {
            if (!menu.contains(event.target)) {
                menu.classList.remove("is-open");
                const trigger = menu.querySelector(".tmr-support-menu__trigger");
                if (trigger) trigger.setAttribute("aria-expanded", "false");
            }
        });
        if (sportsbookMenu && sportsbookTrigger && !sportsbookMenu.contains(event.target)) {
            closeSportsbookMenu();
        }
    });

    // Lightweight sitewide search overlay (Cmd+K / Ctrl+K to open)
    function openSearchOverlay() {
        let overlay = document.getElementById("tmr-search-overlay");
        if (!overlay) {
            overlay = document.createElement("div");
            overlay.id = "tmr-search-overlay";
            overlay.className = "tmr-search-overlay";
            overlay.innerHTML = `
                <div class="tmr-search-modal" role="dialog" aria-label="Search TrustMyRecord">
                    <div class="tmr-search-head">
                        <input type="search" id="tmrSearchInput" placeholder="Search users by username or display name, and forum threads..." autocomplete="off" autocapitalize="off" autocorrect="off">
                        <button type="button" class="tmr-search-close" aria-label="Close">&times;</button>
                    </div>
                    <div class="tmr-search-body" id="tmrSearchBody">
                        <div class="tmr-search-section">
                            <div class="tmr-search-label">Quick jumps</div>
                            <div class="tmr-search-grid">
                                <a href="/sportsbook/"><strong>Picks Board</strong><span>Lock picks before games start</span></a>
                                <a href="/feed/"><strong>TMR Activity</strong><span>Tracked picks, records, analysis</span></a>
                                <a href="/handicappers/"><strong>Handicappers</strong><span>Find members and compare records</span></a>
                                <a href="/online-gaming/"><strong>Online Gaming</strong><span>MLB The Show, Madden NFL, NBA 2K, EA SPORTS FC, EA SPORTS NHL</span></a>
                                <a href="/polls/"><strong>Polls</strong><span>Sports debates, predictions</span></a>
                                <a href="/trivia/"><strong>Trivia</strong><span>Sports knowledge games</span></a>
                                <a href="/forum/"><strong>Forums</strong><span>Hardcore discussion threads</span></a>
                                <a href="/marketplace/"><strong>Pick Marketplace</strong><span>Buy picks with cash or TMR Coin</span></a>
                            </div>
                        </div>
                        <div class="tmr-search-section" id="tmrSearchResults" hidden></div>
                    </div>
                </div>
            `;
            document.body.appendChild(overlay);
            overlay.addEventListener("click", (e) => {
                if (e.target === overlay || e.target.closest(".tmr-search-close")) closeSearchOverlay();
            });
            const input = overlay.querySelector("#tmrSearchInput");
            input.addEventListener("input", debounceSearch);
            input.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSearchOverlay(); });
        }
        overlay.classList.add("is-open");
        const inp = overlay.querySelector("#tmrSearchInput");
        if (inp) setTimeout(() => inp.focus(), 30);
    }

    function closeSearchOverlay() {
        const overlay = document.getElementById("tmr-search-overlay");
        if (overlay) overlay.classList.remove("is-open");
    }

    let _searchTimer = null;
    function debounceSearch(e) {
        clearTimeout(_searchTimer);
        const q = (e.target.value || "").trim();
        const results = document.getElementById("tmrSearchResults");
        if (!q || q.length < 2) { if (results) { results.hidden = true; results.innerHTML = ""; } return; }
        _searchTimer = setTimeout(() => runSearch(q), 220);
    }

    async function runSearch(q) {
        const results = document.getElementById("tmrSearchResults");
        if (!results) return;
        results.hidden = false;
        results.innerHTML = `<div class="tmr-search-label">Searching for "${escapeHtml(q)}"...</div>`;
        const baseUrl = (window.api && window.api.baseUrl) || "https://api.trustmyrecord.com/api";

        const userPromise = fetch(`${baseUrl}/users?query=${encodeURIComponent(q)}&limit=8`)
            .then(r => r.ok ? r.json() : { users: [] })
            .catch(() => ({ users: [] }));
        const threadPromise = fetch(`${baseUrl}/forum/search?q=${encodeURIComponent(q)}`)
            .then(r => r.ok ? r.json() : {})
            .catch(() => ({}));

        const [userData, threadData] = await Promise.all([userPromise, threadPromise]);
        const users = (userData.users || []).slice(0, 8);
        const threads = (threadData.results || threadData.threads || []).slice(0, 8);

        if (!users.length && !threads.length) {
            results.innerHTML = `<div class="tmr-search-label">No matches</div><div class="tmr-search-empty">No users or threads matched "${escapeHtml(q)}".</div>`;
            return;
        }

        const sections = [];
        if (users.length) {
            sections.push(
                `<div class="tmr-search-label">Users</div>` +
                users.map(u => {
                    const username = String(u.username || "");
                    const display = String(u.display_name || u.username || "User");
                    const avatar = getUserAvatar(u);
                    const picks = (u.total_picks != null) ? `${u.total_picks} picks` : "";
                    const units = (u.net_units != null && u.net_units !== 0)
                        ? `${u.net_units > 0 ? "+" : ""}${Number(u.net_units).toFixed(2)}u`
                        : "";
                    const meta = [picks, units].filter(Boolean).join(" · ") || "@" + username;
                    return `<a class="tmr-search-result tmr-search-result--user" href="/profile/?user=${encodeURIComponent(username)}">
                        <img class="tmr-search-result__avatar" src="${avatar}" alt=""${avatarFallbackAttr(u)}>
                        <span class="tmr-search-result__copy">
                            <strong>${escapeHtml(display)}</strong>
                            <span>@${escapeHtml(username)} · ${escapeHtml(meta)}</span>
                        </span>
                    </a>`;
                }).join("")
            );
        }
        if (threads.length) {
            sections.push(
                `<div class="tmr-search-label">Forum threads</div>` +
                threads.map(t => `<a class="tmr-search-result" href="${t.slug ? `/forum/thread/${t.id}/${encodeURIComponent(t.slug)}/` : `/forum/?thread=${t.id}`}"><strong>${escapeHtml(t.title || "Thread")}</strong><span>${escapeHtml(t.category_name || t.username || "")}</span></a>`).join("")
            );
        }
        results.innerHTML = sections.join("");
    }

    document.addEventListener("keydown", (e) => {
        if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) {
            e.preventDefault();
            openSearchOverlay();
        }
    });

    // CROSS_TAB_LOGOUT_BANNER_20260726: the storage listener below already
    // refreshed the nav header on cross-tab auth changes, but a tab left open
    // on a protected page (notifications, messages, profile, ...) kept
    // showing its already-fetched data verbatim -- no indication the session
    // died elsewhere, and any retry mutation just failed silently (server
    // correctly 401s it; the UI gave zero feedback). This adds a single,
    // page-agnostic "signed out elsewhere" banner with a next=-carrying login
    // link, without needing every page's own script to handle it.
    function isLocallyAuthed() {
        try {
            return !!(localStorage.getItem("trustmyrecord_token") || localStorage.getItem("currentUser"));
        } catch (e) { return false; }
    }
    let tmrWasLoggedIn = isLocallyAuthed();
    function showCrossTabSignedOutBanner() {
        if (document.getElementById("tmrCrossTabSignedOut")) return;
        const banner = document.createElement("div");
        banner.id = "tmrCrossTabSignedOut";
        banner.setAttribute("role", "alert");
        banner.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:99999;background:#B91C1C;color:#fff;padding:12px 16px;text-align:center;font:600 14px/1.4 Inter,system-ui,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.3);";
        const next = encodeURIComponent(window.location.pathname + window.location.search);
        banner.innerHTML = "You were signed out in another tab. This page may show stale data. "
            + '<a href="/login/?next=' + next + '" style="color:#fff;text-decoration:underline;font-weight:800;margin-left:4px;">Log in again</a>';
        (document.body || document.documentElement).prepend(banner);
        requestAnimationFrame(() => {
            document.body.style.paddingTop = (banner.offsetHeight + 8) + "px";
        });
    }
    function handleCrossTabStorageChange() {
        renderActions();
        const nowLoggedIn = isLocallyAuthed();
        if (tmrWasLoggedIn && !nowLoggedIn) showCrossTabSignedOutBanner();
        tmrWasLoggedIn = nowLoggedIn;
    }

    renderActions();
    window.addEventListener("resize", () => {
        if (window.innerWidth > 860) {
            setNavOpen(false);
        }
    });
    window.addEventListener("storage", handleCrossTabStorageChange);
    window.addEventListener("tmr-auth-changed", renderActions);
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) renderActions();
    });

    // Temporary, OFF by default: append ?authdebug=1 to any URL to show a live
    // auth diagnostic panel (loaded JS version, token present, /auth/me result,
    // nav render state, URL, timestamp). Disabled unless explicitly requested,
    // so it never appears for normal users / final deployment.
    try {
        if (/[?&]authdebug=1\b/.test(location.search)) {
            const JS_VERSION = "20260529authhydrate3";
            const panel = document.createElement("div");
            panel.id = "tmr-auth-debug";
            panel.style.cssText = "position:fixed;z-index:2147483647;left:8px;bottom:8px;max-width:92vw;background:#0b1220;color:#cde;font:12px/1.5 monospace;padding:10px 12px;border:1px solid #00aeff;border-radius:8px;white-space:pre-wrap;box-shadow:0 4px 18px rgba(0,0,0,.5)";
            document.body.appendChild(panel);
            const tokenKeys = ["trustmyrecord_token","accessToken","token","tmr_token","trustmyrecord_refresh_token","refreshToken","refresh_token"];
            const draw = (authMe) => {
                const u = getSessionUser();
                const gnav = document.querySelector(".tmr-global-nav__actions");
                const prem = document.querySelector(".tmr-premium-actions");
                const present = tokenKeys.filter((k) => { try { return !!localStorage.getItem(k); } catch (e) { return false; } });
                panel.textContent =
                    "TMR AUTH DEBUG\n" +
                    "jsVersion: " + JS_VERSION + "\n" +
                    "url: " + location.href + "\n" +
                    "time: " + new Date().toISOString() + "\n" +
                    "tokenPresent: " + (present.length > 0) + " [" + present.join(",") + "]\n" +
                    "sessionUser: " + (u ? (u.username || u.email) : "null") + "\n" +
                    "globalNav: " + (gnav ? gnav.textContent.replace(/\s+/g, " ").trim().slice(0, 50) : "(none)") + "\n" +
                    "premiumHeader: " + (prem ? prem.textContent.replace(/\s+/g, " ").trim() : "(none)") + "\n" +
                    "authMe: " + authMe;
            };
            draw("(fetching...)");
            if (window.api && typeof window.api.getCurrentUser === "function") {
                Promise.resolve(window.api.getCurrentUser())
                    .then((d) => { const uu = d && (d.user || d); draw(uu && (uu.username || uu.email) ? ("OK user=" + (uu.username || uu.email)) : "no-user"); })
                    .catch((e) => draw("ERROR " + (e && e.message ? e.message : e)));
            } else {
                draw("window.api unavailable");
            }
            window.addEventListener("tmr-auth-changed", () => draw("(auth-changed)"));
        }
    } catch (e) {}

    // Load nav-badges.js on every page once the global nav exists, so the bell
    // and messages icons get unread-count badges without each page importing it.
    if (!document.querySelector('script[data-tmr-nav-badges]')) {
        const navBadgesScript = document.createElement("script");
        navBadgesScript.src = "/static/js/nav-badges.js?v=0cc11c393072";
        navBadgesScript.async = true;
        navBadgesScript.setAttribute("data-tmr-nav-badges", "1");
        document.head.appendChild(navBadgesScript);
    }

    // Jul 6, 2026 -- sitewide Alerts bell fix. The #notificationsBtn markup
    // above is now on every page, but notifications.js (the dropdown engine)
    // and its dependencies were previously hand-included on only a handful of
    // pages (forum, sportsbook, friends, hangout, premium, trivia). Load
    // whichever are missing so the bell works everywhere the global nav does.
    // async=false on dynamically created scripts preserves execution order
    // (config -> backend-api -> auth-persistent -> notifications) even though
    // they fetch in parallel; any already present on the page already ran
    // before this deferred script, so they're skipped.
    [
        ["/static/js/config.js?v=1812e2a5d8a4", "config.js"],
        ["/static/js/backend-api.js?v=5195d609c9bb", "backend-api.js"],
        ["/static/js/auth-persistent.js?v=b0b217feaa25", "auth-persistent.js"],
        ["/static/js/notifications.js?v=7eadeecedceb", "notifications.js"]
    ].forEach(([src, name]) => {
        // REALM-LEVEL GUARD (2026-08-06). A DOM-only check is defeated by
        // document.open()/document.write() -- the /u/<username/ -> /profile/ swap in
        // tmr-profile-hydrate.js -- because that replaces the DOM but not the JS
        // realm, so a stale callback re-injected backend-api.js and redeclared
        // class TrustMyRecordAPI. window survives the swap; record the load there
        // as well as checking the DOM.
        if (!window.__TMR_SCRIPTS_LOADED) window.__TMR_SCRIPTS_LOADED = {};
        const base = src.split("?")[0];
        if (window.__TMR_SCRIPTS_LOADED[base] || document.querySelector('script[src*="' + name + '"]')) {
            window.__TMR_SCRIPTS_LOADED[base] = 1;
            return;
        }
        window.__TMR_SCRIPTS_LOADED[base] = 1;
        const depScript = document.createElement("script");
        // src already carries its own ?v= content stamp (re-pinned on every push by
        // .github/workflows/static-asset-versions.yml). Appending a second query
        // string produced ".js?v=<hash>?v=alertsv2-20260720" -- a URL the edge
        // caches as a DISTINCT object from the one every other page requests, so
        // the identical file was downloaded twice per visitor.
        depScript.src = src;
        depScript.async = false;
        depScript.setAttribute("data-tmr-notifications-dep", name);
        document.head.appendChild(depScript);
    });

    const meta = routeMeta[currentFile];
    if (meta && currentFile !== "index.html" && currentFile !== "sportsbook.html" && currentFile !== "profile.html") {
        const note = document.createElement("div");
        note.className = "tmr-route-note";
        note.innerHTML = `<strong>${meta[0]}:</strong> ${meta[1]}`;
        nav.insertAdjacentElement("afterend", note);
    }

    if (currentFile !== "404.html" && !document.querySelector(".tmr-global-footer")) {
        const footer = document.createElement("footer");
        footer.className = "tmr-global-footer site-footer";
        footer.innerHTML = `
            <div class="tmr-global-footer__grid">
                <div class="tmr-global-footer__brand">
                    <a class="tmr-global-footer__brand-mark" href="/">
                        <span class="tmr-global-nav__mark">TMR</span>
                        <span>TRUST<span>MY</span>RECORD</span>
                    </a>
                    <p>Transparent sports records, locked picks, and verified results.</p>
                </div>
                <div class="tmr-global-footer__section">
                    <h3 class="tmr-global-footer__heading">Platform</h3>
                    <div class="tmr-global-footer__links">
                        <a href="/sportsbook/">Picks Board</a>
                        <a href="/tmr-coin/">TMR Coin</a>
                        <a href="/my-record/">My Record</a>
                        <a href="/marketplace/">Pick Marketplace</a>
                        <a href="/premium/">Premium</a>
                    </div>
                </div>
                <div class="tmr-global-footer__section">
                    <h3 class="tmr-global-footer__heading">Explore</h3>
                    <div class="tmr-global-footer__links">
                        <a href="/leaderboards/">Leaderboards</a>
                        <a href="/handicappers/">Browse Handicappers</a>
                        <a href="/pending-picks/">Pending Picks</a>
                        <a href="/verified-handicapper-records/">Verified Records</a>
                        <a href="/sports-betting-record-tracker/">Pick Trackers</a>
                        <a href="/pick-history/">Bet History</a>
                    </div>
                </div>
                <div class="tmr-global-footer__section">
                    <h3 class="tmr-global-footer__heading">Community</h3>
                    <div class="tmr-global-footer__links">
                        <a href="/sports-talk/">Sports Talk</a>
                        <a href="/forum/">Forum</a>
                        <a href="/feed/">TMR Activity</a>
                        <a href="/trivia/">Trivia</a>
                        <a href="/polls/">Polls</a>
                        <a href="/hangout/">Hangout</a>
                    </div>
                </div>
                <div class="tmr-global-footer__section">
                    <h3 class="tmr-global-footer__heading">Support</h3>
                    <div class="tmr-global-footer__links">
                        <a href="/how-it-works/">How It Works</a>
                        <a href="/rules/">Rules</a>
                        <a href="/about/">About</a>
                        <a href="/contact/">Contact</a>
                        <a href="/report-bug/">Report a Bug</a>
                    </div>
                </div>
            </div>
            <nav class="tmr-global-footer__resources" aria-label="Resources">
                <span class="tmr-global-footer__resources-label">Resources</span>
                <a href="/sports-betting-glossary/">Betting Glossary</a>
                <a href="/sports-betting-roi-explained/">ROI Explained</a>
                <a href="/stats/clv/">CLV</a>
                <a href="/mlb-season-simulator/">Season Simulator</a>
                <a href="/model-builder/">Model Builder</a>
                <a href="/tools/">All Tools</a>
            </nav>
            <div class="tmr-global-footer__bottom">
                <nav class="tmr-global-footer__legal" aria-label="Legal">
                    <span>&copy; 2026 TrustMyRecord</span>
                    <a href="/terms/">Terms</a>
                    <a href="/privacy/">Privacy</a>
                    <a href="/methodology/">Methodology</a>
                    <a href="/editorial-standards/">Editorial Standards</a>
                    <a href="/responsible-gambling/">Responsible Gambling</a>
                </nav>
                <p class="tmr-global-footer__disclaimer">TrustMyRecord is not a gambling platform. No real money is wagered on this site.</p>
            </div>
        `;
        document.body.appendChild(footer);
        footer.querySelectorAll(".tmr-global-footer__heading").forEach((heading) => {
            heading.addEventListener("click", () => {
                if (window.innerWidth > 860) return;
                heading.parentElement.classList.toggle("is-open");
            });
        });
    }
})();

// ============================================================
// Sticky team badge (favorite_team) â€” sitewide helper
// ------------------------------------------------------------
// Any page can call window.TMR.attachUserBadges(rootSelector) and every
// element under root with [data-tmr-username] will get a small team badge
// appended right after the username. Cached per session, fail-open if the
// API call fails (no badge shown â€” never a fallback fake team).
// ============================================================
(function() {
    if (window.TMR && window.TMR.attachUserBadges) return;
    window.TMR = window.TMR || {};

    var cache = {};       // username -> { team: 'Yankees', sport: 'MLB' } or null
    var inflight = {};    // username -> Promise

    function apiBase() {
        try { if (window.api && window.api.baseUrl) return window.api.baseUrl; } catch (e) {}
        return 'https://api.trustmyrecord.com/api';
    }

    function fetchOne(username) {
        if (cache[username] !== undefined) return Promise.resolve(cache[username]);
        if (inflight[username]) return inflight[username];
        inflight[username] = fetch(apiBase() + '/users/' + encodeURIComponent(username) + '?lookup=1', { headers: { Accept: 'application/json' } })
            .then(function(r) { return r.ok ? r.json() : null; })
            .then(function(data) {
                if (!data) { cache[username] = null; return null; }
                // MEMBER_UI_FIXES_20261130: GET /api/users/:username answers { user: { favorite_teams, ... } }
                // (backend routes/users.js). Reading the top level found nothing, so no badge ever rendered.
                var u = (data.user && typeof data.user === 'object') ? data.user : data;
                var teams  = Array.isArray(u.favorite_teams)  ? u.favorite_teams  : [];
                var sports = Array.isArray(u.favorite_sports) ? u.favorite_sports : (u.favorite_sport ? [u.favorite_sport] : []);
                if (!teams.length) { cache[username] = null; return null; }
                var entry = { team: String(teams[0]), sport: sports[0] || '' };
                cache[username] = entry;
                return entry;
            })
            .catch(function() { cache[username] = null; return null; })
            .finally(function() { delete inflight[username]; });
        return inflight[username];
    }

    function badgeHtml(entry) {
        if (!entry || !entry.team) return '';
        var sport = entry.sport ? ('<i class="fas fa-circle"></i>' + esc(entry.sport) + ' &middot; ') : '';
        return '<span class="tmr-team-badge" title="' + esc(entry.sport ? entry.sport + ' fan' : 'Favorite team') + '">' + sport + esc(entry.team) + '</span>';
    }

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    var BADGE_SEL = '[data-tmr-username]:not([data-tmr-badge-attached])';
    window.TMR.attachUserBadges = function(rootSelector) {
        var root = rootSelector ? document.querySelector(rootSelector) : document;
        if (!root) return;
        badgeNodes(root.querySelectorAll(BADGE_SEL));
    };

    function badgeNodes(nodes) {
        Array.prototype.forEach.call(nodes, function(node) {
            var username = node.getAttribute('data-tmr-username');
            if (!username) return;
            node.setAttribute('data-tmr-badge-attached', '1');
            fetchOne(username).then(function(entry) {
                if (!entry) return;
                node.insertAdjacentHTML('beforeend', ' ' + badgeHtml(entry));
            });
        });
    }

    // POLL_OBSERVER_COST_20261130 (E-02): badge only what was added. A
    // whole-page query after every burst of DOM changes scanned the full
    // document on live pages; anything present at load was badged by autoRun.
    function badgeWithin(el) {
        if (!el.isConnected) return;
        if (el.matches && el.matches(BADGE_SEL)) badgeNodes([el]);
        if (el.firstElementChild) badgeNodes(el.querySelectorAll(BADGE_SEL));
    }

    // Inject the .tmr-team-badge styles once globally so any page can use them.
    if (!document.getElementById('tmrTeamBadgeStyles')) {
        var style = document.createElement('style');
        style.id = 'tmrTeamBadgeStyles';
        style.textContent = '.tmr-team-badge{display:inline-flex;align-items:center;gap:5px;padding:2px 8px;margin-left:6px;border-radius:5px;background:rgba(0,255,255,0.08);border:1px solid rgba(0,255,255,0.22);color:#67e8f9;font:700 10px/1.4 "Inter",sans-serif;letter-spacing:.04em;text-transform:uppercase;vertical-align:1px;white-space:nowrap;}'
            + '.tmr-team-badge i{font-size:8px;opacity:.7;}';
        document.head.appendChild(style);
    }

    // Auto-run on initial load + after late inserts (forum/polls/trivia hydrate async).
    function autoRun() { try { window.TMR.attachUserBadges(); } catch (e) {} }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoRun);
    else autoRun();
    // Re-scan when feed/polls/forum lists hydrate. Throttled.
    var pending = false;
    var added = [];
    var observer = new MutationObserver(function(records) {
        for (var i = 0; i < records.length; i++) {
            var list = records[i].addedNodes;
            for (var j = 0; list && j < list.length; j++) {
                if (list[j].nodeType === 1) added.push(list[j]);
            }
        }
        if (pending || !added.length) return;
        pending = true;
        setTimeout(function() {
            pending = false;
            var batch = added;
            added = [];
            try { batch.forEach(badgeWithin); } catch (e) {}
        }, 250);
    });
    if (document.body) observer.observe(document.body, { childList: true, subtree: true });
})();

// ============================================================
// Shared Eastern-Time timestamp helpers â€” sitewide single source
// ------------------------------------------------------------
// One formatter so pick tables stop drifting between browser-local
// time and ET. All API timestamps are UTC ISO (e.g. 2026-05-24T01:34:53.293Z);
// these always render in America/New_York regardless of the viewer's
// browser timezone, then suffix " ET".
//   TMR.formatET(value, opts)      -> "May 24, 2026, 9:34 PM ET" | '' if unparseable
//   TMR.formatDateET(value)        -> "May 24" (no time, no ET suffix; for short cells)
//   TMR.formatGameTimeET(pick)     -> scheduled game start in ET (commence_time only)
//   TMR.formatSubmittedET(pick)    -> actual submission instant in ET; never game/lock-as-game.
// ============================================================
(function() {
    window.TMR = window.TMR || {};
    if (window.TMR.formatET) return;

    var ET_TZ = 'America/New_York';

    function parse(value) {
        if (value == null || value === '') return null;
        var d = new Date(value);
        return isNaN(d.getTime()) ? null : d;
    }

    // Always force the ET timezone so the viewer's browser tz can never
    // corrupt the rendered value. Handles AM/PM + date rollover natively
    // via Intl/toLocaleString. Returns '' (not a fabricated date) on bad input.
    function formatET(value, opts) {
        var d = parse(value);
        if (!d) return '';
        var base = opts || { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' };
        var out = {};
        for (var k in base) { if (Object.prototype.hasOwnProperty.call(base, k)) out[k] = base[k]; }
        out.timeZone = ET_TZ;
        var showTime = ('hour' in out) || ('minute' in out) || ('second' in out);
        return d.toLocaleString('en-US', out) + (showTime ? ' ET' : '');
    }

    function formatDateET(value) {
        var d = parse(value);
        if (!d) return '';
        return d.toLocaleDateString('en-US', { timeZone: ET_TZ, month: 'short', day: 'numeric' });
    }

    // Scheduled game start. Only ever reads commence/game-start fields â€”
    // never created_at / locked_at (those are submission, not game time).
    function formatGameTimeET(pick) {
        if (!pick) return '';
        var v = pick.commence_time || pick.game_time || pick.start_time
            || (pick.game && (pick.game.commence_time || pick.game.start_time));
        return formatET(v);
    }

    // Actual submission instant. Walks true submission fields first; locked_at
    // is the last resort (it equals created_at at insert in this schema, but
    // semantically it is the lock, not the user submit). Skips missing or
    // future values; never falls back to game time.
    function formatSubmittedET(pick) {
        if (!pick) return '';
        var nowMs = Date.now();
        var candidates = [
            pick.submitted_at,
            pick.created_at,
            pick.pick_created_at,
            pick.locked_at,
            pick.timestamp
        ];
        for (var i = 0; i < candidates.length; i++) {
            var d = parse(candidates[i]);
            if (d) {
                var t = d.getTime();
                if (t > 0 && t <= nowMs) return formatET(candidates[i]);
            }
        }
        return '';
    }

    window.TMR.formatET = formatET;
    window.TMR.formatDateET = formatDateET;
    window.TMR.formatGameTimeET = formatGameTimeET;
    window.TMR.formatSubmittedET = formatSubmittedET;
})();

/* FEATURED MATCHUPS DIRECT (2026-09-15): Featured Matchups menu links open
   today's article directly. See static/js/tmr-featured.js. */
(function () {
    if (window.TMRFeatured || document.querySelector('script[src^="/static/js/tmr-featured"]')) return;
    var s = document.createElement('script');
    s.src = '/static/js/tmr-featured.js?v=89407293e640';
    s.defer = true;
    (document.head || document.documentElement).appendChild(s);
})();

/* BetLegend discovery is scoped to research entry points. */
(function () {
    if (!new RegExp('^/betlegend-pro(?:/app)?/?$').test(location.pathname.replace(/index\.html$/, ''))) return;
    if (document.querySelector('script[src^="/static/js/blp-discovery.js?v=7a2108d993d3"]')) return;
    var script = document.createElement('script');
    script.dataset.analyticsSrc = '/static/js/tmr-analytics.js?v=f99d44b4f6ae';
    script.src = '/static/js/blp-discovery.js?v=7a2108d993d3';
    document.head.appendChild(script);
})();
