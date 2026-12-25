/**
 * IOS_SAFE_AREA_20261224 -- iPhone rules for The Root Zoo and Polls, and the one Handicapper Watchdog note on About.
 *
 *   node tests/ios-mobile-guards-test.js
 */
const assert = require('assert'), fs = require('fs'), path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
let n = 0; const check = (name, fn) => { fn(); n++; console.log('ok - ' + name); };
const page = read('root-zoo/index.html'), zoo = read('root-zoo/zoo.css'), community = read('root-zoo/community.css'), polls = read('polls/index.html'), about = read('about/index.html');

check('the dock, the toast and the end of the page all clear the iPhone home bar', () => {
  assert.match(page, /name="viewport" content="[^"]*viewport-fit=cover"/);
  assert.match(community, /#dock\{[^}]*env\(safe-area-inset-bottom\)/);
  for (const rule of [/#toast\{bottom:calc\(84px \+ env\(safe-area-inset-bottom\)\)\}/, /\.ds-footer\{padding-bottom:calc\(100px \+ env\(safe-area-inset-bottom\)\)!important\}/]) assert.match(zoo, rule);
});
check('fields are 16px on phones so Safari does not zoom, and pinch zoom is never switched off', () => {
  assert.match(zoo, /body textarea,body select\{font-size:16px\}/);
  assert.match(polls, /body textarea, body select, body #searchInput#searchInput \{ font-size: 16px !important; \}/);
  for (const html of [page, polls]) assert.doesNotMatch(html, /user-scalable\s*=\s*no|maximum-scale/);
});
check('windows stay inside the visible screen with a 44px close button that does not scroll away', () => {
  assert.match(zoo, /dialog\{overflow:auto;overscroll-behavior:contain;[^}]*max-height:calc\(100dvh - 32px/);
  assert.match(zoo, /dialog \.circle\{flex:none;width:44px;height:44px\}/);
  assert.match(zoo, /dialog>\.stack>\.spread:first-child\{position:sticky;top:0/);
  assert.match(polls, /\.tmr-modal-close \{ flex: none; width: 44px; height: 44px; \}/);
});
check('the saved message on Polls sits above Live Help and the Lock in picks bar', () => {
  assert.match(polls, /\.tmr-toast \{ left: 14px; right: 14px; bottom: calc\(108px/);
  assert.match(polls, /\.tmr-toast \{ position: fixed; bottom: 92px;/);
});
check('About links to the Handicapper Watchdog study once, as a normal link', () => {
  const links = about.match(/<a [^>]*handicapperwatchdog\.com[^>]*>/g);
  assert.deepStrictEqual(links, ['<a href="https://handicapperwatchdog.com/learn/are-sports-handicappers-legit.html" style="text-decoration:underline;text-underline-offset:3px">']);
});
console.log('\n' + n + ' checks passed');
