/**
 * TrustMyRecord Backend API Client
 * Connects frontend to Node.js/Express backend
 *
 * SINGLE-DEFINITION GUARD (2026-08-06)
 * ------------------------------------
 * This file used to declare `class TrustMyRecordAPI` and `const api` at true top
 * level. Both are lexical bindings on the global scope, so ANY second execution
 * in the same JS realm threw
 *     Uncaught SyntaxError: Identifier 'TrustMyRecordAPI' has already been declared
 * and that error aborts the WHOLE file -- every method below silently stops
 * existing for that load.
 *
 * A realm survives document.open()/document.write(), which is how the public
 * profile pages mount the real /profile/ app at a /u/<username>/ URL
 * (tmr-profile-hydrate.js). A pre-swap callback that injected this file into the
 * post-swap document therefore ran it twice in one realm and produced exactly
 * that error, visible to signed-in visitors on /u/<username>/.
 *
 * The class is now defined inside an IIFE and published on the global object, and
 * a re-execution returns the EXISTING singleton rather than redeclaring. This is a
 * real single-definition guard, not a try/catch wrapped around the symptom: `api`
 * keeps its identity, its tokens and its in-flight state across a document swap.
 */
(function () {
    var g = typeof globalThis !== 'undefined' ? globalThis
          : typeof window !== 'undefined' ? window
          : typeof self !== 'undefined' ? self : this;

    // Already defined in this realm -> reuse it. Never redeclare.
    if (g && g.TrustMyRecordAPI) {
        if (typeof module !== 'undefined' && module.exports) {
            module.exports = { TrustMyRecordAPI: g.TrustMyRecordAPI, api: g.api };
        }
        return;
    }

class TrustMyRecordAPI {
    constructor() {
        this.baseUrl = CONFIG?.api?.baseUrl || 'https://api.trustmyrecord.com/api';
        this.token = null;
        this.refreshToken = null;
        this.backendAvailable = null; // null = not checked, true/false
        this.loadTokens();
        // Store the detection promise so callers can await it
        this.ready = this.detectBackend();
    }

    getCandidateBaseUrls(preferredUrl) {
        const urls = [];
        const pushUrl = (value) => {
            if (value && !urls.includes(value)) urls.push(value);
        };

        pushUrl(preferredUrl);
        pushUrl(this.baseUrl);
        pushUrl(CONFIG?.api?.baseUrl);

        const fallbackUrls = CONFIG?.api?.fallbackUrls || [];
        fallbackUrls.forEach(pushUrl);

        return urls;
    }

    // Auto-detect which backend URL is reachable
    // Render free tier cold-starts can take 30-60s, so we retry
    async detectBackend() {
        const urls = [this.baseUrl, ...(CONFIG?.api?.fallbackUrls || [])];
        const maxAttempts = 3;
        const attemptTimeout = 15000; // 15s per attempt (covers cold-start)

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            for (const url of urls) {
                try {
                    const headers = {};
                    if (url.includes('loca.lt')) {
                        headers['bypass-tunnel-reminder'] = 'true';
                    }
                    const res = await fetch(url + '/health', {
                        signal: AbortSignal.timeout(attemptTimeout),
                        headers
                    });
                    if (res.ok) {
                        const data = await res.json().catch(() => null);
                        if (data && data.status === 'ok') {
                            this.baseUrl = url;
                            this.backendAvailable = true;
                            this.isLocaltunnel = url.includes('loca.lt');
                            console.log('[TMR API] Backend detected at:', url, `(attempt ${attempt})`);
                            return;
                        }
                    }
                } catch (e) { /* try next */ }
            }
            if (attempt < maxAttempts) {
                console.log(`[TMR API] Backend not ready, retrying (${attempt}/${maxAttempts})...`);
                await new Promise(r => setTimeout(r, 2000));
            }
        }
        this.backendAvailable = false;
        console.warn('[TMR API] No backend available after retries.');
    }

    // Token Management
    loadTokens() {
        this.token = localStorage.getItem('trustmyrecord_token') ||
            localStorage.getItem('accessToken') ||
            localStorage.getItem('access_token') ||
            localStorage.getItem('token') ||
            localStorage.getItem('tmr_token') ||
            null;
        this.refreshToken = localStorage.getItem('trustmyrecord_refresh_token') ||
            localStorage.getItem('refreshToken') ||
            localStorage.getItem('accessRefreshToken') ||
            localStorage.getItem('tmr_refresh_token') ||
            localStorage.getItem('refresh_token') ||
            null;
    }

    // True when the access token is missing, malformed, or past (near) its
    // exp claim. Used to PROACTIVELY refresh on page load instead of waiting
    // for a 401 - closes the window where a stale 15-min token rides along on
    // a bootstrap call and an auth gate briefly sees the user as logged out.
    // A missing token with a live refresh token also counts as "expired" so
    // the caller refreshes. 30s skew avoids edge races near expiry.
    isAccessTokenExpired() {
        const token = this.token;
        if (!token) return true;
        try {
            const part = token.split('.')[1];
            if (!part) return true;
            const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
            if (!json || typeof json.exp !== 'number') return false; // no exp -> treat as non-expiring
            return (json.exp * 1000) <= (Date.now() + 30000);
        } catch (error) {
            return false; // unparseable -> let the 401 path decide, don't force logout
        }
    }

    saveTokens(token, refreshToken) {
        this.token = token;
        this.refreshToken = refreshToken || null;
        if (token) {
            localStorage.setItem('trustmyrecord_token', token);
            localStorage.setItem('accessToken', token);
            localStorage.setItem('access_token', token);
            localStorage.setItem('token', token);
            localStorage.setItem('tmr_token', token);
        } else {
            localStorage.removeItem('trustmyrecord_token');
            localStorage.removeItem('accessToken');
            localStorage.removeItem('access_token');
            localStorage.removeItem('token');
            localStorage.removeItem('tmr_token');
        }
        if (refreshToken) {
            localStorage.setItem('trustmyrecord_refresh_token', refreshToken);
            localStorage.setItem('refreshToken', refreshToken);
            localStorage.setItem('refresh_token', refreshToken);
            localStorage.setItem('tmr_refresh_token', refreshToken);
        } else {
            localStorage.removeItem('trustmyrecord_refresh_token');
            localStorage.removeItem('refreshToken');
            localStorage.removeItem('refresh_token');
            localStorage.removeItem('tmr_refresh_token');
        }
    }

    clearFrontendSession() {
        this._cachedUser = null;

        try {
            if (typeof window !== 'undefined' && window.auth && typeof window.auth.clearSession === 'function') {
                window.auth.clearSession();
            }
        } catch (error) {
            console.warn('[TMR API] Failed to clear auth session via auth system:', error);
        }

        [
            'trustmyrecord_session',
            'tmr_current_user',
            'currentUser',
            'trustmyrecord_remember',
            'tmr_is_logged_in'
        ].forEach((key) => {
            try {
                localStorage.removeItem(key);
            } catch (error) {}
        });

        try {
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('tmr-auth-changed', {
                    detail: { loggedIn: false, user: null }
                }));
            }
        } catch (error) {}
    }

    clearTokens() {
        this.token = null;
        this.refreshToken = null;
        this._cachedUser = null;
        localStorage.removeItem('trustmyrecord_token');
        localStorage.removeItem('trustmyrecord_refresh_token');
        localStorage.removeItem('accessToken');
        localStorage.removeItem('access_token');
        localStorage.removeItem('token');
        localStorage.removeItem('tmr_token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('tmr_refresh_token');
        this.clearFrontendSession();
    }

    getAuthHeaders() {
        const headers = {
            'Content-Type': 'application/json'
        };
        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }
        // localtunnel bypass header
        if (this.isLocaltunnel) {
            headers['bypass-tunnel-reminder'] = 'true';
        }
        return headers;
    }

    /* DUPLICATE_READ_COALESCER_20260901
       ------------------------------------------------------------------
       One public profile view was measured issuing NINETEEN API calls, three
       of them exact duplicates: /users/:name/metrics twice (profile/index.html
       has two independent metrics bootstraps -- loadAdvancedMetrics() consumes
       the head preload, bootstrapProfileAdvancedMetricsStrip() always fires its
       own), /users/:name twice, and /picks twice. Every one of those is a read
       that lands on a 12-connection pool.

       Rather than restructure both boot chains -- which would be a redesign --
       identical concurrent GETs to a read-only record endpoint now share ONE
       in-flight promise, and the answer is reusable for a couple of seconds
       after it settles so two bootstraps racing a few hundred ms apart collapse
       into one request.

       This does NOT reintroduce stale stats. The rule that GETs bypass the HTTP
       cache (below) was written for CDN/browser caching ACROSS page loads,
       which once showed a profile 91-93-4 while the ledger held 92-93-3. This
       window is 2.5s and lives entirely inside a single page's boot, so no
       visitor can ever be shown a record from a previous visit. The key carries
       the bearer token because these endpoints are viewer-dependent, so an
       owner's response can never be handed to a logged-out reader. */
    static get READ_COALESCE_PATTERN() {
        // /users/:name, /users/:name/metrics, /users/:name/stats/<x>, /picks.
        // The stats/breakdowns read was measured going out twice per profile view.
        // HEADER_READ_DEDUPE_20260915: /coins/balance and /notifications/unread-count
        // were measured going out twice per logged-in page (header + nav badges /
        // notification badge). Any write through this client clears the shared
        // reads (see request()), so a balance read after a spend is always fresh.
        // FEED_READ_DEDUPE_20261116: the feed page also asked for /messages/unread-count
        // (rail badge + nav badge) and /notifications?limit=N twice per load.
        return /^\/(users\/[^/]+(\/(metrics|stats\/[a-z-]+))?|picks|coins\/balance|notifications\/unread-count|messages\/unread-count|notifications)(\?|$)/;
    }

    /* UNIFIED_PROFILE_20261206: a tracked handicapper (th-NNNN) opens in the real TMR profile page. Its reads go to the
       /tracked adapter, which returns the same JSON shapes as /users/<member>; member-only features (gaming, arena,
       follow, social) answer 404 at once so the page hides them instead of waiting on a member that does not exist. */
    _trackedRewrite(endpoint) {
        const e = String(endpoint || '');
        let m = /^\/users\/(th-\d{1,6})(\/[^?]*)?(\?.*)?$/i.exec(e);
        if (m) return '/tracked/' + m[1].toLowerCase() + (m[2] || '') + (m[3] || '');
        m = /^\/picks\?(?:.*&)?username=(th-\d{1,6})(?:&|$)/i.exec(e);
        if (m) return '/tracked/' + m[1].toLowerCase() + '/picks?' + e.split('?')[1].replace(/(^|&)username=[^&]*/i, '').replace(/^&/, '');
        if (/^\/picks\?/.test(e) && !/[?&](?:username|user_id|userId)=/.test(e) && typeof location !== 'undefined' && /^\/profile\/?$/.test(location.pathname)) {
            const sp = new URLSearchParams(location.search);
            const t = String(sp.get('user') || sp.get('username') || '').trim().toLowerCase();
            if (/^th-\d{1,6}$/.test(t)) return '/tracked/' + t + '/picks?' + e.split('?')[1];   // never the viewer's or everyone's picks
        }
        m = /^\/(?:gaming|arena|tmr-challenges|follow|social)\/[^?]*(th-\d{1,6})/i.exec(e);
        if (m) return '/tracked/none';
        return null;
    }

    async request(endpoint, options = {}) {
        const trk = this._trackedRewrite(endpoint);
        if (trk) endpoint = trk;
        const method = (options.method || 'GET').toUpperCase();
        if (method !== 'GET' || options.body || options.__noCoalesce) {
            if (method !== 'GET' && this._readCoalesce) {
                // A write can change any shared read (balance, unread count, picks):
                // drop them before and after it so no later caller reuses an old answer.
                this._readCoalesce.clear();
                const clearAfter = () => { if (this._readCoalesce) this._readCoalesce.clear(); };
                const write = this._requestUncoalesced(endpoint, options);
                write.then(clearAfter, clearAfter);
                return write;
            }
            return this._requestUncoalesced(endpoint, options);
        }
        if (!TrustMyRecordAPI.READ_COALESCE_PATTERN.test(endpoint)) {
            return this._requestUncoalesced(endpoint, options);
        }
        if (!this._readCoalesce) this._readCoalesce = new Map();
        const key = endpoint + '|' + (this.token || 'anon');
        const hit = this._readCoalesce.get(key);
        if (hit && Date.now() < hit.until) return hit.promise;

        const promise = this._requestUncoalesced(endpoint, options);
        // A rejected read must never be cached -- the next caller has to be able
        // to retry immediately against a backend that may have just recovered.
        promise.catch(() => { this._readCoalesce.delete(key); });
        this._readCoalesce.set(key, { promise, until: Date.now() + 2500 });
        return promise;
    }

    // HTTP Request Helper
    async _requestUncoalesced(endpoint, options = {}) {
        this.loadTokens();
        const candidateUrls = this.getCandidateBaseUrls();
        let lastError = null;

        for (const baseUrl of candidateUrls) {
            const url = `${baseUrl}${endpoint}`;
            const config = {
                ...options,
                headers: {
                    ...this.getAuthHeaders(),
                    ...(options.headers || {})
                }
            };

            // NEVER serve stale stats. All GET reads bypass the HTTP cache so
            // records/units/ROI/pick-history always reflect the live ledger.
            // (Stale CDN/browser caching of API GETs was the cause of a stale
            // profile record showing 91-93-4 while the DB held 92-93-3.)
            const _method = (config.method || 'GET').toUpperCase();
            if (_method === 'GET' && config.cache === undefined) {
                config.cache = 'no-store';
                config.headers['Cache-Control'] = 'no-cache';
                config.headers['Pragma'] = 'no-cache';
            }

            if (config.body && typeof config.body === 'object') {
                config.body = JSON.stringify(config.body);
            }

            // Default request timeout. Without this, a stalled Render cold-start
            // connection (socket accepted but no response) leaves the caller's
            // await hanging forever - which is exactly what left the forum
            // sidebar stuck on "Loading forums..." indefinitely. A GET gets 65s
            // (must exceed betlegendPro.js's own 60s upstream bridge timeout -
            // betlegend-pro-api cold starts measured live up to 53s - or this
            // client aborts before that route ever gets to respond); writes/
            // uploads get 45s. Callers that pass their own options.signal keep
            // full control.
            // PERF_TIMEOUT_20260911: the flat 65s GET budget below existed only for
            // the /betlegend-pro/* routes, which proxy an upstream bridge whose own
            // timeout is 60s (cold starts measured to 53s). Every other GET inherited
            // it, so an API restart or an event-loop stall left ordinary reads hanging
            // for over a minute behind a spinner. Those now fail at 20s so the caller
            // can show a real error with a retry. The bridge routes keep 65s -- cutting
            // them short would abort a report the server is still legitimately building.
            if (!config.signal && typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
                var _isBridge = endpoint.indexOf('/betlegend-pro/') === 0;
                var _budget = (_method === 'GET') ? (_isBridge ? 65000 : 20000) : 45000;
                config.signal = AbortSignal.timeout(_budget);
            }

            try {
                // Proactively refresh when the access token is missing OR
                // expired/near-expiry, so a stale 15-min token never rides along
                // on a user-scoped call (e.g. /picks/pending) and silently 401s.
                if (this.refreshToken && this.isAccessTokenExpired()) {
                    await this.refreshAccessToken(baseUrl);
                    config.headers = {
                        ...this.getAuthHeaders(),
                        ...(options.headers || {})
                    };
                }

                const requestContext = {
                    sentAuth: !!this.token,
                    refreshAttempted: false
                };

                let response = await fetch(url, config);

                // Handle token expiration. Only mark refreshAttempted=true when
                // the refresh endpoint gave a definitive answer (success or an
                // explicit 401/403 invalidating the refresh token). A network
                // error / cold-start 5xx on /auth/refresh must NOT wipe the
                // session - the refresh token is probably still valid; the
                // backend is just temporarily unreachable.
                if (response.status === 401 && this.refreshToken) {
                    const refreshOutcome = await this.refreshAccessToken(baseUrl);
                    if (refreshOutcome === 'success') {
                        requestContext.sentAuth = true;
                        requestContext.refreshAttempted = true;
                        response = await fetch(url, {
                            ...config,
                            headers: {
                                ...config.headers,
                                Authorization: `Bearer ${this.token}`
                            }
                        });
                    } else if (refreshOutcome === 'invalid') {
                        requestContext.refreshAttempted = true;
                    }
                    // 'network' -> leave refreshAttempted=false; next call retries.
                }

                const data = await this.handleResponse(response, requestContext);
                this.baseUrl = baseUrl;
                this.backendAvailable = true;
                this.isLocaltunnel = baseUrl.includes('loca.lt');
                return data;
            } catch (error) {
                lastError = error;
                const isRetryable = !error || error.backendDown || error.name === 'TypeError';
                if (!isRetryable) {
                    throw error;
                }
            }
        }

        this.backendAvailable = false;
        console.error('API Request Error:', lastError);
        throw lastError || new Error('Backend unavailable');
    }

    async handleResponse(response, requestContext) {
        const text = await response.text();
        let data = {};
        try {
            data = JSON.parse(text);
        } catch (e) {
            // Non-JSON response (e.g., Render's plain "Not Found" when service is down)
            if (!response.ok) {
                const error = new Error(`Backend unavailable (HTTP ${response.status})`);
                error.status = response.status;
                error.backendDown = true;
                throw error;
            }
        }

        if (!response.ok) {
            let message = data.error || data.message;
            if (!message && Array.isArray(data.errors) && data.errors.length > 0) {
                const first = data.errors[0];
                message = first.msg || first.message || 'Request validation failed';
            }
            // RULE (May 24 2026): NEVER log a user out automatically. A 401/403
            // here must NOT clear the session or tokens. Only an explicit
            // Log Out (logout()) may clear auth. The error still propagates so
            // callers can react/retry, but the user's session is preserved.
            // (Supersedes the Apr 30 conditional clear.)
            const error = new Error(message || `HTTP ${response.status}`);
            error.status = response.status;
            error.code = data.code;
            error.data = data;
            error.backendDown = false;
            throw error;
        }

        return data;
    }

    // REFRESH_SINGLE_FLIGHT_20260914: every caller that finds the access token
    // expired used to start its own POST /auth/refresh, so a page that fires
    // several reads at once could renew the same session several times. Now one
    // renewal runs at a time and every concurrent caller awaits that same result
    // ('success' | 'invalid' | 'network' -- unchanged, and never a logout).
    refreshAccessToken(baseUrlOverride) {
        if (!this.refreshToken) return Promise.resolve('invalid');
        // REFRESH_REJECTED_MEMO_20261118: once the server rejects a refresh
        // token (401/403) it will reject it forever, yet every API call kept
        // re-POSTing it (5 to 8 a minute per open tab). Remember the rejected
        // token for this tab and answer 'invalid' without a request. Tokens are
        // still kept (never-auto-logout); a new login saves a new token, which
        // no longer matches the memo, so renewal works again.
        if (this._rejectedRefresh === this.refreshToken) return Promise.resolve('invalid');
        try { if (sessionStorage.getItem('tmr_refresh_rejected') === this.refreshToken.slice(-24)) { this._rejectedRefresh = this.refreshToken; return Promise.resolve('invalid'); } } catch (e) {}
        if (this._refreshInFlight) return this._refreshInFlight;
        const flight = this._refreshAccessTokenOnce(baseUrlOverride);
        this._refreshInFlight = flight;
        const clear = () => { if (this._refreshInFlight === flight) this._refreshInFlight = null; };
        flight.then(clear, clear);
        return flight;
    }

    async _refreshAccessTokenOnce(baseUrlOverride) {
        if (!this.refreshToken) return 'invalid';
        try {
            const refreshBaseUrl = baseUrlOverride || this.baseUrl;
            const response = await fetch(`${refreshBaseUrl}/auth/refresh`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refreshToken: this.refreshToken }),
                // 20s timeout covers Render free-tier cold starts without
                // leaving the page hanging forever on a dead backend.
                signal: AbortSignal.timeout(20000)
            });

            if (response.ok) {
                const data = await response.json();
                this.baseUrl = refreshBaseUrl;
                this.backendAvailable = true;
                this.saveTokens(data.accessToken || data.access_token, data.refreshToken || data.refresh_token || this.refreshToken);
                return 'success';
            }
            if (response.status === 401 || response.status === 403) {
                // Refresh token rejected. Per the never-auto-logout rule we do
                // NOT clear tokens here; return 'invalid' only to stop retrying.
                this._rejectedRefresh = this.refreshToken;
                try { sessionStorage.setItem('tmr_refresh_rejected', String(this.refreshToken).slice(-24)); } catch (e) {}
                return 'invalid';
            }
            // 5xx / 429 / 502 / cold-start: transient backend problem. Keep
            // tokens so the next request retries instead of forcing re-login.
            console.warn(`[TMR API] /auth/refresh returned ${response.status} (transient, keeping session)`);
            return 'network';
        } catch (error) {
            console.warn('[TMR API] Token refresh network error (keeping session):', error?.message || error);
            return 'network';
        }
    }

    // ==================== ADMIN TWO-FACTOR (ADMIN_2FA_20261009) ====================
    // An admin with two-factor on gets { mfaRequired, mfaToken } from /auth/login
    // instead of tokens. Ask for the code, exchange it at /auth/2fa/login, and
    // return the normal login answer so every login path keeps working unchanged.
    async completeTwoFactorLogin(first) {
        if (!first || !first.mfaRequired || !first.mfaToken) return first;
        const base = String(this.baseUrl || 'https://api.trustmyrecord.com/api').replace(/\/+$/, '');
        let note = '';
        for (;;) {
            const code = await TrustMyRecordAPI.askTwoFactorCode(note);
            if (code === null) {
                const cancelled = new Error('Sign in cancelled.');
                cancelled.code = 'MFA_CANCELLED';
                throw cancelled;
            }
            let response;
            try {
                response = await fetch(base + '/auth/2fa/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                    body: JSON.stringify({ mfaToken: first.mfaToken, code })
                });
            } catch (networkError) {
                note = 'Could not reach the server. Check your connection and try again.';
                continue;
            }
            const data = await response.json().catch(() => ({}));
            if (response.ok && data.accessToken) {
                this.saveTokens(data.accessToken, data.refreshToken);
                if (data.user && typeof data.user === 'object') this._cachedUser = data.user;
                return data;
            }
            if (data.code === 'TOTP_INVALID') { note = 'That code is not right. Try again.'; continue; }
            if (data.code === 'TOTP_REPLAY') { note = 'That code was already used. Wait for the next one.'; continue; }
            const error = new Error(data.code === 'MFA_TOKEN_INVALID'
                ? 'The sign in timed out. Enter your password again.'
                : (data.error || 'Two-factor sign in failed.'));
            error.code = data.code;
            error.status = response.status;
            throw error;
        }
    }

    // A small self contained dialog (no page CSS needed). Resolves to the code,
    // or null if the person cancels.
    static askTwoFactorCode(note) {
        return new Promise((resolve) => {
            const overlay = document.createElement('div');
            overlay.id = 'tmr-2fa-dialog';
            overlay.setAttribute('role', 'dialog');
            overlay.setAttribute('aria-modal', 'true');
            overlay.setAttribute('aria-labelledby', 'tmr-2fa-title');
            overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(2,6,12,.72);display:flex;align-items:center;justify-content:center;padding:16px;';
            overlay.innerHTML =
                '<form id="tmr-2fa-form" style="width:100%;max-width:380px;background:#0b111b;color:#f8fafc;border:1px solid rgba(148,163,184,.25);border-radius:14px;padding:22px;font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.5)">' +
                '<h2 id="tmr-2fa-title" style="margin:0 0 6px;font-size:20px;font-weight:800">Two-factor code</h2>' +
                '<p style="margin:0 0 14px;color:#9aa8ba;font-size:14px;line-height:1.5">Enter the 6 digit code from your authenticator app, or one of your recovery codes.</p>' +
                '<input id="tmr-2fa-code" name="code" autocomplete="one-time-code" inputmode="text" maxlength="11" spellcheck="false" autocapitalize="off" ' +
                'style="width:100%;box-sizing:border-box;font-size:22px;letter-spacing:.2em;text-align:center;padding:12px;border-radius:10px;border:1px solid rgba(148,163,184,.35);background:#060b12;color:#f8fafc;outline:none" />' +
                '<p id="tmr-2fa-error" role="alert" style="min-height:20px;margin:8px 0 0;color:#f87171;font-size:13px"></p>' +
                '<div style="display:flex;gap:10px;margin-top:10px">' +
                '<button type="button" id="tmr-2fa-cancel" style="flex:1;padding:11px;border-radius:10px;border:1px solid rgba(148,163,184,.35);background:transparent;color:#f8fafc;font-weight:700;cursor:pointer">Cancel</button>' +
                '<button type="submit" id="tmr-2fa-submit" style="flex:1;padding:11px;border-radius:10px;border:0;background:#2dd4bf;color:#061018;font-weight:800;cursor:pointer">Verify</button>' +
                '</div></form>';
            document.body.appendChild(overlay);
            const input = overlay.querySelector('#tmr-2fa-code');
            const err = overlay.querySelector('#tmr-2fa-error');
            err.textContent = note || '';
            const done = (value) => {
                document.removeEventListener('keydown', onKey, true);
                overlay.remove();
                resolve(value);
            };
            const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); done(null); } };
            document.addEventListener('keydown', onKey, true);
            overlay.querySelector('#tmr-2fa-cancel').addEventListener('click', () => done(null));
            overlay.querySelector('#tmr-2fa-form').addEventListener('submit', (e) => {
                e.preventDefault();
                const code = String(input.value || '').replace(/\s+/g, '');
                if (!/^(\d{6}|[0-9a-fA-F]{5}-?[0-9a-fA-F]{5})$/.test(code)) {
                    err.textContent = 'Enter the 6 digit code, or a recovery code like ab12c-3d45e.';
                    input.focus();
                    return;
                }
                done(code);
            });
            setTimeout(() => input.focus(), 0);
        });
    }

    // ==================== AUTH ROUTES ====================

    async login(usernameOrEmail, password, rememberMe = true) {
        let data = await this.request('/auth/login', {
            method: 'POST',
            body: { login: usernameOrEmail, password, rememberMe }
        });
        if (data && data.mfaRequired) data = await this.completeTwoFactorLogin(data);
        
        // Handle different response formats
        const tokens = data.tokens || data;
        const user = data.user || data;
        
        const accessToken = tokens.accessToken || tokens.access_token;
        const refreshToken = tokens.refreshToken || tokens.refresh_token;
        if (accessToken) {
            this.saveTokens(accessToken, refreshToken);
        }
        if (user && typeof user === 'object') {
            this._cachedUser = user;
        }
        
        return { user, tokens };
    }

    async register(userData) {
        const data = await this.request('/auth/signup', {
            method: 'POST',
            body: userData
        });
        // If tokens returned (no email verification required), save them
        const accessToken = data.accessToken || data.access_token;
        const refreshToken = data.refreshToken || data.refresh_token;
        if (accessToken) {
            this.saveTokens(accessToken, refreshToken);
        }
        if (data.user && typeof data.user === 'object') {
            this._cachedUser = data.user;
        }
        return data;
    }

    async logout() {
        try {
            // Send this device's refresh token so the API ends only this
            // session; with no token it deletes every session the member has.
            await this.request('/auth/logout', { method: 'POST', body: { refreshToken: this.refreshToken } });
        } finally {
            this.clearTokens();
        }
    }

    async getCurrentUser() {
        const data = await this.request('/auth/me');
        const user = data?.user || data;
        if (user && typeof user === 'object') {
            this._cachedUser = user;
        }
        return data;
    }

    async verifyEmail(token) {
        const data = await this.request(`/auth/verify-email?token=${encodeURIComponent(token)}`);
        
        // Auto-login after verification if tokens provided
        const tokenPayload = data.tokens || data;
        const accessToken = tokenPayload?.accessToken || tokenPayload?.access_token;
        const refreshToken = tokenPayload?.refreshToken || tokenPayload?.refresh_token;
        if (accessToken) {
            this.saveTokens(accessToken, refreshToken);
        }
        if (data.user && typeof data.user === 'object') {
            this._cachedUser = data.user;
        }
        
        return data;
    }

    async resendVerification(email) {
        return this.request('/auth/resend-verification', {
            method: 'POST',
            body: { email }
        });
    }

    async forgotPassword(email) {
        return this.request('/auth/forgot-password', {
            method: 'POST',
            body: { email }
        });
    }

    async resetPassword(token, newPassword) {
        return this.request('/auth/reset-password', {
            method: 'POST',
            body: { token, password: newPassword }
        });
    }

    // ==================== USER ROUTES ====================

    async getUserProfile(username) {
        return this.request(`/users/${encodeURIComponent(username)}`);
    }

    async updateProfile(updates) {
        return this.request('/users/profile', {
            method: 'PUT',
            body: updates
        });
    }

    async searchUsers(query, options = {}) {
        const { limit = 20, offset = 0 } = options;
        return this.request(`/users` + `?query=${encodeURIComponent(query)}&limit=${limit}&offset=${offset}`);
    }

    // LEADERBOARD_SPORT_FILTER_20260823: `sport` and `minPicks` are the two
    // parameters that decide WHICH rows exist and WHAT their numbers mean, so
    // they belong on the request, not in a caller's post-filter. /leaderboards/
    // used to fetch one unscoped board and try to narrow it in the browser
    // against a `sport` field this endpoint has never returned; every sport
    // selection emptied the board. `sport` was already supported here and
    // simply never sent. `minPicks` was not expressible at all, so a page whose
    // control read "5 picks" silently got the API default of 20.
    // Values are URL-encoded: a sport label can carry a space ("NBA Summer
    // League") and an unencoded one truncated the query string.
    async getLeaderboard(options = {}, legacyOptions = {}) {
        const normalizedOptions = typeof options === 'string'
            ? { ...legacyOptions, sortBy: options }
            : (options || {});
        const { sport, sortBy = 'net_units', limit = 50, minPicks } = normalizedOptions;
        let url = `/users/leaderboard?sortBy=${encodeURIComponent(sortBy)}&limit=${encodeURIComponent(limit)}`;
        if (sport) url += `&sport=${encodeURIComponent(sport)}`;
        if (minPicks != null && minPicks !== '') url += `&minPicks=${encodeURIComponent(minPicks)}`;
        return this.request(url);
    }

    // A board a NEW member can win. Same eligible set as getLeaderboard above,
    // narrowed by cohort (rookie = joined in the last 30 days) and/or period
    // (week/month/season = picks graded in that window). The all-time board is
    // untouched; this is a separate endpoint on purpose.
    async getScopedLeaderboard(options = {}) {
        const { cohort, period, sport, sortBy = 'net_units', limit = 50, minPicks } = options || {};
        let url = `/users/leaderboard/scoped?sortBy=${encodeURIComponent(sortBy)}&limit=${encodeURIComponent(limit)}`;
        if (cohort) url += `&cohort=${encodeURIComponent(cohort)}`;
        if (period) url += `&period=${encodeURIComponent(period)}`;
        if (sport) url += `&sport=${encodeURIComponent(sport)}`;
        if (minPicks != null && minPicks !== '') url += `&minPicks=${encodeURIComponent(minPicks)}`;
        return this.request(url);
    }

    // The sports the leaderboard can actually answer for, with each one's
    // ranked-capper count at `minPicks`. Feeds the Sport dropdown so it can
    // never again offer a sport with no records behind it (NCAAB, NCAAF and UFC
    // were offered for months with zero graded public picks each) nor omit one
    // that has them (Tennis, WNBA).
    async getLeaderboardSports(options = {}) {
        const { minPicks } = options || {};
        let url = '/users/leaderboard/sports';
        if (minPicks != null && minPicks !== '') url += `?minPicks=${encodeURIComponent(minPicks)}`;
        return this.request(url);
    }

    async getUserStats(userId) {
        return this.request(`/users/${userId}/stats`);
    }

    async getUserAdvancedStats(username, filters = {}) {
        const params = new URLSearchParams();
        Object.entries(filters || {}).forEach(([key, value]) => {
            if (value != null && value !== '' && value !== 'all') {
                params.append(key, value);
            }
        });
        const query = params.toString();
        return this.request(`/users/${encodeURIComponent(username)}/stats/advanced${query ? `?${query}` : ''}`);
    }

    // ==================== MODEL BUILDER ROUTES ====================
    // Private saved configuration objects only. No Model Tracker, picks,
    // public performance fields, leaderboard/profile stats, or marketplace data.

    sanitizeModelDefinitionPayload(payload = {}) {
        const forbidden = new Set([
            'roi',
            'win_rate',
            'sample_size',
            'wins',
            'losses',
            'pushes',
            'net_units',
            'result_units',
            'performance',
            'stats',
            'analytics',
            'comparison',
            'record',
            'marketplace',
            'marketplace_id',
            'leaderboard',
            'grading_stats',
            'public_profile',
            'tracker_id',
            'model_tracker_id',
            'tracked_pick_id',
            'prediction',
            'predictions',
            'backtest',
            'backtest_results'
        ]);
        const stripForbidden = (value) => {
            if (Array.isArray(value)) return value.map(stripForbidden);
            if (!value || typeof value !== 'object') return value;
            const out = {};
            Object.entries(value).forEach(([key, childValue]) => {
                if (!forbidden.has(key)) out[key] = stripForbidden(childValue);
            });
            return out;
        };
        const clean = stripForbidden(payload || {});
        clean.visibility = 'private';
        clean.source_type = 'manual_builder';
        return clean;
    }

    async listModelDefinitions(options = {}) {
        const params = new URLSearchParams();
        if (options.status) params.set('status', options.status);
        if (options.include_archived != null) params.set('include_archived', String(Boolean(options.include_archived)));
        const query = params.toString();
        return this.request(`/models${query ? `?${query}` : ''}`);
    }

    async getModelDefinition(modelId) {
        return this.request(`/models/${encodeURIComponent(modelId)}`);
    }

    async createModelDefinition(modelDefinition) {
        return this.request('/models', {
            method: 'POST',
            body: this.sanitizeModelDefinitionPayload(modelDefinition)
        });
    }

    async updateModelDefinition(modelId, updates) {
        return this.request(`/models/${encodeURIComponent(modelId)}`, {
            method: 'PATCH',
            body: this.sanitizeModelDefinitionPayload(updates)
        });
    }

    async archiveModelDefinition(modelId) {
        return this.request(`/models/${encodeURIComponent(modelId)}/archive`, {
            method: 'POST'
        });
    }

    async restoreModelDefinition(modelId) {
        return this.request(`/models/${encodeURIComponent(modelId)}/restore`, {
            method: 'POST'
        });
    }

    async deleteModelDefinition(modelId) {
        return this.request(`/models/${encodeURIComponent(modelId)}`, {
            method: 'DELETE'
        });
    }

    // ==================== MODEL BUILDER v2 (backtest + tracking) ====================
    // Backed by /api/models. Backtests query the verified graded-picks ledger;
    // forward tracking lives in isolated tables and is never mixed with history.

    async modelCatalog() {
        return this.request('/models/catalog');
    }

    async runBacktest(filters) {
        return this.request('/models/backtest', { method: 'POST', body: { filters } });
    }

    async listModels(options = {}) {
        const params = new URLSearchParams();
        if (options.include_archived != null) params.set('include_archived', String(Boolean(options.include_archived)));
        const q = params.toString();
        return this.request(`/models${q ? `?${q}` : ''}`);
    }

    async createModel(model) {
        return this.request('/models', { method: 'POST', body: model });
    }

    async updateModel(id, updates) {
        return this.request(`/models/${encodeURIComponent(id)}`, { method: 'PATCH', body: updates });
    }

    async archiveModel(id) {
        return this.request(`/models/${encodeURIComponent(id)}/archive`, { method: 'POST' });
    }

    async restoreModel(id) {
        return this.request(`/models/${encodeURIComponent(id)}/restore`, { method: 'POST' });
    }

    async deleteModel(id) {
        return this.request(`/models/${encodeURIComponent(id)}`, { method: 'DELETE' });
    }

    async trackModel(id, options = {}) {
        return this.request(`/models/${encodeURIComponent(id)}/track`, {
            method: 'POST', body: options,
        });
    }

    async untrackModel(id) {
        return this.request(`/models/${encodeURIComponent(id)}/untrack`, { method: 'POST' });
    }

    async requestPublicModel(id) {
        return this.request(`/models/${encodeURIComponent(id)}/request-public`, { method: 'POST' });
    }

    async setModelAutoScan(id, enabled) {
        return this.request(`/models/${encodeURIComponent(id)}/auto-scan`, {
            method: 'POST', body: { enabled: Boolean(enabled) },
        });
    }

    async getModelAuto(id) {
        return this.request(`/models/${encodeURIComponent(id)}/auto`);
    }

    async getModelForward(id) {
        return this.request(`/models/${encodeURIComponent(id)}/forward`);
    }

    async requestPublicModel(id) {
        return this.request(`/models/${encodeURIComponent(id)}/request-public`, { method: 'POST' });
    }

    async getPublicTrackedModels() {
        return this.request('/models/public/tracked');
    }

    // ==================== PICKS ROUTES ====================

    async getPicks(options = {}) {
        const { userId, sport, status, page, limit = 20, offset } = options;
        // Backend uses offset, not page. Support both for compatibility.
        const effectiveOffset = offset != null ? offset : (page ? (page - 1) * limit : 0);
        let url = `/picks` + `?limit=${limit}&offset=${effectiveOffset}`;
        if (userId) url += `&userId=${userId}`;
        if (sport) url += `&sport=${sport}`;
        if (status) url += `&status=${status}`;
        const data = await this.request(url);
        const picks = Array.isArray(data?.picks) ? data.picks : [];

        // Preserve array-style callers from older pages while keeping metadata access.
        picks.picks = picks;
        if (data && typeof data === 'object') {
            Object.keys(data).forEach((key) => {
                if (key !== 'picks') {
                    picks[key] = data[key];
                }
            });
        }

        return picks;
    }

    async getPendingPicks(options = {}) {
        const { limit = 100, offset = 0 } = options || {};
        return this.request(`/picks/pending?limit=${limit}&offset=${offset}`);
    }

    // ---- Report Ungraded Wager (GRADING_REPORTS_20260830) -------------------
    // The pending-picks rows already carry can_report_ungraded /
    // report_eligible_at / already_reported, so the ticket can render the button
    // without calling this. It exists for a direct /report-ungraded/?pick=N link.
    async getUngradedWagerEligibility(pickId) {
        return this.request(`/grading-reports/eligibility/${encodeURIComponent(pickId)}`);
    }

    async reportUngradedWager(pickId, comment) {
        return this.request('/grading-reports', {
            method: 'POST',
            body: JSON.stringify({ pick_id: pickId, comment: comment || null }),
        });
    }

    async getMyUngradedWagerReports(limit = 50) {
        return this.request(`/grading-reports/mine?limit=${limit}`);
    }

    async createPick(pickData) {
        return this.request('/picks', {
            method: 'POST',
            body: pickData
        });
    }

    // DUPLICATE_PICK_GUARD_20260911: the only sanctioned way to put more units
    // behind a wager the member already holds. It updates the existing pick, so
    // the record still carries exactly one pick and one eventual W or L.
    async addUnitsToPick(pickId, units, stakeMode) {
        return this.request(`/picks/${pickId}/add-units`, {
            method: 'POST',
            body: { units: units, stake_mode: stakeMode || undefined }
        });
    }

    async getPick(pickId) {
        return this.request(`/picks/${pickId}`);
    }

    async updatePick(pickId, updates) {
        return this.request(`/picks/${pickId}`, {
            method: 'PUT',
            body: updates
        });
    }

    async deletePick(pickId) {
        return this.request(`/picks/${pickId}`, {
            method: 'DELETE'
        });
    }

    // ==================== GAMES ROUTES ====================

    async getGames(options = {}) {
        const { sport, date, status } = options;
        let url = '/games?';
        const params = [];
        if (sport) params.push(`sport=${sport}`);
        if (date) params.push(`date=${date}`);
        if (status) params.push(`status=${status}`);
        return this.request(url + params.join('&'));
    }

    async getMarketBoard(sportKey) {
        return this.request(`/games/board/${encodeURIComponent(sportKey)}`);
    }

    async getGame(gameId) {
        return this.request(`/games/${gameId}`);
    }

    // ==================== CHALLENGES ROUTES ====================

    async getChallenges(options = {}) {
        const { status, type, page = 1, limit = 20 } = options;
        let url = `/challenges?page=${page}&limit=${limit}`;
        if (status) url += `&status=${status}`;
        if (type) url += `&type=${type}`;
        return this.request(url);
    }

    async createChallenge(challengeData) {
        return this.request('/challenges', {
            method: 'POST',
            body: challengeData
        });
    }

    async respondToChallenge(challengeId, action) {
        return this.request(`/challenges/${challengeId}/respond`, {
            method: 'PUT',
            body: { action }
        });
    }

    async getOpenChallenges(options = {}) {
        const { status, sport, page = 1, limit = 30 } = options;
        let url = `/challenges/open?page=${page}&limit=${limit}`;
        if (status) url += `&status=${encodeURIComponent(status)}`;
        if (sport) url += `&sport=${encodeURIComponent(sport)}`;
        return this.request(url);
    }

    async createOpenChallenge(challengeData) {
        return this.request('/challenges/open', {
            method: 'POST',
            body: challengeData
        });
    }

    async getOpenChallenge(challengeId) {
        return this.request(`/challenges/open/${encodeURIComponent(challengeId)}`);
    }

    async acceptOpenChallenge(challengeId) {
        return this.request(`/challenges/open/${encodeURIComponent(challengeId)}/accept`, {
            method: 'POST',
            body: { action: 'accept' }
        });
    }

    async getContests(options = {}) {
        const { status, page = 1, limit = 20 } = options;
        let url = `/challenges/contests?page=${page}&limit=${limit}`;
        if (status) url += `&status=${status}`;
        return this.request(url);
    }

    async joinContest(contestId) {
        return this.request(`/challenges/contests/${contestId}/join`, {
            method: 'POST'
        });
    }

    // ==================== SOCIAL ROUTES ====================

    async followUser(userId) {
        return this.request(`/social/follow/${userId}`, {
            method: 'POST'
        });
    }

    async unfollowUser(userId) {
        return this.request(`/social/follow/${userId}`, {
            method: 'DELETE'
        });
    }

    async getFollowers(userId, options = {}) {
        const { limit = 50, offset = 0 } = options;
        return this.request(`/social/followers/${userId}?limit=${limit}&offset=${offset}`);
    }

    async getFollowing(userId, options = {}) {
        const { limit = 50, offset = 0 } = options;
        return this.request(`/social/following/${userId}?limit=${limit}&offset=${offset}`);
    }

    // ---- Follow notification preferences / management ----
    async getFollowPreferences(userId) {
        return this.request(`/social/follow/${userId}/preferences`);
    }
    async updateFollowPreferences(userId, prefs) {
        return this.request(`/social/follow/${userId}/preferences`, { method: 'PUT', body: prefs });
    }
    async getFollowingManage(options = {}) {
        const { q = '', sort = 'recent' } = options;
        return this.request(`/social/manage/following?q=${encodeURIComponent(q)}&sort=${encodeURIComponent(sort)}`);
    }
    async pauseAllFollows(paused) {
        return this.request(`/social/follow/pause-all`, { method: 'PUT', body: { paused: !!paused } });
    }
    async getFollowPrivacy() {
        return this.request(`/social/privacy`);
    }
    async updateFollowPrivacy(privacy) {
        return this.request(`/social/privacy`, { method: 'PUT', body: privacy });
    }
    async blockUser(userId) {
        return this.request(`/social/block/${userId}`, { method: 'POST' });
    }
    async unblockUser(userId) {
        return this.request(`/social/block/${userId}`, { method: 'DELETE' });
    }
    async getBlockedUsers() {
        return this.request(`/social/manage/blocked`);
    }

    // ==================== MESSAGING ROUTES ====================
    // Note: These may need to be added to backend if not present

    async getConversations() {
        return this.request('/messages/conversations');
    }

    async getMessages(userId, options = {}) {
        const { limit = 50, offset = 0 } = options;
        return this.request(`/messages/${userId}?limit=${limit}&offset=${offset}`);
    }

    async sendMessage(userId, content) {
        return this.request('/messages', {
            method: 'POST',
            body: { recipientId: userId, content }
        });
    }

    async markAsRead(userId) {
        return this.request(`/messages/${userId}/read`, {
            method: 'PUT'
        });
    }

    async deleteMessage(messageId) {
        return this.request(`/messages/message/${messageId}`, {
            method: 'DELETE'
        });
    }

    async deleteConversation(otherUserId) {
        return this.request(`/messages/conversation/${otherUserId}`, {
            method: 'DELETE'
        });
    }

    // payload: { scope: 'conversations' | 'sent' | 'folder', userIds?: [] }
    async deleteAllMessages(payload) {
        return this.request('/messages/delete-all', {
            method: 'POST',
            body: payload
        });
    }

    async editMessage(messageId, content) {
        return this.request(`/messages/message/${messageId}`, {
            method: 'PATCH',
            body: { content }
        });
    }

    async reactToMessage(messageId, reaction) {
        return this.request(`/messages/message/${messageId}/reactions`, {
            method: 'POST',
            body: { reaction }
        });
    }

    // ==================== NOTIFICATIONS ROUTES ====================

    async getNotifications(options = {}) {
        const { unreadOnly = false, limit = 20 } = options;
        let url = `/notifications?limit=${limit}`;
        if (unreadOnly) url += '&unreadOnly=true';
        return this.request(url);
    }

    async markNotificationRead(notificationId) {
        return this.request(`/notifications/${notificationId}/read`, {
            method: 'PUT'
        });
    }

    async markAllNotificationsRead() {
        return this.request('/notifications/read-all', {
            method: 'PUT'
        });
    }

    // Removes every notification row for the logged-in user. Alerts only:
    // messages, forum posts, picks and account data are not touched.
    async clearAllNotifications() {
        return this.request('/notifications/all', {
            method: 'DELETE'
        });
    }

    async getNotificationPreferences() {
        return this.request('/notifications/preferences');
    }

    async updateNotificationPreferences(prefs) {
        return this.request('/notifications/preferences', {
            method: 'PUT',
            body: JSON.stringify(prefs || {})
        });
    }

    // ==================== PREMIUM ROUTES ====================

    async getSubscriptionTiers() {
        return this.request('/premium/tiers');
    }

    async getSubscriptionStatus() {
        return this.request('/premium/status');
    }

    async upgradeSubscription(tier, billingPeriod = 'monthly') {
        return this.request('/premium/upgrade', {
            method: 'POST',
            body: { tier, billing_period: billingPeriod }
        });
    }

    async checkFeatureAccess(feature) {
        return this.request(`/premium/check/${encodeURIComponent(feature)}`);
    }

    async getPremiumAnalytics() {
        return this.request('/premium/analytics');
    }

    // ==================== FORUM ROUTES ====================

    async getForumCategories() {
        return this.request('/forum/categories');
    }

    async getForumThreads(options = {}) {
        const { categoryId, page = 1, limit = 20 } = options;
        let url = `/forum/threads?page=${page}&limit=${limit}`;
        if (categoryId) url += `&category=${categoryId}`;
        return this.request(url);
    }

    async getForumThread(threadId) {
        return this.request(`/forum/threads/${threadId}`);
    }

    async createForumThread(categoryId, title, content) {
        return this.request('/forum/threads', {
            method: 'POST',
            body: { category_id: categoryId, title, content }
        });
    }

    async getThreadPosts(threadId, options = {}) {
        const { page = 1, limit = 20 } = options;
        return this.request(`/forum/threads/${threadId}/posts?page=${page}&limit=${limit}`);
    }

    async replyToThread(threadId, content, parentPostId = null) {
        const body = { content };
        if (parentPostId) body.parent_post_id = parentPostId;
        return this.request(`/forum/threads/${threadId}/posts`, {
            method: 'POST',
            body
        });
    }

    async likeForumPost(postId) {
        return this.request(`/forum/posts/${postId}/like`, {
            method: 'POST'
        });
    }

    async searchForum(query, options = {}) {
        const { limit = 20 } = options;
        return this.request(`/forum/search?q=${encodeURIComponent(query)}&limit=${limit}`);
    }

    // ==================== UTILITY ====================

    isLoggedIn() {
        return !!(this.token || this.refreshToken);
    }

    /**
     * Get current username from any auth source
     */
    getLoggedInUsername() {
        // From JWT user (if backend available)
        if (this._cachedUser) return this._cachedUser.username;
        // From localStorage auth session
        try {
            const session = localStorage.getItem('trustmyrecord_session');
            if (session) {
                const parsed = JSON.parse(session);
                const user = parsed.user || parsed;
                return user.username || null;
            }
        } catch(e) {}
        return null;
    }

    async checkAuth() {
        if (!this.token) return false;
        try {
            await this.getCurrentUser();
            return true;
        } catch (error) {
            return false;
        }
    }
    // ============================================================
    // Gaming Arena API Methods
    // ============================================================

    async getGamingTitles() {
        try {
            return await this.request('/gaming/titles');
        } catch (error) {
            return { games: [] };
        }
    }

    async getGamerProfile(username) {
        try {
            const data = await this.request(`/gaming/profile/${username}`);
            if (data && data.gamer_profile && !data.profile) {
                data.profile = data.gamer_profile;
            }
            return data;
        } catch (error) {
            return {
                user: null,
                profile: null,
                gamer_profile: null,
                favorite_teams: [],
                gaming_stats: [],
                badges: [],
                recent_matches: []
            };
        }
    }

    async updateGamerProfile(data) {
        return this.request('/gaming/profile', { method: 'PUT', body: data });
    }

    async getFavoriteTeams(username) {
        try {
            return await this.request(`/gaming/teams/${username}`);
        } catch (error) {
            return { favorite_teams: [] };
        }
    }

    async updateFavoriteTeams(teams) {
        return this.request('/gaming/teams', { method: 'PUT', body: { teams } });
    }

    async getGamingChallenges(options = {}) {
        const params = new URLSearchParams();
        if (options.status) params.set('status', options.status);
        if (options.game) params.set('game', options.game);
        if (options.user) params.set('user', options.user);
        params.set('page', options.page || 1);
        params.set('limit', options.limit || 20);
        try {
            return await this.request(`/gaming/challenges?${params}`);
        } catch (error) {
            return { challenges: [], total: 0, page: Number(options.page || 1), limit: Number(options.limit || 20) };
        }
    }

    async createGamingChallenge(data) {
        return this.request('/gaming/challenges', { method: 'POST', body: data });
    }

    async respondGamingChallenge(id, action) {
        return this.request(`/gaming/challenges/${id}/respond`, { method: 'PUT', body: { action } });
    }

    async getGamingChallenge(id) {
        try {
            return await this.request(`/gaming/challenges/${id}`);
        } catch (error) {
            return { challenge: null, matches: [] };
        }
    }

    async cancelGamingChallenge(id) {
        return this.request(`/gaming/challenges/${id}`, { method: 'DELETE' });
    }

    async logGamingMatch(data) {
        return this.request('/gaming/matches', { method: 'POST', body: data });
    }

    async getGamingMatches(options = {}) {
        const params = new URLSearchParams();
        if (options.game) params.set('game', options.game);
        if (options.user) params.set('user', options.user);
        params.set('page', options.page || 1);
        params.set('limit', options.limit || 20);
        try {
            return await this.request(`/gaming/matches?${params}`);
        } catch (error) {
            return { matches: [], page: Number(options.page || 1), limit: Number(options.limit || 20) };
        }
    }

    async getGamingMatch(id) {
        try {
            return await this.request(`/gaming/matches/${id}`);
        } catch (error) {
            return { match: null, box_score: null };
        }
    }

    async confirmGamingMatch(id) {
        return this.request(`/gaming/matches/${id}/confirm`, { method: 'PUT' });
    }

    async disputeGamingMatch(id, reason) {
        return this.request(`/gaming/matches/${id}/dispute`, { method: 'PUT', body: { reason } });
    }

    async getGamingLeaderboard(options = {}) {
        const params = new URLSearchParams();
        if (options.game) params.set('game', options.game);
        params.set('sort', options.sort || 'wins');
        params.set('limit', options.limit || 25);
        try {
            return await this.request(`/gaming/leaderboard?${params}`);
        } catch (error) {
            return { leaderboard: [] };
        }
    }

    async getGamingH2H(user1, user2) {
        try {
            return await this.request(`/gaming/h2h/${user1}/${user2}`);
        } catch (error) {
            return { user1: null, user2: null, h2h_records: [], recent_matches: [] };
        }
    }

    async getGamingStats(username) {
        try {
            return await this.request(`/gaming/stats/${username}`);
        } catch (error) {
            return { user: null, stats_by_game: [], totals: {}, top_rivals: [] };
        }
    }

    async getGamingActivity(options = {}) {
        const params = new URLSearchParams();
        params.set('page', options.page || 1);
        params.set('limit', options.limit || 30);
        try {
            return await this.request(`/gaming/activity?${params}`);
        } catch (error) {
            return { activity: [] };
        }
    }

    // ==================== TMR WALLET / ECONOMY ROUTES ====================
    // TMR is an internal, non-monetary balance. Nothing below buys TMR with
    // money, converts TMR to money, or moves it on a blockchain.
    //
    // Transfers, challenges and marketplace purchases are each gated on a
    // backend feature flag that defaults OFF and cannot be enabled without a
    // recorded legal sign-off, so these calls answer 403 until that happens.
    // The UI asks getWalletConfig() what is live rather than assuming --
    // never hard-code a limit or a fee here, they are admin-configurable.
    //
    // These deliberately do NOT swallow errors the way the older getCoin*
    // helpers below do: a failed transfer must surface, not read as an empty
    // result. Callers handle the rejection.

    async getWalletSummary() { return this.request('/wallet/summary'); }

    async getWalletConfig() { return this.request('/wallet/config'); }

    async getWalletTransactions(options = {}) {
        const params = new URLSearchParams();
        params.set('limit', options.limit || 25);
        if (options.before != null) params.set('before', options.before);
        if (options.direction) params.set('direction', options.direction);
        return this.request(`/wallet/transactions?${params}`);
    }

    async getWalletTransfers(options = {}) {
        const params = new URLSearchParams();
        params.set('limit', options.limit || 25);
        return this.request(`/wallet/transfers?${params}`);
    }

    async previewWalletTransfer(toUsername, amount) {
        const params = new URLSearchParams({ toUsername, amount: String(amount) });
        return this.request(`/wallet/transfer/preview?${params}`);
    }

    async sendWalletTransfer(body) {
        return this.request('/wallet/transfer', { method: 'POST', body: JSON.stringify(body) });
    }

    async sendWalletTip(body) {
        return this.request('/wallet/tip', { method: 'POST', body: JSON.stringify(body) });
    }

    async getWalletChallenges(scope = 'mine') {
        return this.request(`/wallet/challenges?scope=${encodeURIComponent(scope)}`);
    }

    async createWalletChallenge(body) {
        return this.request('/wallet/challenges', { method: 'POST', body: JSON.stringify(body) });
    }

    async respondToWalletChallenge(id, action, body = {}) {
        return this.request(`/wallet/challenges/${id}/${action}`, {
            method: 'POST', body: JSON.stringify(body)
        });
    }

    async getTmrSupply() { return this.request('/wallet/supply'); }

    // ==================== COINS ROUTES ====================
    // TMR Coin -- internal, non-monetary reward currency. No purchase,
    // transfer, cash-out, or redemption endpoint exists on the backend.

    async getCoinBalance() {
        try {
            return await this.request('/coins/balance');
        } catch (error) {
            return { balance: null, is_frozen: false, error: true };
        }
    }

    async getCoinTransactions(options = {}) {
        const { limit = 50, before, category } = options;
        const params = new URLSearchParams();
        params.set('limit', limit);
        if (before != null) params.set('before', before);
        if (category) params.set('category', category);
        try {
            return await this.request(`/coins/history?${params}`);
        } catch (error) {
            return { entries: [], error: true };
        }
    }

    async getCoinRewards() {
        try {
            return await this.request('/coins/rewards');
        } catch (error) {
            return { rewards: [] };
        }
    }

    async getCoinCatalog() {
        try {
            return await this.request('/coins/catalog');
        } catch (error) {
            return { items: [], redemption_available: false, error: true };
        }
    }

    // ==================== BETLEGEND PRO (Handicap Inquiry) ====================
    // Errors are NOT swallowed here (unlike the read-only coin getters above) --
    // the inquiry UI needs the thrown error's .status and .data (cost, balance,
    // how_to_earn_url) to render insufficient-balance / frozen / failure states.

    async getBetLegendProStatus() {
        return this.request('/betlegend-pro/status');
    }

    async submitBetLegendProInquiry(payload) {
        return this.request('/betlegend-pro/inquiry', { method: 'POST', body: payload });
    }

    async submitBetLegendProReport(payload) {
        return this.request('/betlegend-pro/report', { method: 'POST', body: payload });
    }

    async submitBetLegendProMatchupReport(payload) {
        return this.request('/betlegend-pro/matchup-report', { method: 'POST', body: payload });
    }

    // The two-team research tool: historical conditions in, every qualifying
    // game out. No market, line or odds -- see the route's own comment.
    async submitBetLegendProHistoricalMatchup(payload) {
        return this.request('/betlegend-pro/matchup-historical', { method: 'POST', body: payload });
    }

    // How many games still qualify, condition by condition. Counts only --
    // no game list, no records, no averages -- so it is never billed and
    // never spends the daily free report. This is what lets a user find out
    // their combination leaves three games BEFORE paying for it.
    async previewBetLegendProHistoricalMatchup(payload) {
        return this.request('/betlegend-pro/matchup-preview', { method: 'POST', body: payload });
    }

    // The filter library for a sport. A catalogue, not an inquiry: it runs no
    // engine scan, returns no research, and is never billed -- so the filter
    // panel can load without spending the user's daily free inquiry.
    async getBetLegendProMatchupFilters(sport) {
        return this.request(`/betlegend-pro/matchup-filters?sport=${encodeURIComponent(sport)}`);
    }

    async submitBetLegendProSimulation(payload) {
        return this.request('/betlegend-pro/simulation', { method: 'POST', body: payload });
    }

    async getBetLegendProHistory(limit) {
        const q = limit ? `?limit=${encodeURIComponent(limit)}` : '';
        return this.request(`/betlegend-pro/history${q}`);
    }

    async getBetLegendProHistoryDetail(id) {
        return this.request(`/betlegend-pro/history/${encodeURIComponent(id)}`);
    }

    async getBetLegendProTeams(sport) {
        return this.request(`/betlegend-pro/teams/${encodeURIComponent(sport)}`);
    }

    // Public: authoritative dataset size for the sales page, read from
    // BetLegend Pro's live engine so the quoted figure cannot go stale.
    async getBetLegendProDatasetStats() {
        return this.request('/betlegend-pro/dataset-stats');
    }

    // --- BetLegend Pro paid access (Stripe). Purchases are card-only; TMR
    // Coin is never a payment method for a plan.
    async getBetLegendProPlans() {
        return this.request('/betlegend-pro/billing/plans');
    }

    async getBetLegendProAccess() {
        return this.request('/betlegend-pro/billing/access');
    }

    async startBetLegendProCheckout(plan, utm) {
        // BETLEGEND_EMAIL_UTM_20261001: optional campaign attribution for the Stripe session metadata.
        const body = { plan };
        if (utm && typeof utm === 'object' && Object.keys(utm).length) body.utm = utm;
        return this.request('/betlegend-pro/billing/checkout', { method: 'POST', body });
    }

    async openBetLegendProBillingPortal() {
        return this.request('/betlegend-pro/billing/portal', { method: 'POST' });
    }

    async getMyReferrals() {
        return this.request('/referrals/me');
    }
}

