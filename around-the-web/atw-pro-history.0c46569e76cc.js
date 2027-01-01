(function () {
  /* DISPLAY_POLICY_SYNC_20261231: normalize legacy anonymity and naming strings on existing static ATW profiles. */
  try {
    var pol = 'We show public handles where available and use tracking IDs for other accounts.';
    var note = document.querySelector('.wdp-note');
    if (note && /never by name/i.test(note.textContent)) {
      note.innerHTML = note.innerHTML.replace(/Handicappers are shown by tracking number, never by name\./i, pol);
    }
    var trust = document.querySelector('.wdp-trust');
    if (trust && /only by tracking number/i.test(trust.textContent)) {
      trust.textContent = 'Independently graded by TMR from public posts — losses stay in. ' + pol;
    }
    var proK = document.querySelector('.wdp-pro-k');
    if (proK && /Watchdog Pro/i.test(proK.textContent)) proK.textContent = 'Handicapper Watchdog \u00B7 TMR Pro';
    var proBtn = document.querySelector('.wdp-pro .wdp-btn');
    if (proBtn && /Unlock Watchdog Pro/i.test(proBtn.textContent)) proBtn.textContent = 'Unlock Full History & Live Picks ($49.99/mo)';
    /* Dynamic paywall copy with real graded pick count for non-Pro visitors on static ATW profiles. */
    var heroMeta = document.querySelector('.wdp-hero[data-wdp-receipt]');
    var recData = null;
    try { recData = heroMeta ? JSON.parse(heroMeta.getAttribute('data-wdp-receipt')) : null; } catch (e) {}
    var totalGraded = recData && Number(recData.graded) ? Number(recData.graded) : 0;
    var capHandle = (recData && recData.handle) || (document.querySelector('h1') ? document.querySelector('h1').textContent.trim() : 'This handicapper');
    var proCard = document.querySelector('.wdp-pro');
    var isProHint = false;
    try { isProHint = document.documentElement.classList.contains('pro-member-hint') || document.body.classList.contains('is-pro-member'); } catch (e) {}
    if (proCard && totalGraded > 0 && !isProHint) {
      var h2 = proCard.querySelector('h2');
      var pEl = proCard.querySelector('p');
      if (h2 && !/No graded picks/i.test(h2.textContent)) {
        h2.textContent = 'Inspect all ' + totalGraded.toLocaleString('en-US') + ' independently graded picks';
      }
      if (pEl && !/appear here/i.test(pEl.textContent)) {
        pEl.textContent = 'See every individual wager, posted price, sport & bet-type breakdown, and upcoming picks before game time for ' + capHandle + ' \u2014 plus thousands of other tracked accounts with TMR Pro ($49.99/mo).';
      }
    }
    /* Contextual pending-pick banner when this account has live upcoming picks (hidden for paid Pro members who already have the board). */
    var baseApi = (window.TMRSession && window.TMRSession.api) || 'https://api.trustmyrecord.com/api';
    if (window.fetch && !isProHint && /^\/around-the-web\/th-\d+\/?$/i.test(location.pathname)) {
      var normPath = location.pathname.replace(/\/?$/, '/');
      fetch(baseApi + '/pro/watchdog/pending-by-profile').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        var info = d && d.profiles && d.profiles[normPath];
        var cnt = info && Number(info.pending) ? Number(info.pending) : 0;
        if (!cnt || !heroMeta || document.getElementById('wdpPendingBanner')) return;
        var b = document.createElement('div');
        b.id = 'wdpPendingBanner';
        b.style.cssText = 'margin:14px 0 0;padding:12px 15px;border-radius:12px;background:linear-gradient(120deg,rgba(245,197,66,.14),rgba(13,30,56,.92));border:1px solid rgba(245,197,66,.42);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 14px';
        b.innerHTML = '<div style="font:600 13.5px/1.45 Inter,sans-serif;color:#f4f8ff"><strong style="color:#f5c542">' + capHandle.replace(/[<>&"]/g, '') + ' has ' + cnt + ' upcoming ' + (cnt === 1 ? 'pick' : 'picks') + '.</strong> See their selections before game time and investigate their complete graded history.</div>'
          + '<a href="/premium/?src=atw_pending_banner#pricing" data-tmr-track="atw_pending_cta" style="padding:8px 14px;border-radius:9px;background:#f5c542;color:#141000;font:800 13px/1 Inter,sans-serif;text-decoration:none;white-space:nowrap">Unlock Upcoming Picks &rarr;</a>';
        heroMeta.parentNode.insertBefore(b, heroMeta.nextSibling);
      }).catch(function () {});
    }
  } catch (e) {}
  var tok = null;
  try { tok = localStorage.getItem('trustmyrecord_token'); } catch (e) {}
  var m = /\/around-the-web\/(th-\d+)\/?$/i.exec(location.pathname);
  var card = document.querySelector('.wdp-pro');
  if (tok) { var li = document.querySelector('.wdp-login'); if (li) li.style.display = 'none'; }
  /* PRO_FUNNEL_20261103: anonymous counters of this Pro prompt (view when it stays on screen, click on the offer) */
  function proPulse(step) { try { fetch('https://api.trustmyrecord.com/api/activation/pulse', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ milestone: 'pro_prompt_' + step, simulator: 'unknown', detail: 'handicapper_profile', arm: 'pro' }) }).catch(function () {}); } catch (e) {} }
  var cta = card && card.querySelector('.wdp-btn');
  if (cta) cta.addEventListener('click', function () { proPulse('click'); try { sessionStorage.setItem('tmr_pro_entry', 'handicapper_profile'); } catch (e) {} });
  if (card && (!tok || !m || !window.fetch)) proPulse('view');
  if (!tok || !m || !card || !window.fetch) return;
  var base = (window.TMRSession && window.TMRSession.api) || 'https://api.trustmyrecord.com/api';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function odds(o) { if (o == null || o === '') return ''; var n = Number(o); return isFinite(n) ? (n > 0 ? '+' + n : String(n)) : esc(o); }
  function day(d) { var t = new Date(d); return isNaN(t) ? '' : t.toLocaleDateString('en-US', { timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric' }); }
  function u(x) { if (x == null) return '<td></td>'; var n = Number(x); return '<td class="' + (n > 0 ? 'wdh-up' : n < 0 ? 'wdh-down' : '') + '">' + (n > 0 ? '+' : '') + n.toFixed(2) + 'u</td>'; }
  fetch(base + '/pro/watchdog/history?slug=' + m[1].toLowerCase(), { headers: { Authorization: 'Bearer ' + tok } })
    .then(function (r) { if (!r.ok && r.status !== 404) proPulse('view'); return r.ok ? r.json() : (r.status === 404 ? { picks: [] } : null); })
    .then(function (d) {
      if (!d || !d.picks) return;
      if (!d.picks.length) {
        card.innerHTML = '<div><span class="wdp-pro-k">TMR Pro &middot; Pick history</span><h2>No graded picks yet</h2><p>This handicapper&#39;s picks appear here, with price, result and units, as soon as TMR grades them. Pending picks are on the <a href="/pro/picks/" style="color:#f5c542">Watchdog board</a>.</p></div>';
        return;
      }
      var step = innerWidth < 640 ? 25 : 50, all = d.picks, league = '', shown = step;
      var leagues = []; all.forEach(function (p) { if (p.league && leagues.indexOf(p.league) < 0) leagues.push(p.league); });
      var sec = document.createElement('section');
      sec.className = 'wdh'; sec.setAttribute('aria-label', 'Pick history');
      sec.innerHTML = '<div class="wdh-top"><div><span class="wdp-pro-k">TMR Pro</span><h2>Pick history</h2><p class="wdh-sub">'
        + all.length + ' graded picks, newest first. Dates in Pacific time.</p></div><div class="wdh-f"></div></div>'
        + '<table class="wdh-tbl"><thead><tr><th>Date</th><th>Pick</th><th>Odds</th><th>Result</th><th>Units</th></tr></thead><tbody></tbody></table>'
        + '<button type="button" class="wdh-more">Show more</button>';
      var f = sec.querySelector('.wdh-f'), tb = sec.querySelector('tbody'), more = sec.querySelector('.wdh-more');
      f.innerHTML = (leagues.length > 1 ? [''].concat(leagues) : []).map(function (l) {
        return '<button type="button" data-l="' + esc(l) + '" aria-pressed="' + (l === '' ? 'true' : 'false') + '">' + (l ? esc(l) : 'All') + '</button>'; }).join('');
      function draw() {
        var rows = league ? all.filter(function (p) { return p.league === league; }) : all;
        tb.innerHTML = rows.slice(0, shown).map(function (p) {
          var sub = [p.matchup, p.league, p.bet_type].filter(Boolean).map(esc).join(' &middot; ');
          var res = { won: 'W', lost: 'L', push: 'P' }[p.result] || '';
          return '<tr><td>' + day(p.date) + '</td><td class="wdh-p"><b>' + esc(p.pick) + '</b><small>' + sub + '</small></td><td>' + odds(p.odds)
            + '</td><td><span class="wdh-r wdh-' + esc(p.result) + '">' + res + '</span></td>' + u(p.units) + '</tr>';
        }).join('');
        more.style.display = rows.length > shown ? '' : 'none';
      }
      f.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        league = b.getAttribute('data-l'); shown = step;
        Array.prototype.forEach.call(f.children, function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        draw();
      });
      more.addEventListener('click', function () { shown += step * 2; draw(); });
      draw();
      card.parentNode.replaceChild(sec, card);
    })
    .catch(function () {});
})();

