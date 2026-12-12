/* =============================================================================
   SIM PICK SOURCE NOTE (sim-pick-source.js)  SIM_PICK_PROVENANCE_20261211
   -----------------------------------------------------------------------------
   Loaded on /sportsbook/ only. One job: after a member has locked their OWN
   pick on a game they simulated, note on that pick that it started from their
   simulation. sim-pick-prefill.js calls note() once the normal pick call has
   already succeeded.

   It sends the origin name and nothing else. It never creates, changes or
   submits a pick, and it carries no side, market, price or stake: the pick on
   the record is exactly what the member chose and is graded on that choice.
   A failure here is silent and leaves the saved pick untouched.
   ============================================================================= */
(function () {
    'use strict';
    var SOURCE = /^(mlb|nfl|nba|nhl)-simulator$/;

    function note(request, pickId, source, onLinked) {
        if (typeof request !== 'function') return false;
        if (pickId == null || !/^[0-9]+$/.test(String(pickId))) return false;
        if (!SOURCE.test(String(source || ''))) return false;
        try {
            var q = request('/picks/' + String(pickId) + '/sim-source',
                { method: 'POST', body: JSON.stringify({ source: String(source) }) });
            if (q && typeof q.then === 'function') {
                q.then(function (r) {
                    if (r && r.linked && typeof onLinked === 'function') onLinked(r);
                }).catch(function () { });
            }
        } catch (e) { return false; }
        return true;
    }

    window.TMRSimPickSource = { note: note };
})();
