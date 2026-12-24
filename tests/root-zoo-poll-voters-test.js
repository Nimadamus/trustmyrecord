/**
 * POLL_VOTERS_20261224 -- "X votes · View voters" on poll cards and the window it opens.
 * No network: the shipped widget runs in a vm with a small stand-in page.
 *
 *   node tests/root-zoo-poll-voters-test.js
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const source = read('static/js/poll-widget.js');
let click, boxes = [], calls = [], answer;
const element = () => {
  const body = { innerHTML: '' }, on = {};
  return { body, on, className: '', open: false, innerHTML: '', setAttribute() {}, addEventListener(k, f) { on[k] = f; }, querySelector: () => body,
    showModal() { this.open = true; }, close() { this.open = false; on.close && on.close(); }, remove() { boxes = boxes.filter((b) => b !== this); } };
};
const box = { window: { api: { baseUrl: 'https://x.test/api', request: async (u, o) => { calls.push([u, o]); return answer(u); } } }, location: {}, console,
  document: { readyState: 'complete', getElementById: () => ({}), createElement: element, body: { appendChild: (d) => boxes.push(d) }, addEventListener: (k, f) => { if (k === 'click') click = f; } } };
vm.runInNewContext(source, box);
const { optionsHTML, _applyCounts, _votersHTML, closeVoters } = box.window.TMRPoll;

const poll = (more = {}) => ({ id: 7, status: 'active', total_votes: 3, options: [{ id: 1, option_text: 'Yes', vote_count: 2 }, { id: 2, option_text: 'No', vote_count: 1 }], ...more });
const wrap = (id = '7', light = true) => ({ getAttribute: (k) => (k === 'data-poll-id' ? id : ''), closest: () => (light ? {} : null) });
const press = (w) => click({ target: { closest: (q) => (q === '[data-voters]' ? { closest: () => w } : null) }, preventDefault() {} });
const settle = () => new Promise((r) => setImmediate(r));
let done = 0; const check = async (name, fn) => { await fn(); done++; console.log('ok - ' + name); };

(async () => {
  await check('the count is a button with a tooltip once somebody voted', () => {
    const html = optionsHTML(poll());
    assert.match(html, /<button type="button" class="tmrp-voters" data-voters[^>]*title="See who voted and what they picked">3 votes &middot; <span>View voters<\/span>/);
    assert.match(optionsHTML(poll({ total_votes: 1, options: [{ id: 1, option_text: 'Yes', vote_count: 1 }] })), />1 vote &middot; /);
  });
  await check('no votes, or an anonymous poll, stays plain text', () => {
    const none = optionsHTML(poll({ total_votes: 0, options: [{ id: 1, option_text: 'Yes', vote_count: 0 }] })); assert.ok(!none.includes('data-voters')); assert.match(none, /Be the first to vote/);
    const anon = optionsHTML(poll({ description: 'x [anonymous]' })); assert.ok(!anon.includes('data-voters')); assert.match(anon, /3 votes/);
  });
  await check('the count updates after a vote and keeps its button', () => {
    const after = (anon) => { const total = {}; _applyCounts({ getAttribute: (k) => (k === 'data-anonymous' ? anon : ''), querySelector: (q) => (q === '[data-total]' ? total : null) }, [{ id: 1, vote_count: 3 }, { id: 2, vote_count: 1 }]); return total.innerHTML; };
    assert.match(after('0'), /data-voters.*4 votes/); assert.equal(after('1'), '4 votes');
  });
  await check('voters are grouped by option, link to their profile and carry a badge', () => {
    const html = _votersHTML({ total_votes: 4, options: [{ id: 1, text: 'Yes', votes: 3, voters: [{ username: 'lena_park', display_name: 'Lena Park' }, { username: 'tmr', display_name: 'TMR', author_is_official_bot: true }] },
      { id: 2, text: 'No', votes: 1, voters: [{ username: 'rudy', display_name: null, author_is_official_bot: true, author_persona: { key: 'rudy' } }] }, { id: 3, text: 'Maybe', votes: 0, voters: [] }] });
    const [yes, no, maybe] = html.split('<section>').slice(1);
    assert.match(yes, /href="\/profile\/\?user=lena_park"/); assert.match(yes, /users\/lena_park\/avatar\?s=96/); assert.match(yes, /<b>Lena Park<\/b>/); assert.match(yes, /<b>TMR<\/b><em>Official<\/em>/);
    assert.match(yes, /3 votes &middot; 75%/); assert.match(yes, /and 1 more vote</);
    assert.match(no, /<b>rudy<\/b><em class="persona">Persona<\/em>/); assert.ok(!no.includes('Official')); assert.ok(!no.includes('more vote')); assert.match(maybe, /No votes yet/);
  });
  await check('names and options are escaped', () => {
    const html = _votersHTML({ total_votes: 1, options: [{ id: 1, text: '<img src=x>', votes: 1, voters: [{ username: 'a"b', display_name: '<script>' }] }] });
    assert.ok(!html.includes('<script>') && !html.includes('<img src=x>') && !html.includes('a"b')); assert.match(html, /user=a%22b/);
  });
  await check('anonymous and vote first polls show a friendly line and no names', () => {
    assert.match(_votersHTML({ total_votes: 2, anonymous: true, options: [] }), /anonymous/); assert.match(_votersHTML({ total_votes: 2, vote_first: true, options: [] }), /Vote first/);
  });
  await check('a press opens the window, signed in or not, with one read and no write', async () => {
    answer = () => ({ total_votes: 1, options: [{ id: 1, text: 'Yes', votes: 1, voters: [{ username: 'lena_park' }] }] });
    press(wrap()); assert.equal(boxes.length, 1); assert.ok(boxes[0].open); assert.equal(boxes[0].className, 'tmrv light'); await settle();
    assert.deepEqual(calls, [['/polls/7/voters', undefined]]); assert.match(boxes[0].body.innerHTML, /lena_park/);
    press(wrap('8', false)); assert.equal(boxes.length, 1, 'only one window'); assert.equal(boxes[0].className, 'tmrv'); await settle(); closeVoters(); assert.equal(boxes.length, 0);
  });
  await check('an answer that arrives after closing is dropped', async () => {
    let send; answer = () => new Promise((r) => { send = r; }); press(wrap()); const d = boxes[0]; closeVoters();
    send({ total_votes: 1, options: [{ id: 1, text: 'Yes', votes: 1, voters: [{ username: 'late' }] }] }); await settle(); assert.ok(!d.body.innerHTML.includes('late')); assert.equal(boxes.length, 0);
  });
  await check('a failed read says so, and Escape cleans up', async () => {
    answer = () => { throw Object.assign(new Error('secret detail'), { status: 404 }); }; press(wrap()); await settle(); assert.match(boxes[0].body.innerHTML, /no longer available/); boxes[0].close(); assert.equal(boxes.length, 0);
    answer = () => { throw new Error('secret detail'); }; press(wrap()); await settle(); assert.match(boxes[0].body.innerHTML, /try again/); assert.ok(!boxes[0].body.innerHTML.includes('secret')); closeVoters();
  });
  await check('signing out closes the window, and both pages load this version', () => {
    assert.match(read('root-zoo/zoo.js').match(/^const cleanViewer=.*$/m)[0], /TMRPoll\?\.closeVoters\(\)/);
    const pins = [source, fs.readFileSync(path.join(__dirname, '../static/js/poll-widget.js'))].map((s) => '/static/js/poll-widget.js?v=' + crypto.createHash('sha256').update(s).digest('hex').slice(0, 12));
    for (const f of ['root-zoo/index.html', 'feed/index.html']) assert.ok(pins.some((v) => read(f).includes(v)), f);
  });
  console.log(`${done} passed`);
})().catch((e) => { console.error(e); process.exit(1); });