/* WATCHDOG_GROWTH_PHASE3_20261213: Shareable Performance Receipt Cards +
   Claimable Profile Ownership Verification (zero external outreach, zero extra cost). */
(function () {
  var hero = document.querySelector('.wdp-hero[data-wdp-receipt]');
  if (!hero) return;
  var R = null;
  try { R = JSON.parse(hero.getAttribute('data-wdp-receipt')); } catch (e) { return; }
  var base = (window.TMRSession && window.TMRSession.api) || 'https://api.trustmyrecord.com/api';
  var slug = ((location.pathname || '').replace(/\/+$/, '').split('/').pop() || '').toLowerCase();
  function getToken() {
    var keys = ['trustmyrecord_token', 'accessToken', 'access_token', 'tmr_token', 'token'];
    for (var i = 0; i < keys.length; i++) {
      try { var v = localStorage.getItem(keys[i]); if (v) return v; } catch (e) {}
    }
    return null;
  }
  function pulse(step) {
    try {
      fetch(base + '/activation/pulse', {
        method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ milestone: 'wd_' + step, simulator: 'unknown', detail: 'watchdog_profile', arm: 'pro' })
      }).catch(function () {});
    } catch (e) {}
  }

  /* 1. Hydrate verified owner badge when this Watchdog profile is claimed */
  var claimBtn = document.getElementById('wdpClaimBtn');
  if (claimBtn && slug && window.fetch) {
    fetch(base + '/pro/watchdog/claims/status?slug=' + encodeURIComponent(slug))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.claimed || !d.username) return;
        var a = document.createElement('a');
        a.className = 'wdp-act wdp-act--verified';
        a.href = d.profile_url || ('/u/' + encodeURIComponent(d.username) + '/');
        a.textContent = '\u2713 Verified Owner: @' + d.username;
        claimBtn.parentNode.replaceChild(a, claimBtn);
      })
      .catch(function () {});
  }

  /* 2. Broadcast-grade Canvas Receipt Card Renderer (1200x630 & 1080x1350) */
  function drawReceipt(canvas, W, H) {
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    var portrait = H > W;
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#0a162b'); g.addColorStop(0.55, '#0d1e38'); g.addColorStop(1, '#071020');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    var topBar = ctx.createLinearGradient(0, 0, W, 0);
    topBar.addColorStop(0, '#37d6c1'); topBar.addColorStop(0.5, '#5aa9ff'); topBar.addColorStop(1, '#f5c542');
    ctx.fillStyle = topBar; ctx.fillRect(0, 0, W, 8);

    var pad = portrait ? 68 : 58;
    ctx.fillStyle = '#f5c542';
    ctx.font = '800 ' + (portrait ? 22 : 18) + 'px Inter, system-ui, sans-serif';
    ctx.fillText('TRUSTMYRECORD  \u00B7  HANDICAPPER WATCHDOG VERIFIED RECEIPT', pad, pad + 26);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 ' + (portrait ? 64 : 52) + 'px Inter, system-ui, sans-serif';
    var hText = String(R.handle || 'Tracked Handicapper');
    if (hText.length > 26) hText = hText.slice(0, 25) + '\u2026';
    ctx.fillText(hText, pad, pad + (portrait ? 114 : 92));

    ctx.fillStyle = '#a9b8cc';
    ctx.font = '600 ' + (portrait ? 26 : 21) + 'px Inter, system-ui, sans-serif';
    ctx.fillText('Source: ' + (R.sources || 'Public') + '  \u00B7  ' + R.graded + ' graded picks  \u00B7  Tracked since ' + R.since, pad, pad + (portrait ? 162 : 130));

    var tiles = [
      { k: 'RECORD', v: R.record, tone: '#ffffff' },
      { k: 'NET UNITS', v: R.units, tone: String(R.units).indexOf('+') === 0 ? '#4ade80' : (String(R.units).indexOf('\u2212') === 0 || String(R.units).indexOf('-') === 0 ? '#f87171' : '#ffffff') },
      { k: 'ROI', v: R.roi, tone: String(R.roi).indexOf('+') === 0 ? '#4ade80' : (String(R.roi).indexOf('\u2212') === 0 || String(R.roi).indexOf('-') === 0 ? '#f87171' : '#ffffff') },
      { k: 'WIN RATE', v: R.win, tone: '#ffffff' }
    ];
    var cols = portrait ? 2 : 4, gap = portrait ? 24 : 18;
    var tw = (W - pad * 2 - gap * (cols - 1)) / cols;
    var th = portrait ? 220 : 165;
    var ty0 = portrait ? pad + 230 : pad + 178;
    for (var i = 0; i < tiles.length; i++) {
      var col = i % cols, row = Math.floor(i / cols);
      var tx = pad + col * (tw + gap), ty = ty0 + row * (th + gap);
      ctx.fillStyle = 'rgba(15,28,50,0.92)';
      ctx.strokeStyle = 'rgba(148,163,184,0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(tx, ty, tw, th, 16) : ctx.rect(tx, ty, tw, th); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8aa0bc';
      ctx.font = '700 ' + (portrait ? 22 : 16) + 'px Inter, system-ui, sans-serif';
      ctx.fillText(tiles[i].k, tx + 22, ty + (portrait ? 54 : 42));
      ctx.fillStyle = tiles[i].tone;
      ctx.font = '800 ' + (portrait ? 54 : 40) + 'px Inter, system-ui, sans-serif';
      ctx.fillText(String(tiles[i].v), tx + 22, ty + (portrait ? 142 : 112));
    }

    var metaY = portrait ? ty0 + th * 2 + gap + 84 : ty0 + th + 64;
    ctx.fillStyle = '#cfe0f5';
    ctx.font = '700 ' + (portrait ? 26 : 20) + 'px Inter, system-ui, sans-serif';
    ctx.fillText('Rank: ' + R.rank + '   \u00B7   Current Streak: ' + R.streak, pad, metaY);

    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.beginPath(); ctx.moveTo(pad, H - 104); ctx.lineTo(W - pad, H - 104); ctx.stroke();

    ctx.fillStyle = '#7fb8ff';
    ctx.font = '700 ' + (portrait ? 24 : 20) + 'px Inter, system-ui, sans-serif';
    ctx.fillText(String(R.url || location.href).replace(/^https?:\/\//, ''), pad, H - 56);
    ctx.fillStyle = '#8aa0bc';
    ctx.font = '500 ' + (portrait ? 19 : 16) + 'px Inter, system-ui, sans-serif';
    ctx.fillText('Independently graded from public pre-game posts on final scores', pad, H - 26);
  }

  function ensureModal(id, title, bodyHtml) {
    var bg = document.getElementById(id);
    if (bg) return bg;
    bg = document.createElement('div');
    bg.id = id; bg.className = 'wdp-modal-bg'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true');
    bg.innerHTML = '<div class="wdp-modal"><div class="wdp-modal-hd"><h3>' + title + '</h3><button type="button" class="wdp-modal-x" aria-label="Close">&times;</button></div><div class="wdp-modal-bd">' + bodyHtml + '</div></div>';
    bg.addEventListener('click', function (e) { if (e.target === bg || e.target.closest('.wdp-modal-x')) bg.classList.remove('is-open'); });
    document.body.appendChild(bg);
    return bg;
  }

  var shareBtn = document.getElementById('wdpShareBtn');
  if (shareBtn) {
    shareBtn.addEventListener('click', function () {
      pulse('receipt_open');
      var url = R.url || location.href;
      var tweet = encodeURIComponent(R.handle + ' verified Watchdog receipt: ' + R.record + ' (' + R.units + ', ' + R.roi + ' ROI across ' + R.graded + ' graded picks) via @TrustMyRecord');
      var bg = ensureModal('wdpReceiptModal', 'Share Verified Performance Receipt',
        '<div class="wdp-rc-wrap"><canvas id="wdpReceiptCanvas"></canvas></div>' +
        '<div class="wdp-rc-btns">' +
          '<button type="button" class="is-pri" id="wdpDlLand">Download PNG (X / Reddit)</button>' +
          '<button type="button" id="wdpDlStory">Download Story (9:16)</button>' +
          '<button type="button" id="wdpCopyLink">Copy Verified Link</button>' +
          '<a href="https://x.com/intent/tweet?text=' + tweet + '&url=' + encodeURIComponent(url) + '" target="_blank" rel="noopener">Share on X</a>' +
        '</div><p class="wdp-msg" id="wdpRcMsg"></p>');
      var cv = bg.querySelector('#wdpReceiptCanvas');
      drawReceipt(cv, 1200, 630);
      function dl(w, h, suffix) {
        pulse('receipt_download');
        var tmp = document.createElement('canvas');
        drawReceipt(tmp, w, h);
        var a = document.createElement('a');
        a.download = 'tmr-watchdog-' + (slug || 'receipt') + '-' + suffix + '.png';
        a.href = tmp.toDataURL('image/png');
        a.click();
      }
      bg.querySelector('#wdpDlLand').onclick = function () { dl(1200, 630, 'receipt'); };
      bg.querySelector('#wdpDlStory').onclick = function () { dl(1080, 1350, 'story'); };
      bg.querySelector('#wdpCopyLink').onclick = function () {
        var msg = bg.querySelector('#wdpRcMsg');
        if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { msg.className = 'wdp-msg is-ok'; msg.textContent = 'Verified link copied.'; });
      };
      bg.classList.add('is-open');
    });
  }

  /* 3. Claimable Profile Ownership Verification Modal */
  if (claimBtn) {
    claimBtn.addEventListener('click', function () {
      pulse('claim_open');
      var next = encodeURIComponent(location.pathname);
      var tok = getToken();
      if (!tok) {
        var bgOut = ensureModal('wdpClaimModal', 'Claim This Watchdog Record',
          '<div class="wdp-claim-box"><p style="margin:0 0 10px;font-size:14px;color:#cbd5e1">Own this external betting account? Sign in to generate a unique verification code, place it briefly in your ' + (R.sources || 'public') + ' bio, and link this verified Watchdog record to your TrustMyRecord profile.</p>' +
          '<div class="wdp-rc-btns"><a class="is-pri" href="/login/?next=' + next + '">Log In to Claim</a><a href="/register/?next=' + next + '">Create Free Account</a></div></div>');
        bgOut.classList.add('is-open');
        return;
      }
      var bgIn = ensureModal('wdpClaimModal', 'Verify Ownership of This Record',
        '<div class="wdp-claim-box">' +
          '<p style="margin:0 0 8px;font-size:13.5px;color:#cbd5e1"><strong>Step 1:</strong> Generate your unique 24-hour verification code and place it in your <b>' + (R.sources || 'platform') + '</b> bio or signature.</p>' +
          '<div class="wdp-rc-btns"><button type="button" class="is-pri" id="wdpGenCodeBtn">Generate Verification Code</button></div>' +
          '<div id="wdpCodeStep" hidden>' +
            '<div class="wdp-code-row"><code id="wdpCodeVal"></code><button type="button" id="wdpCopyCode" style="padding:7px 12px;border-radius:8px;border:1px solid rgba(245,197,66,.45);background:transparent;color:#f5c542;font:700 12px Inter,sans-serif;cursor:pointer">Copy Code</button></div>' +
            '<p style="margin:8px 0 4px;font-size:13.5px;color:#cbd5e1"><strong>Step 2:</strong> Paste the HTTPS link to your public profile showing the code:</p>' +
            '<input type="url" class="wdp-inp" id="wdpProofUrl" placeholder="https://x.com/yourhandle">' +
            '<div class="wdp-rc-btns"><button type="button" class="is-pri" id="wdpSubmitProofBtn">Submit Ownership Proof</button></div>' +
          '</div>' +
          '<p class="wdp-msg" id="wdpClaimMsg"></p>' +
        '</div>');
      var activeClaimId = null;
      var msg = bgIn.querySelector('#wdpClaimMsg');
      bgIn.querySelector('#wdpGenCodeBtn').onclick = function () {
        msg.className = 'wdp-msg'; msg.textContent = 'Generating verification code\u2026';
        fetch(base + '/pro/watchdog/claims/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
          body: JSON.stringify({ slug: slug, platform: R.platform || 'x', external_handle: R.handle })
        }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
          .then(function (res) {
            if (!res.ok || !res.j.claim) { msg.className = 'wdp-msg is-err'; msg.textContent = (res.j && res.j.error) || 'Could not start claim.'; return; }
            activeClaimId = res.j.claim.id;
            bgIn.querySelector('#wdpCodeVal').textContent = res.j.claim.challenge_code;
            bgIn.querySelector('#wdpCodeStep').hidden = false;
            msg.className = 'wdp-msg is-ok'; msg.textContent = res.j.instructions || 'Code ready.';
          }).catch(function () { msg.className = 'wdp-msg is-err'; msg.textContent = 'Network error. Please try again.'; });
      };
      bgIn.querySelector('#wdpCopyCode').onclick = function () {
        var c = bgIn.querySelector('#wdpCodeVal').textContent;
        if (c && navigator.clipboard) navigator.clipboard.writeText(c);
      };
      bgIn.querySelector('#wdpSubmitProofBtn').onclick = function () {
        var proof = (bgIn.querySelector('#wdpProofUrl').value || '').trim();
        if (!activeClaimId || !proof) { msg.className = 'wdp-msg is-err'; msg.textContent = 'Enter the HTTPS link to your profile.'; return; }
        msg.className = 'wdp-msg'; msg.textContent = 'Submitting proof\u2026';
        fetch(base + '/pro/watchdog/claims/submit-proof', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
          body: JSON.stringify({ claim_id: activeClaimId, proof_url: proof })
        }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
          .then(function (res) {
            if (!res.ok) { msg.className = 'wdp-msg is-err'; msg.textContent = (res.j && res.j.error) || 'Could not submit proof.'; return; }
            msg.className = 'wdp-msg is-ok'; msg.textContent = res.j.message || 'Ownership proof submitted for verification.';
          }).catch(function () { msg.className = 'wdp-msg is-err'; msg.textContent = 'Network error. Please try again.'; });
      };
      bgIn.classList.add('is-open');
    });
  }
})();
