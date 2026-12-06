/* TMR_SIM_SHARE_20261204
   One share sheet for every TrustMyRecord sports simulator.
   Game, season and playoff results all call TMRSimShare.open(card).
   The card is the result already on screen. This file does not run a simulation.
   A shared link opens the saved card. It does not draw a new one.
   Nothing here reads an account, an email or a token. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TMRSimShare = api;
}(typeof window !== 'undefined' ? window : this, function (root) {
  'use strict';

  var SITE = 'https://trustmyrecord.com';
  var LABELS = { nfl: 'NFL', nba: 'NBA', mlb: 'MLB', nhl: 'NHL' };
  var MAX_PAYLOAD = 7500;

  function sportLabel(s) { return LABELS[String(s || '').toLowerCase()] || String(s || '').toUpperCase(); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function num(v) {
    var n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function pct(v) {
    var n = num(v);
    if (n == null) return '';
    if (n > 1) n = n / 100;
    return Math.round(n * 100) + '%';
  }

  function one(v) {
    var n = num(v);
    if (n == null) return '';
    return (Math.round(n * 10) / 10).toFixed(1);
  }

  function side(t, score, wp) {
    t = t || {};
    return {
      name: t.name || t.abbr || '',
      abbr: t.abbr || t.id || '',
      logo: t.logo || '',
      score: score == null || score === '' ? null : score,
      winProb: num(wp)
    };
  }

  function b64url(str) {
    var bytes = unescape(encodeURIComponent(String(str)));
    var b64 = btoa(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    return b64;
  }

  function b64urlDecode(s) {
    var t = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    var bytes = atob(t);
    try { return decodeURIComponent(escape(bytes)); } catch (e) { return bytes; }
  }

  function slim(card) {
    var rows = (card.rows || []).map(function (r) {
      return { a: r.abbr || '', n: r.name || '', s: r.stat || '', p: r.playoff || '', t: r.title || '', l: r.logo || '' };
    });
    return {
      v: 1,
      k: card.kind || 'game',
      s: card.sport || '',
      n: card.sims == null ? null : card.sims,
      seed: card.seed == null ? null : String(card.seed),
      model: card.model || null,
      title: card.title || '',
      headline: card.headline || '',
      spread: card.spread || null,
      total: card.total || null,
      away: card.away ? { a: card.away.abbr, n: card.away.name, c: card.away.score, w: card.away.winProb, l: card.away.logo || '' } : null,
      home: card.home ? { a: card.home.abbr, n: card.home.name, c: card.home.score, w: card.home.winProb, l: card.home.logo || '' } : null,
      projected: card.projected || null,
      champ: card.champion ? { a: card.champion.abbr, n: card.champion.name, l: card.champion.logo || '' } : null,
      rows: rows,
      bracket: card.bracket || null,
      page: card.page ? String(card.page).replace(/^https?:\/\/(www\.)?trustmyrecord\.com(?=\/)/, '').replace(origin(), '') || null : null,
      params: cleanParams(card.params)
    };
  }

  function cleanParams(p) {
    if (!p || typeof p !== 'object') return null;
    var out = {};
    Object.keys(p).forEach(function (k) {
      if (/user|email|token|auth|password|cookie|account/i.test(k)) return;
      out[k] = p[k];
    });
    return out;
  }

  function safeUrl(u, allowEspn) {
    u = String(u == null ? '' : u);
    if (/^\/(?!\/)/.test(u)) return u;
    if (/^https:\/\/(www\.)?trustmyrecord\.com(\/|$|#|\?)/i.test(u)) return u;
    if (allowEspn && /^https:\/\/a\.espncdn\.com\//i.test(u)) return u;
    return '';
  }

  function inflate(o) {
    if (!o || o.v !== 1) return null;
    function sd(x) {
      if (!x) return null;
      return { abbr: x.a || '', name: x.n || x.a || '', score: x.c == null ? null : x.c, winProb: num(x.w), logo: safeUrl(x.l, 1) };
    }
    return {
      kind: o.k || 'game',
      sport: o.s || '',
      sims: o.n,
      seed: o.seed,
      model: o.model,
      title: o.title || '',
      headline: o.headline || '',
      spread: o.spread,
      total: o.total,
      away: sd(o.away),
      home: sd(o.home),
      projected: o.projected || null,
      champion: o.champ ? { abbr: o.champ.a, name: o.champ.n, logo: safeUrl(o.champ.l, 1) } : null,
      rows: (o.rows || []).map(function (r) {
        return { abbr: r.a, name: r.n, stat: r.s, playoff: r.p, title: r.t, logo: safeUrl(r.l, 1) };
      }),
      bracket: safeUrl(o.bracket) || null,
      page: safeUrl(o.page) || null,
      params: o.params || null
    };
  }

  function encode(card) {
    var body = slim(card);
    var raw = b64url(JSON.stringify(body));
    if (raw.length <= MAX_PAYLOAD) return raw;
    body.rows = (body.rows || []).slice(0, 8);
    body.rows.forEach(function (r) { r.l = ''; });
    if (body.away) body.away.l = '';
    if (body.home) body.home.l = '';
    raw = b64url(JSON.stringify(body));
    return raw.length <= MAX_PAYLOAD ? raw : '';
  }

  function decode(s) {
    if (!s || String(s).length > MAX_PAYLOAD) return null;
    try { return inflate(JSON.parse(b64urlDecode(s))); } catch (e) { return null; }
  }

  function origin() {
    try {
      if (root.location && root.location.origin && /^https?:/.test(root.location.origin)) return root.location.origin;
    } catch (e) { /* file or sandbox */ }
    return SITE;
  }

  function snapshotUrl(card) {
    var d = encode(card);
    if (!d) return card.page || origin();
    return origin() + '/sim/r/?d=' + d;
  }

  function primaryUrl(card) {
    // SIM_SHARE_FULLPAGE_20261206: the link opens the simulator page itself, replaying this exact
    // seeded game with every stat and detail. The box score page and the snapshot stay as fallbacks.
    if (card && card.page && /[?&](seed|simSeed)=[A-Za-z0-9]/.test(card.page)) {
      var sn = snapshotUrl(card);
      return sn.indexOf('/sim/r/?d=') > -1 ? sn : card.page;
    }
    if (card && card.archiveUrl) return card.archiveUrl;
    return snapshotUrl(card || {});
  }

  function imageUrl(card) {
    var d = encode(card);
    if (!d) return '';
    var u = origin() + '/sim/r/card.svg?d=' + d;
    return u.length < 2000 ? u : '';
  }

  function gameLine(card) {
    var a = card.away || {}, h = card.home || {};
    var score = (a.score != null && h.score != null) ? (a.abbr + ' ' + a.score + ', ' + h.abbr + ' ' + h.score) : (a.name + ' at ' + h.name);
    var probs = [];
    if (a.winProb != null) probs.push(a.abbr + ' ' + pct(a.winProb));
    if (h.winProb != null) probs.push(h.abbr + ' ' + pct(h.winProb));
    return 'Simulated ' + sportLabel(card.sport) + ': ' + score + (probs.length ? ' (' + probs.join(', ') + ')' : '');
  }

  function summaryLine(card) {
    if (!card) return 'TrustMyRecord simulation';
    if (card.kind === 'game' && card.away && card.home) return gameLine(card);
    if (card.champion && card.champion.name) {
      return 'Simulated ' + sportLabel(card.sport) + ' ' + (card.kind === 'playoff' ? 'playoffs' : 'season') + ': ' + card.champion.name;
    }
    if (card.headline) return 'Simulated ' + sportLabel(card.sport) + ': ' + card.headline;
    if (card.title) return 'Simulated ' + sportLabel(card.sport) + ': ' + card.title;
    return 'TrustMyRecord ' + sportLabel(card.sport) + ' simulation';
  }

  function fullText(card) {
    var lines = ['TrustMyRecord ' + sportLabel(card.sport) + ' Simulator', summaryLine(card), 'Simulated result, not a real game.'];
    if (card.kind === 'game') {
      if (card.projected && card.projected.away != null && card.projected.home != null) {
        lines.push('Projected score: ' + (card.away && card.away.abbr) + ' ' + card.projected.away + ', ' + (card.home && card.home.abbr) + ' ' + card.projected.home);
      }
      if (card.spread) lines.push('Spread: ' + card.spread);
      if (card.total) lines.push('Total: ' + card.total);
    }
    if (card.sims) lines.push(Number(card.sims).toLocaleString('en-US') + ' simulations');
    if (card.seed) lines.push('Seed: ' + card.seed);
    if (card.model) lines.push('Model: ' + card.model);
    (card.rows || []).slice(0, 8).forEach(function (r) {
      var bits = [r.name || r.abbr, r.stat, r.playoff ? ('playoffs ' + r.playoff) : '', r.title ? ('title ' + r.title) : ''].filter(Boolean);
      if (bits.length) lines.push(bits.join(' · '));
    });
    lines.push(primaryUrl(card));
    lines.push('TrustMyRecord.com');
    return lines.join('\n');
  }

  function xText(card) {
    var line = summaryLine(card) + '. Not a real result.';
    var max = 250;
    if (line.length > max) line = line.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
    return line;
  }

  function tagged(url, platform) {
    try {
      var u = new URL(url);
      u.searchParams.set('utm_source', platform);
      u.searchParams.set('utm_medium', 'social_share');
      u.searchParams.set('utm_campaign', 'tmr_sim_share');
      return u.toString();
    } catch (e) { return url; }
  }

  function intents(card) {
    var url = primaryUrl(card);
    var text = xText(card);
    var title = summaryLine(card);
    return {
      x: 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(tagged(url, 'x')),
      facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(tagged(url, 'facebook')),
      reddit: 'https://www.reddit.com/submit?url=' + encodeURIComponent(tagged(url, 'reddit')) + '&title=' + encodeURIComponent(title),
      whatsapp: 'https://api.whatsapp.com/send?text=' + encodeURIComponent(fullText(card))
    };
  }

  function copy(text) {
    if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) {
      return root.navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = root.document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        root.document.body.appendChild(ta);
        ta.select();
        var ok = root.document.execCommand('copy');
        root.document.body.removeChild(ta);
        ok ? resolve() : reject(new Error('copy'));
      } catch (e) { reject(e); }
    });
  }

  function loadImg(src) {
    return new Promise(function (res) {
      if (!src || !root.document) return res(null);
      var i = new root.Image();
      i.crossOrigin = 'anonymous';
      var done = false;
      function finish(v) { if (done) return; done = true; res(v); }
      i.onload = function () { finish(i); };
      i.onerror = function () { finish(null); };
      i.src = src;
      root.setTimeout(function () { finish(null); }, 4000);
    });
  }

  function roundRect(x, c, r, y, w, h) {
    x.beginPath();
    x.moveTo(c + r, y);
    x.arcTo(c + w, y, c + w, y + h, r);
    x.arcTo(c + w, y + h, c, y + h, r);
    x.arcTo(c, y + h, c, y, r);
    x.arcTo(c, y, c + w, y, r);
    x.closePath();
  }

  async function paint(card, withLogos) {
    var W = 1200, H = 630;
    var cv = root.document.createElement('canvas');
    cv.width = W; cv.height = H;
    var x = cv.getContext('2d');
    var g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#0c1c33');
    g.addColorStop(1, '#070d18');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    x.fillStyle = '#d6b25e';
    x.fillRect(0, 0, W, 8);
    var F = 'Segoe UI, Helvetica, Arial, sans-serif';
    x.fillStyle = '#d6b25e';
    x.font = '700 22px ' + F;
    x.fillText('TRUST MY RECORD', 56, 52);
    x.fillStyle = '#9fb3c8';
    x.font = '600 18px ' + F;
    x.fillText(sportLabel(card.sport) + '  ·  SIMULATED RESULT', 320, 52);
    x.fillStyle = '#e8eef7';
    x.font = '700 28px ' + F;
    var head = card.title || summaryLine(card);
    x.fillText(String(head).slice(0, 64), 56, 104);

    async function mark(team, cx, cy) {
      var im = withLogos && team && team.logo ? await loadImg(team.logo) : null;
      if (im) { x.drawImage(im, cx - 54, cy - 54, 108, 108); return; }
      x.fillStyle = '#16304e';
      x.beginPath(); x.arc(cx, cy, 54, 0, 7); x.fill();
      x.fillStyle = '#e8eef7';
      x.font = '800 28px ' + F;
      x.textAlign = 'center';
      x.fillText((team && team.abbr) || '?', cx, cy + 10);
      x.textAlign = 'left';
    }

    if (card.kind === 'game' && card.away && card.home) {
      await mark(card.away, 220, 250);
      await mark(card.home, 980, 250);
      x.textAlign = 'center';
      x.fillStyle = '#9fb3c8';
      x.font = '600 20px ' + F;
      x.fillText('simulated final', 600, 200);
      x.fillStyle = '#f4f7fb';
      x.font = '800 84px ' + F;
      var sc = (card.away.score == null ? '–' : card.away.score) + '   ' + (card.home.score == null ? '–' : card.home.score);
      x.fillText(sc, 600, 290);
      x.font = '700 26px ' + F;
      x.fillText((card.away.abbr || '') + '   at   ' + (card.home.abbr || ''), 600, 336);
      x.fillStyle = '#d6b25e';
      x.font = '700 28px ' + F;
      var wp = [pct(card.away.winProb), pct(card.home.winProb)].filter(Boolean).join('   ·   ');
      if (wp) x.fillText(wp + ' win', 600, 390);
      var facts = [];
      if (card.projected && card.projected.away != null) facts.push('Projected ' + card.projected.away + '-' + card.projected.home);
      if (card.spread) facts.push('Spread ' + card.spread);
      if (card.total) facts.push('Total ' + card.total);
      if (card.sims) facts.push(Number(card.sims).toLocaleString('en-US') + ' sims');
      x.fillStyle = '#c5d4e4';
      x.font = '600 22px ' + F;
      x.fillText(facts.join('    '), 600, 450);
      x.textAlign = 'left';
    } else {
      var rows = (card.rows || []).slice(0, 6);
      x.font = '600 24px ' + F;
      rows.forEach(function (r, i) {
        var y = 180 + i * 58;
        x.fillStyle = '#e8eef7';
        x.fillText((r.name || r.abbr || '').slice(0, 28), 72, y);
        x.fillStyle = '#d6b25e';
        x.textAlign = 'right';
        x.fillText([r.stat, r.playoff].filter(Boolean).join('   ').slice(0, 40), 1120, y);
        x.textAlign = 'left';
      });
      if (card.champion && card.champion.name) {
        x.fillStyle = '#d6b25e';
        x.font = '700 22px ' + F;
        x.fillText('Leader: ' + card.champion.name, 72, 560);
      }
    }

    x.fillStyle = '#7f93a8';
    x.font = '600 18px ' + F;
    x.fillText('Simulated result, not a real game.  TrustMyRecord.com', 56, 604);
    return cv;
  }

  async function pngBlob(card) {
    var cv;
    try { cv = await paint(card, true); return await blobOf(cv); }
    catch (e) { cv = await paint(card, false); return blobOf(cv); }
  }

  function blobOf(cv) {
    return new Promise(function (res, rej) {
      try { cv.toBlob(function (b) { b ? res(b) : rej(new Error('blob')); }, 'image/png'); }
      catch (e) { rej(e); }
    });
  }

  function download(card) {
    return pngBlob(card).then(function (blob) {
      var a = root.document.createElement('a');
      var name = 'tmr-' + (card.sport || 'sim') + '-' + (card.kind || 'result') + '.png';
      a.href = root.URL.createObjectURL(blob);
      a.download = name;
      root.document.body.appendChild(a);
      a.click();
      root.setTimeout(function () { root.URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    });
  }

  var sheet = null;

  function close() {
    if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet);
    sheet = null;
  }

  function popup(url) {
    var w = root.open(url, '_blank', 'noopener,noreferrer,width=640,height=640');
    if (w) w.opener = null;
  }

  function open(card) {
    if (!card || !root.document) return false;
    close();
    var doc = root.document;
    var wrap = doc.createElement('div');
    wrap.className = 'tmr-ss-sheet';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', 'Share Results');
    var url = primaryUrl(card);
    var links = intents(card);
    var rows = [
      ['x', 'Post to X'],
      ['facebook', 'Share to Facebook'],
      ['reddit', 'Share to Reddit'],
      ['whatsapp', 'Share to WhatsApp']
    ];
    var html = '<div class="tmr-ss-panel"><div class="tmr-ss-head"><strong>Share Results</strong>'
      + '<button type="button" class="tmr-ss-x" data-act="close" aria-label="Close">×</button></div>'
      + '<p class="tmr-ss-kicker">Simulated result, not a real game.</p>'
      + '<p class="tmr-ss-sum"></p><div class="tmr-ss-acts">';
    rows.forEach(function (r) {
      html += '<button type="button" data-act="' + r[0] + '">' + r[1] + '</button>';
    });
    html += '<button type="button" data-act="link">Copy Link</button>'
      + '<button type="button" data-act="text">Copy Results</button>'
      + '<button type="button" data-act="image">Download Results Image</button>'
      + '<button type="button" data-act="native">Share on this device</button>'
      + '</div><p class="tmr-ss-note" role="status"></p></div>';
    wrap.innerHTML = html;
    wrap.querySelector('.tmr-ss-sum').textContent = fullText(card);
    var note = wrap.querySelector('.tmr-ss-note');
    function say(m) { note.textContent = m; }
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap) { close(); return; }
      var b = e.target.closest ? e.target.closest('[data-act]') : null;
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'close') { close(); return; }
      if (act === 'link') { copy(url).then(function () { say('Link copied.'); }, function () { say(url); }); return; }
      if (act === 'text') { copy(fullText(card)).then(function () { say('Results copied.'); }, function () { say('Copy failed.'); }); return; }
      if (act === 'image') {
        b.disabled = true;
        download(card).then(function () { say('Image saved.'); b.disabled = false; }, function () { say('Image unavailable.'); b.disabled = false; });
        return;
      }
      if (act === 'native') {
        var nav = root.navigator;
        if (!nav || !nav.share) { say('This browser has no share sheet. The link is copied.'); copy(url).catch(function () {}); return; }
        pngBlob(card).then(function (blob) {
          var file = new root.File([blob], 'tmr-simulation.png', { type: 'image/png' });
          var payload = { title: summaryLine(card), text: xText(card), url: url };
          if (nav.canShare && nav.canShare({ files: [file] })) payload.files = [file];
          return nav.share(payload);
        }).then(function () { say('Shared.'); }, function () { /* dismissed */ });
        return;
      }
      if (links[act]) popup(links[act]);
    });
    doc.addEventListener('keydown', function onKey(e) {
      if (e.key === 'Escape') { doc.removeEventListener('keydown', onKey); close(); }
    });
    doc.body.appendChild(wrap);
    sheet = wrap;
    var first = wrap.querySelector('button');
    if (first) first.focus();
    return true;
  }

  function launch(getCard) {
    var b = root.document.createElement('button');
    b.type = 'button';
    b.className = 'tmr-ss-launch';
    b.textContent = 'Share Results';
    b.addEventListener('click', function () {
      var card = typeof getCard === 'function' ? getCard() : getCard;
      if (card) open(card); 
    });
    return b;
  }

  function place(host, getCard) {
    if (!host || !root.document) return null;
    var old = host.querySelector('.tmr-ss-launch');
    if (old) { old._get = getCard; return old; }
    var b = launch(function () { return b._get ? b._get() : (typeof getCard === 'function' ? getCard() : null); });
    b._get = getCard;
    var stamp = host.querySelector && host.querySelector('#lsimStamp');
    if (stamp && stamp.parentNode) stamp.parentNode.insertBefore(b, stamp.nextSibling);
    else if (host.firstChild) host.insertBefore(b, host.firstChild);
    else host.appendChild(b);
    return b;
  }

  var memory = {};
  function remember(key, card) {
    memory[key] = card;
    var host = root.document && root.document.querySelector(key);
    if (host) place(host, function () { return memory[key]; });
  }

  function archiveUrl(d) {
    try {
      var A = root.TMRSimArchive;
      var uid = d && d.archive_uid;
      if (uid && A && typeof A.shareUrlFor === 'function') {
        var own = A.shareUrlFor(uid);
        if (!own && typeof A.primeShare === 'function') A.primeShare(uid);
        return own || null;
      }
    } catch (e) { /* seed snapshot remains */ }
    return null;
  }

  function seedLink() {
    try {
      var u = new URL(root.location.href);
      if (u.searchParams.get('seed') || u.searchParams.get('simSeed')) u.searchParams.set('shared', '1');
      return u.toString();
    } catch (e) { return ''; }
  }

  function openLeague(app, dry) {
    var d = app && app.lastResult;
    if (!d || !d.matchup || !d.result || !d.result.final) return false;
    var p = d.projection || {};
    var wp = p.win_probability || {};
    var ps = p.projected_score || null;
    var meta = d.meta || {};
    var market = d.market || {};
    var spread = null;
    if (market.spread && market.spread.line != null) {
      var fav = (wp.home || 0) >= (wp.away || 0) ? (d.matchup.home.abbr || 'Home') : (d.matchup.away.abbr || 'Away');
      spread = fav + ' ' + market.spread.line;
    }
    var total = null;
    if (market.total && market.total.line != null) total = String(market.total.line);
    else if (ps && ps.away != null && ps.home != null) total = one(Number(ps.away) + Number(ps.home));
    var card = {
      kind: 'game',
      sport: app.sport,
      title: (d.matchup.away.name || d.matchup.away.abbr) + ' at ' + (d.matchup.home.name || d.matchup.home.abbr),
      away: side(d.matchup.away, d.result.final.away, wp.away),
      home: side(d.matchup.home, d.result.final.home, wp.home),
      projected: ps && ps.away != null ? { away: one(ps.away), home: one(ps.home) } : null,
      sims: meta.simulations || p.simulations || null,
      seed: meta.seed != null ? String(meta.seed) : null,
      model: meta.model || meta.engine || meta.version || null,
      spread: spread,
      total: total,
      archiveUrl: archiveUrl(d),
      page: seedLink(),
      params: { sims: meta.simulations || null, seed: meta.seed != null ? String(meta.seed) : null, venue: app.state && app.state.venue || null }
    };
    return dry ? card : open(card);
  }

  function fromNfl(S, link) {
    S = S || {};
    return {
      kind: 'game',
      sport: 'nfl',
      title: S.matchup || ((S.away || '') + ' at ' + (S.home || '')),
      away: { name: S.awayName || S.away || '', abbr: S.away || '', logo: S.awayLogo || '', score: S.score && S.score.away, winProb: S.awayWP },
      home: { name: S.homeName || S.home || '', abbr: S.home || '', logo: S.homeLogo || '', score: S.score && S.score.home, winProb: S.homeWP },
      projected: S.projected || (S.score ? { away: S.score.away, home: S.score.home } : null),
      sims: S.sims || null,
      seed: S.seed != null ? String(S.seed) : null,
      model: S.model || null,
      spread: S.spreadLine != null ? ((S.home || 'Home') + ' ' + S.spreadLine) : null,
      total: S.totalLine != null ? String(S.totalLine) : (S.total != null ? String(S.total) : null),
      archiveUrl: (link && /\/results\/run\/\?id=/.test(link)) ? link : null,
      page: link || null
    };
  }

  function fromMlb(result) {
    if (!result || !result.boxScore || !result.away || !result.home) return null;
    var box = result.boxScore;
    var link = '';
    try {
      if (root.TMRSimArchive && result.archive_uid && root.TMRSimArchive.shareUrlFor) {
        link = root.TMRSimArchive.shareUrlFor(result.archive_uid) || '';
        if (!link && root.TMRSimArchive.primeShare) root.TMRSimArchive.primeShare(result.archive_uid);
      }
    } catch (e) { /* snapshot remains */ }
    return {
      kind: 'game',
      sport: 'mlb',
      title: result.away.name + ' at ' + result.home.name,
      away: { name: result.away.name, abbr: result.away.abbreviation, logo: result.away.logo || '', score: box.away.runs, winProb: result.awayWin },
      home: { name: result.home.name, abbr: result.home.abbreviation, logo: result.home.logo || '', score: box.home.runs, winProb: result.homeWin },
      sims: result.simulations || result.iterations || null,
      seed: box.seedSalt != null ? String(box.seedSalt) : null,
      model: result.model || null,
      archiveUrl: /\/results\/run\/\?id=/.test(link) ? link : null,
      page: (function () { try { var u = root.TMRMlbSimulator && root.TMRMlbSimulator.shareUrlFor && root.TMRMlbSimulator.shareUrlFor(result); if (u) return u; } catch (e) { /* path fallback */ } return root.location ? (root.location.pathname + root.location.search) : '/mlb-simulator/'; })()
    };
  }

  function fromSeasonResult(sport, result, extra) {
    extra = extra || {};
    var nhl = sport === 'nhl';
    var teams = (result.teams || []).slice().sort(function (a, b) {
      return (b.champion || 0) - (a.champion || 0) || (b.points_mean || b.wins_mean || 0) - (a.points_mean || a.wins_mean || 0);
    });
    var top = teams[0];
    return {
      kind: extra.kind || 'season',
      sport: sport,
      title: sportLabel(sport) + (extra.kind === 'playoff' ? ' playoff simulation' : ' season simulation'),
      headline: top ? (top.name + (nhl && top.points_mean != null ? ' ' + one(top.points_mean) + ' pts' : top.wins_mean != null ? ' ' + one(top.wins_mean) + ' wins' : '')) : '',
      champion: top ? { name: top.name, abbr: top.abbr || top.id, logo: top.logo || '' } : null,
      sims: result.runs || extra.sims || null,
      seed: extra.seed != null ? String(extra.seed) : (result.seed != null ? String(result.seed) : null),
      model: extra.model || null,
      rows: teams.slice(0, 16).map(function (t) {
        return {
          abbr: t.abbr || t.id || '',
          name: t.name,
          logo: t.logo || '',
          stat: nhl && t.points_mean != null ? one(t.points_mean) + ' pts' : (t.wins_mean != null ? one(t.wins_mean) + ' wins' : ''),
          playoff: t.playoffs != null ? pct(t.playoffs) : '',
          title: t.champion != null ? pct(t.champion) : ''
        };
      }),
      page: root.location ? (root.location.pathname) : null,
      params: { sims: result.runs || null, seed: extra.seed != null ? String(extra.seed) : null }
    };
  }

  function fromBracket(cfg, state, hashUrl) {
    var T = (cfg && cfg.teams) || {};
    var champId = null;
    var rows = [];
    Object.keys((state && state.picks) || {}).forEach(function (id) {
      var abbr = state.picks[id];
      var team = T[abbr] || {};
      rows.push({ abbr: abbr, name: team.n || abbr, logo: team.l || '', stat: id, playoff: '', title: '' });
      if (id === 'F' || id === 'ws' || id === 'final') champId = abbr;
    });
    if (!champId && rows.length) champId = rows[rows.length - 1].abbr;
    var c = champId ? (T[champId] || {}) : null;
    return {
      kind: 'playoff',
      sport: cfg.league,
      title: (cfg.trophy || 'Playoff') + ' bracket',
      champion: c ? { name: c.n || champId, abbr: champId, logo: c.l || '' } : null,
      rows: rows.slice(0, 16),
      bracket: hashUrl || null,
      page: root.location ? root.location.pathname : null,
      headline: c ? ((c.n || champId) + ' to win the ' + (cfg.trophy || 'title')) : 'Playoff bracket'
    };
  }

  function rowRank(row) {
    var blob = ((row.stat || '') + ' ' + (row.playoff || '') + ' ' + (row.title || '')).toLowerCase();
    if (/won the|champion/.test(blob)) return 1000000;
    var titlePct = parseFloat(String(row.title || '').replace(/[^\d.]/g, ''));
    var lead = parseFloat(String(row.stat || '').replace(/[^\d.]/g, ''));
    return (isFinite(titlePct) ? titlePct * 1000 : 0) + (isFinite(lead) ? lead : 0);
  }

  function fromDom(rootEl, sport, kind) {
    if (!rootEl) return null;
    var rows = [];
    var tables = rootEl.querySelectorAll('table.lsim, table.pbn, table.mpr-odds');
    Array.prototype.forEach.call(tables, function (table) {
      Array.prototype.forEach.call(table.querySelectorAll('tbody tr'), function (tr) {
        var nameEl = tr.querySelector('.ln') || tr.querySelector('th, td');
        var name = nameEl ? nameEl.textContent.trim() : '';
        var logoEl = tr.querySelector('img');
        var cells = tr.querySelectorAll('td');
        var stat = cells[0] ? cells[0].textContent.trim() : '';
        var last = cells.length ? cells[cells.length - 1].textContent.trim() : '';
        var prev = cells.length > 1 ? cells[cells.length - 2].textContent.trim() : '';
        if (name) rows.push({ name: name, abbr: '', logo: logoEl ? logoEl.getAttribute('src') : '', stat: stat, playoff: prev, title: last });
      });
    });
    if (!rows.length) return null;
    if (tables.length > 1) rows.sort(function (a, b) { return rowRank(b) - rowRank(a); });
    rows = rows.slice(0, 12);
    var stamp = rootEl.querySelector('#lsimStamp');
    var sims = null;
    if (stamp) {
      var m = String(stamp.textContent).match(/([\d,]+)\s+simulated/);
      if (m) sims = Number(m[1].replace(/,/g, ''));
    }
    return {
      kind: kind || 'season',
      sport: sport,
      title: sportLabel(sport) + ' ' + (kind === 'playoff' ? 'playoff simulation' : 'season simulation'),
      headline: rows[0] ? rows[0].name : '',
      champion: rows[0] ? { name: rows[0].name, abbr: '', logo: rows[0].logo } : null,
      sims: sims,
      rows: rows,
      page: root.location ? root.location.pathname : null
    };
  }

  /* Engine-update guard: a seed page opened from a share link (snap=) must match the frozen
     snapshot; if the replay differs, show the frozen snapshot page instead. */
  function verifyReplay(getCard) {
    if (verifyReplay.done) return;
    verifyReplay.done = true;
    var snap = '';
    try { snap = new URLSearchParams(root.location.search).get('snap') || ''; } catch (e) { return; }
    var want = snap && decode(snap);
    if (!want || !want.away || !want.home) return;
    var tries = 0;
    var t = setInterval(function () {
      var got = null;
      try { got = getCard(); } catch (e) { got = null; }
      if (got && got.away && got.home) {
        clearInterval(t);
        var ok = String(got.away.score) === String(want.away.score) && String(got.home.score) === String(want.home.score)
          && String(got.away.abbr || '') === String(want.away.abbr || '') && String(got.home.abbr || '') === String(want.home.abbr || '');
        if (!ok) root.location.replace('/sim/r/?d=' + encodeURIComponent(snap) + '&frozen=1');
      } else if (++tries > 100) clearInterval(t);
    }, 300);
  }

  function boot() {
    var doc = root.document;
    if (!doc) return;
    var page = doc.getElementById('tmrSimShareMount');
    if (page) {
      var q = '';
      try { q = new URLSearchParams(root.location.search).get('d') || ''; } catch (e) { q = ''; }
      var card = decode(q);
      if (!card) { page.textContent = 'This shared simulation could not be read.'; return; }
      try {
        var frozen = new URLSearchParams(root.location.search).get('frozen');
        if (!frozen && card.kind === 'game' && card.page && /[?&](seed|simSeed)=[A-Za-z0-9]/.test(card.page) && (/^(\/|https?:\/\/(www\.)?trustmyrecord\.com\/)/.test(card.page) || card.page.indexOf(root.location.origin + '/') === 0)) {
          root.location.replace(card.page + (card.page.indexOf('?') > -1 ? '&' : '?') + 'snap=' + encodeURIComponent(q));
          return;
        }
      } catch (e) { /* render the snapshot */ }
      renderPage(page, card);
      return;
    }
    var lsim = doc.getElementById('lsim');
    if (lsim && !memory['#lsim']) {
      var modeAttr = lsim.getAttribute('data-mode');
      var mode = (modeAttr === 'odds' || modeAttr === 'playoff') ? 'playoff' : 'season';
      var card = fromDom(lsim, lsim.getAttribute('data-sport'), mode);
      if (card) remember('#lsim', card);
    }
    var nflSeason = doc.getElementById('nflSeason');
    if (nflSeason && !memory['#nflSeason']) {
      var nflCard = fromDom(nflSeason, 'nfl', 'season');
      if (nflCard) remember('#nflSeason', nflCard);
    }
    var odds = doc.getElementById('odds');
    if (odds && !doc.getElementById('lsim')) {
      var pc = fromDom(odds, 'nfl', 'playoff');
      if (pc) place(odds, function () { return pc; });
    }
  }

  function renderPage(host, card) {
    var a = card.away, h = card.home;
    var html = '<article class="tmr-ss-page"><p class="tmr-ss-brand">Trust My Record</p><p class="tmr-ss-flag">Simulated result, not a real game.</p>';
    html += '<h1>' + esc(card.title || summaryLine(card)) + '</h1>';
    if (card.kind === 'game' && a && h) {
      html += '<div class="tmr-ss-score"><div>' + logoImg(a) + '<b>' + esc(a.abbr || a.name) + '</b><strong>' + esc(a.score) + '</strong><small>' + esc(pct(a.winProb)) + '</small></div>';
      html += '<div>' + logoImg(h) + '<b>' + esc(h.abbr || h.name) + '</b><strong>' + esc(h.score) + '</strong><small>' + esc(pct(h.winProb)) + '</small></div></div>';
    }
    if (card.champion && card.champion.name) html += '<p class="tmr-ss-champ">' + logoImg(card.champion) + esc(card.champion.name) + '</p>';
    if (card.headline) html += '<p>' + esc(card.headline) + '</p>';
    var meta = [];
    if (card.sims) meta.push(Number(card.sims).toLocaleString('en-US') + ' simulations');
    if (card.seed) meta.push('Seed ' + card.seed);
    if (card.model) meta.push('Model ' + card.model);
    if (card.spread) meta.push('Spread ' + card.spread);
    if (card.total) meta.push('Total ' + card.total);
    if (meta.length) html += '<p class="tmr-ss-meta">' + esc(meta.join(' · ')) + '</p>';
    if (card.rows && card.rows.length) {
      html += '<ol class="tmr-ss-rows">';
      card.rows.forEach(function (r) {
        html += '<li>' + logoImg(r) + '<span>' + esc(r.name || r.abbr) + '</span><em>' + esc([r.stat, r.playoff, r.title].filter(Boolean).join(' · ')) + '</em></li>';
      });
      html += '</ol>';
    }
    html += '<p class="tmr-ss-meta">TrustMyRecord.com</p>';
    if (card.bracket) html += '<p><a href="' + esc(card.bracket) + '">Open this bracket</a></p>';
    else if (card.page && card.seed) html += '<p><a href="' + esc(card.page) + '">Open the simulator</a></p>';
    html += '</article>';
    host.innerHTML = html;
    place(host, function () { return card; });
  }

  function logoImg(t) {
    if (!t || !t.logo) return '';
    return '<img src="' + esc(t.logo) + '" alt="" width="36" height="36">';
  }

  if (root.document) {
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }

  return {
    open: open,
    openLeague: openLeague,
    place: place,
    remember: remember,
    launch: launch,
    encode: encode,
    decode: decode,
    fullText: fullText,
    xText: xText,
    primaryUrl: primaryUrl,
    verifyReplay: verifyReplay,
    imageUrl: imageUrl,
    intents: intents,
    fromNfl: fromNfl,
    fromMlb: fromMlb,
    fromSeasonResult: fromSeasonResult,
    fromBracket: fromBracket,
    fromDom: fromDom,
    summaryLine: summaryLine,
    pngBlob: pngBlob,
    boot: boot
  };
}));
