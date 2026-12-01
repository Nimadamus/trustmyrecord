/* CONSENSUS_LEDGER_20261130 (W-09/W-22): renders the public T-60 consensus snapshot ledger
   from GET /api/consensus/ledger into #consensus-ledger on /consensus/.
   Read only. Every number comes from the API response; nothing is computed into a claim here.
   The label is always "Not proven". */
(function () {
  'use strict';
  var root = document.getElementById('consensus-ledger');
  if (!root) return;
  var API = (window.CONFIG && window.CONFIG.api && window.CONFIG.api.baseUrl) || 'https://api.trustmyrecord.com/api';
  API = String(API).replace(/\/+$/, '');
  var body = root.querySelector('[data-ledger-body]');
  var state = { asOf: null, nextBefore: null };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(v, d) { return v == null || !isFinite(v) ? '-' : Number(v).toFixed(d == null ? 1 : d); }
  function signed(v) { return v == null ? '-' : (v > 0 ? '+' : '') + num(v); }
  function pct(v) { return v == null ? '-' : signed(v) + '%'; }
  function ci(c) { return c && c.length === 2 ? pct(c[0]) + ' to ' + pct(c[1]) : 'n too small'; }
  function rec(b) { return b.w + '-' + b.l + (b.p ? '-' + b.p : ''); }
  function pacific(iso) {
    if (!iso) return '-';
    try {
      return new Date(iso).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' PT';
    } catch (e) { return iso; }
  }
  function sideLabel(r) {
    var s = r.side.replace(/_/g, ' ');
    if (r.market === 'moneyline') return s + ' ML' + (r.price != null ? ' (' + (r.price > 0 ? '+' : '') + r.price + ')' : '');
    if (r.line != null) return s + ' ' + (r.market === 'spread' && r.line > 0 ? '+' : '') + r.line;
    return s;
  }

  // Wording follows the API's ci_position, so the note always agrees with the rounded CI shown.
  function ciNote(b) {
    if (b.ci_position === 'below') return 'CI wholly below zero: a losing record, not an edge';
    if (b.ci_position === 'above') return 'CI above zero; still not proven';
    if (b.ci_position === 'spans') return 'CI spans zero: not proven';
    return 'Sample too small: not proven';
  }
  function statCard(title, b, note) {
    return '<div class="cl-stat"><div class="cl-stat-k">' + esc(title) + '</div>' +
      '<div class="cl-stat-v">' + esc(rec(b)) + '</div>' +
      '<div class="cl-stat-s">n = ' + esc(b.n) + ' graded &middot; ROI ' + esc(pct(b.roi_pct)) + '</div>' +
      '<div class="cl-stat-s">95% CI ' + esc(ci(b.roi_ci95_pct)) + '</div>' +
      '<div class="cl-stat-s cl-muted">' + esc(note || ciNote(b)) + '</div></div>';
  }
  function breakdownTable(title, rows) {
    var h = '<div class="cl-table-wrap"><table class="cl-table" data-breakdown="' + esc(title) + '"><caption>' + esc(title) + ' (majority side, not proven: small samples, see the 95% CI)</caption>' +
      '<thead><tr><th scope="col">' + esc(title) + '</th><th scope="col">Snapshots</th><th scope="col">n graded</th><th scope="col">Record</th><th scope="col">ROI</th><th scope="col">95% CI</th></tr></thead><tbody>';
    rows.forEach(function (b) {
      h += '<tr><th scope="row">' + esc(b.key) + '</th><td>' + esc(b.snapshots) + '</td><td>' + esc(b.n) + '</td><td>' + esc(rec(b)) + '</td><td>' + esc(pct(b.roi_pct)) + '</td><td>' + esc(ci(b.roi_ci95_pct)) + '</td></tr>';
    });
    return h + '</tbody></table></div>';
  }
  function ledgerRows(rows) {
    return rows.map(function (r) {
      var res = r.result === 'not_gradable' ? 'not gradable' : r.result;
      return '<tr data-id="' + esc(r.id) + '"><td>' + esc(pacific(r.frozen_at)) + '</td><td>' + esc((r.league ? r.league + ' ' : '') + r.game) +
        '<div class="cl-muted">starts ' + esc(pacific(r.start_at)) + '</div></td><td>' + esc(r.market + (r.period && r.period !== 'game' ? ' ' + r.period : '')) +
        '</td><td>' + esc(sideLabel(r)) + '</td><td>' + esc(r.majority_share == null ? '-' : num(r.majority_share) + '%') + '</td><td>' + esc(r.handicappers) +
        '</td><td class="cl-res cl-res-' + esc(r.result) + '">' + esc(res) + (r.final_score ? '<div class="cl-muted">' + esc(r.final_score) + '</div>' : '') +
        (r.frozen_after_start ? '<div class="cl-badge cl-late" data-late>Frozen after start</div>' : '') +
        // r6 (review r5 D-A1, D-A2): rows the record leaves out are marked as such.
        (r.correction === 'not_majority' ? '<div class="cl-badge cl-late" data-corrected>Corrected, not counted</div>' : '') +
        (r.later_run ? '<div class="cl-badge cl-late" data-later-run>Later run, not counted</div>' : '') +
        '</td><td><code title="' + esc(r.snapshot_hash) + '">' + esc(String(r.snapshot_hash || '').slice(0, 12)) + '</code></td></tr>';
    }).join('');
  }

  function render(d) {
    var s = d.summary; var c = d.counts.majority; var cm = (d.counts && d.counts.minority) || {};
    var lateAny = (c.frozen_after_start || 0) + (cm.frozen_after_start || 0); // round 4 (D7): either side
    state.asOf = d.as_of; state.nextBefore = d.next_before_id;
    var badge = '<span class="cl-badge" data-label>' + esc(d.label === 'not proven' ? 'Not proven' : d.label) + '</span>';
    if (!d.snapshots) {
      body.innerHTML = '<div class="cl-meta">' + badge + '</div>' +
        '<p class="cl-note" data-empty>No snapshots have been published yet. The first ones appear here once a frozen game starts.</p>';
      return;
    }
    var exportUrl = API + '/consensus/ledger/export?as_of=' + encodeURIComponent(d.as_of) + '&download=1';
    var noteParts = ['Majority snapshots: ' + esc(c.snapshots) + ' frozen, ' + esc(c.won + c.lost + c.push) + ' graded, ' + esc(c.pending) + ' waiting for a final score, ' +
      esc(c.not_gradable) + ' not gradable (team totals, first halves, or no final found).'];
    if (lateAny) noteParts.push(esc(c.frozen_after_start || 0) + ' majority and ' + esc(cm.frozen_after_start || 0) + ' minority snapshots were frozen after their game had started. They stay in the ledger, marked Frozen after start, and the second row of cards leaves them out.');
    var cc = (d.counts && d.counts.corrected) || {}; var cl = (d.counts && d.counts.later_run) || {};
    if (cc.snapshots || cl.snapshots) noteParts.push('Not counted in any record above: ' + esc(cc.snapshots || 0) + ' corrected second majority ' + ((cc.snapshots || 0) === 1 ? 'side' : 'sides') +
      ' and ' + esc(cl.snapshots || 0) + ' ' + ((cl.snapshots || 0) === 1 ? 'side' : 'sides') + ' first frozen by a later run. They stay in the ledger, marked as such.');
    if (s.price_assumed_pct != null) noteParts.push(esc(s.price_assumed_pct) + '% of graded rows had no stated price and use an assumed -110.');
    body.innerHTML =
      '<div class="cl-meta">' + badge +
      '<span>' + esc(d.snapshots) + ' snapshots across ' + esc(d.games) + ' games' + (d.first_frozen_at ? ' since ' + esc(pacific(d.first_frozen_at)) : '') + '</span></div>' +
      // r7 (review r6 D-U2b): a run first published under an older method is served recomputed; say so.
      (d.method && d.method.recomputed ? '<p class="cl-note" data-method-notice role="note"><strong>Recomputed.</strong> ' + esc(d.method.notice ||
        ('This run was first published under method ' + d.method.published_code_version + ' and is shown recomputed under the current method ' + d.method.code_version + '.')) + '</p>' : '') +
      '<div class="cl-stats">' +
        statCard('Majority side, all', s.majority_all) +
        statCard('Majority side, last 30 days', s.majority_last30d) +
        statCard('Minority side, all', s.minority_all) +
      '</div>' +
      (lateAny && s.majority_all_frozen_before_start ?
        '<p class="cl-note" data-before-start-head>Without the snapshots frozen after start:</p><div class="cl-stats" data-before-start>' +
          statCard('Majority side, all, frozen before start only', s.majority_all_frozen_before_start) +
          statCard('Majority side, last 30 days, frozen before start only', s.majority_last30d_frozen_before_start) +
          statCard('Minority side, all, frozen before start only', s.minority_all_frozen_before_start) +
        '</div>' : '') +
      '<p class="cl-note">' + noteParts.join(' ') + '</p>' +
      '<div class="cl-grid">' + breakdownTable('League', d.by_league) + breakdownTable('Market', d.by_market) + '</div>' +
      '<h3 class="cl-h3">Recent snapshots</h3>' +
      '<div class="cl-table-wrap"><table class="cl-table cl-ledger"><caption class="cl-sr">Recent majority side snapshots, newest first</caption><thead><tr><th scope="col">Frozen</th><th scope="col">Game</th><th scope="col">Market</th><th scope="col">Side</th><th scope="col">Share</th><th scope="col">Handicappers</th><th scope="col">Result</th><th scope="col">Snapshot hash</th></tr></thead>' +
      '<tbody data-ledger-rows>' + ledgerRows(d.rows) + '</tbody></table></div>' +
      '<div class="cl-actions">' + (d.next_before_id ? '<button type="button" class="btn btn-outline" data-more>Load older snapshots</button>' : '') +
      '<a class="btn btn-outline" data-export href="' + esc(exportUrl) + '" rel="nofollow" download>Download the full ledger (JSON)</a></div>' +
      '<p class="cl-note" data-more-error role="status" hidden></p>' +
      '<p class="cl-note cl-muted">As of ' + esc(pacific(d.as_of)) + ' &middot; ledger digest <code data-digest>' + esc(d.digest) + '</code></p>';
    var more = body.querySelector('[data-more]');
    if (more) more.addEventListener('click', loadMore);
    var exp = body.querySelector('[data-export]');
    if (exp) exp.addEventListener('click', downloadAll);
  }

  // The export API is paged (up to 1,000 rows per page, 60 pages a minute per visitor). The download button walks next_after_id
  // and saves one file with every row at the as_of the API served, so the digest can be checked against all of it. A 429 or 503
  // page is retried after the Retry-After the API sends.
  function downloadAll(ev) {
    if (typeof Blob === 'undefined' || !window.URL || !URL.createObjectURL) return; // plain link: first page
    ev.preventDefault();
    var link = ev.currentTarget;
    if (link.getAttribute('aria-busy') === 'true') return;
    var msg = body.querySelector('[data-more-error]');
    if (msg) { msg.hidden = true; msg.textContent = ''; }
    link.setAttribute('aria-busy', 'true');
    var all = []; var head = null; var retries = 0;
    function page(after) {
      var asOf = head ? head.as_of : state.asOf; // the as_of the API served (requests are rounded down to a published run)
      var url = API + '/consensus/ledger/export?as_of=' + encodeURIComponent(asOf) + (after != null ? '&after_id=' + encodeURIComponent(after) : '');
      return fetch(url, { credentials: 'omit' })
        .then(function (r) {
          if ((r.status === 429 || r.status === 503) && retries < 20) {
            retries++;
            var wait = Math.min(120, Math.max(1, parseInt(r.headers.get('Retry-After'), 10) || 30));
            if (msg) { msg.textContent = 'Downloading ' + all.length + ' rows so far; the server asked to wait ' + wait + ' seconds.'; msg.hidden = false; }
            return new Promise(function (res) { setTimeout(res, wait * 1000); }).then(function () { return page(after); });
          }
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json().then(function (d) { return { d: d }; });
        })
        .then(function (x) {
          if (!x || !x.d) return null; // a retried page already continued the walk
          var d = x.d;
          if (head && (d.digest !== head.digest || d.as_of !== head.as_of)) throw new Error('digest changed');
          head = head || d;
          Array.prototype.push.apply(all, d.rows || []);
          return d.next_after_id != null ? page(d.next_after_id) : null;
        });
    }
    page(null)
      .then(function () {
        if (msg) { msg.hidden = true; msg.textContent = ''; }
        var out = { label: head.label, freeze_point: head.freeze_point, as_of: head.as_of, digest: head.digest, snapshots: head.snapshots, rows: all };
        var href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' }));
        var a = document.createElement('a');
        a.href = href; a.download = 'tmr-consensus-ledger-' + String(head.as_of).replace(/[:.]/g, '-') + '.json';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(href); }, 60000);
      })
      .catch(function () {
        if (msg) { msg.textContent = 'The download did not finish. Press the button to retry.'; msg.hidden = false; }
      })
      .then(function () { link.removeAttribute('aria-busy'); });
  }

  function loadMore(ev) {
    var btn = ev.currentTarget; btn.disabled = true;
    var msg = body.querySelector('[data-more-error]');
    if (msg) { msg.hidden = true; msg.textContent = ''; }
    fetch(API + '/consensus/ledger?limit=20&as_of=' + encodeURIComponent(state.asOf) + '&before_id=' + encodeURIComponent(state.nextBefore), { credentials: 'omit' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        body.querySelector('[data-ledger-rows]').insertAdjacentHTML('beforeend', ledgerRows(d.rows));
        state.nextBefore = d.next_before_id;
        if (d.next_before_id) btn.disabled = false; else btn.remove();
      })
      .catch(function () {
        btn.disabled = false;
        if (msg) { msg.textContent = 'Older snapshots did not load. Press the button to retry.'; msg.hidden = false; }
      });
  }

  root.setAttribute('aria-busy', 'true');
  fetch(API + '/consensus/ledger?limit=20', { credentials: 'omit' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (d) { render(d); root.setAttribute('data-state', 'ready'); })
    .catch(function () {
      // No internal disclaimers: an unavailable live module closes up silently, heading and all.
      var live = root.querySelector('[data-ledger-live]'); if (live) live.hidden = true;
      root.hidden = true;
      root.setAttribute('data-state', 'error');
    })
    .then(function () { root.removeAttribute('aria-busy'); });
})();