if (typeof window !== 'undefined') {
    window.TMR = window.TMR || {};
    if (typeof window.TMR.formatLine !== 'function') {
        window.TMR.formatLine = function (value, options) {
            if (value == null || value === '') return '';
            const num = Number(value);
            if (!Number.isFinite(num)) return String(value).trim();
            let text = String(num);
            if (text.indexOf('.') !== -1) text = text.replace(/0+$/, '').replace(/\.$/, '');
            return options && options.signed && num > 0 ? '+' + text : text;
        };
    }

    window.TMR.formatPickLine = function (pick) {
        pick = pick || {};
        const market = String(pick.market_type || pick.marketType || pick.bet_type || pick.betType || '').toLowerCase();
        const rawLine = pick.line_snapshot != null ? pick.line_snapshot : (pick.line != null ? pick.line : pick.point);
        if (rawLine == null || rawLine === '') return '-';

        const num = Number(rawLine);
        if (!Number.isFinite(num)) return String(rawLine).trim();

        const isSpread = market === 'spreads'
            || market === 'spread'
            || market.endsWith('_spreads')
            || market.includes('run_line')
            || market.includes('puck_line');
        const isTotal = market === 'totals'
            || market === 'total'
            || market.endsWith('_totals')
            || market === 'team_totals'
            || market === 'team_total';
        const isMoneyline = market === 'h2h'
            || market === 'moneyline'
            || market.endsWith('_h2h');

        if (isMoneyline) return '-';
        if (isSpread) return window.TMR.formatLine(num, { signed: true }) || '-';
        if (isTotal) return window.TMR.formatLine(Math.abs(num)) || '-';
        return window.TMR.formatLine(num) || '-';
    };

    window.TMR.formatPickSelection = function (pick) {
        pick = pick || {};
        const market = String(pick.market_type || pick.marketType || pick.bet_type || pick.betType || '').toLowerCase();
        const rawSelection = String(pick.selection_label || pick.selection || pick.pick || pick.side || pick.team || 'Pick').trim();
        const selection = rawSelection.replace(/\s+/g, ' ');
        const lineValue = pick.line_snapshot != null ? pick.line_snapshot : (pick.line != null ? pick.line : pick.point);
        const hasLine = lineValue != null && lineValue !== '' && Number.isFinite(Number(lineValue));
        const signedLine = hasLine ? window.TMR.formatLine(lineValue, { signed: true }) : '';
        const plainLine = hasLine ? window.TMR.formatLine(Math.abs(Number(lineValue))) : '';
        const escapedPlainLine = plainLine ? plainLine.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '';
        const awayTeam = String(pick.away_team || (pick.game && pick.game.away_team) || '').trim();
        const homeTeam = String(pick.home_team || (pick.game && pick.game.home_team) || '').trim();
        const matchup = awayTeam && homeTeam ? awayTeam + ' @ ' + homeTeam : '';
        const hasTotalSide = /\b(over|under)\b/i.test(selection);
        const hasMatchup = matchup && selection.indexOf(matchup) !== -1;
        const isMoneyline = market === 'h2h' || market === 'moneyline' || market.endsWith('_h2h');
        const isSpread = market === 'spreads' || market === 'spread' || market.endsWith('_spreads') || market.includes('run_line') || market.includes('puck_line');
        const isTeamTotal = market === 'team_totals' || market === 'team_total';
        const isTotal = isTeamTotal || market === 'totals' || market === 'total' || market.endsWith('_totals');

        if (!selection) return 'Pick';
        if (isMoneyline) return /\b(ml|moneyline)\b/i.test(selection) ? selection : selection + ' ML';

        // PICK_LINE_SINGLE_SOURCE_20260605: when a stored line exists, strip
        // ANY trailing numeric token from the selection text - not just one
        // matching the stored line - so a stale embedded line can never
        // surface next to the real line_snapshot.
        let cleaned = selection;
        if (hasLine) {
            cleaned = cleaned.replace(/\s+[+-]?\d+(\.\d+)?$/, '').trim();
        } else {
            if (signedLine) cleaned = cleaned.replace(new RegExp('\\s+' + signedLine.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), '').trim();
            if (escapedPlainLine) cleaned = cleaned.replace(new RegExp('\\s+[+-]?' + escapedPlainLine + '$'), '').trim();
        }

        if (isTeamTotal && hasTotalSide && !/\bteam\s+total\b/i.test(cleaned)) {
            return cleaned.replace(/\b(over|under)\b/i, 'Team Total $1');
        }

        if (isTotal && hasTotalSide) {
            return matchup && !hasMatchup ? matchup + ' ' + cleaned : cleaned;
        }

        if (isSpread) return cleaned || selection;
        return cleaned || selection;
    };

    window.TMR.formatPickDisplay = function (pick) {
        pick = pick || {};
        const market = String(pick.market_type || pick.marketType || pick.bet_type || pick.betType || '').toLowerCase();
        const rawSelection = String(pick.selection_label || pick.selection || pick.pick || pick.side || pick.team || 'Pick').trim();
        const selection = rawSelection.replace(/\s+/g, ' ');
        const lineValue = pick.line_snapshot != null ? pick.line_snapshot : (pick.line != null ? pick.line : pick.point);
        const hasLine = lineValue != null && lineValue !== '' && Number.isFinite(Number(lineValue));
        const signedLine = hasLine ? window.TMR.formatLine(lineValue, { signed: true }) : '';
        const plainLine = hasLine ? window.TMR.formatLine(lineValue) : '';
        const lowerSelection = selection.toLowerCase();
        const awayTeam = String(pick.away_team || (pick.game && pick.game.away_team) || '').trim();
        const homeTeam = String(pick.home_team || (pick.game && pick.game.home_team) || '').trim();
        const matchup = awayTeam && homeTeam ? awayTeam + ' @ ' + homeTeam : '';
        const hasTotalSide = /\b(over|under)\b/i.test(selection);
        const hasMatchup = matchup && selection.indexOf(matchup) !== -1;

        if (!selection) return 'Pick';

        if (market === 'h2h' || market === 'moneyline' || market.endsWith('_h2h')) {
            return /\bml\b$/i.test(selection) ? selection : selection + ' ML';
        }

        if (market === 'spreads' || market === 'spread' || market.endsWith('_spreads') || market.includes('run_line') || market.includes('puck_line')) {
            if (!signedLine) return selection;
            return selection.indexOf(signedLine) !== -1 ? selection : selection.replace(/\s+[+-]?\d+(\.\d+)?$/, '') + ' ' + signedLine;
        }

        if (market === 'team_totals' || market === 'team_total') {
            if (!plainLine || !hasTotalSide) return selection;
            const withoutLine = selection.replace(/\s+[+-]?\d+(\.\d+)?$/, '').trim();
            const withTeamTotal = /\bteam\s+total\b/i.test(withoutLine)
                ? withoutLine
                : withoutLine.replace(/\b(over|under)\b/i, 'Team Total $1');
            return withTeamTotal.match(new RegExp('\\b' + plainLine.replace('.', '\\.') + '\\b')) ? withTeamTotal : withTeamTotal + ' ' + plainLine;
        }

        if (market === 'totals' || market === 'total' || market.endsWith('_totals')) {
            if (!plainLine) return matchup && hasTotalSide && !hasMatchup ? matchup + ' ' + selection : selection;
            if (hasTotalSide) {
                // PICK_LINE_SINGLE_SOURCE_20260605: the rendered line ALWAYS
                // comes from the stored line_snapshot. Strip any line embedded
                // in the selection text first, then append the canonical line,
                // so a total can never display two different numbers
                // (the "Over 217.5 214.5" bug).
                const strippedSelection = selection.replace(/\s+[+-]?\d+(\.\d+)?$/, '').trim();
                const selectionWithLine = strippedSelection + ' ' + plainLine;
                return matchup && !hasMatchup ? matchup + ' ' + selectionWithLine : selectionWithLine;
            }
            if (lowerSelection === 'over' || lowerSelection === 'under') return selection + ' ' + plainLine;
            return selection;
        }

        if (signedLine && selection.indexOf(signedLine) === -1 && !/\b(over|under|ml)\b/i.test(selection)) {
            return selection.replace(/\s+[+-]?\d+(\.\d+)?$/, '') + ' ' + signedLine;
        }
        return selection;
    };
}


    // Create the singleton for this realm.
    const api = new TrustMyRecordAPI();

    // Publish on the global object rather than as a top-level lexical binding, so
    // a second execution hits the guard above instead of a SyntaxError.
    if (g) {
        g.TrustMyRecordAPI = TrustMyRecordAPI;
        if (!g.api) g.api = api;
    }

    // Export for module systems
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { TrustMyRecordAPI: TrustMyRecordAPI, api: (g && g.api) || api };
    }
})();
