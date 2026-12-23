/**
 * SOCIAL_VISIBILITY_20261223 -- who is speaking, and one poll shown once.
 * No network: the shipped functions are lifted out and run in a vm.
 *
 *   node tests/social-visibility-client-test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const read = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8').replace(/\r\n/g, '\n');
function lift(source, start) {
  const a = source.indexOf(start);
  const b = source.indexOf('\n}', a);
  assert.ok(a >= 0 && b > a, 'not found: ' + start);
  return source.slice(a, b + 2);
}
function line(source, start) {
  const a = source.indexOf(start);
  assert.ok(a >= 0, 'not found: ' + start);
  return source.slice(a, source.indexOf('\n', a));
}
const zoo = read('root-zoo', 'zoo.js');
const v2 = read('static', 'js', 'feed-v2.js');
const overrides = read('static', 'js', 'feed-ui-overrides.js');

const zooBox = {};
vm.runInNewContext([line(zoo, 'const safe='), lift(zoo, 'function speaker(p){'), line(zoo, 'const disclosure='),
  'this.speaker=speaker;this.disclosure=disclosure;'].join('\n'), zooBox);
const feedBox = { window: { location: { search: '' } }, URLSearchParams };
vm.runInNewContext([lift(v2, 'function fvOfficialBadge(item) {'), lift(overrides, 'function dropPostsOfShownPolls(items, earlier) {'),
  'this.badge=fvOfficialBadge;this.drop=dropPostsOfShownPolls;'].join('\n'), feedBox);

let n = 0;
const check = (name, fn) => { fn(); n++; console.log('ok - ' + name); };
const persona = { badge: 'TMR Persona', disclosure: 'Automated <b>persona</b>.' };

check('Root Zoo labels an ordinary member with nothing', () => {
  assert.strictEqual(zooBox.speaker({}), '');
  assert.strictEqual(zooBox.speaker({ author_is_official_bot: 'true' }), '');
  assert.strictEqual(zooBox.disclosure({}), '');
});
check('Root Zoo labels official accounts and personas', () => {
  assert.match(zooBox.speaker({ author_is_official_bot: true }), /Official/);
  const both = zooBox.speaker({ author_is_official_bot: true, author_persona: persona });
  assert.match(both, /TMR Persona/);
  assert.doesNotMatch(both, /Official/);
});
check('persona text is escaped and never missing', () => {
  assert.match(zooBox.disclosure({ author_persona: persona }), /Automated &lt;b&gt;persona/);
  assert.match(zooBox.disclosure({ author_persona: {} }), /operated by TrustMyRecord/);
});
check('Root Zoo cards and activity headers print the labels', () => {
  const card = lift(zoo, 'function card(p){');
  assert.ok(card.includes('${speaker(p)}') && card.includes('${disclosure(p)}'));
  assert.ok(lift(v2, 'function renderFeedHeader(').includes('fvOfficialBadge(item)'));
});
check('TMR Activity labels official accounts only', () => {
  assert.match(feedBox.badge({ author_is_official_bot: true }), /Official/);
  for (const i of [null, {}, { author_is_official_bot: 1 }, { author_is_official_bot: true, author_persona: persona }]) {
    assert.strictEqual(feedBox.badge(i), '');
  }
});

const poll = { item_type: 'poll', item_id: 7, poll_id: 7 };
const post = { item_type: 'feed_post', item_id: 90, poll_id: '7' };
const other = { item_type: 'feed_post', item_id: 91, poll_id: 8 };
const plain = { item_type: 'feed_post', item_id: 92, poll_id: null };
const ids = (items, earlier = []) => feedBox.drop(items, earlier).map((i) => i.item_type + i.item_id).join();
check('a poll and its own post show once', () => assert.strictEqual(ids([post, poll, other, plain]), 'poll7,feed_post91,feed_post92'));
check('the poll from an earlier page still counts', () => assert.strictEqual(ids([post, plain], [poll]), 'feed_post92'));
check('a post stays when its poll card is not on the page', () => assert.strictEqual(ids([post, other]), 'feed_post90,feed_post91'));
check('a directly linked post is never dropped', () => {
  feedBox.window.location.search = '?post=90';
  assert.strictEqual(ids([post, poll]), 'feed_post90,poll7');
});
console.log(n + ' passed');
