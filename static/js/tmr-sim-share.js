/* TMR_SIM_SHARE_20261204
   One share sheet for every TrustMyRecord sports simulator.
   Game, season and playoff results all call TMRSimShare.open(card).
   The card is the result already on screen. This file does not run a simulation.
   SIM_SHARE_SHORTLINK_20261206: sharing saves the finished result once and hands out a
   permanent short link (/s/<id>). Opening it shows that saved result; no engine runs.
   Post text, preview and image never print how many times the engine ran, the seed or the model.
   Links made before this (/sim/r/?d=...) still open.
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
    if (n > 0 && n < 0.005) return '<1%';
    if (n >= 0.995 && n < 1) return '>99%';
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

  function b64urlDecode(s) {
    var t = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    var bytes = atob(t);
    try { return decodeURIComponent(escape(bytes)); } catch (e) { return bytes; }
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
      title: o.title || '',
      headline: o.headline || '',
      away: sd(o.away),
      home: sd(o.home),
      projected: o.projected || null,
      champion: o.champ ? { abbr: o.champ.a, name: o.champ.n, logo: safeUrl(o.champ.l, 1) } : null,
      rows: (o.rows || []).map(function (r) {
        return { abbr: r.a, name: r.n, stat: r.s, playoff: r.p, title: r.t, logo: safeUrl(r.l, 1) };
      }),
      bracket: safeUrl(o.bracket) || null,
      page: safeUrl(o.page) || null
    };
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

  /* ---- the short link ---- */

  // The result this page was opened with, when the address is a short link.
  function opened() {
    var m = null;
    try { m = /^\/s\/([0-9A-Za-z]{8,24})\/?$/.exec(root.location.pathname); } catch (e) { m = null; }
    var snap = root.__TMR_SNAPSHOT__;
    return m && snap && snap.card ? { id: m[1], snap: snap } : null;
  }

  function linkOf(id) { return { url: origin() + '/s/' + id, image: '/s/' + id + '.png' }; }

  function fallbackUrl(card) {
    return (card && (card.archiveUrl || card.page && new URL(card.page, origin()).toString())) || origin() + '/';
  }

  function cardBody(card) {
    var out = {};
    ['kind', 'sport', 'picks', 'over', 'away', 'home', 'projected', 'projTotal', 'margin', 'champion', 'rows', 'bracket', 'page'].forEach(function (k) {
      if (card[k] != null) out[k] = card[k];
    });
    return out;
  }

  var made = {};

  /** Promise of { url, image }. image is '' when the result could not be saved. The same result is saved once. */
  function shortLink(card) {
    var here = opened();
    if (here && (card === here.snap.card || (card.source && card.source === savedSource(here.snap)))) return Promise.resolve(linkOf(here.id));
    var body = '';
    try { body = JSON.stringify({ v: 2, card: cardBody(card), state: card.state || null }); } catch (e) { body = ''; }
    var none = { url: fallbackUrl(card), image: '' };
    if (!body || !root.fetch) return Promise.resolve(none);
    if (made[body]) return made[body];
    function send() {
      return root.fetch('/s/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, credentials: 'omit' })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('share ' + r.status)); })
        .then(function (r) { return r && r.ok && r.id ? linkOf(r.id) : Promise.reject(new Error('share')); });
    }
    made[body] = send().catch(function () {
      return new Promise(function (res) { root.setTimeout(res, 700); }).then(send);
    }).catch(function () { delete made[body]; return none; });
    return made[body];
  }

  function savedSource(snap) {
    var st = snap && snap.state;
    return st ? (st.d || st.sim || null) : null;
  }

  /* ---- words ---- */

  // "Buffalo Bills" is "Bills"; a historical club keeps its year.
  function nick(t) {
    var n = String((t && (t.name || t.abbr)) || '').trim();
    var m = /(Red Sox|White Sox|Blue Jays|Trail Blazers|Maple Leafs|Red Wings|Blue Jackets|Golden Knights|\S+)$/.exec(n);
    var year = /^(?:1[89]|20)\d\d\b/.exec(n);
    return (year ? year[0] + ' ' : '') + (m ? m[1] : n);
  }

  function percents(card) {
    function f(v) { var n = v == null || v === '' ? null : num(v); return n == null ? null : n <= 1 ? n * 100 : n; }
    var a = f(card.away && card.away.winProb), h = f(card.home && card.home.winProb);
    if (a == null || h == null || a + h <= 0) return null;
    var away = Math.round(a / (a + h) * 100);
    return { away: away, home: 100 - away };
  }

  /** Both averages as a whole final score the winner leads: [away, home]. lead 1 is home, -1 away. */
  function wholeScore(a, h, lead) {
    var away = Math.round(a), home = Math.round(h);
    if (Math.sign(home - away) === lead) return [away, home];
    // Rounding tied the game or put the underdog ahead: the closest one point game to the total.
    var low = Math.max(0, Math.round((a + h - 1) / 2 + 1e-9));
    return lead > 0 ? [low, low + 1] : [low + 1, low];
  }

  // A short link keeps the prediction it was shared with. The page it opens on shows that one.
  function savedPrediction(card) {
    var here = opened(), was = here && here.snap.card;
    function same(s) {
      return card[s] && was[s] && card[s].abbr === was[s].abbr && String(card[s].score) === String(was[s].score)
        && Math.abs(Number(card[s].winProb) - Number(was[s].winProb)) < 1e-6;
    }
    return was && was.one && card.sport === was.sport && same('away') && same('home') ? was.one : null;
  }

  /* SIM_ONE_PREDICTION_20261207: the one prediction a finished simulation makes. The simulator
     pages, the post text and the result page all print what this returns; the Worker holds the
     same rules in workers/share-meta/predict.js for the card and the link preview.
     { winner, away, home, win, margin, total }: winner is the side more likely to win, margin its
     lead in text ('' when the game is too close for a spread). Every number is the model's
     average, never one simulated game. */
  function prediction(card) {
    var kept = card.one || savedPrediction(card);
    if (kept) return kept;
    function n(v) { return v == null || v === '' ? null : num(v); }
    var points = /^n[fb][la]$/i.test(card.sport || '');
    var pj = card.projected || {}, a = n(pj.away), h = n(pj.home), scored = a != null && h != null;
    var wa = n(card.away && card.away.winProb), wh = n(card.home && card.home.winProb);
    var gap = n(card.margin) != null ? n(card.margin) : scored ? Number((h - a).toFixed(1)) : null;
    var lead = wa != null && wh != null && wa !== wh ? Math.sign(wh - wa) : Math.sign(gap || 0) || (scored ? 1 : 0);
    var score = scored ? wholeScore(a, h, lead) : null;
    var even = gap == null || Math.sign(gap) !== lead || Math.abs(gap) < (points ? 0.5 : 0.1);
    var total = n(card.projTotal) != null ? n(card.projTotal) : scored ? a + h : null;
    return {
      winner: lead > 0 ? 'home' : lead < 0 ? 'away' : '',
      away: score ? String(score[0]) : null, home: score ? String(score[1]) : null,
      win: percents(card),
      margin: gap == null ? null : even ? '' : Math.abs(gap).toFixed(1),
      total: total == null ? null : total.toFixed(1)
    };
  }

  /** "SEA -6.6", "Pick'em", or '' when the result carries no projection. */
  function spreadText(card, p) {
    p = p || prediction(card);
    return p.margin == null ? '' : p.margin ? card[p.winner].abbr + ' -' + p.margin : "Pick'em";
  }

  function summaryLine(card) {
    if (!card) return 'TrustMyRecord simulation';
    var sport = sportLabel(card.sport);
    if (card.kind === 'game' && card.away && card.home) {
      var p = prediction(card);
      return p.away != null ? sport + ' projected score: ' + nick(card.away) + ' ' + p.away + ', ' + nick(card.home) + ' ' + p.home : sport + ' prediction: ' + nick(card.away) + ' at ' + nick(card.home);
    }
    return sport + ' ' + (card.kind === 'playoff' ? 'playoff' : 'season') + (card.picks ? (card.kind === 'playoff' ? ' bracket' : ' picks') : card.over ? ' results' : ' projection');
  }

  // What the team at the top of a season or playoff card leads in.
  function leadLabel(card) {
    if (card.picks) return 'Predicted champion';
    if (card.over) return 'Champion';
    return (card.rows || []).some(function (r) { return /%$/.test(r.title || ''); }) ? 'Title favorite' : 'Most projected wins';
  }

  /** The lines under the score: winner, then spread and total. */
  function predictionLines(card) {
    var p = prediction(card), lines = [], bits = [];
    if (p.winner) lines.push('Predicted winner: ' + nick(card[p.winner]) + (p.win ? ' (' + p.win[p.winner] + '% win probability)' : ''));
    if (p.margin != null) bits.push('Spread: ' + spreadText(card, p));
    if (p.total != null) bits.push('Total: ' + p.total);
    if (bits.length) lines.push(bits.join(' | '));
    return lines;
  }

  function xText(card) {
    var lines = [summaryLine(card)];
    // SIM_LIVE_GAME_20261227: the game that was played opens the post, named as one simulated game;
    // the lines after it are the average of every run.
    if (card.kind === 'game' && card.home && card.away && card.home.score != null && card.away.score != null) {
      var first = Number(card.home.score) > Number(card.away.score) ? [card.home, card.away] : [card.away, card.home];
      lines.unshift('Simulated game: ' + first.map(function (t) { return (t.name || t.abbr) + ' ' + t.score; }).join(', '));
    }
    if (card.kind === 'game') lines = lines.concat(predictionLines(card));
    else if (card.champion && card.champion.name) lines.push(leadLabel(card) + ': ' + card.champion.name);
    return lines.join('\n');
  }

  function fullText(card, url) {
    var lines = [xText(card)];
    if (card.kind !== 'game') (card.rows || []).slice(0, 8).forEach(function (r) {
      var bits = [r.stat, r.playoff ? ('playoffs ' + r.playoff) : '', r.title ? ('title ' + r.title) : ''].filter(Boolean);
      lines.push((r.name || r.abbr) + (bits.length ? ': ' + bits.join(', ') : ''));
    });
    if (url) lines.push(url);
    return lines.join('\n');
  }

  function intents(card, url) {
    var u = encodeURIComponent(url);
    return {
      x: 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(xText(card)) + '&url=' + u,
      facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + u,
      reddit: 'https://www.reddit.com/submit?url=' + u + '&title=' + encodeURIComponent(summaryLine(card)),
      whatsapp: 'https://api.whatsapp.com/send?text=' + encodeURIComponent(xText(card) + '\n' + url)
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

  /** Copy text that is still being made. Handing the clipboard a promise keeps the click's permission in Safari. */
  function copyLater(promise) {
    var C = root.navigator && root.navigator.clipboard;
    function plain() { return promise.then(copy); }
    if (!C || !C.write || !root.ClipboardItem) return plain();
    try {
      return C.write([new root.ClipboardItem({ 'text/plain': promise.then(function (t) { return new root.Blob([t], { type: 'text/plain' }); }) })]).catch(plain);
    } catch (e) { return plain(); }
  }

  /** Every "copy link" button on the simulators. */
  function copyLink(card) {
    return copyLater(shortLink(card).then(function (l) { return l.url; }));
  }

  function imageBlob(link) {
    if (!link.image) return Promise.reject(new Error('no image'));
    return root.fetch(link.image).then(function (r) { return r.ok ? r.blob() : Promise.reject(new Error('image ' + r.status)); });
  }

  function fileName(card) {
    var who = card.kind === 'game' ? nick(card.away) + '-' + nick(card.home) : card.kind;
    return ('trustmyrecord-' + card.sport + '-' + who).toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.png';
  }

  function download(card, link) {
    return imageBlob(link).then(function (blob) {
      var a = root.document.createElement('a');
      a.href = root.URL.createObjectURL(blob);
      a.download = fileName(card);
      root.document.body.appendChild(a);
      a.click();
      root.setTimeout(function () { root.URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    });
  }

  var sheet = null;

  function onKey(e) { if (e.key === 'Escape') close(); }

  function close() {
    if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet);
    if (sheet) root.document.removeEventListener('keydown', onKey);
    sheet = null;
  }

  var SIZE = 'width=640,height=680';

  /** Open a share window now, even when the link is a moment away, so it is never blocked as a popup. */
  function popup(ready, promise, pick) {
    if (ready) { root.open(pick(ready), '_blank', 'noopener,noreferrer,' + SIZE); return; }
    var w = root.open('about:blank', '_blank', SIZE);
    if (w) w.opener = null;
    promise.then(function (l) { if (w) w.location.href = pick(l); else root.open(pick(l), '_blank', 'noopener,noreferrer'); });
  }

  function open(card) {
    if (!card || !root.document) return false;
    close();
    var doc = root.document, nav = root.navigator;
    var wrap = doc.createElement('div');
    wrap.className = 'tmr-ss-sheet';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', 'Share Results');
    var acts = [['x', 'Post to X'], ['facebook', 'Share to Facebook'], ['link', 'Copy Link'], ['image', 'Download Image'],
      ['reddit', 'Reddit'], ['whatsapp', 'WhatsApp'], ['text', 'Copy Results']];
    if (nav && nav.share) acts.push(['native', 'More']);
    wrap.innerHTML = '<div class="tmr-ss-panel"><div class="tmr-ss-head"><strong>Share Results</strong>'
      + '<button type="button" class="tmr-ss-x" data-act="close" aria-label="Close">×</button></div>'
      + '<div class="tmr-ss-preview is-loading"><img alt="" width="1200" height="630"></div>'
      + '<p class="tmr-ss-url"></p><div class="tmr-ss-acts">'
      + acts.map(function (r, i) { return '<button type="button" data-act="' + r[0] + '"' + (i < 4 ? ' class="is-main"' : '') + '>' + r[1] + '</button>'; }).join('')
      + '</div><p class="tmr-ss-note" role="status"></p></div>';
    var note = wrap.querySelector('.tmr-ss-note');
    var box = wrap.querySelector('.tmr-ss-preview'), img = box.querySelector('img');
    function say(m) { note.textContent = m; }
    var ready = null, file = null;
    var link = shortLink(card);
    img.onload = function () { box.classList.remove('is-loading'); };
    img.onerror = function () { box.hidden = true; };
    img.alt = xText(card).replace(/\n/g, '. ');
    link.then(function (l) {
      ready = l;
      if (l.image) { img.src = l.image; wrap.querySelector('.tmr-ss-url').textContent = l.url.replace(/^https?:\/\//, ''); }
      else {
        box.hidden = true;
        wrap.querySelector('[data-act=image]').hidden = true;
      }
      // The device share sheet needs the file in hand at the moment of the click.
      if (l.image && nav && nav.share && root.File) imageBlob(l).then(function (b) { file = new root.File([b], fileName(card), { type: 'image/png' }); }, function () {});
    });
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap) { close(); return; }
      var b = e.target.closest ? e.target.closest('[data-act]') : null;
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'close') { close(); return; }
      if (act === 'link') { copyLink(card).then(function () { say('Link copied.'); }, function () { say(ready ? ready.url : 'Copy failed.'); }); return; }
      if (act === 'text') {
        copyLater(link.then(function (l) { return fullText(card, l.url); })).then(function () { say('Results copied.'); }, function () { say('Copy failed.'); });
        return;
      }
      if (act === 'image') {
        b.disabled = true;
        link.then(function (l) { return download(card, l); }).then(function () { say('Image saved.'); b.disabled = false; }, function () { say('Image unavailable. Please try again.'); b.disabled = false; });
        return;
      }
      if (act === 'native') {
        if (!ready) { say('One moment.'); return; }
        var payload = { title: summaryLine(card), text: xText(card), url: ready.url };
        if (file && nav.canShare && nav.canShare({ files: [file] })) payload.files = [file];
        nav.share(payload).catch(function () { /* dismissed */ });
        return;
      }
      popup(ready, link, function (l) { return intents(card, l.url)[act]; });
    });
    doc.addEventListener('keydown', onKey);
    doc.body.appendChild(wrap);
    sheet = wrap;
    wrap.querySelector('.tmr-ss-acts button').focus();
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

  function seedLink(sport) {
    try {
      var u = new URL(root.location.href);
      if (/^\/s\//.test(u.pathname)) return origin() + '/' + sport + '-simulator/';
      if (u.searchParams.get('seed') || u.searchParams.get('simSeed')) u.searchParams.set('shared', '1');
      return u.toString();
    } catch (e) { return ''; }
  }

  function sum(p) { return p && num(p.away) != null && num(p.home) != null ? one(Number(p.away) + Number(p.home)) : null; }

  /** The card for an NBA or NHL result. score is the game that was played out: it identifies the result and is never printed. */
  function leagueCard(sport, d) {
    if (!d || !d.matchup || !d.result || !d.result.final) return null;
    var p = d.projection || {}, wp = p.win_probability || {};
    var ps = p.projected_score && p.projected_score.away != null ? p.projected_score : null;
    var total = p.total && num(p.total.mean) != null && ps && Math.abs(Number(ps.away) + Number(ps.home) - p.total.mean) <= 0.4 ? p.total.mean : null;
    return {
      kind: 'game',
      sport: sport,
      title: (d.matchup.away.name || d.matchup.away.abbr) + ' at ' + (d.matchup.home.name || d.matchup.home.abbr),
      away: side(d.matchup.away, d.result.final.away, wp.away),
      home: side(d.matchup.home, d.result.final.home, wp.home),
      projected: ps ? { away: one(ps.away), home: one(ps.home) } : null,
      projTotal: total != null ? one(total) : sum(ps),
      margin: !ps ? null : sport === 'nba' && p.spread && p.spread.home != null && num(p.spread.home) != null ? num(one(p.spread.home)) : num(one(ps.home - ps.away))
    };
  }

  function openLeague(app, dry) {
    var d = app && app.lastResult;
    var card = leagueCard(app && app.sport, d);
    if (!card) return false;
    card.archiveUrl = archiveUrl(d);
    card.page = seedLink(app.sport);
    card.state = typeof app.snapshot === 'function' ? app.snapshot() : null;
    card.source = d;
    return dry ? card : open(card);
  }

  function fromNfl(S, link) {
    S = S || {};
    // Show the team scores only when they add up to the total.
    var pj = S.projected && num(S.projected.away) != null && num(S.projected.home) != null ? S.projected : null;
    var total = num(S.total) != null ? S.total : pj ? Number(pj.away) + Number(pj.home) : null;
    if (pj && Math.abs(Number(pj.away) + Number(pj.home) - total) > 0.5) pj = null;
    // Whole points stay whole; one decimal anywhere means one decimal everywhere.
    var dec = [total, pj && pj.away, pj && pj.home].some(function (v) { return v != null && !/\.0$/.test(one(v)); });
    var pt = function (v) { return dec ? one(v) : one(v).replace(/\.0$/, ''); };
    return {
      kind: 'game',
      sport: 'nfl',
      title: S.matchup || ((S.away || '') + ' at ' + (S.home || '')),
      away: { name: S.awayName || S.away || '', abbr: S.away || '', logo: S.awayLogo || '', score: S.score && S.score.away, winProb: S.awayWP },
      home: { name: S.homeName || S.home || '', abbr: S.home || '', logo: S.homeLogo || '', score: S.score && S.score.home, winProb: S.homeWP },
      projected: pj ? { away: pt(pj.away), home: pt(pj.home) } : null,
      projTotal: total != null ? pt(total) : null,
      margin: S.margin != null && num(S.margin) != null ? num(one(S.margin)) : null,
      archiveUrl: (link && /\/results\/run\/\?id=/.test(link)) ? link : null,
      page: link || null
    };
  }

  function mlbCard(result) {
    if (!result || !result.boxScore || !result.away || !result.home) return null;
    var box = result.boxScore, runs = num(result.awayRuns) != null && num(result.homeRuns) != null;
    return {
      kind: 'game',
      sport: 'mlb',
      title: result.away.name + ' at ' + result.home.name,
      away: { name: result.away.name, abbr: result.away.abbreviation, logo: result.away.logo || '', score: box.away.runs, winProb: result.awayWin },
      home: { name: result.home.name, abbr: result.home.abbreviation, logo: result.home.logo || '', score: box.home.runs, winProb: result.homeWin },
      projected: runs ? { away: one(result.awayRuns), home: one(result.homeRuns) } : null,
      projTotal: sum({ away: result.awayRuns, home: result.homeRuns }),
      margin: runs ? num(one(result.homeRuns - result.awayRuns)) : null
    };
  }

  function fromMlb(result, keep) {
    var card = mlbCard(result), link = '';
    if (!card) return null;
    try {
      if (root.TMRSimArchive && result.archive_uid && root.TMRSimArchive.shareUrlFor) {
        link = root.TMRSimArchive.shareUrlFor(result.archive_uid) || '';
        if (!link && root.TMRSimArchive.primeShare) root.TMRSimArchive.primeShare(result.archive_uid);
      }
    } catch (e) { /* snapshot remains */ }
    card.state = keep || null;
    card.source = result;
    card.archiveUrl = /\/results\/run\/\?id=/.test(link) ? link : null;
    card.page = (function () { try { var u = root.TMRMlbSimulator && root.TMRMlbSimulator.shareUrlFor && root.TMRMlbSimulator.shareUrlFor(result); if (u) return u; } catch (e) { /* path fallback */ } return root.location ? (root.location.pathname + root.location.search) : '/mlb-simulator/'; })();
    return card;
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
      over: !!(top && top.champion === 1),
      title: sportLabel(sport) + (extra.kind === 'playoff' ? ' playoff simulation' : ' season simulation'),
      headline: top ? (top.name + (nhl && top.points_mean != null ? ' ' + one(top.points_mean) + ' pts' : top.wins_mean != null ? ' ' + one(top.wins_mean) + ' wins' : '')) : '',
      champion: top ? { name: top.name, abbr: top.abbr || top.id, logo: top.logo || '' } : null,
      rows: teams.slice(0, 32).map(function (t) {
        return {
          abbr: t.abbr || t.id || '',
          name: t.name,
          logo: t.logo || '',
          stat: nhl && t.points_mean != null ? one(t.points_mean) + ' pts' : (t.wins_mean != null ? one(t.wins_mean) + ' wins' : ''),
          playoff: t.playoffs != null ? pct(t.playoffs) : '',
          title: t.champion != null ? pct(t.champion) : ''
        };
      }),
      page: root.location ? (root.location.pathname) : null
    };
  }

  // Where a pick puts a team: the round it plays next.
  var NEXT = {
    nfl: { wc: 'Divisional round', dv: 'Conf. title game', cc: 'Super Bowl' },
    nba: { pi: 'First round', r1: 'Second round', r2: 'Conf. finals', cf: 'NBA Finals' },
    nhl: { r1: 'Second round', r2: 'Conf. final', cf: 'Cup Final' }
  };
  var ORDER = ['pi', 'wc', 'r1', 'dv', 'r2', 'cc', 'cf', 'F'];

  function fromBracket(cfg, state, hashUrl) {
    var T = (cfg && cfg.teams) || {};
    var best = {};
    Object.keys((state && state.picks) || {}).forEach(function (id) {
      var abbr = state.picks[id];
      var round = id === 'F' ? 'F' : (id.split('-').filter(function (b) { return ORDER.indexOf(b) > -1; })[0] || '');
      var depth = ORDER.indexOf(round);
      if (!abbr || depth < 0) return;
      // Winning the first play in game of the four is the only one that does not always end it; "First round" holds for a and c.
      if (round === 'pi' && /-b$/.test(id)) return;
      if (!best[abbr] || best[abbr].depth < depth) best[abbr] = { depth: depth, round: round };
    });
    function team(abbr) { var t = T[abbr] || {}; return { abbr: abbr, name: t.n || abbr, logo: t.l || '' }; }
    var champId = (state && state.picks && state.picks.F) || null;
    var rows = Object.keys(best).sort(function (a, b) { return best[b].depth - best[a].depth; }).map(function (abbr) {
      var r = team(abbr);
      r.stat = best[abbr].round === 'F' ? 'Champion' : (NEXT[cfg.league] || {})[best[abbr].round] || '';
      return r;
    });
    return {
      kind: 'playoff',
      sport: cfg.league,
      picks: true,
      title: (cfg.trophy || 'Playoff') + ' bracket',
      champion: champId ? team(champId) : null,
      rows: rows,
      bracket: hashUrl || null,
      page: root.location ? root.location.pathname : null
    };
  }

  // The published tables, read by their column headings. A team in two tables is one row.
  function fromDom(rootEl, sport, kind) {
    if (!rootEl) return null;
    var byName = {}, rows = [], over = false;
    function lead(v) { var n = parseFloat(String(v || '').replace(/[^\d.]/g, '')); return isFinite(n) ? (/^</.test(v) ? n / 2 : n) : 0; }
    Array.prototype.forEach.call(rootEl.querySelectorAll('table.lsim, table.pbn, table.mpr-odds'), function (table) {
      var heads = Array.prototype.map.call(table.querySelectorAll('thead th'), function (th) { return th.textContent.trim().toLowerCase(); });
      function col(re) { for (var i = 0; i < heads.length; i++) if (re.test(heads[i])) return i; return -1; }
      var at = { pts: col(/^(proj\. )?points$/), wins: col(/^(proj\. )?wins$/), playoff: col(/^playoffs$/), title: col(/^(title|cup|won world series)$/), finish: col(/^finish$/) };
      if (at.finish < 0 && at.pts < 0 && at.wins < 0) return;
      Array.prototype.forEach.call(table.querySelectorAll('tbody tr'), function (tr) {
        var nameEl = tr.querySelector('.ln'), name = nameEl ? nameEl.textContent.trim() : '';
        if (!name) return;
        function cell(i) { return i > -1 && tr.children[i] ? tr.children[i].textContent.trim() : ''; }
        if (at.finish > -1) { if (/^won the/i.test(cell(at.finish))) over = true; return; }
        if (byName[name]) return;
        var img = tr.querySelector('img');
        byName[name] = 1;
        rows.push({ name: name, abbr: '', logo: img ? img.getAttribute('src') : '', stat: at.pts > -1 ? cell(at.pts) + ' pts' : cell(at.wins) + ' wins', playoff: cell(at.playoff), title: cell(at.title) });
      });
    });
    if (!rows.length) return null;
    rows.sort(function (a, b) { return lead(b.title) - lead(a.title) || lead(b.stat) - lead(a.stat); });
    rows = rows.slice(0, 32);
    return {
      kind: kind || 'season',
      sport: sport,
      over: over,
      champion: { name: rows[0].name, abbr: '', logo: rows[0].logo },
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

  /* ---- a page opened from a shared link does not talk about run counts ---- */

  var N = '(?:\\d{1,3}(?:,\\d{3})+|\\d{3,})';
  var COUNT_WORDS = [
    [new RegExp('\\bwon [\\d,]+ of ' + N + '\\b', 'g'), 'to win'],
    [new RegExp('\\bAt ' + N + ' replays a stated', 'g'), 'A stated'],
    [new RegExp('\\s*\u00b7\\s*' + N + ' sims\\b', 'g'), ''],
    [new RegExp('\\(' + N + ' simulations, ', 'g'), '('],
    [new RegExp(', ' + N + ' simulations each', 'g'), ''],
    [new RegExp('Playing out ' + N + ' games', 'g'), 'Playing out the matchup'],
    [new RegExp('\\bChoose 100 to ' + N + ' simulations, s', 'g'), 'S'],
    [new RegExp('\\bchoose 100 to ' + N + ' simulations, ', 'g'), ''],
    [new RegExp('the number of times you choose \\(' + N + ' by default, up to ' + N + '\\)', 'g'), 'many times'],
    [/\bthousands of times\b/g, 'many times'],
    [/\bthousands of simulated outcomes\b/g, 'simulated outcomes'],
    [/\bEvery run is shown with the exact simulation count used, and you can\b/g, 'You can'],
    [new RegExp('\\brun ' + N + ' simulations for an', 'g'), 'run it many times for an'],
    [new RegExp('\\b' + N + ' (?=(?:complete replays|simulated (?:\\d{4}-\\d\\d )?(?:games|seasons)|full play by play games))', 'g'), 'the ']
  ];
  // Anything still naming a count (the settings and the questions about them) is hidden whole.
  var COUNT_LEFT = new RegExp(N + '[^.]{0,12}\\b(?:simulations|sims|replays)\\b|\\bmany simulations\\b', 'i');
  var COUNT_HIDE = '#cSims,#simDepthNote,label[for="simDepthSelect"],.ps-controls label:has([data-ps-field="count"])';

  function plainCounts(text) {
    return COUNT_WORDS.reduce(function (s, r) { return s.replace(r[0], r[1]); }, text);
  }

  function hideCounts(doc) {
    var style = doc.createElement('style');
    style.textContent = COUNT_HIDE.split(',').map(function (s) { return s + '{display:none!important}'; }).join('');
    doc.head.appendChild(style);
    function fix(node) {
      if (node.nodeType === 1) {
        if (/^(SCRIPT|STYLE|TEXTAREA)$/.test(node.tagName)) return;
        for (var c = node.firstChild; c; c = c.nextSibling) fix(c);
        return;
      }
      if (node.nodeType !== 3 || !/\d|many|thousands|simulation count/.test(node.data) || !node.parentElement || /^(SCRIPT|STYLE|TEXTAREA)$/.test(node.parentElement.tagName)) return;
      var now = plainCounts(node.data);
      if (now !== node.data) node.data = now;
      if (COUNT_LEFT.test(now)) {
        var box = node.parentElement.closest('details,p,li,label,.tb-src') || node.parentElement;
        if (box !== doc.body) box.style.setProperty('display', 'none', 'important');
      }
    }
    Array.prototype.forEach.call(doc.querySelectorAll('li > b'), function (b) {
      var next = b.nextSibling;
      if (b.textContent !== 'simulation count' || !next || next.nodeType !== 3) return;
      next.data = next.data.replace(/^(?:, | and choose )/, '');
      b.parentNode.removeChild(b);
    });
    fix(doc.body);
    if (root.MutationObserver) new root.MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === 'characterData') fix(m.target);
        else Array.prototype.forEach.call(m.addedNodes, fix);
      });
    }).observe(doc.body, { childList: true, characterData: true, subtree: true });
  }

  // A short link opens on its result. The page above it is still filling in (games list,
  // ads, fonts), so the score is held in place until that settles or the visitor moves.
  function landOnResult(doc) {
    var here = opened();
    if (!here || here.snap.card.kind !== 'game' || root.location.hash) return;
    var ends = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    var until = 0, timer = 0, began = Date.now();
    function stop() {
      root.clearInterval(timer);
      ends.forEach(function (n) { root.removeEventListener(n, stop, true); });
    }
    function hold() {
      var now = Date.now();
      if ((until && now > until) || now - began > 30000) { stop(); return; }
      var mlb = doc.getElementById('shareResultsButton');
      var btn = doc.querySelector('.bcr .tmr-ss-score, .sb .tmr-ss-score') || (mlb && mlb.offsetParent ? mlb : null);
      var target = btn && btn.closest('.bcr, .sb, #resultCard');
      if (!target || !target.getClientRects().length) return;
      var gap = target.getBoundingClientRect().top - 84; // clear of the sticky site header
      if (Math.abs(gap) <= 4) { if (!until) until = now + 8000; return; }
      until = now + 8000; // it moved, so the page is still settling
      root.scrollTo({ top: root.pageYOffset + gap, behavior: 'instant' });
    }
    ends.forEach(function (n) { root.addEventListener(n, stop, { capture: true, passive: true }); });
    timer = root.setInterval(hold, 150);
  }

  function boot() {
    var doc = root.document;
    if (!doc) return;
    // An older link opened with its seed: show the result it was shared with, not a new calculation.
    var kept = '';
    try { kept = new URLSearchParams(root.location.search).get('snap') || ''; } catch (e) { kept = ''; }
    if (kept && (decode(kept) || {}).kind === 'game') { root.location.replace('/sim/r/?d=' + encodeURIComponent(kept) + '&frozen=1'); return; }
    if (opened() && doc.body) { hideCounts(doc); landOnResult(doc); }
    var page = doc.getElementById('tmrSimShareMount');
    if (page) {
      var here = opened();
      if (here) { renderPage(page, here.snap.card); return; }
      var q = '';
      try { q = new URLSearchParams(root.location.search).get('d') || ''; } catch (e) { q = ''; }
      var card = decode(q);
      if (!card) { page.textContent = 'This shared simulation could not be read.'; return; }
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
      var lg = /^\/(nfl|nba|nhl|mlb)-/.exec(root.location.pathname);
      var pc = lg && fromDom(odds, lg[1], 'playoff');
      if (pc) place(odds, function () { return pc; });
    }
  }

  function renderPage(host, card) {
    var a = card.away, h = card.home, p = prediction(card);
    var html = '<article class="tmr-ss-page"><p class="tmr-ss-flag">' + (card.picks ? (card.kind === 'playoff' ? 'Bracket' : 'Picks') : card.over ? 'Results' : card.kind === 'game' ? p.away != null ? 'Projected score' : 'Prediction' : 'Simulated result') + '</p>';
    html += '<h1>' + esc(card.title || summaryLine(card)) + '</h1>';
    if (card.kind === 'game' && a && h) {
      html += '<div class="tmr-ss-final">' + [[a, 'away'], [h, 'home']].map(function (x) {
        return '<div>' + logoImg(x[0]) + '<b>' + esc(nick(x[0])) + '</b>' + (p.win ? '<small>' + p.win[x[1]] + '% to win</small>' : '') + (p.away != null ? '<strong>' + esc(p[x[1]]) + '</strong>' : '') + '</div>';
      }).join('') + '</div>';
      predictionLines(card).forEach(function (l) { html += '<p>' + esc(l) + '</p>'; });
    }
    if (card.champion && card.champion.name) html += '<p class="tmr-ss-champ">' + logoImg(card.champion) + '<b>' + esc(card.champion.name) + '</b><em>' + leadLabel(card) + '</em></p>';
    if (card.rows && card.rows.length) {
      html += '<ol class="tmr-ss-rows">';
      card.rows.forEach(function (r) {
        html += '<li>' + logoImg(r) + '<span>' + esc(r.name || r.abbr) + '</span><em>' + esc([r.stat, r.playoff ? 'playoffs ' + r.playoff : '', r.title ? 'title ' + r.title : ''].filter(Boolean).join(' · ')) + '</em></li>';
      });
      html += '</ol>';
    }
    if (card.bracket) html += '<p><a href="' + esc(card.bracket) + '">Open this bracket</a></p>';
    else if (card.page) html += '<p><a href="' + esc(card.page) + '">Open the simulator</a></p>';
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
    decode: decode,
    shortLink: shortLink,
    copyLink: copyLink,
    copyResult: function (card) { return copyLater(shortLink(card).then(function (l) { return fullText(card, l.url); })); },
    saveImage: function (card) { return shortLink(card).then(function (l) { return download(card, l); }); },
    opened: opened,
    renderPage: renderPage,
    fullText: fullText,
    xText: xText,
    intents: intents,
    verifyReplay: verifyReplay,
    fromNfl: fromNfl,
    fromMlb: fromMlb,
    leagueCard: leagueCard,
    mlbCard: mlbCard,
    prediction: prediction,
    spreadText: spreadText,
    fromSeasonResult: fromSeasonResult,
    fromBracket: fromBracket,
    fromDom: fromDom,
    summaryLine: summaryLine,
    boot: boot
  };
}));
