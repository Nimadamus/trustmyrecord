(() => {
'use strict';
if(!window.CONFIG && typeof CONFIG!=='undefined')window.CONFIG=CONFIG;
const $=s=>document.querySelector(s), stream=$('#stream'), popup=$('dialog');
const safe=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=name=>name?`<i data-lucide="${name}"></i>`:'';
const icons=()=>window.lucide?.createIcons();
const btn=(a,label,i='',v='',cls='')=>`<button type="button" data-a="${a}" ${a==='close'?'aria-label="Close dialog"':''} data-v="${safe(v)}" class="${cls}">${icon(i)}${safe(label)}</button>`;
// Cut long text at a word, never through one.
const shorten=(text,max)=>{const t=String(text??'').replace(/\s+/g,' ').trim();if(t.length<=max)return t;const cut=t.slice(0,max+1),at=cut.lastIndexOf(' ');return t.slice(0,at>max/2?at:max).replace(/[\s,.;:!?-]+$/,'')+'…'};
const count=(n,one,many=one+'s')=>n+' '+(Number(n)===1?one:many);
// An action nobody has used yet shows its name, never a zero.
const label=(n,name,one,many)=>Number(n)>0?count(n,one,many):name;
const likes=n=>label(n,'Like','like'),replies=n=>label(n,'Reply','reply','replies'),votesOn=(name,n)=>Number(n)>0?name+' '+n:name;
// ROOT_ZOO_TEAM_MARK_20261224: the site's own team logos. The letters or shield sit underneath and
// stay when a team has no logo or the picture does not load.
function mark(team,cls=''){
 const kit=window.TMRTeamLogo,name=String(team??'').trim();
 let src=null;try{src=kit?.urlLight(name)||null}catch{}
 const letters=kit&&name&&/^[A-Z0-9]{2,4}$/i.test(kit.initials(name)||'')?kit.initials(name).toUpperCase():'';
 return `<span class="tlogo${src?' has':''}${cls?' '+cls:''}" aria-hidden="true"><i class="alt">${letters?safe(letters):icon('shield')}</i>${src?`<img loading="lazy" decoding="async" width="24" height="24" alt="" src="${safe(src)}">`:''}</span>`;
}
addEventListener('error',e=>{const img=e.target;if(img?.matches?.('.tlogo img')){img.parentNode.classList.remove('has');img.remove()}},true);
// Two clubs changed their name after the team list was made. Only the words shown change, never the saved value.
const RENAMED={'Utah Hockey Club':'Utah Mammoth','Oakland Athletics':'Athletics'};
const shown=name=>Object.hasOwn(RENAMED,name)?RENAMED[name]:name;
const teamBtn=(name,cls='team',tail='')=>`<button type="button" data-a="team" data-v="${safe(name)}" class="${cls}">${mark(name)}<span class="tname">${safe(shown(name))}</span>${tail}</button>`;
const sportPill=league=>league?`<span class="sport ${/^(nfl|nba|nhl|mlb|ncaaf|ncaab)$/i.test(league)?String(league).toLowerCase():'other'}">${safe(league)}</span>`:'';
const profile=u=>'/profile/?user='+encodeURIComponent(u);
const apiCall=(path,method='GET',body)=>window.api.request(path,{method,...(body?{body}:{})});
// ROOT_ZOO_TABS_20261224: open picks and graded results have a tab each. REAL_CONTENT_FIRST_20261227: All carries both.
const tabs={all:'All',posts:'Posts',picks:'Picks',results:'Results',following:'Following'};
// GAME_ROOMS_20261225: a team hub and a game room both have their own All, Posts, Picks and Results.
const inRoom=()=>Boolean(team||game);
const pickTab=()=>inRoom()?room==='picks'||room==='results':view==='picks'||view==='results';
const feeds={...tabs,teams:'My Teams',trending:'Trending'};
const names={...feeds,saved:'Saved posts',blogs:'Member blogs',drafts:'Private drafts',streaks:'Winning streaks',pickem:'Daily Pick’em'};
let videoUploads=false;
// ROOT_ZOO_PUBLIC_20261224: visiting is true while somebody signed out is browsing. viewer stays null for them.
let visiting=false;
const here=()=>Boolean(viewer||visiting);
const memberOnly=['following','teams','saved','drafts'];
let clubs=[],viewer=null,view='all',team='',query='',generation=0,offset=0,items=[],drafts=[],timer;
let hubs=null,hubLeague='All',room='all';
let game='',gameInfo=null,games=[],allGames=false;
const kind=()=>inRoom()?room:view;
function notify(message,button=''){
 clearTimeout(timer);$('#toast').textContent=message;
 if(button){$('#toast').insertAdjacentHTML('beforeend',button);icons()}
 timer=setTimeout(()=>$('#toast').textContent='',button?10000:4000);
}
function dialog(title,html,look=''){
 popup.className=look;popup.innerHTML=`<div class="stack"><div class="spread"><h2 id="dialogTitle">${safe(title)}</h2>${btn('close','','x','','circle')}</div>${html}<p class="error" role="alert"></p></div>`;
 popup.querySelector('[data-a=close]').setAttribute('aria-label','Close');
 icons();if(!popup.open)popup.showModal();
}
function resetSearch(){
 query='';team='';game='';gameInfo=null;room='all';$('#search input').value='';
 clearTimeout(timer);$('#toast').replaceChildren();
}
const cleanViewer=()=>{resetSearch();window.TMRCoins?.reset();viewer=null;prefs={...PREFS};ctrl=noCtrl();stepped.clear();undoLast=null;mgr=null;about=null;hubs=null;hubLeague='All';for(const k of Object.keys(window.TMRInlineComments?._state||{}))delete window.TMRInlineComments._state[k];visiting=false;document.body.classList.remove('visiting');topDays=[];streakTop=null;games=[];drawGames();proTeaser=null;myScore=null;pickem=null;pastCalls=null;quick=null;quickTake='';welcome=undefined;catalog=null;league='NFL';groupsIn=false;groupsReady=null;videoUploads=false;clubs=[];$('#account').replaceChildren();$('#account').removeAttribute('title');generation++;items=[];drafts=[];popup.close();popup.replaceChildren();window.TMRPoll?.closeVoters();for(const n of ['#side','#right','#compose','#welcome','#daily','#stream','#dock'])$(n).replaceChildren()};
// ROOT_ZOO_PAGES_20261226: a team, game, story, post or board page arrives with its words already in the HTML and says
// which view it is. The feed then opens on that view. Everywhere else the choice is read from the address.
const pageFile=(()=>{try{const p=JSON.parse($('#tmrPage').textContent);if(p.lost===true)p.path=location.pathname;return typeof p.path==='string'&&typeof p.search==='string'?p:null}catch{return null}})();
const pageHere=()=>pageFile?.path===location.pathname;
const asked=()=>{const q=new URLSearchParams(pageHere()?pageFile.search:'');for(const [k,v] of new URLSearchParams(location.search))q.set(k,v);return q};
const pageTitle=document.title;
// The server's words step aside for the live view, and leave with the page. A story keeps its article.
function pageWords(drawn=false){
 if(!pageFile){document.title=(BOARD_TITLES[view]?BOARD_TITLES[view]+' | ':'')+'The Root Zoo | TrustMyRecord';return}
 const on=pageHere()&&!query,body=$('#pageBody'),story=on&&Boolean(body&&'story' in body.dataset&&!(drawn&&shared&&!items.length));
 document.title=on?pageTitle:(BOARD_TITLES[view]?BOARD_TITLES[view]+' | ':'')+'The Root Zoo | TrustMyRecord';
 document.body.classList.toggle('onpage',on);document.body.classList.toggle('onstory',story);
 for(const id of ['pageTop','pageEnd']){const part=$('#'+id);if(part)part.hidden=!on}
 if(!on||drawn){$('#pageAfter')?.remove();if(!story)body?.remove()}
}
const postParam=asked().get('post');
let shared=postParam===null?'':/^[1-9]\d{0,9}$/.test(postParam)&&Number(postParam)<=2147483647?postParam:'invalid';
// SIM_ZOO_BRIDGE_20261224: a simulator result waiting to be talked about. It is plain text that
// tmr-zoo-bridge.js built from checked fields, and it stays put through joining or logging in.
// WIN_RECEIPT_20261224: a winning pick's notice opens its receipt. Only a plain pick number counts.
const receiptParam=asked().get('receipt');
let wonPick=!shared&&/^[1-9]\d{0,9}$/.test(receiptParam||'')&&Number(receiptParam)<=2147483647?receiptParam:'';
// TOOL_ZOO_BRIDGE_20261225: a Model Builder or Trend Spotter result waits the same way under its own name.
const composeParam=asked().get('compose'),draftKind=composeParam==='tool'?'tool':'sim';
let simDraft=!shared&&composeParam===draftKind?window.TMRZooBridge?.take(draftKind)||'':'';
// GAME_ROOMS_20261225: a link to one game's room. Only a plain game id counts.
const validGame=v=>/^[A-Za-z0-9_.:-]{1,80}$/.test(v||'')?v:'';
const roomInUrl=()=>shared||wonPick||simDraft?'':validGame(asked().get('game'));
// WIN_STREAKS_20261225: the full streak board has its own address, choices included, so it can be shared and backed out of.
const STREAK_PICKS={mode:{current:'Active now',best:'All time best'},sport:{all:'All sports',NFL:'NFL',NCAAF:'NCAAF',NBA:'NBA',NCAAB:'NCAAB',NHL:'NHL',MLB:'MLB'},market:{all:'All bets',spread:'Spreads',total:'Totals',moneyline:'Moneylines'}};
// FOUR_PILLARS_20261228: Clubhouse, Contests, Team Clubs and My Locker. Each page in them has its own address.
const BOARD_TITLES={streaks:'Winning Streaks',pickem:'Daily Pick’em',polls:'Opinion Polls',trivia:'Sports Trivia',chat:'Live Chat',compete:'Compete',clubs:'Team Clubs',locker:'My Locker'};
const boardInUrl=()=>{const board=asked().get('board');return !shared&&!roomInUrl()&&Object.hasOwn(BOARD_TITLES,board||'')&&!(board==='locker'&&visiting)?board:''};
const onBoard=()=>Object.hasOwn(BOARD_TITLES,view);
// A team's hub has its own address too.
const teamInUrl=()=>{const name=asked().get('team')||'';return shared||wonPick||simDraft||roomInUrl()||boardInUrl()||!/^[A-Za-z0-9 .&'’-]{2,60}$/.test(name)?'':name};
function boardChoices(){
 const q=asked(),one=(k,first)=>Object.hasOwn(STREAK_PICKS[k],q.get(k)||'')?q.get(k):first;
 return {mode:one('mode','current'),sport:one('sport','all'),market:one('market','all')};
}
let streakBoard={mode:'current',sport:'all',market:'all'},streakTop=null;
const boardQuery=()=>'?board=streaks'+Object.entries(streakBoard).filter(([k,v])=>v!==(k==='mode'?'current':'all')).map(([k,v])=>`&${k}=${v}`).join('');
// PICKEM_VIEW_20261225: the free daily contest has its own page: today's pick, the member's own history and the leaders.
const PICKEM_TABS={today:'Today',history:'My History',leaders:'Leaderboard',shared:'Shared Picks'},PICKEM_WINDOWS={streak:'Current Streak',best:'All-Time Best',week:'This Week'};
// The Leaderboards tab holds every free contest. Each keeps its own score.
const LEADERS={pickem:'Daily Pick’em',trivia:'Trivia',polls:'Opinion Polls'};
let pickemTab='today',pickemWindow='streak',leadersOf='pickem';
const pickemQuery=()=>'?board=pickem'+(pickemTab==='today'?'':'&tab='+pickemTab)+(pickemTab!=='leaders'?'':leadersOf!=='pickem'?'&of='+leadersOf:pickemWindow!=='streak'?'&by='+pickemWindow:'');
const CLUB_TABS={teams:'My Teams',hubs:'Fan Hubs',rooms:'Game Rooms'};
let clubsTab='teams',makeFantasy=false;
const boardAddress=()=>view==='streaks'?boardQuery():view==='pickem'?pickemQuery():view==='polls'?polls.query():view==='trivia'?trivia.query():view==='chat'?chat.query():view==='compete'?'?board=compete':view==='clubs'?'?board=clubs'+(clubsTab==='teams'?'':'&tab='+clubsTab):'?board=locker';
const comeBack=()=>encodeURIComponent('/root-zoo/'+(shared?'?post='+shared:onBoard()?boardAddress():boardInUrl()?'?'+asked():game||roomInUrl()?'?game='+(game||roomInUrl()):team||teamInUrl()?'?team='+encodeURIComponent(team||teamInUrl()):wonPick?'?receipt='+wonPick:simDraft?'?compose='+draftKind:''));
const loginUrl=()=>'/login/?next='+comeBack();
// REFERRAL_20261226: a shared link carries ?ref=<who shared it>. It is kept for 30 days, so it still counts when the
// visitor looks around first and joins later.
const refOk=v=>/^[A-Za-z0-9_.-]{2,40}$/.test(v||'')?v:'';
{const by=refOk(new URLSearchParams(location.search).get('ref'));if(by)try{localStorage.setItem('tmr_ref',JSON.stringify({u:by,at:Date.now()}))}catch{ /* private browsing */ }}
const cameFrom=()=>{try{const r=JSON.parse(localStorage.getItem('tmr_ref'));return Date.now()-r.at<30*864e5?refOk(r.u):''}catch{return ''}};
const joinUrl=()=>'/register/?return='+comeBack()+(cameFrom()?'&ref='+encodeURIComponent(cameFrom()):'');
const joinLinks=()=>`<div class="joinrow"><a class="gold" href="${joinUrl()}">Join Free</a><a class="sub" href="${loginUrl()}">Log In</a></div>`;
// What a visitor may tap without an account. Everything else asks them to join or log in first.
const openToAll=new Set(['pickemMore','call','quickPick','quickRetry','home','view','team','game','streaks','streakPick','pickemView','pickemWindow','clubs','room','hubLeague','comments','pollComments','play','share','sharePoll','receipt','scoreReceipt','saveReceipt','copyReceipt','copyReceiptLink','streakCard','more','next','fresh','retry','customize','menu','cardDo','undoCtrl','explain','explainEnd','gamesAll','prefTab','prefMode','prefSport','prefResetAsk','prefResetNo','prefReset','unrule']);
const askText={reply:'reply to this conversation',pickComments:'reply to this conversation',like:'like posts',pickLike:'like picks',tail:'tail this pick',fade:'fade this pick',follow:'follow this member',bookmark:'save posts',join:'join this fan hub',trivia:'play daily trivia',call:'make your free daily pick',sharePick:'share your pick',write:'post your take',starter:'post your take',callScore:'post your score prediction',sim:'post your take on this matchup',quotePost:'quote this post',quotePick:'post your take on this pick',tool:'post your take on this research',report:'report this',prefTeam:'save your teams'};
for(const a of ['pillar','board','leadersOf'])openToAll.add(a);
Object.assign(askText,{chat:'talk in Live Chat',chatStart:'start a topic',chatQuote:'reply in Live Chat',chatLike:'like this topic',chatLikePost:'like this reply',vote:'vote in polls',poll:'post a poll',locker:'open your locker: saved posts, drafts and your contest history'});
const ask=what=>dialog('Join The Root Zoo','<p>Join free or log in to '+(askText[what]||'reply, vote and like')+'.</p>'+joinLinks());
// HOLD_THE_PICK_20261226: a visitor taps their pick or poll choice first. It is kept in this browser, and sent once
// they have joined or logged in. Nothing is counted before that.
const HELD='tmr.rootZoo.held';
let held=null;
try{held=JSON.parse(localStorage.getItem(HELD))}catch{ /* nothing kept */ }
if(!held||typeof held!=='object'||!(Date.now()-held.at<864e5))held=null;
function hold(what){held=what;try{if(what)localStorage.setItem(HELD,JSON.stringify(what));else localStorage.removeItem(HELD)}catch{ /* private browsing */ }}
const savePrompt=text=>`<div class="savepick" role="status"><b>${text}</b>${joinLinks()}</div>`;
function callBody(value){
 const at=value.indexOf(':'),lined=/^(spread|total)\|(away|home|over|under)\|(-?\d+(?:\.\d+)?)\|(.+)$/.exec(value);
 return lined?{game_id:lined[4],side:lined[2],market_type:lined[1],line:Number(lined[3])}:{side:value.slice(0,at),game_id:value.slice(at+1)};
}
const heldCall=g=>{
 if(!visiting||held?.kind!=='call'||typeof held.v!=='string'||held.day!==pickem?.date)return null;
 const body=callBody(held.v);return body.game_id===String(g.id)?body:null;
};
function holdCall(value){hold({kind:'call',v:value,day:pickem?.date||pacificDay(),from:quick?.surface||pickSurface,at:Date.now()});showPickem();(popup.open?popup:document).querySelector('.savepick')?.scrollIntoView({block:'nearest'})}
document.addEventListener('click',e=>{
 const option=visiting&&e.target.closest?.('.tmrp-opt[data-option-id]'),poll=option&&option.closest('[data-poll-id]');
 if(!poll||poll.dataset.closed==='1'||poll.dataset.closed==='true'||option.getAttribute('aria-disabled')==='true')return;
 e.preventDefault();e.stopPropagation();
 for(const o of poll.querySelectorAll('.tmrp-opt'))o.classList.toggle('is-selected',o===option);
 hold({kind:'poll',poll:poll.dataset.pollId,option:option.dataset.optionId,at:Date.now()});
 for(const old of document.querySelectorAll('.savepick.vote'))old.remove();
 poll.insertAdjacentHTML('afterend',savePrompt('Save your vote &amp; join the conversation').replace('savepick','savepick vote'));
 poll.nextElementSibling.scrollIntoView({block:'nearest'});
},true);
// Sends what this person tapped before joining. A choice already on the account is never replaced.
async function sendHeld(){
 const kept=held;if(!kept)return '';hold(null);
 try{
  if(kept.kind==='poll'){
   const id=Number(kept.poll),d=await apiCall('/polls/'+id),poll=d.poll||d;
   if(poll.user_vote!=null)return '';
   await apiCall('/polls/'+id+'/vote','POST',{option_id:Number(kept.option)});
   return 'Your vote is in.';
  }
  if(kept.kind!=='call'||typeof kept.v!=='string')return '';
  if(kept.day!==pacificDay())return 'Your pick was for yesterday’s games. Today’s games are ready.';
  const body=callBody(kept.v),g=(await apiCall('/root-zoo/daily-pickem')).games?.find(x=>String(x.id)===body.game_id);
  if(!g||(body.market_type?g[body.market_type==='total'?'totals':'spread']?.my_call:g.my_call))return '';
  const now=await apiCall('/root-zoo/daily-pickem/pick','POST',body),mine=now.games?.find(x=>String(x.id)===body.game_id),call=mine&&callsOn(mine).at(-1);
  if(call)track('pickem_submitted',kept.from,{market:body.market_type||'moneyline',sport:mine.sport});
  return call?`Your pick is saved. You’re on ${call.what}.`:'Your pick is saved.';
 }catch(err){return err?.status>=400&&err.status<500?'Your pick could not be saved: '+(err.message||'please try again.'):'Your pick could not be saved. Please tap it again.'}
}
function guest(message='Sign in with your existing TMR account to join the conversation.'){
 cleanViewer();$('#start').hidden=false;$('#start').innerHTML=`<h2>Welcome to The Root Zoo</h2><p>The TrustMyRecord sports social network for fan hubs, discussions, blogs, photos, videos and polls.</p><p>${safe(message)}</p><a class="gold" href="${loginUrl()}">Sign in</a> <a href="/feed/">See TMR Activity</a>`;
}
// SESSION_RESILIENCE_20261224: only a real answer of "no" from the server ends in the sign in card. A timeout, a
// dropped connection, a server error, or a sign in that could not be renewed right now is a delay, not a sign out.
const turnedAway=e=>!e?.backendDown&&(e?.status===403||e?.status===401&&!(api.refreshToken&&api._rejectedRefresh!==api.refreshToken&&api.isAccessTokenExpired()));
const slowCard=()=>`<h2>Taking longer than usual</h2><p style="margin:8px 0 16px">This page did not load in time. Check your connection, then try again.</p>${btn('retry','Retry','rotate-cw','','gold')}`;
function slow(){
 cleanViewer();$('#start').hidden=false;$('#start').innerHTML=slowCard();icons();
}
// The site's own start up check can go on for most of a minute on a bad line. Eight seconds is enough here: every
// request below has its own time limit and says so when it runs out.
const within=(ms,job)=>Promise.race([job,new Promise(done=>setTimeout(done,ms))]);
const knownMember=()=>auth.currentUser||within(5000,new Promise(done=>window.addEventListener('tmr-auth-changed',done,{once:true})));
// Starts over in place. The page address, a shared post, a receipt or a waiting draft all stay as they were.
function startOver(){
 $('#start').textContent='Loading The Root Zoo…';
 if(!window.auth?.currentUser)return location.reload();
 return start();
}
function avatar(username){
 if(!username||!window.api?.baseUrl)return '<span class="av" aria-hidden="true"></span>';
 return `<img class="av" alt="" src="${safe(window.api.baseUrl)}/users/${encodeURIComponent(username)}/avatar?s=96">`;
}
// ROOT_ZOO_WELCOME_20261224: "Personalize Your Root Zoo" in All only for a member with no team yet, and
// "Who to follow" in an empty Following tab. Nothing is drawn until the answers are in, so nothing flashes.
const LEAGUES=['NFL','NBA','NHL','MLB'];
let welcome,catalog=null,league='NFL',groupsIn=false;
const favorites=()=>Array.isArray(viewer?.favorite_teams)?viewer.favorite_teams.filter(t=>typeof t==='string'&&t.length<=80):[];
const myTeams=()=>[...new Set([...favorites(),...clubs.filter(t=>t.joined).map(t=>t.team)])];
const welcomeKey=()=>'tmr_zoo_welcome_'+Number(viewer.id);
const welcomeOver=()=>{try{return localStorage.getItem(welcomeKey())==='done'}catch{return viewer.welcomeOver===true}};
function welcomeDone(){viewer.welcomeOver=true;try{localStorage.setItem(welcomeKey(),'done')}catch{}}
const allSet=()=>Boolean(myTeams().length&&welcome?.following>0);
const welcomeHere=()=>Boolean(viewer)&&!visiting&&gamesHere()&&groupsIn&&!myTeams().length&&!viewer.welcomeOver&&!welcomeOver();
const teamList=()=>(catalog||[]).filter(s=>LEAGUES.includes(s.label)).flatMap(s=>s.teams.map(t=>({name:String(t.name),league:s.label})));
function teamTiles(){
 const find=($('#teamFind')?.value||'').trim().toLowerCase(),mine=new Set(clubs.filter(t=>t.joined).map(t=>t.team)),fav=new Set(favorites());
 return teamList().filter(t=>find?(t.name+' '+shown(t.name)).toLowerCase().includes(find):t.league===league).map(t=>{
  const on=mine.has(t.name)||fav.has(t.name),name=shown(t.name);
  return `<button type="button" data-a="teamPick" data-v="${safe(t.name)}" class="${on?'on':''}" aria-pressed="${on}" aria-label="${safe(name)}" title="${safe(name)}"${fav.has(t.name)?' disabled':''}>${mark(t.name)}<span>${safe(shortTeam(name))}</span>${icon('check')}</button>`;
 }).join('')||'<p class="muted" role="status">No team found</p>';
}
function drawTeams(top){
 const strip=$('#teamStrip');if(!strip)return;
 strip.innerHTML=teamTiles();if(top)strip.scrollLeft=0;
 const typed=Boolean($('#teamFind').value.trim());
 for(const b of document.querySelectorAll('#welcome [data-a=league]')){const on=!typed&&b.dataset.v===league;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}
 icons();
}
function suggestRow(m){
 const r=m.record,on=m.is_following===true;
 return `<li><a href="${profile(m.username)}">${avatar(m.username)}<span class="who2"><b>${safe(m.display_name||m.username)}</b>${r&&r.won+r.lost+(r.push||0)>0?verified(r):`<small>${safe(m.reason)}</small>`}</span>${m.favorite_team&&m.favorite_team_known===true?`<span class="flair static" title="${safe(shown(m.favorite_team))}">${mark(m.favorite_team)}<span class="tname">${safe(shown(m.favorite_team))}</span></span>`:''}</a><button type="button" data-a="suggest" data-v="${Number(m.user_id)}" class="follow${on?' joined':''}" aria-pressed="${on}" aria-label="Follow ${safe(m.display_name||m.username)}">${on?'Following':'Follow'}</button></li>`;
}
const suggestList=n=>`<ul class="picks2">${welcome.members.slice(0,n).map(suggestRow).join('')}</ul><p class="muted fine">Following someone also turns on their pick alerts.</p>`;
function welcomeCard(){
 return `<section class="card onb" aria-labelledby="onbTitle"><div class="onbhead"><h2 id="onbTitle">Personalize Your Root Zoo</h2>${btn('welcomeSkip',allSet()?'Done':'Skip for now','','','skip')}</div>
 <h3>Pick your teams</h3><div class="onbtools"><div class="pills" role="group" aria-label="League">${LEAGUES.map(l=>`<button type="button" data-a="league" data-v="${l}" class="${l===league?'on':''}" aria-pressed="${l===league}">${l}</button>`).join('')}</div><input id="teamFind" type="search" autocomplete="off" maxlength="40" placeholder="Find a team" aria-label="Find a team"></div>
 <div id="teamStrip" role="group" aria-label="Teams"></div>
 ${welcome.members.length?`<h3>Follow active members</h3>${suggestList(4)}`:''}</section>`;
}
function showWelcome(){
 const host=$('#welcome');if(!host)return;
 const on=welcomeHere()&&Boolean(welcome&&catalog)&&welcome.following!==null;
 if(!on)return host.replaceChildren();
 // Already up: leave it alone, so a refresh of the feed never moves the member's place in it.
 if(host.childElementCount)return;
 host.innerHTML=welcomeCard();drawTeams(true);
}
async function loadWelcome(){
 if(!welcomeHere())return;
 const who=viewer;
 try{
  if(!welcome){const d=await apiCall('/root-zoo/suggested-members');if(who!==viewer)return;welcome=d}
  if(welcome.following===null)return;
  if(!catalog){const d=await apiCall('/teams/catalog');if(who!==viewer)return;catalog=d.sports}
  showWelcome();
 }catch{}
}
async function whoToFollow(ticket){
 const who=viewer;
 try{
  const d=await apiCall('/root-zoo/suggested-members');
  if(ticket!==generation||who!==viewer||!d.members.length)return;
  welcome=d;
  stream.innerHTML=`<section class="card onb" aria-labelledby="whoTitle"><div class="onbhead"><h2 id="whoTitle">Who to follow</h2></div><p class="muted">Follow a few active members. Their posts and public picks show up here.</p>${suggestList(5)}<div class="onbend">${btn('view','Show my feed','users','following','gold')}${btn('home','Explore All','house','','sub')}</div></section>`;
  onbTally();icons();
 }catch{}
}
// Keeps the buttons around the lists honest after each tap.
function onbTally(){
 const skip=$('#welcome .skip'),feed=stream.querySelector('.onbend [data-a=view]');
 if(allSet())welcomeDone();
 if(skip)skip.textContent=allSet()?'Done':'Skip for now';
 if(feed)feed.hidden=!welcome.members.some(m=>m.is_following);
}
// One place for every follow change, so posts and suggestions always agree.
function followed(user,active,person=true){
 for(const post of items.filter(x=>Number(x.user_id)===Number(user))){
  post.is_following=active;
  const control=$('#post-'+post.id+' [data-a=follow]');
  if(control)control.outerHTML=followButton(post);
 }
 if(!welcome||welcome.following===null)return;
 if(person)welcome.following=Math.max(0,welcome.following+(active?1:-1));
 const m=welcome.members?.find(x=>Number(x.user_id)===Number(user));if(m)m.is_following=active;
 for(const b of document.querySelectorAll('[data-a=suggest]'))if(Number(b.dataset.v)===Number(user)){b.textContent=active?'Following':'Follow';b.classList.toggle('joined',active);b.setAttribute('aria-pressed',active)}
 onbTally();
}
async function followSuggested(user){
 const m=welcome?.members.find(x=>Number(x.user_id)===user),who=viewer;if(!m)return;
 const active=!m.is_following;
 await atOnce('follow'+user,()=>followed(user,active),()=>followed(user,!active),()=>apiCall('/social/follow/'+user,active?'POST':'DELETE'),
  ()=>notify((active?'Following @':'Unfollowed @')+m.username));
}
// ONE_TAP_20261226: Follow, Like, Tail and Fade change on the screen at once and are put back if the server says no.
// A second tap on the same thing waits for the first answer.
const inFlight=new Set();
async function atOnce(key,show,undo,send,then){
 if(inFlight.has(key))return;
 inFlight.add(key);const who=viewer;
 try{
  show();
  let d;
  try{d=await send()}catch(err){if(who===viewer)undo(err);throw err}
  if(who===viewer)await then?.(d);
 }finally{inFlight.delete(key)}
}
function drawLike(p){
 const old=$('#post-'+p.id+' .actions [data-a=like]');if(!old)return;
 const on=old===document.activeElement,box=old.parentElement;
 old.outerHTML=btn('like',likes(p.likes_count),'heart',p.id,p.liked?'active':'');icons();
 if(on)box.querySelector('[data-a=like]')?.focus({preventScroll:true});
}
async function pickTeam(name,b){
 const who=viewer,joined=!clubs.find(t=>t.team===name)?.joined;
 await apiCall('/root-zoo/teams','PUT',{team:name,joined});
 if(who!==viewer)return;
 const club=clubs.find(t=>t.team===name);
 if(club)club.joined=joined;else clubs.push({team:name,posts:0,joined});
 b.classList.toggle('on',joined);b.setAttribute('aria-pressed',joined);
 chrome();onbTally();notify(shown(name)+(joined?' added to My Teams':' removed from My Teams'));
}
document.addEventListener('input',e=>{if(e.target.id==='teamFind')drawTeams(true)});
// CUSTOMIZE_20261226: what this reader wants in the feed. Everyone starts calm. A member's choices follow the account,
// a visitor's stay in this browser.
const PREFS={posts:true,picks:true,polls:true,games:true,daily:true,sport:'all'};
const PREF_ROWS=[['posts','Posts & Takes','message-circle'],['picks','Verified Picks & Results','ticket-check'],['polls','Polls & Daily Trivia','chart-column'],['games','Today’s Games Strip','calendar-days'],['daily','Daily Pick’em Card','trophy'],['streaks','Streak Alerts','flame']];
const PREF_SPORTS=['all','NFL','NBA','MLB','NHL','College'];
let prefs={...PREFS},prefLine=Promise.resolve(),prefEdits=0,saving=0;
const prefsKey=()=>'tmr_zoo_prefs_'+(viewer?Number(viewer.id):'guest');
const cleanPrefs=v=>Object.fromEntries(Object.entries(PREFS).map(([k,d])=>[k,k==='sport'?PREF_SPORTS.includes(v?.sport)?v.sport:d:typeof v?.[k]==='boolean'?v[k]:d]));
function keepPrefs(){try{localStorage.setItem(prefsKey(),JSON.stringify(prefs))}catch{}}
function openPrefs(){
 prefEdits=0;prefs={...PREFS};
 try{const own=localStorage.getItem(prefsKey())||localStorage.getItem('tmr_zoo_prefs_guest');if(own)prefs=cleanPrefs(JSON.parse(own))}catch{}
 openCtrl();
}
const samePrefs=(a,b)=>Object.keys(PREFS).every(k=>k==='sport'||a[k]===b[k]);
// Another device may have changed them. The feed never waits for this answer, and a tap made meanwhile wins.
async function freshPrefs(){
 const who=viewer;if(!who)return;
 freshCtrl();
 try{
  const d=await apiCall('/root-zoo/preferences');
  if(who!==viewer||prefEdits||!d.saved)return;
  const was=prefs;prefs=cleanPrefs(d.prefs);if(!ctrl.on)ctrl.sports=oldSport();keepPrefs();
  if(!samePrefs(was,prefs))applyPrefs(was);
 }catch{}
}
// FEED_CONTROLS_20261226: what this reader hid, muted or wants less of. The server keeps a member's list and applies it
// before it cuts a page; a visitor's list stays in this browser. Nobody else is ever told.
const SPORTS6={NFL:'NFL',NBA:'NBA',MLB:'MLB',NHL:'NHL',NCAAF:'College Football',NCAAB:'College Basketball'};
const arr=v=>Array.isArray(v)?v:[],noCtrl=()=>({on:true,hidden:[],types:[],fewer:[],sports:[],muted:[]});
let ctrl=noCtrl(),ctrlEdits=0,undoLast=null,feedAsOf=0,picksAsOf=0,about=null,prefTab='content',mgr=null;
const stepped=new Set();
const ctrlKey=()=>'tmr_zoo_ctrl_'+(viewer?Number(viewer.id):'guest');
const cleanCtrl=d=>({on:d?.on!==false,hidden:arr(d?.hidden).filter(h=>typeof h?.key==='string'),types:arr(d?.types).filter(t=>typeof t==='string'),fewer:arr(d?.fewer).filter(t=>typeof t==='string'),sports:arr(d?.sports).filter(s=>Object.hasOwn(SPORTS6,s)),muted:arr(d?.muted).filter(m=>Number(m?.user_id)>0)});
const keepCtrl=()=>{try{localStorage.setItem(ctrlKey(),JSON.stringify(ctrl))}catch{}};
// The single sport chosen before there were several.
const oldSport=()=>prefs.sport==='all'?[]:prefs.sport==='College'?['NCAAF','NCAAB']:[prefs.sport];
function openCtrl(){
 ctrlEdits=0;ctrl=noCtrl();stepped.clear();undoLast=null;mgr=null;feedAsOf=picksAsOf=0;
 let own=null;try{own=JSON.parse(localStorage.getItem(ctrlKey()))}catch{}
 if(own)ctrl=cleanCtrl(own);else ctrl.sports=oldSport();
}
const ctrlMark=c=>JSON.stringify([c.on,c.hidden.map(h=>h.key).sort(),[...c.types].sort(),[...c.fewer].sort(),[...c.sports].sort(),c.muted.map(m=>Number(m.user_id)).sort()]);
async function freshCtrl(){
 const who=viewer;let d;
 try{d=await apiCall('/root-zoo/controls')}catch(e){if(e?.status!==404)return;d={on:false}}
 if(who!==viewer||ctrlEdits)return;
 const was=ctrlMark(ctrl);
 ctrl=d.on===false?{...noCtrl(),on:false,sports:oldSport()}:cleanCtrl(d);keepCtrl();
 if(ctrlMark(ctrl)!==was){redrawHead();drawGames();showPickem();load(false,true)}
}
// Choices reach the account in the order they were made.
function save(path,body){
 const who=viewer;if(!who)return;
 saving++;
 prefLine=prefLine.then(()=>who===viewer?apiCall(path,'PUT',body):null).catch(()=>{if(who===viewer)notify('Saved on this device. We could not reach your account just now.')}).finally(()=>{saving--});
}
// One choice, written the way the server writes it. `on:false` takes it back.
function rule({action,key,on=true,label=''}){
 const put=(k,same,item)=>{ctrl[k]=ctrl[k].filter(x=>!same(x));if(on)ctrl[k].unshift(item)};
 if(action==='hide')put('hidden',h=>h.key===key,{key,label});
 else if(action==='mute')put('muted',m=>Number(m.user_id)===Number(key),{user_id:Number(key),username:label,display_name:label});
 else if(action==='fewer')put('fewer',t=>t===key,key);
 else if(action==='type'&&['posts','picks','games','daily'].includes(key)){prefs={...prefs,[key]:!on};prefEdits++;keepPrefs()}
 else if(action==='type')put('types',t=>t===key,key);
 ctrlEdits++;keepCtrl();
}
function decide(body){rule(body);if(ctrl.on)save('/root-zoo/controls',body)}
// The switches shape All; polls and trivia also show on Posts and Following. The sports cover every main tab.
const mainFeed=()=>Boolean(tabs[view])&&!inRoom()&&!query&&!shared;
const wants=k=>!mainFeed()||(k==='polls'||view==='all'?prefs[k]:true);
const sportIn=(league,list)=>{
 const s=String(league||'').toUpperCase();
 if(!/^(NCAA|CFB|CBB|COLLEGE)/.test(s))return list.includes(s);
 const b=/NCAAB|CBB|BASKET/.test(s),f=/NCAAF|CFB|FOOT/.test(s);
 return list.some(x=>x==='NCAAB'?b||!f:x==='NCAAF'?f||!b:false);
};
const sportOn=()=>ctrl.sports.length>0&&mainFeed();
const inSport=league=>!sportOn()||sportIn(league,ctrl.sports);
const less=type=>ctrl.fewer.includes('type:'+type);
const lessSport=league=>ctrl.fewer.some(t=>t.startsWith('sport:')&&sportIn(league,[t.slice(6)]));
const postType=p=>p.author_persona||p.author_is_official_bot===true?'community':p.title?'blogs':'posts';
const dayKey=c=>'day:'+Number(c.user_id)+':'+String(c.day).slice(0,10);
const SWITCH={posts:'posts',blogs:'posts',picks:'picks',polls:'polls',trivia:'polls'};
// Is this card out of the reader's feed? A hidden card or a muted member is gone everywhere, a kind of card only from
// the main feed. A post opened by its own link always shows.
function gone(key,by,type){
 if(!key||shared&&key==='post:'+shared)return false;
 if(stepped.has(key)||ctrl.hidden.some(h=>h.key===key)||Number(by)&&ctrl.muted.some(m=>Number(m.user_id)===Number(by)))return true;
 if(type==='streaks'||key.startsWith('contest:'))return ctrl.types.includes(type);
 if(type==='daily')return ctrl.types.includes(type)||!prefs.daily;
 if(!mainFeed())return false;
 return ctrl.types.includes(type)||type==='community'&&key.startsWith('post:')&&!wants('posts')||(SWITCH[type]?!wants(SWITCH[type]):type==='games'&&!prefs.games);
}
const postGone=p=>gone('post:'+Number(p.id),p.user_id,postType(p)),dayGone=c=>gone(dayKey(c),c.user_id,'picks');
function fitPosts(rows){
 const mine=new Set(myTeams()),kept=rows.filter(p=>!postGone(p)&&!strayShare(p)&&(inSport(p.sport)||mine.has(p.context_team)));
 if(viewer||!ctrl.fewer.length)return kept;
 const low=p=>Number(less(postType(p))||lessSport(p.sport));
 return kept.sort((a,b)=>low(a)-low(b));
}
function fitPicks(c){
 const picks=c.picks.filter(p=>inSport(p.league));if(picks.length===c.picks.length)return c;
 const n=s=>picks.filter(p=>p.status===s).length;
 return {...c,picks,entered:picks.length,open:n('open'),won:n('won'),lost:n('lost'),push:n('push'),day_units:null};
}
const sportWords=()=>ctrl.sports.length>2?ctrl.sports.length+' sports':ctrl.sports.map(s=>({NCAAF:'College FB',NCAAB:'College BB'})[s]||s).join(', ');
const customizeBtn=()=>btn('customize',ctrl.sports.length?'Customize · '+sportWords():'Customize','sliders-horizontal','','tune').replace('<button ',`<button aria-haspopup="dialog" aria-label="Customize my feed${ctrl.sports.length?', showing '+sportWords():''}" `);
// The extras stay one tap away without taking up the feed.
const sportChip=()=>ctrl.sports.length&&tabs[view]&&!inRoom()&&!query?`<nav class="quick" aria-label="Your feed">${btn('prefSport',sportWords()+' only','x','all','only').replace('<button ',`<button aria-label="Showing ${sportWords()} only. Show all sports" `)}</nav>`:'';
const PILLARS={clubhouse:['Clubhouse','messages-square','Live chat, polls, posts'],contests:['Contests','trophy','Pick’em, trivia, compete'],clubs:['Team Clubs','users-round','Teams, hubs, game rooms'],locker:['My Locker','lock-keyhole','Profile, saved, drafts']};
const pillarNow=()=>inRoom()||view==='clubs'||view==='teams'?'clubs':['pickem','trivia','streaks','compete'].includes(view)?'contests':['locker','saved','drafts'].includes(view)?'locker':'clubhouse';
const pillarBtn=(k,cls='')=>{
 const [name,pic,note]=PILLARS[k],on=k===pillarNow();
 return `<button type="button" data-a="pillar" data-v="${k}" class="${cls}${on?' on':''}"${on?' aria-current="true"':''}>${icon(pic)}${cls?`<span><b>${name}</b><small>${note}</small></span>${k==='contests'?pickemPill():''}`:name.replace('Team ','').replace('My ','')}</button>`;
};
const pillarNav=()=>Object.keys(PILLARS).map(k=>pillarBtn(k,'menu pillar')).join('');
const dockNav=middle=>pillarBtn('clubhouse')+pillarBtn('contests')+middle+pillarBtn('clubs')+pillarBtn('locker');
// The pages inside the pillar being looked at.
function subNav(){
 const at=pillarNow(),leaders=view==='streaks'||view==='pickem'&&pickemTab==='leaders';
 const tab=(a,v,name,on)=>btn(a,name,'',v,on?'on':'').replace('<button ',`<button${on?' aria-current="page"':''} `);
 const rows={
  clubhouse:()=>tab('view','all','Feed',view==='all')+tab('board','chat','Live Chat',view==='chat')+tab('view','trending','Debates',view==='trending')+tab('board','polls','Opinion Polls',view==='polls')+['posts','picks','results',visiting?'':'following'].filter(Boolean).map(k=>tab('view',k,tabs[k],view===k)).join(''),
  contests:()=>tab('pickemView','today','Daily Pick’em',view==='pickem'&&['today','history'].includes(pickemTab))+tab('pickemView','shared','Shared Picks',view==='pickem'&&pickemTab==='shared')+tab('board','trivia','Trivia',view==='trivia')+tab('pickemView','leaders','Leaderboards',leaders)+tab('board','compete','Compete',view==='compete'),
  clubs:()=>Object.entries(CLUB_TABS).map(([k,name])=>tab('board','clubs:'+k,name,view==='clubs'?clubsTab===k:k===(game?'rooms':team?'hubs':'teams'))).join(''),
  locker:()=>tab('board','locker','My Profile',view==='locker')+tab('view','saved','Saved',view==='saved')+tab('view','drafts','Drafts',view==='drafts')
 };
 const bar=`<nav class="subnav" aria-label="${PILLARS[at][0]}">${rows[at]()}</nav>`;
 // ONE_TAB_BAR_20261228: Customize shapes the feed, so it sits at the end of the row wherever a feed is showing.
 return tabs[view]&&!inRoom()?`<div class="subrow">${bar}${customizeBtn()}</div>`:bar;
}
// On a phone the row is wider than the screen, so bring the open page's tab into view.
function showTab(){const on=$('#compose .subnav .on'),row=on?.parentElement;if(!row)return;const a=on.getBoundingClientRect(),b=row.getBoundingClientRect();if(a.right>b.right-24||a.left<b.left)row.scrollLeft+=a.left-b.left-(b.width-a.width)/2}
const filterHead=()=>query||['teams','blogs'].includes(view)?`<div class="spread filter"><h2>${safe(query||names[view])}</h2>${btn('home','Clear','x')}</div>`:'';
const boardHead=()=>view==='streaks'?streakHead():view==='pickem'?pickemHead():view==='polls'?polls.head():view==='trivia'?trivia.head():view==='chat'?chat.head():view==='compete'?competeHead():view==='clubs'?clubsHead():view==='locker'?lockerHead():game?gameHead():hubHead();

// THE CARD MENU. Every card carries what it is, who made it and its kind; the menu reads that and nothing else.
const tagged=(key,by,who,type,sport)=>` data-key="${safe(key)}" data-by="${Number(by)||''}" data-who="${safe(who||'')}" data-type="${type}" data-sport="${safe(sport||'')}"`;
const dots=what=>btn('menu','','ellipsis','','dots').replace('<button ',`<button aria-haspopup="menu" aria-expanded="false" aria-label="Options for ${safe(what)}" `);
const TYPE_NAMES={posts:'posts',picks:'verified picks',polls:'polls',trivia:'trivia',streaks:'streak alerts',community:'TMR community cards',blogs:'member stories',games:'Today’s Games',daily:'Daily Pick’em',pickem:'Daily Pick’em'};
const HIDE_ONE={post:'Hide this post',day:'Hide these picks',poll:'Hide this poll',game:'Hide this game',trivia:'Hide trivia today',streaks:'Hide streaks today',pickem:'Hide Pick’em today',pro:'Hide this card today',contest:'Hide this card today'};
const HID={post:'Post hidden',day:'Picks hidden',poll:'Poll hidden',game:'Game hidden',trivia:'Trivia hidden for today',streaks:'Streaks hidden for today',pickem:'Pick’em hidden for today',pro:'Card hidden for today',contest:'Card hidden for today'};
const oneSport=league=>{const m=Object.keys(SPORTS6).filter(s=>sportIn(league,[s]));return m.length===1?m[0]:''};
function menuRows(c){
 const kind=c.key.split(':')[0],own=viewer&&Number(c.by)===Number(viewer.id),rows=[];
 const row=(v,i,title,note='')=>rows.push(`<button type="button" role="menuitem" tabindex="-1" data-a="cardDo" data-v="${v}">${icon(i)}<span><b>${safe(title)}</b>${note?`<small>${safe(note)}</small>`:''}</span></button>`);
 if(ctrl.on){
  row('hide','eye-off',c.type==='blogs'?'Hide this story':HIDE_ONE[kind]);
  // A kind of card is only worth choosing where that choice shows: the main feed, and the side column for streaks.
  const kindCounts=['streaks','daily'].includes(c.type)||mainFeed()&&(view==='all'||!['posts','picks','blogs','community'].includes(c.type));
  if(kindCounts&&kind!=='contest'&&kind!=='pro'){
   const s=kind==='post'||kind==='day'||kind==='game'||kind==='poll'?oneSport(c.sport):'';
   row('fewer','trending-down','See fewer like this',s&&!ctrl.sports.length?'Less '+SPORTS6[s]+' in your feed':c.type==='daily'?'A smaller Pick’em card':'Fewer '+TYPE_NAMES[c.type]+' in your feed');
  }
  if(kindCounts||kind==='contest')row('type','circle-minus','Hide '+(['games','daily'].includes(c.type)?'':'all ')+TYPE_NAMES[c.type]);
  if(!own&&Number(c.by)){row('mute','volume-x','Mute @'+c.who,'They are not told');}
 }
 if(!own&&['post','day','poll'].includes(kind)&&(ctrl.on||kind==='post'))row('report','flag',kind==='post'?'Report post':kind==='poll'?'Report poll':'Report picks');
 if(!own&&viewer&&Number(c.by))row('block','ban','Block @'+c.who);
 if(kind==='post'&&viewer&&(own||items.find(x=>'post:'+x.id===c.key)?.can_remove))row('remove','trash-2','Remove post');
 return rows.join('');
}
function closeMenu(back){
 const m=$('#cardMenu');if(!m)return;
 m.remove();$('#menuShade')?.remove();
 const from=about?.from;from?.setAttribute('aria-expanded','false');if(back)from?.focus({preventScroll:true});
}
// A small panel by its button on a wide screen, a sheet from the bottom on a phone.
function floatPanel(from,html,role,label){
 closeMenu();
 document.body.insertAdjacentHTML('beforeend',`<div id="menuShade"></div><div id="cardMenu" role="${role}" aria-label="${safe(label)}" tabindex="-1">${html}</div>`);
 const m=$('#cardMenu'),r=from.getBoundingClientRect();icons();from.setAttribute('aria-expanded','true');
 if(innerWidth>650){
  const up=r.bottom+m.offsetHeight+12>innerHeight&&r.top>m.offsetHeight+80;
  m.style.left=Math.max(8,Math.min(r.right-m.offsetWidth,document.documentElement.clientWidth-m.offsetWidth-8))+scrollX+'px';
  m.style.top=(up?r.top-m.offsetHeight-6:r.bottom+6)+scrollY+'px';
 }
 return m;
}
// CASUAL_FANS_20261226: what the numbers on a card mean, for someone who has never placed a bet.
const helpBtn=btn('explain','','circle-help','','why').replace('<button ','<button aria-haspopup="dialog" aria-expanded="false" aria-label="What do these numbers mean?" ');
function explain(b){
 if($('#cardMenu')&&about?.from===b)return closeMenu(true);
 closeMenu();about={from:b};
 floatPanel(b,`<h2>What the numbers mean</h2><dl><dt>Verified Record</dt><dd>Every pick is locked before the game starts and graded automatically. Losses stay on the record.</dd><dt>31–24–1</dt><dd>31 wins, 24 losses, 1 tie.</dd><dt>+5.20u</dt><dd>Units won or lost. One unit is one standard pick, so +5.20u is 5.20 picks ahead.</dd><dt>−110 or +150</dt><dd>The price of a pick. −110 means risk 110 to win 100. +150 means risk 100 to win 150.</dd><dt>ROI</dt><dd>Profit compared with the amount risked. +8% is 8 cents ahead for every dollar.</dd></dl><p>You never have to bet to post, vote or make a call.</p>${btn('explainEnd','Got it','','','gold')}`,'dialog','What the numbers mean').focus({preventScroll:true});
}
function openMenu(b){
 const again=$('#cardMenu')&&about?.from===b;if(again)return closeMenu(true);
 const el=b.closest('[data-key]');if(!el)return;
 const c={...el.dataset,el,from:b},rows=menuRows(c);if(!rows)return;
 closeMenu();about=c;
 const m=floatPanel(b,rows,'menu',b.getAttribute('aria-label'));
 m.querySelector('button').focus({preventScroll:true});
}
document.addEventListener('keydown',e=>{
 const m=$('#cardMenu');if(!m)return;
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();return closeMenu(true)}
 if(e.key==='Tab')return closeMenu(true);
 const all=[...m.querySelectorAll('[role=menuitem]')],at=all.indexOf(document.activeElement);
 const to={ArrowDown:at+1,ArrowUp:at-1,Home:0,End:all.length-1}[e.key];
 if(to===undefined||!all.length)return;
 e.preventDefault();all[(to+all.length)%all.length].focus({preventScroll:true});
},true);
document.addEventListener('pointerdown',e=>{if($('#cardMenu')&&!e.target.closest('#cardMenu,#menuShade')&&!about?.from.contains(e.target))closeMenu()});
document.addEventListener('click',e=>{if(e.target.id==='menuShade')closeMenu()});
addEventListener('resize',()=>closeMenu());
// What was hidden leaves at once and stays in the page, so Undo puts it back in the same place.
function sweep(){
 const left={post:0,day:0};
 for(const el of stream.querySelectorAll('[data-key]')){
  const {key,by,type}=el.dataset,off=gone(key,by,type),kind=key.split(':')[0];
  if(off&&!el.hidden&&!stepped.has(key)&&kind in left)left[kind]++;
  el.hidden=off;
 }
 for(const c of pickQueue){const off=dayGone(c);if(off&&!c.off)left.day++;c.off=off}
 // The account's next page is counted without the cards that just left it.
 if(viewer&&ctrl.on){offset=Math.max(0,offset-left.post);pickOffset=Math.max(0,pickOffset-left.day)}
 for(const g of stream.querySelectorAll('.pickgroup')){const n=[...g.querySelectorAll('[data-key]')].filter(x=>!x.hidden).length;g.hidden=!n;const word=g.querySelector('summary .show');if(word&&n)word.textContent='Show '+n}
 for(const c of document.querySelectorAll('.contest[data-key]'))c.hidden=gone(c.dataset.key,0,'community');
 quietReplies();drawGames();showPickem();if($('#right').childElementCount)sidebar();
 $('#tuned')?.remove();
 const cards=[...stream.querySelectorAll('[data-key]')];
 if(cards.length&&cards.every(x=>x.hidden)){
  if(stream.querySelector('[data-a=next]'))load(true);
  else stream.insertAdjacentHTML('afterbegin',`<div class="card blank" id="tuned"><h2>That’s everything here</h2><p>You have hidden the rest of this page. Change what your feed shows any time.</p><div class="blankacts">${btn('customize','Customize','sliders-horizontal','','gold')}</div></div>`);
 }
 icons();
}
// Replies from a muted member leave too, wherever a thread is open.
function quietReplies(){
 const names=new Set(ctrl.muted.map(m=>String(m.username||'').toLowerCase()));
 for(const c of stream.querySelectorAll('.ic-c,.said')){
  const link=c.querySelector('a[href*="user="]')?.getAttribute('href').split('user=')[1]||'';
  let who='';try{who=decodeURIComponent(link.split('&')[0]).toLowerCase()}catch{}
  const off=names.has(who);if(c.hidden!==off)c.hidden=off;
 }
}
new MutationObserver(()=>{if(ctrl.muted.length)quietReplies()}).observe(stream,{childList:true,subtree:true});
function undoable(text,undo,keys){
 undoLast=undo;
 notify(text+' · ',btn('undoCtrl','Undo','undo-2','','undo'));
 if(keys)$('#toast button')?.focus({preventScroll:true});
}
// Undo puts the card back where it was, or reads the feed again when the page has moved on since.
function undoStep(body,step,at){
 return async()=>{
  if(step)stepped.delete(step);
  if(body)decide({...body,on:false});
  if(at===generation)sweep();else await load(false,true);
 };
}
async function cardDo(v,keys){
 const c=about;if(!c)return;closeMenu();
 const {key,by,who,type,sport,el}=c,kind=key.split(':')[0];
 const label=shorten((el.querySelector('.recap b,.lockline p,.postbody,.story h2,.pcpick,h2,.pline b,.gtile')?.textContent||HIDE_ONE[kind]).replace(/\s+/g,' ').trim(),90);
 const name=(who?'@'+who+': ':'')+label;
 if(v==='report')return viewer?reportCard({...c,label:name}):ask('report');
 if(v==='block')return askBlock(Number(by),who);
 if(v==='remove')return dialog('Remove this post?',btn('confirm','Remove from TMR','trash-2',key.slice(5),'dark')+btn('close','Cancel'));
 const at=generation;
 if(v==='hide'){
  const body={action:'hide',key,on:true,label:name};decide(body);sweep();
  return undoable(type==='blogs'?'Story hidden':HID[kind],undoStep(body,'',at),keys);
 }
 if(v==='mute'){
  const body={action:'mute',key:Number(by),on:true,label:who};decide(body);sweep();
  return undoable('Muted @'+who,undoStep(body,'',at),keys);
 }
 if(v==='type'){
  const body={action:'type',key:type,on:true};decide(body);sweep();
  const words=TYPE_NAMES[type];return undoable(words[0].toUpperCase()+words.slice(1)+' hidden',undoStep(body,'',at),keys);
 }
 if(v==='fewer'){
  const s=['post','day','game','poll'].includes(kind)&&!ctrl.sports.length?oneSport(sport):'',body={action:'fewer',key:s?'sport:'+s:'type:'+type,on:true};
  const step=['post','day','poll','trivia'].includes(kind)?key:'';
  decide(body);if(step)stepped.add(step);sweep();
  return undoable('You will see '+(s?'less '+SPORTS6[s]:'fewer '+TYPE_NAMES[type]),undoStep(body,step,at),keys);
 }
}
// REPORTS: a person reads every one. It hides the item for the member who sent it and changes nothing for anyone else.
const REASONS=[['spam','Spam'],['harassment','Harassment or abuse'],['misleading','Misleading or fake record claim'],['off_topic','Off topic'],['other','Something else']];
const OLD_REASONS=[['spam','Spam'],['harassment','Harassment'],['abuse','Abuse']];
let reporting=null;
function reportCard(c){
 reporting=c;const kind=c.key.split(':')[0],what=kind==='post'?'post':kind==='poll'?'poll':'picks';
 dialog(`Report ${what==='picks'?'these picks':'this '+what}`,`<div class="report"><p>${c.who?`From @${safe(c.who)}. `:''}Only TMR moderators see your report.</p><fieldset><legend>What is wrong with it?</legend>${(ctrl.on?REASONS:OLD_REASONS).map(([id,label])=>`<label class="pickone"><input type="radio" name="reason" value="${id}"><span>${label}</span></label>`).join('')}</fieldset>
 ${ctrl.on?'<label class="note">Anything to add? <small>Optional</small><textarea name="note" maxlength="500" rows="3"></textarea></label>':''}
 <div class="prefend">${btn('close','Cancel','','','sub').replace(' aria-label="Close dialog"','')}${btn('sendReport','Send report','flag','','gold')}</div>
 ${kind==='post'?btn('report','Report the member instead','',c.key.slice(5),'textlink'):''}</div>`);
}
async function sendReport(){
 const c=reporting,reason=popup.querySelector('[name=reason]:checked')?.value,note=(popup.querySelector('[name=note]')?.value||'').trim();
 if(!reason)throw Error('Choose a reason first.');
 const at=generation,who=viewer;
 try{
  if(ctrl.on)await apiCall('/root-zoo/controls/report','POST',{key:c.key,reason,note,label:c.label});
  else await apiCall('/root-zoo/reports/'+Number(c.key.slice(5)),'POST',{reason});
 }catch(err){if(err.status===409)throw Error('You already reported this.');throw err}
 if(who!==viewer)return;
 popup.close();
 if(!ctrl.on)return notify('Report sent');
 rule({action:'hide',key:c.key,on:true,label:c.label});sweep();
 undoable('Report sent and hidden',async()=>{
  await apiCall('/root-zoo/controls/report','DELETE',{key:c.key});
  rule({action:'hide',key:c.key,on:false});
  if(at===generation)sweep();else await load(false,true);
 });
}
const askBlock=(id,who)=>dialog('Block @'+who+'?','<p>Their posts will disappear from your Root Zoo feeds. Blocking removes follows in both directions across TMR. Unblocking will not restore them.</p>'+btn('confirmBlock','Block member','ban',id,'gold')+btn('close','Cancel').replace(' aria-label="Close dialog"',''));

// THE CUSTOMIZE PANEL
const PREF_TABS={content:'Content',sports:'Sports',teams:'Teams',manage:'Manage'};
const modeOf=k=>k==='streaks'?ctrl.types.includes(k)?'hide':less(k)?'fewer':'show'
 :!prefs[k]||k==='polls'&&['polls','trivia'].every(t=>ctrl.types.includes(t))?'hide':less(k)||k==='polls'&&less('trivia')?'fewer':'show';
function contentTab(){
 return PREF_ROWS.filter(([k])=>ctrl.on||k!=='streaks').map(([k,label,i])=>{
  const now=modeOf(k);
  return `<div class="moderow" role="group" aria-label="${safe(label)}"><span class="modename">${icon(i)}${safe(label)}</span><span class="seg">${[['show','Show'],...(ctrl.on?[['fewer','Fewer']]:[]),['hide','Hide']].map(([m,word])=>`<button type="button" data-a="prefMode" data-v="${k}:${m}" aria-pressed="${now===m}" class="${now===m?'on':''}">${word}</button>`).join('')}</span></div>`;
 }).join('');
}
const sportsTab=()=>`<p class="muted" id="prefSportName">Pick the sports you follow. Your teams’ posts always show.</p><div class="pills prefsport" role="group" aria-labelledby="prefSportName">${[['all','All sports'],...Object.entries(SPORTS6)].map(([id,label])=>{const on=id==='all'?!ctrl.sports.length:ctrl.sports.includes(id);return btn('prefSport',label,on&&id!=='all'?'check':'',id,on?'on':'').replace('<button ',`<button aria-pressed="${on}" `)}).join('')}</div>`;
function teamRows(){
 const host=$('#prefTeams');if(!host)return;
 if(!catalog){host.innerHTML='<p role="status">Loading teams</p>';return}
 const find=($('#prefTeamFind')?.value||'').trim().toLowerCase(),fav=new Set(favorites()),mine=new Set(myTeams()),seen=new Set();
 const all=catalog.filter(s=>Object.hasOwn(SPORTS6,s.label)).flatMap(s=>s.teams.map(t=>({name:String(t.name),league:s.label}))).filter(t=>!seen.has(t.name)&&seen.add(t.name));
 const rows=all.filter(t=>!find||(t.name+' '+shown(t.name)+' '+t.league+' '+SPORTS6[t.league]).toLowerCase().includes(find)).sort((a,b)=>mine.has(b.name)-mine.has(a.name));
 host.innerHTML=rows.map(t=>{const on=mine.has(t.name),lock=fav.has(t.name);return `<button type="button" class="teamrow${on?' on':''}" data-a="prefTeam" data-v="${safe(t.name)}" aria-pressed="${on}"${lock?' disabled':''}>${mark(t.name)}<span><b>${safe(shown(t.name))}</b><small>${safe(SPORTS6[t.league])}${lock?' · Set on your profile':''}</small></span>${icon(on?'check':'plus')}</button>`}).join('')||'<p role="status">No team found</p>';
 icons();
}
const teamsTab=()=>viewer?`<input id="prefTeamFind" type="search" autocomplete="off" maxlength="40" placeholder="Find a team" aria-label="Find a team"><div id="prefTeams" role="group" aria-label="Favorite teams"></div>${favorites().length?`<a class="textlink" href="${profile(viewer.username)}">Edit favorites on your profile</a>`:''}`:`<p>Join free to pick your teams and see their posts first.</p>${joinLinks()}`;
async function loadCatalog(){
 const who=viewer;
 if(!catalog){const d=await apiCall('/teams/catalog');if(who!==viewer)return;catalog=d.sports}
 teamRows();
}
async function loadManager(){
 const who=viewer;if(!who||mgr)return;
 const [f,b]=await Promise.allSettled([apiCall('/social/following/'+Number(who.id)+'?limit=100'),apiCall('/social/manage/blocked')]);
 if(who!==viewer)return;
 mgr={following:arr(f.value?.following),total:Number(f.value?.total)||0,blocked:arr(b.value?.blocked)};
 if(prefTab==='manage')redrawPrefs();
}
const fewerName=t=>t.startsWith('sport:')?SPORTS6[t.slice(6)]||t.slice(6):(n=>n[0].toUpperCase()+n.slice(1))(TYPE_NAMES[t.slice(5)]||t.slice(5));
function manageTab(){
 const line=(name,action,word,v,label,face='')=>`<li>${face}<span>${safe(name)}</span>${btn(action,word,'',v,'sub').replace('<button ',`<button aria-label="${safe(label)}" `)}</li>`;
 const part=(title,rows)=>rows.length?`<h3>${title}</h3><ul class="mgr">${rows.join('')}</ul>`:'';
 const kinds=[...ctrl.types,...['posts','picks','games','daily'].filter(k=>!prefs[k]&&PREFS[k])];
 const html=part('Muted members',ctrl.muted.map(m=>line('@'+m.username,'unrule','Unmute','mute|'+m.user_id,'Unmute @'+m.username,avatar(m.username))))
 +part('Hidden kinds of cards',kinds.map(t=>line(fewerName('type:'+t),'unrule','Show','type|'+t,'Show '+(TYPE_NAMES[t]||t)+' again')))
 +part('Seeing less of',ctrl.fewer.map(t=>line(fewerName(t),'unrule','Show normally','fewer|'+t,'Show '+fewerName(t)+' normally')))
 +part('Hidden items',ctrl.hidden.map(h=>line(h.label||HIDE_ONE[h.key.split(':')[0]]?.replace('Hide ','')||h.key,'unrule','Unhide','hide|'+h.key,'Unhide '+(h.label||'this item'))))
 +part('Following'+(mgr?.total>100?' (latest 100)':''),(mgr?.following||[]).map(u=>line(u.display_name||u.username,'prefUnfollow','Unfollow',u.id,'Unfollow @'+u.username,avatar(u.username))))
 +part('Blocked members',(mgr?.blocked||[]).map(u=>line('@'+u.username,'prefUnblock','Unblock',u.id,'Unblock @'+u.username)));
 return html||(viewer&&!mgr?'<p role="status">Loading your lists</p>':`<p>${viewer?'Members you follow, mute or block, and anything you hide, are listed here.':'Anything you hide or mute is listed here.'}</p>`);
}
const prefFoot=()=>`<div class="prefend">${btn('prefResetAsk','Reset all','rotate-ccw','','sub')}${btn('close','Done','','','gold').replace(' aria-label="Close dialog"','')}</div>`;
function prefsBody(){
 return `<div class="preftabs" role="tablist" aria-label="Customize">${Object.entries(PREF_TABS).map(([id,label])=>`<button type="button" role="tab" id="pt-${id}" data-a="prefTab" data-v="${id}" aria-selected="${id===prefTab}" aria-controls="prefPanel" tabindex="${id===prefTab?0:-1}">${label}</button>`).join('')}</div>
 <div id="prefPanel" role="tabpanel" aria-labelledby="pt-${prefTab}">${{content:contentTab,sports:sportsTab,teams:teamsTab,manage:manageTab}[prefTab]()}</div>${prefFoot()}`;
}
function customize(){
 if(!ctrl.on&&prefTab==='manage')prefTab='content';
 dialog('Customize My Feed',`<div class="prefs">${prefsBody()}</div>`);tabReady();
}
function tabReady(){
 if(prefTab==='teams'&&viewer){teamRows();loadCatalog().catch(()=>{const h=$('#prefTeams');if(h)h.innerHTML='<p role="status">Teams did not load. Please try again in a moment.</p>'})}
 if(prefTab==='manage')loadManager();
}
// `from` is the control just used: it is drawn again, so the keyboard goes back to it.
function redrawPrefs(from){
 const box=popup.querySelector('.prefs');if(!box)return;
 const y=box.querySelector('#prefPanel').scrollTop;
 box.innerHTML=prefsBody();icons();box.querySelector('#prefPanel').scrollTop=y;tabReady();
 if(from)(box.querySelector(`[data-a="${from.a}"][data-v="${CSS.escape(from.v)}"]`)||box.querySelector('[role=tab][tabindex="0"]'))?.focus({preventScroll:true});
}
popup.addEventListener('keydown',e=>{
 if(e.target.getAttribute('role')!=='tab')return;
 const all=Object.keys(PREF_TABS),at=all.indexOf(prefTab),to={ArrowRight:at+1,ArrowLeft:at-1,Home:0,End:all.length-1}[e.key];
 if(to===undefined)return;
 e.preventDefault();prefTab=all[(to+all.length)%all.length];redrawPrefs({a:'prefTab',v:prefTab});
});
popup.addEventListener('input',e=>{if(e.target.id==='prefTeamFind')teamRows()});
function setPrefs(change,from){
 const was=prefs,who=viewer;prefs=cleanPrefs({...prefs,...change});
 const changed=Object.fromEntries(Object.entries(prefs).filter(([k,v])=>v!==was[k]));
 if(!Object.keys(changed).length)return false;
 prefEdits++;keepPrefs();redrawPrefs(from);
 if(who)save('/root-zoo/preferences',changed);
 applyPrefs(was);
 return true;
}
// Show, Fewer or Hide for one kind of card.
function setMode(k,mode,from){
 const was=JSON.stringify([ctrl.types,ctrl.fewer]),kinds=k==='polls'?['polls','trivia']:[k];
 const say=(action,key,list,on)=>{if(ctrl.on&&list.includes(key)!==on)decide({action,key,on})};
 for(const t of kinds){
  if(k==='streaks'||mode!=='hide')say('type',t,ctrl.types,k==='streaks'&&mode==='hide');
  say('fewer','type:'+t,ctrl.fewer,mode==='fewer');
 }
 const drawn=k!=='streaks'&&setPrefs({[k]:mode!=='hide'},from);
 if(drawn||was===JSON.stringify([ctrl.types,ctrl.fewer]))return;
 redrawPrefs(from);drawGames();showPickem();
 if(k==='streaks'){if($('#right').childElementCount){sidebar();icons()}}
 else if(mainFeed()&&!['games','daily'].includes(k))load(false,true);
}
function setSports(list,from){
 ctrl.sports=Object.keys(SPORTS6).filter(s=>list.includes(s));ctrlEdits++;keepCtrl();
 const one=!ctrl.sports.length?'all':ctrl.sports.length===1&&!ctrl.sports[0].startsWith('NCAA')?ctrl.sports[0]:ctrl.sports.every(s=>s.startsWith('NCAA'))?'College':'all';
 if(ctrl.on)save('/root-zoo/controls',{action:'sports',key:ctrl.sports});else save('/root-zoo/preferences',{sport:one});
 prefs={...prefs,sport:ctrl.on?'all':one};prefEdits++;keepPrefs();
 redrawPrefs(from);redrawHead();drawGames();if(mainFeed())load(false,true);
}
function resetAsk(){
 const foot=popup.querySelector('.prefend');if(!foot)return;
 foot.outerHTML=`<div class="prefend asking" role="alertdialog" aria-label="Reset all preferences"><p>Reset your feed? This brings back everything you hid or muted and clears your sports and content choices. Your teams and follows stay.</p>${btn('prefResetNo','Keep my choices','','','sub')}${btn('prefReset','Reset all','rotate-ccw','','gold')}</div>`;
 icons();popup.querySelector('[data-a=prefResetNo]').focus();
}
function resetAll(from){
 const on=ctrl.on;prefs={...PREFS};ctrl={...noCtrl(),on};stepped.clear();undoLast=null;prefEdits++;ctrlEdits++;keepPrefs();keepCtrl();
 if(on)save('/root-zoo/controls',{action:'reset'});else save('/root-zoo/preferences',PREFS);
 redrawPrefs(from);redrawHead();drawGames();showPickem();load(false,true);notify('Your feed is back to the way it started');
}
// Only what changed is drawn again. The posts on screen stay until the new list is ready.
function applyPrefs(was){
 redrawHead();
 drawGames();showPickem();
 if(mainFeed()&&['posts','picks','polls'].some(k=>was[k]!==prefs[k]))load(false,true);
}
popup.addEventListener('close',()=>{if(popup.querySelector('.prefs'))$('#compose [data-a=customize]')?.focus({preventScroll:true})});

// The monthly contest card on Daily Pick'em and Winning Streaks. The server's setting names the sponsor and the prize.
// ZOO_BOARDS_20261228: Opinion Polls and Sports Trivia live in their own files and borrow what they need from here.
let polls,trivia,chat;
let contest;
const contestCard=()=>contest?`<section class="card contest" aria-label="${safe(contest.title)}"${tagged('contest:'+pacificDay(),0,'','community')}${gone('contest:'+pacificDay(),0,'community')?' hidden':''}>${contest.logo?`<img src="${safe(contest.logo)}" alt="${safe(contest.sponsor)}" height="44">`:`<span class="cup">${icon('trophy')}</span>`}<div><small>${safe(contest.title)} · Presented by ${contest.sponsorUrl?`<a href="${safe(contest.sponsorUrl)}" target="_blank" rel="sponsored noopener">${safe(contest.sponsor)}</a>`:safe(contest.sponsor)}</small> <h2>${safe(contest.headline)} <span>${safe(contest.prize)}.</span></h2> <p>${safe(contest.note)}</p></div>${dots('this contest')}</section>`:'';
async function loadContest(){
 if(contest!==undefined)return;
 try{contest=(await apiCall('/root-zoo/contest')).contest||null;if(contest&&(view==='streaks'||view==='pickem'))redrawHead()}catch{}
}
// TEAM_HUBS_20261225: every pro team has a room with its members, its talk, and public picks on its games.
const hubOf=name=>hubs?.find(h=>h.team===name||h.label===name||name==='LA Clippers'&&h.team==='Los Angeles Clippers');
const hubName=name=>{const h=hubOf(name),full=h?.label||shown(name);return h?.league?shortTeam(full,h.league):full};
const joinedTo=name=>hubOf(name)?.joined??Boolean(clubs.find(t=>t.team===name)?.joined);
const rooms={all:'All',posts:'Posts',picks:'Picks',results:'Results'};
function hubHead(){
 const h=hubOf(team),full=h?.label||shown(team),short=hubName(team),mine=joinedTo(team);
 const stat=(n,one)=>`<span><b>${Number(n)}</b> ${Number(n)===1?one:one+'s'}</span>`;
 return `<section class="card hub" aria-label="${safe(full)} Hub"><div class="hubtop">${mark(team,'big')}<div><h2>${safe(short)} Hub</h2><small>${sportPill(h?.league)}${safe(full)}</small></div>${btn('join',mine?'Joined':'Join',mine?'check':'users',team,mine?'sub joined':'sub').replace('<button ',`<button aria-pressed="${mine}" `)}</div>
 ${h?`<div class="hubstats">${stat(h.members,'member')}${stat(h.posts,'post')}${stat(h.picks,'open pick')}${stat(h.results,'result')}<small>Picks and results from the last 30 days</small></div>`:''}
 <div class="hubacts">${btn('write','Post in '+short+' Hub','plus','text','gold')}${btn('clubs','All teams','users-round','','sub')}${btn('home','Main feed','arrow-left','','sub')}</div>
 <div class="views">${Object.entries(rooms).map(([id,label],i)=>btn('room',label,['sparkles','message-circle','ticket-check','trophy'][i],id,id===room?'on':'').replace('<button ',`<button aria-pressed="${id===room}" `)).join('')}</div></section>`;
}
// GAME_ROOMS_20261225: today's games, and a room for each one. Only posts sent from the room and public picks
// on that game show there. The server decides what a visitor or member may see.
const gameTeam=(t,league)=>shortTeam(shown(t.label||t.team),league);
const gameName=g=>gameTeam(g.away,g.league)+' at '+gameTeam(g.home,g.league);
// ROOM_CLOCK_20261226: a score or clock shows only while it is fresh. After that the page goes back to the start time.
const ticking=g=>{const c=g.clock;return c&&(['final','off'].includes(c.state)||Date.now()-(g.seen||0)<150e3)?c:null};
const seenNow=g=>{if(g)g.seen=Date.now();return g};
function scoreOf(g){
 if(isFinal(g))return [Number(g.away_score),Number(g.home_score)];
 const c=ticking(g);
 return c&&c.state!=='off'&&c.away_score!=null&&c.home_score!=null?[Number(c.away_score),Number(c.home_score)]:null;
}
const gameOver=g=>g.status==='final'||ticking(g)?.state==='final';
const gameTime=g=>g.status!=='final'&&ticking(g)?safe(ticking(g).text):g.status==='final'?'Final':g.status==='live'?'Live':g.status==='started'?'Started':clock(g.starts_at,true);
const gameState=(g,when=gameTime(g))=>`<span class="gstate ${gameOver(g)?'final':ticking(g)?.state==='live'?'live':safe(g.status)}">${when}</span>`;
const gameChip=g=>`<button type="button" data-a="game" data-v="${safe(g.id)}" class="tag gamechip" aria-label="Open the ${safe(gameName(g))} Game Room">${mark(g.away.team)}${mark(g.home.team)}<span class="tname">${safe(gameName(g))}</span></button>`;
const isFinal=g=>g.status==='final'&&g.away_score!=null&&g.home_score!=null;
// GAME_INSIGHTS_20261225: head counts only, one per member. A missing or empty split shows nothing.
const pair=(s,a,b)=>{const x=Number(s?.[a])||0,y=Number(s?.[b])||0;return x+y?[x,y]:null};
function leanText(g){
 const side=pair(g.lean?.side,'away','home'),ou=side?null:pair(g.lean?.ou,'over','under'),n=side||ou;
 if(!n)return '';
 const names=side?[gameTeam(g.away,g.league),gameTeam(g.home,g.league)]:['the Over','the Under'],all=n[0]+n[1];
 return n[0]===n[1]?`Even split, ${n[0]} each`:`${Math.max(...n)} of ${all} on ${names[n[0]>n[1]?0:1]}`;
}
function splitBar(label,n,left,right){
 if(!n)return '';
 const p=Math.round(n[0]/(n[0]+n[1])*100),end=(name,c,pct)=>`<span><b>${safe(name)}</b> ${pct}% <i>(${c})</i></span>`;
 return `<div class="split" role="group" aria-label="${safe(label)}"><div class="splitnames">${end(left,n[0],p)}${end(right,n[1],100-p)}</div><div class="splitbar" aria-hidden="true"><i style="width:${p}%"></i></div></div>`;
}
// The headline split always carries its exact sample. Two picks or fewer is not a consensus.
const MIN_SPLIT=3;
function sampleOf(g){
 const c=g.consensus?.community,side=pair(c?.side,'away','home'),ou=pair(c?.ou,'over','under'),n=(side?.[0]+side?.[1]||0)>=(ou?.[0]+ou?.[1]||0)?side:ou,all=n?n[0]+n[1]:0;
 if(all<MIN_SPLIT)return {all,text:`Not enough verified picks yet (${all} so far)`};
 const names=n===side?[gameTeam(g.away,g.league),gameTeam(g.home,g.league)]:['Over','Under'],lead=n[0]>=n[1]?0:1,pct=Math.round(n[0]/all*100);
 return {all,text:n[0]===n[1]?`Even split · ${all} verified picks`:`${lead?100-pct:pct}% ${names[lead]} · ${all} verified picks`};
}
function splitPanel(g){
 if(sampleOf(g).all<MIN_SPLIT)return '';
 const teams=[gameTeam(g.away,g.league),gameTeam(g.home,g.league)];
 const rows=s=>splitBar('Side picks',pair(s?.side,'away','home'),...teams)+splitBar('Over and under picks',pair(s?.ou,'over','under'),'Over','Under');
 const all=rows(g.consensus?.community),sharp=rows(g.consensus?.profitable);
 if(!all)return '';
 return `<section class="insight" aria-label="Pick splits"><h3>${icon('users')}Community picks</h3><p class="sample">${safe(sampleOf(g).text)}</p>${all}${sharp?`<h3 class="sharp">${icon('badge-check')}+Units cappers</h3>${sharp}<p>Members with a verified career record above zero units.</p>`:''}</section>`;
}
const simUrl=u=>/^\/(nfl|nba|nhl|mlb)-simulator\//.test(u||'')?safe(u):'';
function simPanel(g){
 const s=g.simulator,to=simUrl(s?.open);
 if(!to)return '';
 const away=gameTeam(g.away,g.league),home=gameTeam(g.home,g.league),r=s.run,score=r?.projected_score,win=r?.win_probability,once=r?.simulated_game;
 const nums=(x,f)=>`<span><b>${safe(away)}</b><em>${f(x.away)}</em></span><span><b>${safe(home)}</b><em>${f(x.home)}</em></span>`;
 const body=(score?`<small>Projected score</small><div class="simscore">${nums(score,x=>Number(x).toFixed(1))}</div>`:once?`<small>One simulated game</small><div class="simscore">${nums(once,x=>Number(x))}</div>`:'')+(win?`<small>Win probability</small>${splitBar('Win probability',[Number(win.away),Number(win.home)],away,home).replace(/ <i>\([^)]*\)<\/i>/g,'')}`:'');
 const made=r?[Number(r.n_sims)>1?Number(r.n_sims).toLocaleString('en-US')+' simulations':'',r.recorded_at?clock(r.recorded_at,true):''].filter(Boolean).join(' · '):'';
 return `<section class="insight sim" aria-label="TMR Independent Simulator"><h3>${icon('cpu')}TMR Independent Simulator</h3><span class="zero">Zero sportsbook input</span>${body}${made?`<p>${made}</p>`:''}
 <div class="hubacts"><a class="btn text gold" href="${to}">${body?'Open Full Simulator':`Simulate ${safe(away)} at ${safe(home)}`} →</a>${body?'':'<a class="btn sub" href="/premium/">TMR Pro</a>'}</div></section>`;
}
// TILE_CLOCK_20261227: a tile is narrow, so its clock is short ("Q2 · 2:00", "P3 · 9:56", "End Q1"). The Game Room keeps the full words.
const tileTime=g=>gameTime(g).replace(/^End of /,'End ').replace(/([1-4])(?:st|nd|rd|th) (quarter|period)/,(_,n,part)=>(part==='period'?'P':'Q')+n);
function gameTile(g){
 const lean=leanText(g);
 const s=scoreOf(g),line=(t,i)=>`<span class="gline${s&&gameOver(g)&&s[i]>s[1-i]?' won':''}">${mark(t.team)}<b>${safe(gameTeam(t,g.league))}</b>${s?`<em>${s[i]}</em>`:''}</span>`;
 return `<div class="gwrap"${tagged('game:'+g.id,0,'','games',g.league)}><button type="button" data-a="game" data-v="${safe(g.id)}" class="gtile"><span class="gtop">${sportPill(g.league)}${gameState(g,g.status==='upcoming'&&!ticking(g)?clock(g.starts_at):tileTime(g))}</span>${line(g.away,0)}${line(g.home,1)}<small>${g.activity?count(g.activity,'pick or post','picks and posts'):'Open Game Room'}</small>${lean?`<small class="lean">${safe(lean)}</small>`:''}</button>${dots(gameName(g))}</div>`;
}
const gamesHere=()=>here()&&view==='all'&&!inRoom()&&!query&&!shared;
function drawGames(){
 const host=$('#games');if(!host)return;
 const all=games.filter(g=>inSport(g.league)&&!gone('game:'+g.id,0,'games')).sort((a,b)=>lessSport(a.league)-lessSport(b.league));
 const list=less('games')&&!allGames?all.slice(0,3):all;
 if(!gamesHere()||!prefs.games||!list.length){host.replaceChildren();return}
 const held=host.contains(document.activeElement)?document.activeElement.dataset.v:'',left=host.querySelector('.gamerow')?.scrollLeft||0;
 host.innerHTML=`<section class="card gamestrip" aria-labelledby="gamesTitle"><h2 id="gamesTitle">${icon('calendar-days')}Today’s Games</h2><div class="gamerow">${list.map(gameTile).join('')}${list.length<all.length?btn('gamesAll','All games','chevron-right','','sub'):''}</div></section>`;
 icons();host.querySelector('.gamerow').scrollLeft=left;
 if(held)host.querySelector(`.gtile[data-v="${CSS.escape(held)}"]`)?.focus({preventScroll:true});
}
async function loadGames(){
 const who=viewer;
 try{
  const d=await apiCall('/root-zoo/games');
  if(who!==viewer||!here())return;
  games=(d.games||[]).map(seenNow);drawGames();showPickem();if(view==='polls')polls.gamesIn();
 }catch{}
}
const START_WORD={NFL:'Kickoff',NCAAF:'Kickoff',NBA:'Tip off',NCAAB:'Tip off',NHL:'Puck drop',MLB:'First pitch'};
function countdown(g){
 const min=Math.ceil((asDate(g.starts_at)-Date.now())/60000),h=Math.floor(min/60),d=Math.floor(h/24);
 return !(min>0)?'':d?`${d}d ${h%24}h`:h?`${h}h ${min%60}m`:`${min}m`;
}
// Three plain states: before, during and after. Without a fresh clock the start time stands in for it.
function gameMid(g){
 const c=ticking(g),word=START_WORD[g.league]||'Start',at=`<small>${word} <span>${clock(g.starts_at,true)}</span></small>`,pill=(cls,text)=>`<span class="gstate ${cls}">${text}</span>`;
 if(gameOver(g))return pill('final','Final')+(c&&c.text&&c.text!=='Final'?`<strong>${safe(c.text)}</strong>`:'')+at;
 if(c?.state==='off'||c?.state==='delay')return pill('upcoming',safe(c.text))+at;
 if(c)return pill('live','Live')+`<strong>${safe(c.text)}</strong>`;
 if(g.status==='upcoming'){const left=countdown(g);return pill('upcoming','Pre-Game')+(left?`<strong>${word} in ${left}</strong>`:'')+`<small>${clock(g.starts_at,true)}</small>`}
 return pill(safe(g.status),g.status==='live'?'Live':'Started')+at;
}
const quietRoom=g=>room==='all'&&Number(g.posts)<=2;
// Chip, label, first words, tag. The words are only a start: nothing is posted until the fan publishes it.
const starters=g=>!g?[]:gameOver(g)?[['decided','What decided the game?','What decided '+gameName(g)+': ','game_take'],['star','Who was the star?','Star of the game: ','game_take']]:[['final','Predict the final score','My final score prediction: ','prediction'],['xfactor','Who’s the X-factor'+(pacificDay(asDate(g.starts_at)||new Date(0))===pacificDay()?' tonight?':'?'),'My X-factor: ','game_take']];
const starterChips=g=>`<div class="chips" role="group" aria-label="Conversation starters">${starters(g).map(s=>btn('starter',s[1],'message-circle',s[0],'chip')).join('')}</div>`;
// A score call is a normal post. What was typed stays when the heading refreshes.
let scoreCall={};
function scoreBox(g){
 if(gameOver(g)||ticking(g)?.state==='off')return '';
 const at=scoreCall.game===g.id?scoreCall:{},box=(t,k)=>`<label><span>${safe(gameTeam(t,g.league))}</span><input data-a="scoreNum" data-v="${k}" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" placeholder="0" value="${safe(at[k])}"></label>`;
 return `<div class="scorecall" role="group" aria-label="Call the final score"><b>Call the final score</b>${box(g.away,'away')}${box(g.home,'home')}${btn('callScore','Post my call','','','gold')}</div>`;
}
document.addEventListener('input',e=>{
 const x=e.target;if(x.dataset?.a!=='scoreNum')return;
 x.value=x.value.replace(/\D/g,'');if(scoreCall.game!==game)scoreCall={game};scoreCall[x.dataset.v]=x.value;
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset?.a==='scoreNum'){e.preventDefault();$('[data-a=callScore]')?.click()}});
function postScore(){
 const g=gameInfo,{away,home}=scoreCall.game===game?scoreCall:{};
 if(!away||!home){$(`[data-a=scoreNum][data-v=${away?'home':'away'}]`)?.focus();return notify('Enter a score for both teams first.')}
 const [a,h]=[Number(away),Number(home)],[x,y]=[gameTeam(g.away,g.league),gameTeam(g.home,g.league)];
 startPost(`My final score call: ${a>=h?`${x} ${a}, ${y} ${h}`:`${y} ${h}, ${x} ${a}`}. `,'prediction');
}
let boardOpen=false;
document.addEventListener('toggle',e=>{if(e.target.matches?.('.board'))boardOpen=e.target.open},true);
// QUIET_ROOM_20261226: real matchup facts for a room with two posts or fewer. Nothing here is invented.
function briefing(g){
 const n=Number(g.posts)||0,sim=simPanel(g),row=(i,name,text)=>`<li>${icon(i)}<span><b>${name}</b>${text}</span></li>`;
 return `<section class="card brief" aria-labelledby="briefTitle"><h2 id="briefTitle">Matchup Briefing</h2><ul>${row('calendar-days',START_WORD[g.league]||'Start',clock(g.starts_at,true))}${row('users','Community picks',safe(sampleOf(g).text))}${Number(g.picks)||Number(g.results)?row('ticket-check','In this room',[g.picks?count(Number(g.picks),'open pick','open picks'):'',g.results?count(Number(g.results),'graded result','graded results'):''].filter(Boolean).join(' · ')):''}</ul>
 ${splitPanel(g)}${sim}<h3>${n?'Keep it going':'Be the first to weigh in'}</h3>${starterChips(g)}</section>`;
}
function gameHead(){
 const g=gameInfo;
 if(!g)return `<section class="card hub gamehub"><p role="status">Opening the Game Room...</p><div class="skel" aria-hidden="true"><i></i><i></i><i></i></div>${btn('home','Main feed','arrow-left','','sub')}</section>`;
 const s=scoreOf(g),stat=(n,one)=>`<span><b>${Number(n)||0}</b> ${Number(n)===1?one:one+'s'}</span>`;
 const side=(t,i)=>`<button type="button" class="gside${s&&gameOver(g)&&s[i]<s[1-i]?' lost':''}" data-a="team" data-v="${safe(t.team)}" aria-label="Open the ${safe(shown(t.label||t.team))} Hub">${mark(t.team,'big')}<b>${safe(gameTeam(t,g.league))}</b>${s?`<em>${s[i]}</em>`:''}</button>`;
 const quiet=quietRoom(g),panels=quiet?'':splitPanel(g)+simPanel(g);
 return `<section class="card hub gamehub" aria-label="${safe(gameName(g))} Game Room"><div class="gbar">${btn('home','Main feed','arrow-left','','sub')}${sportPill(g.league)}</div><h2 class="gtitle">${safe(gameName(g))} <span>Game Room</span></h2>
 <div class="gmatch">${side(g.away,0)}<div class="gmid">${gameMid(g)}</div>${side(g.home,1)}</div>
 ${Number(g.posts)||Number(g.picks)||Number(g.results)?`<div class="hubstats">${stat(g.posts,'post')}${stat(g.picks,'open pick')}${stat(g.results,'result')}</div>`:''}
 <div class="gtalk"><div class="start">${viewer?avatar(viewer.username):''}${btn('write','What’s your take on this game?','','text','prompt')}</div>${scoreBox(g)}</div>
 ${panels?`<details class="board"${boardOpen?' open':''}><summary><b>Matchup board</b><span>${safe(sampleOf(g).text)}</span></summary>${panels}</details>`:''}
 <div class="views">${Object.entries(rooms).map(([id,label],i)=>btn('room',label,['sparkles','message-circle','ticket-check','trophy'][i],id,id===room?'on':'').replace('<button ',`<button aria-pressed="${id===room}" `)).join('')}</div></section>${quiet?briefing(g):''}`;
}
// Redraws the heading in place and keeps the keyboard where it was.
function redrawHead(){
 const back=$('#compose').contains(document.activeElement)?document.activeElement:null,to=back?.getAttribute('href');chrome();
 if(back)$(to?`#compose a[href="${CSS.escape(to)}"]`:`#compose [data-a="${back.dataset.a}"][data-v="${CSS.escape(back.dataset.v||'')}"]`)?.focus({preventScroll:true});
}
async function freshGame(){
 const at=game;
 try{
  const d=await apiCall('/root-zoo/game?id='+encodeURIComponent(at));
  if(at!==game||!here())return;
  gameInfo=seenNow(d.game);redrawHead();
 }catch(err){
  if(at!==game||!here())return;
  if(gameInfo)return redrawHead();
  navigate('all');notify(err?.status===404||err?.status===400?'That game is not here.':'That Game Room did not open. Please try again.');
 }
}
async function loadHubs(){
 const who=viewer,d=await apiCall('/root-zoo/team-hubs');
 if(who!==viewer||!here())return;
 hubs=d.hubs;
}
// The header never waits for the counts, and the counts never hold up the feed.
const freshHub=()=>{const at=team;return loadHubs().then(()=>{if(at&&at===team&&here()){const back=$('#compose').contains(document.activeElement)?document.activeElement.dataset:null;chrome();if(back)$(`#compose [data-a="${back.a}"][data-v="${CSS.escape(back.v||'')}"]`)?.focus()}}).catch(()=>{})};
const hubRow=h=>`<button type="button" data-a="team" data-v="${safe(h.team)}" class="hubrow">${mark(h.team)}<span class="hubwho"><b>${safe(h.label)}</b><small>${[h.league,count(h.members,'member'),h.activity?h.activity+' new in 30 days':'Be the first to post'].filter(Boolean).map(safe).join(' · ')}</small></span>${h.joined?`<span class="joined">${icon('check')}Joined</span>`:icon('chevron-right')}</button>`;
function drawHubs(){
 const list=$('#hubList');if(!list)return;
 const find=$('#hubFind').value.trim().toLowerCase();
 // A search looks through every league, so a fan never has to pick the league first.
 const rows=(hubs||[]).filter(h=>find?[h.label,h.team,h.league,window.TMRTeamLogo?.initials?.(h.label)].some(t=>String(t||'').toLowerCase().includes(find)):hubLeague==='All'||h.league===hubLeague);
 list.innerHTML=rows.map(hubRow).join('')||'<p role="status">No team found.</p>';
 for(const b of document.querySelectorAll('[data-a=hubLeague]')){const on=!find&&b.dataset.v===hubLeague;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))}
 icons();
}
document.addEventListener('input',e=>{if(e.target.id==='hubFind')drawHubs()});
// TEAM CLUBS: my teams, every team's hub, and a room for each of today's games.
const clubsHead=()=>`<section class="zoohead"><h1>${CLUB_TABS[clubsTab]}</h1><p>${{teams:'Everything about the teams you follow.',hubs:'Every team has a hub for fan talk, predictions, verified picks and results.',rooms:'One room for every game today. Talk, call the score and see the picks.'}[clubsTab]}</p></section>`;
async function drawClubs(ticket){
 if(clubsTab==='rooms'){
  await loadGames();if(ticket!==generation)return;
  stream.innerHTML=games.length?`<section class="card gamegrid" aria-label="Today’s game rooms">${games.map(gameTile).join('')}</section>`:'<div class="card blank"><h2>No games today</h2><p>Rooms open here when the next games are set.</p></div>';
  return;
 }
 await loadHubs().catch(e=>{if(!hubs)throw e});if(ticket!==generation)return;
 if(clubsTab==='hubs'){
  stream.innerHTML=`<section class="card pad clubhubs"><div class="hubtools"><div class="pills" role="group" aria-label="League">${['All','NFL','NBA','MLB','NHL'].map(l=>btn('hubLeague',l,'',l)).join('')}</div><input id="hubFind" type="search" autocomplete="off" maxlength="40" placeholder="Find your team" aria-label="Find your team"></div><div id="hubList"></div></section>`;
  return drawHubs();
 }
 if(!viewer){stream.innerHTML=`<div class="card blank"><h2>Your teams, one tap away</h2><p>Join free and pick your teams to see their hubs here.</p>${joinLinks()}</div>`;return}
 const mine=[...new Set([...myTeams(),...(hubs||[]).filter(h=>h.joined).map(h=>h.team)])];
 stream.innerHTML=mine.length?`<section class="card pad clubhubs">${mine.map(t=>{const h=(hubs||[]).find(x=>x.team===t);return h?hubRow(h):teamBtn(t,'hubrow')}).join('')}</section><div class="clubacts">${btn('view','Read my teams’ feed','newspaper','teams','gold')}${btn('board','Find more teams','search','clubs:hubs','sub')}</div>`
  :`<div class="card blank"><h2>No teams yet</h2><p>Join a team’s hub and it shows up here.</p>${btn('board','Find my teams','users-round','clubs:hubs','gold')}</div>`;
}
// MY LOCKER: the member's own corner. Nothing here is public.
const lockerHead=()=>`<section class="card pad lockerhead">${avatar(viewer.username)}<div><h1>${safe(viewer.username)}</h1><p>${pickemScore(pickem?.me)||'Your profile, saved posts, drafts and contest history.'}</p></div><a class="gold" href="${profile(viewer.username)}">View my profile</a></section>`;
function drawLocker(){
 const row=(html,note)=>html.replace(/<\/(button|a)>$/,`<small>${note}</small></$1>`);
 stream.innerHTML=`<section class="card lockerlist"><h2>My stuff</h2>${row(btn('view','Saved posts','bookmark','saved','menu'),'Posts you kept for later')}${row(btn('view','Drafts','file-pen','drafts','menu'),'Only you can see these')}${row(btn('pickemView','My Pick’em history','trophy','history','menu'),'Every daily pick you made')}${row(`<a class="menu" href="${trivia.link()}&tab=history">${icon('brain')}My trivia history</a>`,'Your answers and points')}${row(`<a class="menu" href="${polls.link()}&show=mine">${icon('chart-column')}My votes</a>`,'Polls you voted in')}</section>
 <section class="card lockerlist"><h2>Around TrustMyRecord</h2>${row(`<a class="menu" href="/home/">${icon('layout-dashboard')}My Dashboard</a>`,'Your verified record')}${row(`<a class="menu" href="/feed/">${icon('activity')}TMR Activity</a>`,'What members are doing')}${row(`<a class="menu" href="/forum/">${icon('messages-square')}Forums</a>`,'Longer talk by topic')}</section>`;
}
// COMPETE_20261228: the member against member contests, one tap from the rest of the pillar.
const RIVALS=[
 ['/root-zoo/challenges/','swords','Handicapper Challenges','Pick against pick for bragging rights. Set the terms and call out any member.','Free to enter','Browse challenges'],
 ['/root-zoo/tmr-challenges/','target','TMR Challenges','Go head to head with one member on a real game. Both stakes are held and the winner takes the pot.','Uses TMR Coin','See open challenges'],
 ['/root-zoo/tmr-match/','crosshair','TMR Match','Post an offer at your own price and let other members take the other side.','Uses TMR Coin','Open the board']];
const competeHead=()=>`<section class="zoohead"><h1>Compete</h1><p>Member against member contests. These are fan contests, kept separate from verified handicapper records.</p></section>`;
function drawCompete(){
 stream.innerHTML=`<div class="rivals">${RIVALS.map(([to,pic,name,what,cost,go])=>`<article class="card rival"><span class="cup">${icon(pic)}</span><div><h2>${name}</h2><p>${what}</p><p class="cost"><span class="tag">Fan contest</span><span class="tag">${cost}</span></p></div><a class="gold" href="${to}">${go}</a></article>`).join('')}</div>`;
}
const PROMPT='Drop a game take, prediction, or rivalry question…';
function chrome(){
 if(visiting)return visitorChrome();
 drawSide();
 $('#dock').innerHTML=dockNav(btn('write','Post','plus','text','gold'));
 $('#account').innerHTML=avatar(viewer.username);
 $('#account').title=viewer.username;
 $('#compose').innerHTML=subNav()+(onBoard()||inRoom()?boardHead():tabs[view]||query?`<div class="card">
 <div class="start">${avatar(viewer.username)}${btn('write',PROMPT,'','text','prompt')}</div>
 <div class="links">${btn('write','Photo','image','photo')}${btn('write','Article','newspaper','link')}${btn('write','Poll','chart-column','poll')}${btn('write','Blog','notebook-pen','blog')}${btn('write','Video','video','video')}<a href="/sportsbook/">${icon('ticket-check')}Pick</a></div></div>
 ${sportChip()}
 ${filterHead()}`:filterHead());showTab();
 icons();
}
function drawSide(){
 $('#side').innerHTML=pillarNav()+`<div class="title">Play &amp; vote</div>`+btn('board','Opinion Polls','chart-column','polls','menu'+(view==='polls'?' on':''))+btn('board','Sports Trivia','brain','trivia','menu'+(view==='trivia'?' on':''))+`<div class="title">My teams</div>`+myTeams().slice(0,12).map(t=>teamBtn(t)).join('')+`<a class="team" href="${profile(viewer.username)}">Edit favorites</a>`+btn('write','Create post','plus','text','gold create');
}
function visitorChrome(){
 $('#side').innerHTML=pillarNav();
 $('#dock').innerHTML=dockNav(`<a class="gold" href="${joinUrl()}">${icon('user-plus')}Join</a>`);
 $('#account').innerHTML='<span class="login">Log In</span>';$('#account').setAttribute('aria-label','Log in');
 $('#compose').innerHTML=subNav()+(onBoard()||inRoom()?boardHead():`<section class="card welcome" aria-label="Join TrustMyRecord"><div><h2>The Only Sports Feed Where Nobody Can Fake Their Record</h2><p>Every pick shows the member’s full verified record right beside it: locked before the game, graded automatically, no deleted losses.</p><p>Just here for the sports? Talk games, vote in polls, play daily trivia and call games free. No betting needed.</p></div>${joinLinks()}</section>
 ${sportChip()}
 ${filterHead()}`);
 icons();showTab();
}
async function loadGroups(){
 const current=viewer;
 const data=await apiCall('/root-zoo/teams');
 if(current!==viewer||!here())return;
 clubs=data.teams;groupsIn=true;
 videoUploads=data.videoUploads===true;
}
// Fan groups fill in the side lists. The feed never waits for them.
let groupsReady=null;
const groupsOnce=()=>{
 const who=viewer;
 return groupsReady||=loadGroups().then(()=>{
  if(who!==viewer||!here())return;
  if(inRoom())redrawHead();else if(viewer)drawSide();
  if($('#right').childElementCount)sidebar();
  icons();
 }).catch(()=>{groupsReady=null;if(who&&who===viewer)notify('Fan hubs unavailable. Open Fan hubs to retry.')});
};
// Everything beside and around the feed. It starts once the feed is on the page.
function loadRest(ticket){
 loadTop(ticket);loadTeaser(ticket);
 if(featured===undefined&&view!=='all'&&!pickTab())loadFeatured(ticket);
 groupsOnce().then(()=>{if(ticket===generation)loadWelcome()});
}
// ROOT_ZOO_FEATURED_POLL_20261224: takes the place of Active discussions while no post has a reply.
let featured;
const isFantasy=q=>/fantasy poll/i.test(q.title);
// Newest official Fantasy Poll, then any Fantasy Poll, then any open poll.
const leadPoll=polls=>polls.find(q=>q.author_is_official_bot===true&&isFantasy(q))||polls.find(isFantasy)||polls[0]||null;
function featuredCard(){
 if(featured===undefined)return '';
 const q=featured&&(ctrl.types.includes('polls')||ctrl.hidden.some(h=>h.key==='poll:'+Number(featured.id)))?null:featured;
 return `<section class="card pad featured"><div class="title"><h2>${icon('trophy')}${!q||isFantasy(q)?'Featured Fantasy Poll':'Featured poll'}</h2></div>${q
  ?`<p class="ask">${safe(q.title)}</p><p class="muted">${[isFantasy(q)?'Points on every answer':'',q.closes_at?labelled('Closes',clock(q.closes_at,true)):''].filter(Boolean).join(' · ')}</p><a class="gold play" href="${polls.link(Number(q.id))}">${q.questions>1?'Make your picks':'Vote now'}</a>`
  :`<p class="ask">Build your own Fantasy Poll</p><p class="muted">Pick the games, write the questions, set the points.</p><a class="gold play" href="${polls.link()}&make=fantasy">Create a Fantasy Poll</a>`}</section>`;
}
async function loadFeatured(ticket){
 try{
  const d=await apiCall('/root-zoo/site-activity?view=all');
  if(ticket!==generation||!here())return;
  featured=leadPoll(d.polls||[]);
  if($('#right').childElementCount){sidebar();icons()}
 }catch{}
}
const playVoteCard=()=>`<section class="card pad quickplay"><div class="title"><h2>${icon('trophy')}Play &amp; Vote</h2></div><div class="qprow"><a class="qpitem" href="${trivia.link()}">${icon('brain')}<span><b>Sports Trivia</b><small>Speed-scored sports quiz</small></span><em class="gold">Play</em></a><a class="qpitem" href="${polls.link()}">${icon('chart-column')}<span><b>Opinion Polls</b><small>Vote &amp; create fan polls</small></span><em class="sub">Vote</em></a></div></section>`;
const trustCard=()=>`<section class="card pad trust"><div class="title"><h2>${icon('shield-check')}Why The Root Zoo?</h2></div><ul>${['Full verified record shown on every pick','Locked before kickoff, never edited','Graded automatically, zero deleted losses','No betting needed to post, vote or play'].map(t=>`<li>${icon('check')}<span>${t}</span></li>`).join('')}</ul></section>`;
function sidebar(){
 const hot=items.slice().sort((a,b)=>b.comments_count-a.comments_count).filter(p=>p.comments_count>0&&!postGone(p)).slice(0,4);
 const rail=railBox(),held=rail.contains(document.activeElement)?document.activeElement:null;
 $('#right').innerHTML=`${playVoteCard()}${topCard()}${streakCard()}${proCard()}${pickTab()?'':hot.length?`<section class="card pad"><div class="title"><h2>${icon('messages-square')}Active discussions</h2></div>${hot.map(p=>btn('comments',shorten(p.title||postContent(p)||pickWords(p.pickem),70),'',p.id,'trend')).join('')}</section>`:featuredCard()}
 <section class="card pad"><div class="title"><h2>${icon('users-round')}Fan hubs</h2></div>${clubs.slice(0,4).map(t=>teamBtn(t.team)).join('')}${btn('clubs','Browse hubs →','','','more')}</section><section class="card pad"><div class="title"><h2>${icon('compass')}Around TMR</h2></div><a class="menu" href="${polls.link()}">${icon('chart-column')}Opinion Polls</a><a class="menu" href="${trivia.link()}">${icon('brain')}Sports Trivia</a><a class="menu" href="/forum/">${icon('messages-square')}Fan forums</a><a class="menu" href="/leaderboard/">${icon('trophy')}Verified records</a><a class="menu" href="/feed/">${icon('activity')}TMR Activity</a></section>${trustCard()}`;
 $('#right').prepend(rail);showPickem();held?.focus({preventScroll:true});
}
const streamUrl=url=>url.origin==='https://iframe.cloudflarestream.com'&&/^\/[0-9a-f]{32}$/i.test(url.pathname)&&!url.search&&!url.hash&&!url.username&&!url.password;
const clipUrl=url=>streamUrl(url)||url.protocol==='https:'&&!url.username&&!url.password&&/\.(mp4|webm)$/i.test(url.pathname);
// MENTIONS_20261225: plain text in, safe text out. Only names the server confirmed for this reader become links.
function said(text,names){
 const t=String(text??''),real=new Map((Array.isArray(names)?names:[]).map(n=>[String(n).toLowerCase(),String(n)]));
 if(!real.size)return safe(t);
 let out='',at=0;
 for(const m of t.matchAll(/(^|[^A-Za-z0-9_@])@([A-Za-z0-9_]{2,30})/g)){
  const name=real.get(m[2].toLowerCase());if(!name)continue;
  const from=m.index+m[1].length;
  out+=safe(t.slice(at,from))+`<a class="mention" href="${safe(profile(name))}">@${safe(m[2])}</a>`;at=m.index+m[0].length;
 }
 return out+safe(t.slice(at));
}
function postContent(p){return p.author_persona?String(p.content??'').replace(/^\s*(?:TMR bot\s*•\s*)+/i,''):p.content}
function articleText(p){
 const content=postContent(p);
 if(p.post_type!=='link')return said(content,p.mentions);
 const parts=content.split('\n');
 try{
  const url=new URL(parts.pop());
  const sim=/^https:\/\/trustmyrecord\.com\/(nfl|nba|nhl|mlb)-simulator\/$/.exec(url.href);
  if(sim)return said(parts.join('\n'),p.mentions)+'<a class="external" href="/'+sim[1]+'-simulator/">Open the '+sim[1].toUpperCase()+' simulator →</a>';
  if(clipUrl(url))return said(parts.join('\n'),p.mentions)+'<section class="clip"><div class="clipstage">'+btn('play','Play video','circle-play',url.href,'playclip')+'</div><a rel="noopener noreferrer" target="_blank" href="'+safe(url.href)+'">Open on '+safe(url.host)+' ↗</a></section>';
  if(url.protocol==='https:'&&!url.username&&!url.password)return said(parts.join('\n'),p.mentions)+'<a class="external" target="_blank" rel="noopener noreferrer" href="'+safe(url.href)+'">'+safe(url.hostname)+' ↗</a>';
 }catch{}
 return said(content,p.mentions)
}
function followButton(p){
 if(viewer&&Number(p.user_id)===Number(viewer.id))return '';
 return btn('follow',p.is_following?'Following':'Follow','',p.id,'follow'+(p.is_following?' joined':''));
}
// Official accounts and TMR operated personas always say who is speaking.
function speaker(p){
 // ON_SIDE_20261226: in a Game Room, the side of the author's own public pick on this game, when there is one.
 const side=p.on_side?` <span class="who side">On ${safe(p.on_side)}</span>`:'';
 if(p.author_persona)return ` <span class="who persona">${safe(p.author_persona.badge||'TMR Persona')}</span>`+side;
 return (p.author_is_official_bot===true?' <span class="who">Official</span>':'')+side;
}
// ROOT_ZOO_FLAIR_20261224: the member's first favorite team. A real team or fan group opens its feed.
// Anything else a member typed is a plain badge, so it can never open an empty feed.
// POST_RECORDS_20261225: the author's verified career record, in the post's sport when the server matched one.
// No record from the server (nothing graded, a persona, an official account) means no pill at all.
const netUnits=n=>typeof n==='number'&&Number.isFinite(n)?`<b class="net ${n>0?'up':n<0?'down':''}">${n>0?'+':n<0?'−':''}${Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}u</b> · `:'';
function recordPill(p){
 const r=p.record;if(!r||!(r.won+r.lost+r.push)||p.author_persona||p.author_is_official_bot===true)return '';
 const name=r.league||'Career',says=`${p.display_name||p.username}: verified career ${r.league?r.league+' ':''}record. Open full stats`;
 return `<a class="flair rec" href="${profile(p.username)}${r.league?'&amp;sport='+encodeURIComponent(r.league):''}" title="${safe(says)}">${icon('badge-check')}<span><span class="rl">${r.league?'Career ':''}</span>${safe(name)}: ${netUnits(r.net_units)}${score(r)}</span></a>`;
}
// STREAK_FLAIR_20261225: three verified wins in a row or more. The server only sends it for real members.
const streakPill=p=>Number(p.win_streak)>=3&&!p.author_persona&&p.author_is_official_bot!==true?`<button type="button" class="flair hot" data-a="streaks" data-v="current" aria-label="${Number(p.win_streak)} straight verified wins. Open Winning Streaks"><span aria-hidden="true">🔥</span>${Number(p.win_streak)}W</button>`:'';
const flair=(p,rec='')=>{const name=safe(p.favorite_team||''),inside=name&&mark(p.favorite_team)+'<span class="tname">'+name+'</span>',team=!name?'':p.favorite_team_known===true?`<button type="button" class="flair" data-a="team" data-v="${name}" title="${name}">${inside}</button>`:`<span class="flair static" title="${name}">${inside}</span>`;return rec||team?`<div class="fan">${rec}${team}</div>`:''};
const disclosure=p=>p.author_persona?`<p class="who-note">${safe(p.author_persona.disclosure||'Community persona operated by TrustMyRecord. Posts are automated.')}</p>`:'';
// The same address the server gives a story, so the link never has to be redirected.
const slug=text=>{
 const all=String(text??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/https?:\S+/g,' ').replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
 return all.length<=60?all:all.slice(0,61).replace(/-[^-]*$/,'').slice(0,60);
};
const storyLink=p=>'/root-zoo/stories/'+[slug(p.title),Number(p.id)].filter(Boolean).join('-')+'/';
function card(p){
 const id=Number(p.id),author=profile(p.username),old=oldShare(p);
 return `<article class="card conversation" id="post-${id}"${tagged('post:'+id,p.user_id,p.username,postType(p),p.sport)}><div class="head"><a class="by" href="${author}">${avatar(p.username)}<div><b>${safe(p.display_name||p.username)}${speaker(p)}</b><small>@${safe(p.username)} · ${clock(p.created_at,true)}</small></div></a>
 ${followButton(p)}${btn('bookmark',p.saved?'Saved':'Save',p.saved?'bookmark-check':'bookmark',id,p.saved?'active':'')}${dots('post by @'+p.username)}${flair(p,(x=>x&&x+helpBtn)(recordPill(p))+streakPill(p))}</div>
 ${disclosure(p)}${p.tag?.label?`<span class="tag posttag">${safe(p.tag.label)}</span>`:''}${p.context_team&&p.context_team!==p.favorite_team?teamBtn(p.context_team,'tag teamlink'):''}${p.game&&p.game.id!==game?gameChip(p.game):''}
 ${p.title?`<div class="story"><small>MEMBER BLOG · ${Math.ceil(p.body.split(/\s+/).length/210)} MIN READ</small><h2>${safe(p.title)}</h2>${shared?`<p class="article">${safe(p.body)}</p>`:`<p>${safe(shorten(p.body,185))}</p><a class="readon" href="${storyLink(p)}">${icon('book-open')}Read story</a>`}</div>`:old?old.take?`<div class="postbody">${said(old.take,p.mentions)}</div>`:'':p.pickem&&!p.content?'':`<div class="postbody">${articleText(p)}</div>`}
 ${p.media_url&&/^\/api\/forum\/images\/[\da-f-]+\.(jpg|jpeg|png|gif|webp)$/i.test(p.media_url)?`<img class="photo" alt="Post attachment" src="${safe(new URL(p.media_url,api.baseUrl).href)}">`:''}
 ${p.quoted?quoteBox(p.quoted):''}${p.pickem?pickemBox(p.pickem):old?oldShareBox(old):''}
 ${p.poll_id?`<div id="poll-${id}" class="poll"><a href="${polls.link(Number(p.poll_id))}">View poll</a></div>`:''}
 ${tipTotal('feed_post',id)}<div class="actions">${btn('like',likes(p.likes_count),'heart',id,p.liked?'active':'')}${btn('comments',replies(p.comments_count),'message-circle',id).replace('<button ',`<button aria-expanded="${p.talk?'true':'false'}" `)}${quotable(p)?btn('quotePost','Quote','quote',id):''}${tipButton(p,'feed_post',id)}${btn('share','Share','send',id)}</div>
 <div class="comments-section${p.talk?' shown':''}" data-ic-noun="reply" id="cs-fp-${id}"></div></article>`;
}
// QUOTES_20261225: a member's take sits on top of the pick or post it is about. The server checks who may see
// the quoted item on every read, and sends nothing but "unavailable" when it is gone, private or blocked.
const STANCE={tail:['Tailing','thumbs-up'],fade:['Fading','thumbs-down'],quote:['Quoting','quote']};
function quoteBox(q,open=true){
 if(q.unavailable||!q.pick&&!q.post)return `<div class="quoted gone">${icon('lock')}<span>Quoted content unavailable</span></div>`;
 const [word,sign]=STANCE[q.stance]||STANCE.quote,k=q.pick,t=q.post,r=q.record,graded=r&&r.won+r.lost+r.push;
 const to=k?profile(q.username):'/root-zoo/?post='+Number(t.id),tag=open?'a':'div',at=open?` href="${to}"`:'';
 return `<div class="quoted ${safe(q.stance||'quote')}"><${tag} class="qby"${open?` href="${profile(q.username)}"`:''}>${avatar(q.username)}<span class="qwho"><b>${safe(q.display_name||q.username)}</b><small>${graded?`${units(r.net_units)}${score(r)}<span class="vtag"> · Verified record</span>`:'@'+safe(q.username)}</small></span><span class="stance">${icon(sign)}${word}</span></${tag}>
 <${tag} class="qbody"${at}>${k?`${pickMarks(k)}<span class="qpick"><b>${safe(k.text)}${k.odds==null?'':` <span class="odds">${k.odds>0?'+':''}${k.odds}</span>`}</b><small>${sportPill(k.league)}${safe(k.matchup||'')}</small></span><span class="st ${safe(k.status)}">${safe(pickState[k.status]||k.status)}</span>`
  :`<span class="qtext">${t.title?`<b>${safe(t.title)}</b>`:''}${safe(t.text||'')}${t.photo?`<small>${icon('image')}Photo</small>`:''}</span>`}</${tag}></div>`;
}
const quotable=p=>!p.author_persona&&!p.author_is_official_bot;
// COIN_COMMUNITY_20261226: members tip members. Never your own post, never an official account or a persona.
const tipButton=(p,type,id)=>window.TMRCoins&&viewer&&Number(p.user_id)!==Number(viewer.id)&&quotable(p)?btn('tip','Tip','coins',type+':'+id):'';
const tipTotal=(type,id)=>window.TMRCoins?TMRCoins.total(type,id):'';
const quotePick=(k,c,stance)=>({kind:'pick',id:Number(k.id),stance,username:c.username,display_name:c.display_name,record:c.record,pick:k});
const quotePost=p=>({kind:'post',id:Number(p.id),stance:'quote',username:p.username,display_name:p.display_name,record:p.record,post:{id:p.id,title:p.title,text:p.title?'':shorten(p.content||p.body||pickWords(p.pickem),280),photo:Boolean(p.media_url)}});
// Under the pick's own buttons, so that row never gets a sixth one.
function quoteActions(p){
 const c=pickOwners.get(Number(p.id));if(!c||!quotable(c))return '';
 const sides=p.can_react||visiting&&p.status==='open'&&!p.started;
 return `<div class="qacts">${sides?btn('quotePick','Tail with a take','thumbs-up',p.id+':tail')+btn('quotePick','Fade with a take','thumbs-down',p.id+':fade'):''}${btn('quotePick','Quote','quote',p.id+':quote')}${tipButton(c,'pick',Number(p.id))}</div>${tipTotal('pick',Number(p.id))}`;
}
// Picks members entered on one day, closed until tapped. Results fill in on the same card.
let pickQueue=[],pickSeen=new Set(),pickOffset=0,pickMore=false,pickLines=new Map(),siteQueue=[],lockedDays=[];
let pickOwners=new Map();
// STAMPS_20261224: one clock for everything here, in the reader's own time zone. The day is left out when
// it is today, unless asked for. The full date and time is in the tooltip. No time known, nothing shown.
const exactly=d=>d.toLocaleString(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'});
const timeTag=(d,text)=>`<time datetime="${d.toISOString()}" title="${safe(exactly(d))}">${safe(text)}</time>`;
const asDate=value=>{const d=new Date(value||NaN);return Number.isNaN(d.getTime())?null:d};
function clock(value,withDay){
 const d=asDate(value);if(!d)return '';
 return timeTag(d,d.toLocaleString(undefined,{...(withDay||d.toDateString()!==new Date().toDateString()?{month:'short',day:'numeric'}:{}),hour:'numeric',minute:'2-digit'}));
}
// Replies say how long ago, the same way the comments under a post do.
function since(value){
 const d=asDate(value);if(!d)return '';
 const s=Math.max(0,Math.floor((Date.now()-d.getTime())/1000));
 return timeTag(d,s<60?'just now':s<3600?Math.floor(s/60)+'m':s<86400?Math.floor(s/3600)+'h':Math.floor(s/86400)+'d');
}
const labelled=(label,stamp)=>stamp&&label+' '+stamp;
const pickState={open:'Open',won:'Won',lost:'Lost',push:'Push',void:'Void',cancelled:'Void'};
const score=r=>`${r.won}–${r.lost}${r.push?'–'+r.push:''}`;
// The server sends the same public net units the member's own profile shows. Nothing is worked out here.
function verified(r){
 return `<span class="vrec">${icon('badge-check')}<span>${netUnits(r.net_units)}${score(r)}</span><span class="vtag">Verified record</span></span>`;
}
const pacificDay=(at=new Date())=>at.toLocaleDateString('en-CA',{timeZone:'America/Los_Angeles'});
const dayName=day=>day===pacificDay()?'today':new Date(day+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'});
const toggle=(show='Show')=>`<span class="toggle"><span class="show">${show}</span><span class="hide">Hide</span>${icon('chevron-down')}</span>`;
const press=(a,label,i,id,on)=>btn(a,label,i,id,on?'active':'').replace('<button ',`<button aria-pressed="${on?'true':'false'}" `);
// Tail and Fade show only on open picks, and can be tapped only while the server still allows it.
function pickActions(p){
 const votes=p.can_react||visiting&&p.status==='open'&&!p.started?press('tail',votesOn('Tail',p.tails),'thumbs-up',p.id,p.reaction==='tail')+press('fade',votesOn('Fade',p.fades),'thumbs-down',p.id,p.reaction==='fade')
  :p.status==='open'&&(p.tails||p.fades)?`<span class="tf">${[p.tails?count(p.tails,'tail'):'',p.fades?count(p.fades,'fade'):''].filter(Boolean).join(' · ')}</span>`:'';
 return press('pickLike',likes(p.likes_count),'heart',p.id,p.liked)+btn('pickComments',replies(p.comments_count),'message-circle',p.id).replace('<button ',`<button aria-expanded="${p.talk?'true':'false'}" `)+votes+btn('receipt','Receipt','receipt',p.id);
}
// INLINE_REPLIES_20261225: closed, a card shows its newest one or two replies. Open, it adds the reply box and
// everything the shared conversation kit offers. p.talk is the only record of which one it is.
function showTalk(of,p,open){
 p.talk=open;
 const box=$('#cs-'+of+'-'+p.id),b=$(of==='pick'?'#pacts-'+p.id+' [data-a=pickComments]':'#post-'+p.id+' .actions [data-a=comments]');
 if(box)box.classList.toggle('shown',open);
 if(b)b.setAttribute('aria-expanded',String(open));
 return box;
}
// The box is focused inside the tap itself. A phone keyboard only opens for that.
function talk(of,p,open=!p.talk){
 const box=showTalk(of,p,open);
 if(!open||!box||!box.hasAttribute('data-ic'))return;
 const input=box.querySelector('form[data-ic-parent=""] .ic-input');
 if(input)input.focus();else window.toggleComments(p.id,of==='pick'?'pick':'feed_post');
}
const pickTalk=(p,open)=>talk('pick',p,open);
// The feed answer already carries each card's newest replies, so no card asks for its own.
function seed(of,p){
 const cache=window.TMRInlineComments?._state,r=p.replies;if(!cache||!r)return;
 const id=Number(p.id),total=Number(r.total)||0;p.comments_count=total;
 cache[of+':'+id]={kind:of,id:String(id),total,preview:r.comments||[],all:null,expanded:false,open:{},replyTo:null,loaded:true,at:Date.now()};
}
// Opening a longer thread from the preview opens the card too. Folding it brings the preview back.
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-ic-expand],[data-ic-thread],[data-ic-reply],[data-ic-collapse]'),at=b?.closest('.comments-section')?.id.match(/^cs-(fp|pick)-(\d+)$/);
 if(!at||visiting&&b.matches('[data-ic-reply]'))return;
 const p=at[1]==='pick'?pickLines.get(Number(at[2])):items.find(x=>Number(x.id)===Number(at[2]));
 if(p)showTalk(at[1],p,!b.matches('[data-ic-collapse]'));
},true);
const pickTimes=p=>[labelled('Locked',clock(p.locked_at,true)),p.status!=='open'&&labelled(pickState[p.status]==='Void'?'Voided':'Graded',clock(p.graded_at,true))].filter(Boolean).map(x=>`<span>${x}</span>`).join(' · ');
// The team that was picked, or both teams for a total or a player pick.
function pickMarks(p){
 const teams=String(p.matchup||'').split(' at ').map(t=>t.trim()).filter(Boolean);
 if(teams.length!==2)return '';
 const mine=teams.filter(t=>String(p.text||'').includes(t));
 return `<span class="plogos">${(mine.length===1?mine:teams).map(t=>mark(t)).join('')}</span>`;
}
function pickLine(p){
 const id=Number(p.id);pickLines.set(id,p);
 return `<li id="pick-${id}"><div class="pline">${pickMarks(p)}<div><b>${safe(p.text)}${p.odds==null?'':` <span class="odds">${p.odds>0?'+':''}${p.odds}</span>`}</b><small class="pgame">${sportPill(p.league)}${safe(p.matchup||'')}</small><small class="at">${pickTimes(p)}</small></div><span class="st ${safe(p.status)}">${safe(pickState[p.status]||p.status)}</span></div>
 <div class="pacts" id="pacts-${id}">${pickActions(p)}</div>${quoteActions(p)}<div class="comments-section${p.talk?' shown':''}" data-ic-noun="reply" id="cs-pick-${id}"></div></li>`;
}
const cardKey=c=>c.user_id+':'+c.day;
// REAL_CONTENT_FIRST_20261227: on All, a day whose picks are all graded is one line, and the plays wait behind Show.
const isRecap=c=>kind()==='all'&&!inRoom()&&!c.open&&c.won+c.lost+c.push>1;
function recapLine(c){
 const same=c.picks.length===c.entered&&new Set(c.picks.map(p=>p.league)).size===1,league=c.league||(same?c.picks[0].league:''),net=units(c.day_units).replace(' · ','');
 return `<p class="recap"><b>@${safe(c.username)} went ${score(c)}${net?` (${net})`:''}${league?' on '+safe(league):''}</b> <small>${safe(dayName(c.day).replace(/^t/,'T'))}</small></p>`;
}
// One line per member per day for the open picks they keep hidden. The server sends a count and nothing else.
function lockLine(c){
 const n=Number(c.picks),when=dayName(c.day);
 return `<article class="card lockline"${tagged(dayKey(c),c.user_id,c.username,'picks')}>${icon('lock')}<p><a href="${profile(c.username)}"><b>@${safe(c.username)}</b></a>${speaker(c)} locked ${n} verified ${n===1?'pick':'picks'} ${when==='today'?when:'on '+safe(when)} <small>Details reveal once graded</small></p>${dots('locked picks by @'+c.username)}</article>`;
}
const LOCKS=4;
// The Picks tab: two cards anyone can read, then the locked lines, then the rest.
function picksList(cards,first,fans=''){
 const locks=first&&view==='picks'&&!inRoom()&&!sportOn()?lockedDays.filter(c=>!dayGone(c)):[],more=locks.slice(LOCKS);
 return cards.slice(0,2).map(pickCard).join('')+locks.slice(0,LOCKS).map(lockLine).join('')
  +(more.length?`<details class="pickgroup lockgroup"><summary><b>More locked picks</b>${toggle('Show '+more.length)}</summary>${more.map(lockLine).join('')}</details>`:'')
  +fans+cards.slice(2).map(pickCard).join('');
}
function pickCard(c){
 const settled=c.won+c.lost+c.push,link=profile(c.username),name=c.display_name||c.username;
 for(const p of c.picks)pickOwners.set(Number(p.id),c);
 const when=dayName(c.day);
 const graded=c.record&&c.record.won+c.record.lost+c.record.push;
 // One pick is always in view, an open one when there is one. The rest wait behind Show.
 const recap=isRecap(c),lead=recap?null:c.picks.find(p=>p.status==='open')||c.picks[0],rest=c.picks.filter(p=>p!==lead),more=c.entered-c.picks.length;
 const tally=recap?`<b>${c.entered} graded picks</b>`:`<span class="tally"><b>${c.entered} ${c.entered===1?'pick':'picks'} ${safe(when)}</b>${c.open?`<span class="st open">${c.open} open</span>`:''}${settled?`<span class="st rec">${units(c.day_units)}${score(c)}</span>`:''}${!c.open&&!settled?'<span class="st void">Void</span>':''}</span>`;
 return `<article class="card pickday" data-card="${safe(cardKey(c))}"${tagged(dayKey(c),c.user_id,c.username,'picks',new Set(c.picks.map(p=>p.league)).size===1?c.picks[0].league:'')}><div class="head"><a class="by" href="${link}">${avatar(c.username)}<div><b>${safe(name)}${speaker(c)}</b><small>${graded?verified(c.record):'@'+safe(c.username)}</small>${c.updated_at?`<small class="at">${labelled('Updated',clock(c.updated_at,true))}</small>`:''}</div></a><a class="full" href="${link}" aria-label="Full stats and history for ${safe(name)}">Full stats</a>${helpBtn}${dots('picks by @'+c.username)}${flair(c,streakPill(c))}</div>
 ${disclosure(c)}${recap?recapLine(c):''}${lead?`<ul>${pickLine(lead)}</ul>`:''}
 ${rest.length||more>0?`<details><summary>${tally}${toggle(recap?'Show plays':rest.length?`Show ${rest.length} more`:'Show')}</summary>
 <ul>${rest.map(pickLine).join('')}</ul>
 <a class="allpicks" href="${link}">${more>0?`${more} more, plus full stats and history`:'Full stats and history'}</a></details>`:`<div class="sole">${tally}</div>`}</article>`;
}
// Polls and trivia from the rest of the site. Voting, replies and quizzes use their own existing routes.
function pollCard(q){
 const id=Number(q.id),link=profile(q.username);
 return `<article class="card sitecard" id="site-poll-${id}"${tagged('poll:'+id,q.user_id,q.username,'polls',q.sport)}><div class="head"><a class="by" href="${link}">${avatar(q.username)}<div><b>${safe(q.display_name||q.username)}${speaker(q)}</b><small>${['Asked the community',clock(q.created_at,true)].filter(Boolean).join(' · ')}</small></div></a><span class="kind">${icon('chart-column')}${/fantasy poll/i.test(q.title)?'Fantasy Poll':'Poll'}</span>${dots('this poll')}</div>
 ${disclosure(q)}<h2 class="ask">${safe(q.title)}</h2>${q.questions>1?`<p class="closes">${/fantasy poll/i.test(q.title)?'Points on every answer':`${Number(q.questions)} questions`}</p>`:''}${q.closes_at?`<p class="closes">${labelled('Closes',clock(q.closes_at,true))}</p>`:''}<div class="poll" id="site-votes-${id}"><a${!q.vote_here&&q.questions>1?' class="makepicks"':''} href="${polls.link(id)}">${q.vote_here?'View poll':q.questions>1?'Make your picks':'Open this poll to vote'}</a></div>
 <div class="actions">${btn('pollComments',replies(q.comments_count),'message-circle',id)}${btn('sharePoll','Share','send',id)}<a href="${polls.link(id)}">${icon('vote')}Open poll</a></div><div class="talk" id="site-talk-${id}" hidden></div></article>`;
}
const playLink=(slug,label)=>`<a class="gold play" href="${safe(trivia.link(slug))}">${icon('play')}${safe(label)}</a>`;
// "Beat it" is only for a score the viewer has not reached yet. A perfect one can only be matched.
function dare(s,mine){
 const theirs=s.correct/s.total,yours=mine?mine.correct/mine.total:-1;
 return theirs>yours?theirs===1?'Match it':'Beat it':'Play';
}
let myScore=null;
function triviaCard(t){
 myScore=t.mine||null;
 const best=t.scores[0];
 return `<article class="card sitecard trivia"${tagged('trivia:'+pacificDay(),0,'','trivia')}><div class="head"><div class="by"><span class="badge">${icon('brain')}</span><div><b>${t.today?'Daily trivia':'Trivia scores'}</b><small>${t.today?safe(t.today.name)+' today':'From fans you follow'}</small></div></div>${t.today?playLink(t.today.slug,t.mine?'Play again':'Play'):''}${dots('daily trivia')}</div>
 ${t.mine?`<p class="mine">Your best today: <b>${t.mine.correct}/${t.mine.total}</b> on ${safe(t.mine.category)}${t.mine.at?' · '+clock(t.mine.at):''}${btn('scoreReceipt','Share score','share-2')}</p>`:''}
 ${t.scores.length?`<ul>${t.scores.map(s=>`<li><a class="by" href="${profile(s.username)}">${avatar(s.username)}<div><b>${safe(s.display_name||s.username)}${speaker(s)}</b><small>Scored <strong>${s.correct}/${s.total}</strong> on ${safe(s.category)}${s.at?' · '+clock(s.at):''}</small></div></a>${s===best||s.slug?playLink(s.slug,dare(s,t.mine)):''}</li>`).join('')}</ul>`:t.mine?'':`<p class="mine">${t.today?`Today’s ${safe(String(t.today.name).replace(/\s*trivia$/i,''))} Trivia is live. Set the score to beat!`:'Trivia is live. Set the score to beat!'}</p>`}</article>`;
}
async function loadSite(ticket,more){
 if(more)return;
 siteQueue=[];
 if(!['all','posts','following'].includes(view)||inRoom()||query||shared)return;
 try{
  const d=await apiCall('/root-zoo/site-activity?'+new URLSearchParams({view}));
  if(ticket!==generation)return;
  if(wants('polls'))siteQueue=[...(d.trivia&&!sportOn()?[{trivia:d.trivia}]:[]),...(d.polls||[]).filter(q=>inSport(q.sport)).map(poll=>({poll}))].filter(x=>!siteGone(x)).sort((a,b)=>siteLow(a)-siteLow(b));
  if(view==='all'){
   featured=leadPoll(d.polls||[]);
   // The poll people can play right now is the first site card, unless they asked for fewer.
   const next=siteQueue.find(x=>x.poll===leadPoll(siteQueue.filter(x=>x.poll).map(x=>x.poll)));
   if(next&&!siteLow(next))siteQueue=[next,...siteQueue.filter(x=>x!==next)];
  }
 }catch{}
}
const siteCard=x=>x.trivia?triviaCard(x.trivia):pollCard(x.poll);
const siteGone=x=>x.trivia?gone('trivia:'+pacificDay(),0,'trivia'):gone('poll:'+Number(x.poll.id),x.poll.user_id,'polls');
const siteLow=x=>Number(less(x.trivia?'trivia':'polls')||Boolean(x.poll)&&lessSport(x.poll.sport));
// Cards hidden while they waited are passed over.
const takeFrom=(list,off,draw)=>{while(list.length){const x=list.shift();if(!off(x))return draw(x)}return ''};
const takePick=()=>takeFrom(pickQueue,dayGone,pickCard),takeSite=()=>takeFrom(siteQueue,siteGone,siteCard);
const restPicks=()=>pickQueue.splice(0).filter(c=>!dayGone(c)),restSite=()=>siteQueue.splice(0).filter(x=>!siteGone(x)).map(siteCard).join('');
// Posts come first: at most one pick card for every three posts, and one poll or trivia card for every six.
// Up to three cards left when the posts run out are shown. More than that wait in a single closed group.
let postsShown=0;
const DAY=864e5,QUIET=3;
const recentHuman=p=>!p.author_persona&&p.author_is_official_bot!==true&&Date.now()-new Date(p.created_at)<DAY;
// REAL_CONTENT_FIRST_20261227: people lead. A poll, trivia or the game day thread never opens the feed ahead of them.
function withPicks(rows,first=false){
 const pickEvery=less('picks')?6:3,siteEvery=less('polls')||less('trivia')?12:6;
 const flow=list=>list.map(p=>{const n=++postsShown;return card(p)+(n%siteEvery===5?takeSite():n%pickEvery===0?takePick():'')}).join('');
 const talk=first&&['all','following'].includes(view)&&!inRoom()&&!query&&!shared?rows.filter(recentHuman):null;
 if(!talk||talk.length>=QUIET)return flow(rows);
 // A quiet day: the few new posts lead, then the latest picks, polls and trivia, then older posts.
 const fresh=pickQueue.filter(c=>Date.now()-new Date(c.day+'T12:00:00')<3*DAY&&!dayGone(c)).slice(0,less('picks')?1:3);
 pickQueue=pickQueue.filter(c=>!fresh.includes(c));
 let lively='';
 fresh.forEach((c,i)=>{lively+=pickCard(c)+(i===1?takeSite():'')});
 return talk.map(card).join('')+lively+flow(rows.filter(p=>!talk.includes(p)));
}
function pickGroup(){
 const site=restSite(),left=restPicks();
 if(left.length<4)return site+left.map(pickCard).join('');
 return site+`<details class="pickgroup"><summary><b>More picks from members</b>${toggle('Show '+left.length)}</summary>${left.map(pickCard).join('')}</details>`;
}
// Holds the line between open and graded on the other tabs even if the answer mixes them. All leaves out voided picks.
function onlyMode(c){
 if(kind()==='all')return inRoom()?c:{...c,entered:c.open+c.won+c.lost+c.push,picks:c.picks.filter(p=>['open','won','lost','push'].includes(p.status))};
 return kind()==='results'?{...c,entered:c.won+c.lost+c.push,open:0,picks:c.picks.filter(p=>['won','lost','push'].includes(p.status))}
  :{...c,entered:c.open,won:0,lost:0,push:0,picks:c.picks.filter(p=>p.status==='open')};
}
// Winning days from the last 48 hours. The card is left out when there are none.
let topDays=[];
// UNITS_ALWAYS_20261225: every record on screen shows its units, a 1-0 day included.
const units=n=>n!=null&&Number.isFinite(Number(n))?`<span class="${Number(n)>0?'up':Number(n)<0?'down':''}">${Number(n)>0?'+':Number(n)<0?'−':''}${Math.abs(Number(n)).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}u</span> · `:'';
const topCard=()=>topDays.length?`<section class="card pad top-days"><div class="title"><h2>${icon('trophy')}Top results</h2></div>${topDays.map(d=>`<a href="${profile(d.username)}">${avatar(d.username)}<b>${safe(d.display_name||d.username)}</b><span><strong>${units(d.net_units)}${score(d).replace(/–/g,'-')}</strong> ${safe(dayName(d.day))}</span></a>`).join('')}${view==='results'?'':btn('view','See all results →','','results','more')}</section>`:'';
async function loadTop(ticket){
 try{
  const d=await apiCall('/root-zoo/top-results');
  if(ticket!==generation||!here())return;
  topDays=(d.items||[]).slice(0,4);
  if($('#right').childElementCount){sidebar();icons()}
 }catch{}
}
// WIN_STREAKS_20261225: the server decides who is listed, which picks count and what the rule says. This only draws it.
// The side card leads with active runs. With no run of two or more they show the longest ever.
const streakWins=n=>`<strong class="fire"><span aria-hidden="true">🔥</span> ${Number(n)}W</strong>`;
const streakName=p=>safe(p.display_name||p.username);
function streakCard(){
 const key='streaks:'+pacificDay();if(!(streakTop?.items.length||streakTop?.fun.length)||view==='streaks'||gone(key,0,'streaks'))return '';
 const best=streakTop.mode==='best',few=less('streaks')?1:5;
 return `<section class="card pad top-days streaks"${tagged(key,0,'','streaks')}><div class="title"><h2>${icon('flame')}Winning Streaks</h2>${dots('winning streaks')}</div>${streakTop.fun.length?`<h3>Daily Pick’em</h3>${streakTop.fun.slice(0,Math.min(few,3)).map(p=>`<a href="${profile(p.username)}">${avatar(p.username)}<b>${streakName(p)}</b><span>${streakWins(p.streak)} ${Number(p.wins)}-${Number(p.losses)} in Daily Pick’em</span></a>`).join('')}`:''}${streakTop.items.length?`<h3>${best?'Longest verified win streaks':'Verified picks'}</h3>${streakTop.items.slice(0,few).map(p=>`<a href="${profile(p.username)}">${avatar(p.username)}<b>${streakName(p)}</b><span>${streakWins(best?p.best_streak:p.current_streak)} ${units(p.net_units)}${score(p)}${!best&&p.best_streak>p.current_streak?` · <span class="nw">Best: ${Number(p.best_streak)}W</span>`:''}</span></a>`).join('')}`:''}${btn('streaks','Full streak board →','',streakTop.mode,'more')}</section>`;
}
// WINNERS_ONLY_20261228: a hot week never puts a member who is behind in units on the feed. Only people who are ahead are named.
const ahead=d=>(d?.items||[]).filter(p=>Number(p.net_units)>0);
async function loadStreaks(ticket){
 try{
  let mode='current',[items,fun]=await Promise.all([apiCall('/root-zoo/streaks?winners=1&limit=5').then(ahead),apiCall('/root-zoo/daily-pickem/leaderboard?window=streak').then(d=>d.leaders||[]).catch(()=>[])]);
  if(!(items[0]?.current_streak>=2)){mode='best';items=ahead(await apiCall('/root-zoo/streaks?mode=best&winners=1&limit=5'))}
  if(ticket!==generation||!here())return;
  streakTop={mode,items:items.slice(0,5),fun:fun.filter(p=>Number(p.streak)>=2).slice(0,3)};
  if($('#right').childElementCount){sidebar();icons()}
 }catch{}
}
function streakHead(){
 const row=(k,name)=>`<div class="pills ${k}" role="group" aria-label="${name}">${Object.entries(STREAK_PICKS[k]).map(([id,label])=>btn('streakPick',label,'',k+':'+id,streakBoard[k]===id?'on':'').replace('<button ',`<button aria-pressed="${streakBoard[k]===id}" `)).join('')}</div>`;
 return `${contestCard()}<section class="card streakhead" aria-labelledby="streakTitle"><div class="spread"><h2 id="streakTitle">${icon('flame')}Winning Streaks</h2></div>${leaderKinds('streaks')}${row('mode','Streak type')}${row('sport','Sport')}${row('market','Bet type')}</section>`;
}
const streakDay=at=>{const d=new Date(at),year=d.getFullYear()!==new Date().getFullYear();return d.toLocaleDateString('en-US',{month:'short',day:'numeric',...(year?{year:'numeric'}:{})})};
const streakSpan=(from,to)=>{if(!from||!to)return '';const a=streakDay(from),b=streakDay(to);return a===b?a:a+' to '+b};
function streakRow(p,i){
 const best=streakBoard.mode==='best',now=Number(p.current_streak),top=Number(p.best_streak),when=streakSpan(p.best_from,p.best_to);
 const side=best?[when,now>0&&now<top?`Active now: ${now}W`:now>0?'Still active':'']:[p.current_from?'Since '+streakDay(p.current_from):'',top>now?`<span class="nw">Best: ${top}W</span>${when?` (${when})`:''}`:'Personal best'];
 return `<li${viewer&&Number(viewer.id)===Number(p.user_id)?' class="me"':''}><a href="${profile(p.username)}"><span class="rank">${i+1}</span>${avatar(p.username)}<span class="who3"><b>${streakName(p)}</b><small class="rec3">${units(p.net_units)}${score(p)} · ${Math.round(Number(p.win_pct))}% wins</small><small>${side.filter(Boolean).join(' · ')}</small></span>${streakWins(best?top:now)}</a>${now>0?btn('streakCard','Share streak','share-2',p.username,'sharestreak').replace('<button ',`<button aria-label="Share ${safe(p.display_name||p.username)}’s winning streak" `):''}</li>`;
}
let streakRows=[];
async function drawStreaks(ticket){
 const d=await apiCall('/root-zoo/streaks?'+new URLSearchParams({...streakBoard,winners:1}));
 if(ticket!==generation)return;
 const rows=streakRows=ahead(d),any=streakBoard.sport==='all'&&streakBoard.market==='all';
 stream.innerHTML=`<section class="card streakboard" aria-label="Streak leaders">${d.rules?`<p class="rules">${icon('shield-check')}<span><b>What counts:</b> ${safe(d.rules)} Only members who are ahead in units are listed.</span></p>`:''}${rows.length?`<ol>${rows.map(streakRow).join('')}</ol>`:`<div class="blank"><h2>${streakBoard.mode==='best'?'No winning streaks here yet':'No active winning streaks here'}</h2><p>The next graded win starts one.</p>${streakBoard.mode==='current'?btn('streakPick','See all time best','trophy','mode:best','sub'):any?'':btn('streaks','See every sport','','best','sub')}</div>`}</section>`;
}
// TMR_PRO_TEASER_20261224: counts only. The server decides who sees it and never sends the pick itself.
let proTeaser=null;
function proCard(){
 const key='pro:'+pacificDay();if(!proTeaser?.show||gone(key,0,'community'))return '';
 const c=proTeaser.consensus,n=proTeaser.monitored?Number(proTeaser.monitored).toLocaleString('en-US')+' monitored handicappers · ':'';
 return `<section class="card pad proteaser"${tagged(key,0,'','community')}><div class="title"><h2>${icon('shield-check')}TMR Pro</h2><small>Live</small>${dots('TMR Pro card')}</div>${c?`<p><b>Sharp Consensus:</b> ${Number(c.handicappers)} profitable handicappers agree on 1 ${safe(c.league)} side${c.today?' today':''}</p><div class="locked" aria-hidden="true">${icon('lock')}<i></i><i></i></div>`:''}<p class="muted">${n}Independent game simulators</p><a class="gold" href="/premium/?checkout=monthly&src=root_zoo&return_to=%2Fpro%2Fpicks%2F">Unlock TMR Pro →</a></section>`;
}
async function loadTeaser(ticket){
 if(proTeaser)return;
 try{
  const d=await apiCall('/root-zoo/pro-teaser');
  if(ticket!==generation||!here())return;
  proTeaser=d;
  if(d.show&&$('#right').childElementCount){sidebar();icons()}
 }catch{}
}
// DAILY_PICKEM_20261224: up to three of today's games, straight up winners, free to call until each one starts.
// It has its own score. It never touches picks, records or units. The server decides what is locked.
let pickem=null,pickemLine=Promise.resolve();
const PICKEM_TWO=/(?:Red Sox|White Sox|Blue Jays|Trail Blazers|Maple Leafs|Golden Knights|Blue Jackets|Red Wings)$/;
function shortTeam(name,sport){
 const all=String(name||'').trim();
 return /^NCAA/.test(sport)?all:all.match(PICKEM_TWO)?.[0]||all.split(/\s+/).pop();
}
const pickemTally=m=>`${Number(m.wins)}-${Number(m.losses)}${Number(m.pushes)?'-'+Number(m.pushes):''}`;
const pickemWord={won:'Won',lost:'Lost',push:'Push'};
// PICKEM_LINES_20261225: the spread sits in the team buttons and the total underneath. A game with no spread posted
// stays a straight up winner call. Each call keeps the number that was on the button when it was tapped.
const signed=n=>Number(n)===0?'PK':(Number(n)>0?'+':'-')+Math.abs(Number(n));
const sideCall=(g,s,line)=>shortTeam(g[s+'_team'],g.sport)+' '+signed(line);
const totalCall=(s,line)=>(s==='over'?'Over ':'Under ')+Number(line);
// Every call the member has made on one game: the words, the result and when it locked in.
function callsOn(g){
 const out=[];
 if(g.my_call)out.push({what:shortTeam(g[g.my_call+'_team'],g.sport),kind:'winner',result:g.result,at:g.my_call_at});
 if(g.spread?.my_call)out.push({what:sideCall(g,g.spread.my_call,g.spread.my_line),kind:'spread',result:g.spread.result,at:g.spread.my_call_at});
 if(g.totals?.my_call)out.push({what:totalCall(g.totals.my_call,g.totals.my_line),kind:'total',result:g.totals.result,at:g.totals.my_call_at});
 return out;
}
function pickemGame(g,frozen=false){
 const name={away:shortTeam(g.away_team,g.sport),home:shortTeam(g.home_team,g.sport)},final=!!g.winner,closed=frozen===true||g.locked||final,kept=closed?null:heldCall(g),live=!final&&g.locked&&games.find(x=>x.id===g.id&&x.status==='live');
 const side=s=>{
  const full=String(g[s+'_team']||''),city=full.slice(0,full.length-name[s].length).trim(),sp=g.spread,mine=(sp?sp.my_call:g.my_call)===s;
  // A made call shows the number it was made at, even after the posted line moves.
  const line=sp?Number(mine?sp.my_line:sp[s]):null,on=mine||Boolean(kept&&kept.side===s&&(kept.market_type||'')===(sp?'spread':''));
  return `<button type="button" data-a="call" data-v="${safe((sp?`spread|${s}|${Number(sp[s])}|`:s+':')+g.id)}" aria-pressed="${on}" aria-label="${safe(full)} ${sp?safe(signed(line)):'to win'}" class="${on?'mine':''}${final&&g.winner===s?' winner':''}"${closed?' disabled':''}>${mark(full)}<span class="pkname"><small>${safe(city||(s==='away'?'Away':'Home'))}</small><b>${safe(name[s])}${sp?` <span class="pkline">${signed(line)}</span>`:''}</b></span>${final?`<em>${Number(g[s+'_score'])}</em>`:on?icon('circle-check'):''}</button>`;
 };
 const pill=s=>{
  const t=g.totals,mine=t.my_call===s,on=mine||Boolean(kept&&kept.market_type==='total'&&kept.side===s),line=Number(mine?t.my_line:t.line);
  return `<button type="button" data-a="call" data-v="${safe(`total|${s}|${Number(t.line)}|${g.id}`)}" aria-pressed="${on}" aria-label="${s==='over'?'Over':'Under'} ${line} total points, ${safe(g.away_team+' at '+g.home_team)}" class="${on?'mine':''}"${closed?' disabled':''}>${on?icon('circle-check'):''}${totalCall(s,line)}</button>`;
 };
 const seen=(m,mine)=>Number(m?.total)>0&&(mine||closed||visiting);
 const split=(m,a,x,b,y)=>`<p class="pkvotes"><span><b>${Number(m[x])}%</b> ${safe(a)} · <b>${Number(m[y])}%</b> ${safe(b)}</span><span>${count(m.total,'fan','fans')} called it</span></p>`;
 const vote=g.spread||g,open=seen(vote,vote.my_call),calls=callsOn(g),mixed=calls.length>1&&calls.some(c=>c.result);
 const state=final?'<b class="pkstate">Final</b>':live?gameState(live):g.locked?`<span class="pkstate">${icon('lock')}Locked at ${clock(g.starts_at)}</span>`:`<span class="pkstate">${clock(g.starts_at)}</span>`;
 return `<li><div class="pkmeta"><b class="pksport">${safe(g.sport)}</b>${state}${calls.length===1&&calls[0].result?`<span class="pkresult ${safe(calls[0].result)}">${pickemWord[calls[0].result]||''}</span>`:''}</div>
 <div class="pkteams" role="group" aria-label="${safe(g.away_team+' at '+g.home_team)}">${side('away')}<i>at</i>${side('home')}</div>
 ${open?`<div class="pksplit" aria-hidden="true"><i style="width:${Number(vote.away_pct)}%"></i></div>${split(vote,name.away,'away_pct',name.home,'home_pct')}`:''}
 ${g.totals?`<div class="pktotals" role="group" aria-label="Total points">${pill('over')}${pill('under')}</div>${seen(g.totals,g.totals.my_call)?split(g.totals,'Over','over_pct','Under','under_pct'):''}`:''}
 ${calls.length?`<p class="pkmine">You called ${calls.map(c=>safe(c.what)+(c.kind==='winner'&&g.spread?' to win':'')+(mixed&&c.result?` <b class="pkr ${safe(c.result)}">${pickemWord[c.result]||''}</b>`:'')).join(' · ')}${calls.at(-1).at?' · '+clock(calls.at(-1).at):''}</p>`:''}${kept?savePrompt('Save your pick &amp; join today’s leaderboard'):''}</li>`;
}
const pickemScore=m=>m&&Number(m.wins)+Number(m.losses)+Number(m.pushes)>0?`<span class="pkscore">Pick’em: ${pickemTally(m)}${Number(m.streak)>0?` · ${Number(m.streak)}W streak`:''}</span>`:'';
const pickemTitle=(title,small,extra)=>`<div class="pkhead"><span class="badge">${icon('trophy')}</span><div><h2 id="pickemTitle">${title}</h2>${small}</div>${extra}</div>`;
const pickemOpen=d=>Boolean(d?.games?.some(g=>!g.locked&&!g.winner)&&!d.today?.picked);
// The menu link: a check once today's pick is in, and the winning run once there is one.
function pickemPill(){
 const on=viewer&&pickem?.today?.picked,run=viewer?winRun(pickem):0;
 return on||run?`<span class="navpill" aria-label="${on?'Today’s pick is in':''}${on&&run?', ':''}${run?run+'-win streak':''}" role="img">${on?'✓':''}${on&&run?' ':''}${run?run+'W':''}</span>`:'';
}
function drawPill(){
 for(const b of document.querySelectorAll('button.pillar[data-v=contests]')){b.querySelector('.navpill')?.remove();b.insertAdjacentHTML('beforeend',pickemPill())}
}
const leaderKinds=on=>`<div class="pills kinds" role="group" aria-label="Which leaderboard">${Object.entries(LEADERS).map(([k,name])=>btn('leadersOf',name,'',k,k===on?'on':'').replace('<button ',`<button aria-pressed="${k===on}" `)).join('')}${btn('streaks','Verified streaks','','',on==='streaks'?'on':'').replace('<button ',`<button aria-pressed="${on==='streaks'}" `)}</div>`;
function pickemHead(){
 const row=(cls,label,choices,on,act)=>`<div class="pills ${cls}" role="group" aria-label="${label}">${Object.entries(choices).map(([id,name])=>btn(act,name,'',id,id===on?'on':'').replace('<button ',`<button aria-pressed="${id===on}" `)).join('')}</div>`;
 const lead=pickemTab==='leaders',said={today:['Daily Pick’em','Call the game and build a verified track record. Free, no betting needed.'],shared:['Shared Picks','Free fan picks from Daily Pick’em, separate from official records.'],leaders:['Leaderboards','Every free contest keeps its own score.']}[pickemTab==='history'?'today':pickemTab];
 return `${contestCard()}<section class="card streakhead pkview" aria-labelledby="pickemViewTitle"><div class="spread"><h2 id="pickemViewTitle">${icon('trophy')}${said[0]}</h2></div><p class="muted">${said[1]}</p>${lead?leaderKinds(leadersOf):pickemTab==='shared'?'':row('mode','Daily Pick’em pages',{today:PICKEM_TABS.today,history:PICKEM_TABS.history},pickemTab,'pickemView')}${lead&&leadersOf==='pickem'?row('by','Rank by',PICKEM_WINDOWS,pickemWindow,'pickemWindow'):''}</section>`;
}
function pickemToday(d){
 if(!d?.games?.length)return '<section class="card blank"><h2>No games to call right now</h2><p>The next slate shows up here on game day.</p></section>';
 const mine=d.games.filter(g=>callsOn(g).length),calls=mine.flatMap(callsOn),t=d.today,score=pickemScore(d.me);
 const next=mine.map(g=>g.starts_at).sort()[0];
 const acts=(calls.length?shareBtn(d):'')+(calls.some(c=>c.result)?btn('pickemReceipt','Share Pick’em Receipt','share-2','','sub'):'');
 const box=(head,list,more='')=>`<section class="card pickem" aria-labelledby="pickemTitle">${head}<ul>${list.map(g=>pickemGame(g,Boolean(t?.locked))).join('')}</ul>${more}</section>`;
 const foot=acts?`<div class="pkacts">${acts}</div>`:'';
 if(t?.locked&&mine.length)return box(pickemTitle('Today’s Pick','<small>Locked in. A new pick opens tomorrow.</small>',score),mine,foot);
 if(t?.picked&&mine.length)return box(pickemTitle('Today’s Pick: '+calls.map(c=>safe(c.what)).join(' · '),`<small>Tap another play to switch. <span class="nw">Locks at ${clock(next)}.</span></small>`,score),[...mine,...d.games.filter(g=>!mine.includes(g))],foot);
 if(!pickemOpen(d))return box(pickemTitle('Today’s Games','<small>Every game has started. A new pick opens tomorrow.</small>',score),d.games);
 return box(pickemTitle('Call Today’s Games','<small><b class="pkone">Pick 1 Play Today</b> One spread or one total. Switch any time before your game starts.</small>',score),d.games);
}
// The member's own calls, newest first. Nobody else can open them.
let pastCalls=null;
const pastDay=day=>new Date(day+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',...(String(day).slice(0,4)===pacificDay().slice(0,4)?{}:{year:'numeric'})});
function pastCall(c){
 const away=shortTeam(c.away_team,c.sport),home=shortTeam(c.home_team,c.sport),scored=c.away_score!=null&&c.home_score!=null;
 const what=c.market_type==='spread'?sideCall(c,c.side,c.line):c.market_type==='total'?totalCall(c.side,c.line):shortTeam(c[c.side+'_team'],c.sport)+' to win';
 return `<li><div class="pkmeta"><b class="pksport">${safe(c.sport)}</b><span class="pkstate">${pastDay(c.date)}</span><span class="pkresult ${safe(c.result||'')}">${pickemWord[c.result]||(c.locked?'In play':'Open')}</span></div>
 <div class="pkpast">${mark(c.away_team)}${mark(c.home_team)}<span><b>${safe(what)}</b><small>${scored?`Final: ${safe(away)} ${Number(c.away_score)}, ${safe(home)} ${Number(c.home_score)}`:`${safe(away)} at ${safe(home)} · ${clock(c.starts_at)}`}</small></span></div></li>`;
}
function pickemHistory(){
 const m=pastCalls.me||{wins:0,losses:0,pushes:0,streak:0,best_streak:0},box=(n,label)=>`<span><b>${n}</b><small>${label}</small></span>`;
 return `<section class="card pickem pkhistory" aria-label="My Pick’em history"><div class="pkstats">${box(pickemTally(m),'Record')}${box(Number(m.streak)+'W','Current streak')}${box(Number(m.best_streak)+'W','Best streak')}</div>${pastCalls.calls.length?`<ul>${pastCalls.calls.map(pastCall).join('')}</ul>${pastCalls.more?btn('pickemMore','Load more','chevron-down','','sub'):''}`:`<div class="blank"><h2>No picks yet</h2><p>Your first daily pick starts your history.</p>${btn('pickemView','Pick 1 play today','trophy','today','gold')}</div>`}</section>`;
}
async function morePast(){
 const at=pastCalls,ticket=generation,d=await apiCall('/root-zoo/daily-pickem/history?page='+(at.page+1));
 if(ticket!==generation||at!==pastCalls)return;
 const key=c=>c.id+c.market_type,had=new Set(at.calls.map(key)),n=at.calls.length;
 pastCalls={...at,page:at.page+1,more:d.more,calls:[...at.calls,...(d.calls||[]).filter(c=>!had.has(key(c)))]};
 stream.innerHTML=pickemHistory();icons();
 const first=stream.querySelectorAll('.pkhistory li')[n];
 if(first){first.tabIndex=-1;first.focus({preventScroll:true})}
}
// PICKEM_BOARD_20261225: free calls only. Official picks and records are never part of it.
function pickemLeader(p){
 const mine=viewer&&Number(viewer.id)===Number(p.user_id),run=Number(p.streak),best=Number(p.best_streak);
 const side=pickemWindow==='week'?`<strong class="run">${pickemTally(p)}</strong>`:pickemWindow==='best'?streakWins(best):run>0?streakWins(run):'';
 const small=pickemWindow==='week'?`${Math.round(Number(p.win_pct))}% wins${run>1?` · ${run} in a row`:''}`:`${pickemTally(p)} · ${pickemWindow==='best'?(run>0?`Active now: ${run}W`:Math.round(Number(p.win_pct))+'% wins'):`Best: ${best}W`}`;
 return `<li${mine?' class="me"':''}><a href="${profile(p.username)}"><span class="rank">${Number(p.rank)}</span>${avatar(p.username)}<span class="who3"><b>${safe(p.display_name||p.username)}${mine?' <em>You</em>':''}</b><small class="rec3">${small}</small></span>${side}</a></li>`;
}
function pickemLeaders(d){
 const list=d.leaders||[],me=d.me&&!list.some(p=>Number(p.user_id)===Number(d.me.user_id))?d.me:null;
 const rule={streak:'Daily Pick’em calls won in a row right now.',best:'The longest Daily Pick’em winning streaks ever.',week:'Daily Pick’em calls since Monday, ranked by wins.'}[pickemWindow];
 return `<section class="card streakboard pkboard" aria-label="Pick’em leaders"><p class="rules">${icon('trophy')}<span>${rule}</span></p>${list.length?`<ol>${list.map(pickemLeader).join('')}${me?pickemLeader(me):''}</ol>`:`<div class="blank"><h2>${{streak:'No active streaks yet',best:'No winning streaks yet',week:'No graded picks yet this week'}[pickemWindow]}</h2><p>Make today’s pick. The first win puts you on the board.</p>${btn('pickemView','Pick 1 play today','trophy','today','gold')}</div>`}</section>`;
}
// PICKEM_SHARES_HOME_20261228: every daily pick fans chose to share, newest first. Anyone can read it.
let sharedPage=null;
const SHARES='/root-zoo?view=pickem&offset=';
function takeShares(d,had=[]){
 const rows=(d.items||[]).filter(p=>isShare(p)&&!postGone(p)&&!had.some(x=>x.id===p.id));
 items.push(...rows);rows.forEach(p=>seed('fp',p));return rows;
}
const moreShares=()=>sharedPage.more?btn('pickemMore','Load more','chevron-down','','sub'):'';
async function drawShares(ticket){
 const d=await apiCall(SHARES+0);if(ticket!==generation)return;
 sharedPage={offset:(d.items||[]).length,more:d.more,until:Number(d.as_of)||0};
 const rows=takeShares(d);
 stream.innerHTML=(rows.map(card).join('')||`<section class="card blank"><h2>No shared picks yet</h2><p>Make your daily pick, then tap Share Pick to show it here.</p>${btn('pickemView','Pick 1 play today','trophy','today','gold')}</section>`)+moreShares();
 wakePosts(rows);
}
async function pastShares(){
 const at=sharedPage,ticket=generation,d=await apiCall(SHARES+at.offset+(at.until?'&until='+at.until:''));
 if(ticket!==generation||at!==sharedPage)return;
 sharedPage={...at,offset:at.offset+(d.items||[]).length,more:d.more};
 const rows=takeShares(d,items);
 stream.querySelector('[data-a=pickemMore]')?.remove();stream.insertAdjacentHTML('beforeend',rows.map(card).join('')+moreShares());
 wakePosts(rows);icons();
 const first=rows.length&&$('#post-'+Number(rows[0].id));
 if(first){first.tabIndex=-1;first.focus({preventScroll:true})}
}
// The newest few under Picks, in a box of their own so a free fan pick never reads as an official one.
const fanPicks=rows=>rows.length?`<section class="pkfans" aria-labelledby="pkfansTitle"><div class="spread"><div><h2 id="pkfansTitle">${icon('trophy')}Daily Pick’em</h2><p>Free fan picks, separate from official records.</p></div>${btn('pickemView','See all','','shared','sub').replace('<button ','<button aria-label="See all shared Daily Pick’em picks" ')}</div>${rows.map(card).join('')}</section>`:'';
async function drawPickem(ticket){
 if(pickemTab==='today'){
  loadGames();
  await pickemAsk('/root-zoo/daily-pickem');
  if(ticket!==generation)return;
  stream.innerHTML='<div id="pickemNow"></div>';return showPickem();
 }
 if(!pickem||pickem.date!==pacificDay())loadPickem();
 if(pickemTab==='shared')return drawShares(ticket);
 if(pickemTab==='leaders'){
  if(leadersOf!=='pickem'){
   stream.innerHTML='<div id="leaderBox"></div>';
   return ({trivia,polls})[leadersOf].leaders($('#leaderBox'),()=>ticket===generation);
  }
  const d=await apiCall('/root-zoo/daily-pickem/leaderboard?window='+pickemWindow);
  if(ticket===generation)stream.innerHTML=pickemLeaders(d);
  return;
 }
 if(!viewer){stream.innerHTML=`<section class="card blank"><h2>Your picks, all in one place</h2><p>Join free to keep every daily pick, your record and your winning streak.</p>${joinLinks()}</section>`;return}
 const d=await apiCall('/root-zoo/daily-pickem/history?page=0');
 if(ticket!==generation)return;
 pastCalls={page:0,calls:d.calls||[],more:d.more,me:d.me};stream.innerHTML=pickemHistory();
}
function openPickem(tab='today',restore=false,of='pickem'){
 trivia.leave('navigate_away');
 if(restore){
  const q=asked();tab=q.get('tab');of=q.get('of')||'';pickemWindow=Object.hasOwn(PICKEM_WINDOWS,q.get('by')||'')?q.get('by'):'streak';
 }else if(view!=='pickem')pickemWindow='streak';
 pickemTab=Object.hasOwn(PICKEM_TABS,tab||'')?tab:'today';leadersOf=Object.hasOwn(LEADERS,of)?of:'pickem';
 const state={zooTab:'all',zooBoard:1},url='/root-zoo/'+pickemQuery(),stay=view==='pickem';
 if(shared){shared='';history.replaceState(state,'',url)}
 else if(!restore)history[stay?'replaceState':'pushState'](state,'',url);
 popup.close();view='pickem';team='';game='';gameInfo=null;query='';room='all';$('#search input').value='';
 if(stay)redrawHead();else chrome();
 load();if(!stay)scrollTo(0,0);
}
function showPickem(){
 drawPill();
 const now=view==='pickem'?$('#pickemNow'):null;
 if(now&&pickem)paint(now,pickemToday(pickem));
 const off=!here()||gone(dailyKey(),0,'daily'),rail=$('#pickemRail'),strip=$('#daily');
 if(rail)paint(rail,off||view==='pickem'?'':pickemRail(pickem));
 if(strip)paint(strip,off||!mainFeed()?'':dailyStrip());
 drawQuick();
}
function paint(host,html){
 if(host.dataset.shown===html&&host.childElementCount)return;
 // A refresh must not take the keyboard away from the button in use.
 const on=host.contains(document.activeElement)?document.activeElement.dataset:null,a=on?.a,v=on?.v;
 host.dataset.shown=html;host.innerHTML=html;icons();
 if(a)[...host.querySelectorAll('button')].find(b=>b.dataset.a===a&&b.dataset.v===v&&!b.disabled)?.focus({preventScroll:true});
}
// One request at a time, so an older answer can never undo a newer call.
function pickemAsk(path,method,body){
 const who=viewer,job=pickemLine.then(async()=>{
  const d=await apiCall(path,method,body);
  if(who!==viewer||!here())return;
  pickem=d;showPickem();
 });
 pickemLine=job.catch(()=>{});
 return job;
}
const loadPickem=()=>pickemAsk('/root-zoo/daily-pickem').catch(()=>{});
let calling=false;
async function makeCall(value){
 if(calling)return;
 calling=true;quickBusy();
 const inQuick=quickOpen(),from=inQuick?quick.surface:pickSurface,body=callBody(value);
 try{
  await pickemAsk('/root-zoo/daily-pickem/pick','POST',body);
  const g=(pickem?.games||[]).find(x=>callsOn(x).length),call=g&&callsOn(g).at(-1);
  if(call){
   track('pickem_submitted',from,{market:call.kind==='winner'?'moneyline':call.kind,sport:g.sport});
   if(inQuick&&quickOpen())return quickStep('done');
   if(here())notify(`You’re on ${call.what}.`,shareBtn(pickem));
  }
 }catch(err){await loadPickem();throw err}
 finally{calling=false;quickBusy()}
}
// PACKET33_20261227: DAILY PICK'EM ENTRY. The feed itself starts with posts. The day's pick waits at the top of the side
// column, or in one slim row above the feed where that column is hidden. Both open the same small window, and all three
// read the one card the Pick'em page uses, so they can never disagree. Pick'em rules and grading stay on the server.
let quick=null,quickTake='',pickSurface='daily_page',railNode=null;
const track=(name,surface,more)=>{try{window.TMRAnalytics?.trackEvent?.(name,{surface:surface||'daily_page',...more})}catch{ /* never in the way of a pick */ }};
const dailyKey=()=>'pickem:'+pacificDay();
function railBox(){if(!railNode){railNode=document.createElement('div');railNode.id='pickemRail'}return railNode}
const openNow=g=>!g.locked&&!g.winner&&!(asDate(g.starts_at)<=Date.now());
// Only a real run is worth showing. One win is not a streak, and a cold spell is nobody's business.
const winRun=d=>Number(d?.me?.streak)>1?Number(d.me.streak):0;
const runTag=d=>winRun(d)?`<span class="pkrun">${icon('flame')}${winRun(d)}-win streak</span>`:'';
const matchup=g=>`${shortTeam(g.away_team,g.sport)} at ${shortTeam(g.home_team,g.sport)}`;
function lockIn(list){
 const next=list.slice().sort((a,b)=>asDate(a.starts_at)-asDate(b.starts_at))[0],left=next&&countdown(next);
 return left?`${list.length>1?'First game locks':'Locks'} in ${left}`:'';
}
// Where today stands for this reader: a pick made, a pick to make, or every game already under way.
function pickemNow(d){
 const list=d?.games||[],mine=list.find(g=>callsOn(g).length),open=list.filter(openNow);
 if(!list.length)return null;
 if(mine&&d.today?.picked!==false){
  const calls=callsOn(mine),result=calls.length===1?calls[0].result:'',live=games.some(x=>x.id===mine.id&&x.status==='live');
  const score=mine.winner&&mine.away_score!=null&&mine.home_score!=null?`Final ${Number(mine.away_score)}-${Number(mine.home_score)}`:'Final';
  return {step:'done',g:mine,open,calls,what:calls.map(c=>c.what).join(' · '),result,can:openNow(mine),state:mine.winner?score:openNow(mine)?lockIn([mine]):live?'Locked in · Game is live':'Locked in'};
 }
 if(open.length)return {step:'pick',open,held:open.some(heldCall)};
 return {step:'closed',open,over:list.every(g=>g.winner)};
}
const fansIn=d=>(d?.games||[]).reduce((n,g)=>n+[g,g.spread,g.totals].reduce((m,x)=>m+(Number(x?.total)||0),0),0);
const entry=(surface,inside,cls,label='')=>`<button type="button" class="${cls}" data-a="quickPick" data-v="${surface}" aria-haspopup="dialog"${label?` aria-label="${safe(label)}"`:''}>${inside}</button>`;
const postLink=id=>'/root-zoo/?post='+Number(id);
const shareBtn=(d,cls='gold',word='Share Pick')=>d?.today?.shared?`<a class="${cls==='gold'?'sub':cls}" href="${postLink(d.today.shared)}">${icon('message-circle')}View your post</a>`:btn('sharePick',word,'send','',cls);
const resultTag=n=>n.result?`<span class="pkresult ${safe(n.result)}">${pickemWord[n.result]||''}</span>`:'';
const ctaWord=n=>n.held?'Save Your Pick':'Make Today’s Pick';
function pickemRail(d){
 const n=pickemNow(d);if(!n)return '';
 const at='desktop_right_rail',tag=tagged(dailyKey(),0,'','daily'),lean=less('daily'),menu=dots('Daily Pick’em');
 const head=`<div class="title"><h2>${icon('trophy')}Daily Pick’em</h2>${runTag(d)}${menu}</div>`;
 if(n.step==='done')return `<section class="card pad pkrail" aria-label="Daily Pick’em"${tag}>${head}<div class="pkchip">${entry(at,`${icon(n.can?'circle-check':'lock')}<span><b>${safe(n.what)}</b><small>${safe(matchup(n.g))}</small><small>${safe(n.state)}</small></span>`,'pkchipmain',`Your pick: ${n.what}, ${matchup(n.g)}. ${n.state}`)}${resultTag(n)}</div><div class="pkfoot">${shareBtn(d,'sub')}${btn('pickemView','Leaderboard','','leaders','pklead')}</div></section>`;
 if(n.step==='closed')return `<section class="card pad pkrail" aria-label="Daily Pick’em"${tag}>${head}<p class="pkquiet">${icon('lock')}${n.over?'Today’s games are final.':'Today’s games are locked.'}</p><div class="pkfoot">${btn('pickemView',n.over?'See results':'See games','','today','sub')}${btn('pickemView','Leaderboard','','leaders','pklead')}</div></section>`;
 const cta=entry(at,ctaWord(n),'gold pkgo');
 if(lean)return `<section class="card pad pkrail lean" aria-label="Daily Pick’em"${tag}>${cta}${menu}</section>`;
 const fans=fansIn(d),left=lockIn(n.open);
 return `<section class="card pad pkrail" aria-label="Daily Pick’em"${tag}>${head}<ul class="pkmini">${d.games.map(g=>`<li><span class="pkpair">${mark(g.away_team)}${mark(g.home_team)}</span><b>${safe(matchup(g))}</b><small>${g.winner?'Final':openNow(g)?clock(g.starts_at):'Locked'}</small></li>`).join('')}</ul>${left?`<p class="pklock">${icon('clock')}${left}</p>`:''}${cta}<div class="pkfoot">${fans?`<small>${count(fans,'fan','fans')} picked today</small>`:'<small>Free. One pick a day.</small>'}${btn('pickemView','Leaderboard','','leaders','pklead')}</div></section>`;
}
// The slim row holds every structured daily game. A second one joins this list and scrolls sideways beside the first.
function pickemStrip(){
 const d=pickem,n=pickemNow(d);if(!n)return '';
 const at='mobile_strip',tag=tagged(dailyKey(),0,'','daily'),menu=dots('Daily Pick’em'),run=winRun(d)?`<span class="pkrun" role="img" aria-label="${winRun(d)}-win streak">${icon('flame')}${winRun(d)}</span>`:'';
 const body=(sign,title,small)=>`<span class="dsign">${icon(sign)}</span><span class="dtext"><b>${title}</b><small>${small}</small></span>`;
 if(n.step==='done')return `<div class="ditem done"${tag}>${entry(at,body(n.can?'circle-check':'lock',safe(n.what),safe(n.state))+(n.result?resultTag(n):run),'dmain',`Your pick: ${n.what}. ${n.state}${n.result?', '+pickemWord[n.result]:''}`)}${d.today.shared?`<a class="dshare" href="${postLink(d.today.shared)}">View post</a>`:btn('sharePick','Share','send','mobile_strip','dshare').replace('<button ','<button aria-label="Share your pick" ')}${menu}</div>`;
 if(n.step==='closed')return `<div class="ditem done"${tag}>${btn('pickemView','','','today','dmain').replace('</button>',body('lock','Daily Pick’em',n.over?'Today’s games are final':'Today’s games are locked')+`<span class="dsee">See games</span></button>`)}${menu}</div>`;
 return `<div class="ditem"${tag}>${entry(at,body('trophy','Daily Pick’em',lockIn(n.open).replace('First game locks','Locks'))+run+`<span class="dgo"><span class="wide">${ctaWord(n)}</span><span class="tight">${n.held?'Save':'Pick'}</span></span>`,'dmain',`${ctaWord(n)}. ${lockIn(n.open)}`)}${menu}</div>`;
}
const DAILY=[pickemStrip];
function dailyStrip(){const list=DAILY.map(one=>one()).filter(Boolean);return list.length?`<section class="daily" aria-label="Daily activities"><div class="dailyrow">${list.join('')}</div></section>`:''}

// THE QUICK WINDOW: a small window on a computer, a sheet from the bottom on a phone. Pick, see it land, share or leave.
const quickOpen=()=>Boolean(quick&&popup.open&&popup.querySelector('#quickNow'));
function openQuick(surface,step=''){
 const fresh=!quickOpen();
 quick={surface,step,failed:false,sending:false};
 if(fresh)dialog('Daily Pick’em',`<div id="quickNow"></div><nav class="pkmore" aria-label="More Daily Pick’em">${btn('pickemView','Full Pick’em page','','today','pklead')}${btn('pickemView','Leaderboard','','leaders','pklead')}${btn('pickemView','My history','','history','pklead')}</nav>`,'quickpick');
 drawQuick();quickLoad();loadGames();
 if(step)popup.querySelector('#quickHead')?.focus({preventScroll:true});
}
async function quickLoad(){
 const mine=quick;if(mine){mine.failed=false;drawQuick()}
 try{await pickemAsk('/root-zoo/daily-pickem')}catch{if(mine&&mine===quick&&!pickem){mine.failed=true;drawQuick()}}
}
function quickBusy(){
 const box=popup.querySelector('#quickNow');if(!box)return;
 const on=calling||Boolean(quick?.sending);box.setAttribute('aria-busy',String(on));box.classList.toggle('busy',on);
}
function quickStep(step){
 if(!quickOpen())return;
 quick.step=step;popup.querySelector('.error').textContent='';drawQuick();popup.scrollTop=0;
 popup.querySelector('#quickHead')?.focus({preventScroll:true});
}
const quickHead=(text,small='')=>`<h3 id="quickHead" tabindex="-1">${text}</h3>${small?`<p class="muted">${small}</p>`:''}`;
function quickHtml(){
 if(!pickem||pickem.date!==pacificDay()&&!pickem.games?.length)return quick.failed?`<div class="pkempty">${quickHead('Today’s games did not load','Check your connection and try again.')}${btn('quickRetry','Try again','refresh-cw','','gold')}</div>`:'<div class="skel" role="status" aria-label="Loading today’s games"><i></i><i></i><i></i></div>';
 const n=pickemNow(pickem);
 if(!n)return `<div class="pkempty">${quickHead('No games to pick right now','The next slate shows up here on game day.')}</div>`;
 if(n.step==='done'&&quick.step==='share'&&!pickem.today.shared)return `${quickHead('Share your pick','Only this card is shared, under Picks and Daily Pick’em. Your take is optional.')}${pickemBox(asPosted(n),false)}
 <form id="sharePick"><label for="quickTake">Your take <small>(optional)</small></label><textarea id="quickTake" name="take" maxlength="2000" rows="3" placeholder="Why do you like it?"></textarea><div class="pkacts"><button class="gold" type="submit">${icon('send')}Share Pick</button>${btn('quickDone','Not now','','','sub')}</div></form>`;
 if(n.step==='done'&&!(quick.step==='change'&&n.can)){
  const run=winRun(pickem);
  return `<div class="pkdone">${quickHead(`${n.can?'You’re on':'Your pick:'} ${safe(n.what)}`)}<p class="muted">${safe(matchup(n.g))} · ${safe(n.state)} ${resultTag(n)}</p>${run?`<p class="pkcheer">${icon('flame')}${run} wins in a row.${n.can||!n.g.winner?' Keep it going.':''}</p>`:''}
  <div class="pkacts">${shareBtn(pickem,'gold')}${n.can?btn('quickChange','Change pick','repeat','','sub'):''}${btn('close','Done','','','sub')}</div>${pickem.today.shared?'':'<p class="pknote">Nothing is posted unless you choose to share.</p>'}</div>`;
 }
 if(!n.open.length)return `<div class="pkempty">${quickHead(n.over?'Today’s games are final':'Today’s games are locked','Every game has started, so picks are closed.')}${btn('pickemView','See today’s games','trophy','today','gold')}</div>`;
 const change=n.step==='done';
 return `${quickHead(change?'Change your pick':'Pick 1 play today',`${lockIn(n.open)}. ${change&&pickem.today.shared?'The pick you shared will be marked as changed.':'One spread, total or winner. Switch until your game starts.'}`)}<div class="pickem"><ul>${n.open.map(g=>pickemGame(g)).join('')}</ul></div>${change?btn('quickDone','Keep my pick','','','sub'):''}`;
}
function drawQuick(){
 if(!quickOpen())return;
 const host=popup.querySelector('#quickNow'),was=document.activeElement,box=was?.id==='quickTake'?[was.selectionStart,was.selectionEnd]:null,head=was?.id==='quickHead';
 paint(host,quickHtml());quickBusy();
 const take=host.querySelector('#quickTake');
 if(take&&take!==was){take.value=quickTake;if(box){take.focus({preventScroll:true});take.setSelectionRange(...box)}}
 if(head&&!was.isConnected)host.querySelector('#quickHead')?.focus({preventScroll:true});
}
// The member's own pick in the shape a shared post carries, so the preview is the card people will see.
function asPosted(n){
 const g=n.g,market=g.spread?.my_call?'spread':g.totals?.my_call?'total':'moneyline',m=market==='spread'?g.spread:market==='total'?g.totals:g;
 return {date:pickem.date,sport:g.sport,away_team:g.away_team,home_team:g.home_team,starts_at:g.starts_at,locked:!openNow(g),final:Boolean(g.winner),away_score:g.away_score,home_score:g.home_score,market_type:market,side:m.my_call,line:market==='moneyline'?null:Number(m.my_line),result:m.result||null,game_id:g.id};
}
const pickSaid=k=>k.market_type==='spread'?sideCall(k,k.side,k.line):k.market_type==='total'?totalCall(k.side,k.line):shortTeam(k[k.side+'_team'],k.sport)+' to win';
const pickWords=k=>!k?'':k.changed?'Daily Pick’em pick':`Daily Pick’em: ${pickSaid(k)}, ${matchup(k)}`;
// PICKEM_SHARES_HOME_20261228: a shared Daily Pick'em pick lives under Picks and Daily Pick'em only. Older ones are plain
// text the site wrote ("My Daily Pick'em pick:"), so they are known by those words. Its own link and Saved still open it.
const OLD_SHARE=/^\s*my daily pick['’]em (?:pick|calls):\s*/i,isShare=p=>Boolean(p.pickem)||OLD_SHARE.test(p.content||'');
const strayShare=p=>isShare(p)&&!shared&&!['picks','pickem','saved'].includes(view);
const PICKEM_BADGE=`<b class="pcbadge">${icon('trophy')}Daily Pick’em</b>`;
// An older shared pick: one call on each line, like "Commanders +7 (Commanders at Vikings, NFL)", then maybe a few words.
function oldShare(p){
 if(p.pickem||p.title||!OLD_SHARE.test(p.content||''))return null;
 const [calls,...rest]=p.content.replace(/\r/g,'').replace(OLD_SHARE,'').split(/\n[ \t]*\n/);
 const list=calls.split('\n').map(t=>t.trim()).filter(Boolean).map(t=>{
  const m=/^(.+?)\s*\((?:([^()]*),\s*)?([A-Z]{2,6})\)$/.exec(t);return m?{what:m[1],where:m[2]||'',sport:m[3]}:{what:t,where:'',sport:''};
 });
 return list.length?{list,take:rest.join('\n\n').replace(/\s*who do you have\?\s*$/i,'').trim()}:null;
}
const oldShareBox=o=>`<div class="pcard old" role="group" aria-label="${safe('Daily Pick’em: '+o.list.map(c=>c.what).join(', '))}"><div class="pctop">${PICKEM_BADGE}</div>
 <ul class="pcold">${o.list.map(c=>`<li><span><strong>${safe(c.what)}</strong>${c.where?`<small>${safe(c.where)}</small>`:''}</span>${c.sport?`<span class="pksport">${safe(c.sport)}</span>`:''}</li>`).join('')}</ul>
 <div class="pcfoot"><span>${icon('trophy')}Free fan pick</span></div></div>`;
function pickemBox(k){
 if(k.changed)return `<div class="pcard gone">${icon('repeat')}<span>This Daily Pick’em pick was changed after it was shared.</span></div>`;
 const scored=k.final&&k.away_score!=null&&k.home_score!=null,on=s=>k.market_type!=='total'&&k.side===s?' on':'';
 const team=s=>`<span class="pcteam${on(s)}">${mark(k[s+'_team'])}<span>${safe(shortTeam(k[s+'_team'],k.sport))}</span>${scored?`<em>${Number(k[s+'_score'])}</em>`:''}</span>`;
 const state=k.final?'Final':k.locked||asDate(k.starts_at)<=Date.now()?`${icon('lock')}Locked in`:`${icon('clock')}Locks ${clock(k.starts_at)}`;
 return `<div class="pcard ${safe(k.result||'open')}" role="group" aria-label="${safe(pickWords(k))}"><div class="pctop">${PICKEM_BADGE}<span class="pksport">${safe(k.sport)}</span>${k.result?`<span class="pkresult ${safe(k.result)}">${pickemWord[k.result]||''}</span>`:''}</div>
 <strong class="pcpick">${safe(pickSaid(k))}</strong><div class="pcteams">${team('away')}<i>at</i>${team('home')}</div>
 <div class="pcfoot"><span>${icon('trophy')}Free fan pick</span><span>${state}</span></div></div>`;
}
async function postPick(){
 const n=pickemNow(pickem);if(!quickOpen()||quick.sending||n?.step!=='done')return;
 const mine=quick,k=asPosted(n),who=viewer;let done=0;
 mine.sending=true;quickBusy();popup.querySelector('.error').textContent='';
 for(const b of popup.querySelectorAll('#sharePick button'))b.disabled=true;
 try{
  try{done=(await apiCall('/feed','POST',{content:quickTake.trim(),context_source:'feed',pickem_game_id:k.game_id,pickem_market:k.market_type,pickem_side:k.side}))?.id||-1}
  // The answer can be lost after the post was saved. The card knows, so a second tap never posts it twice.
  catch(err){await loadPickem();done=pickem?.today?.shared||0;if(!done)throw err}
  if(who!==viewer)return;
  track('pickem_shared_to_feed',mine.surface,{market:k.market_type,sport:k.sport,with_take:Boolean(quickTake.trim())});
  quickTake='';mine.sending=false;
  if(pickem?.today)pickem={...pickem,today:{...pickem.today,shared:done>0?done:pickem.today.shared}};
  if(quick===mine)popup.close();
  // It opens where the pick now lives, not on the posts.
  openPickem('shared');loadPickem();
  notify('Your pick is in Shared Picks.',done>0?`<a class="sub" href="${postLink(done)}">View post</a>`:'');
 }finally{mine.sending=false;quickBusy();for(const b of popup.querySelectorAll('#sharePick button'))b.disabled=false}
}
const pickMode=()=>kind()==='all'?'all':kind()==='results'?'results':'open';
// On All an open day and a graded slate take turns, so results are seen while games are still open. Newest and best slates first.
function mixed(list){
 const graded=list.filter(isRecap).sort((a,b)=>pickLow(a)-pickLow(b)||String(b.day).localeCompare(String(a.day))||(Number(b.day_units)||0)-(Number(a.day_units)||0)),open=list.filter(c=>!isRecap(c)),out=[];
 while(open.length||graded.length){if(open.length)out.push(open.shift());if(graded.length)out.push(graded.shift())}
 return out;
}
const pickLow=c=>Number(c.picks.every(p=>lessSport(p.league)));
async function loadPicks(ticket,more){
 if(!more){postsShown=0;pickQueue=[];lockedDays=[];pickSeen=new Set();pickOffset=0;pickMore=true;pickLines=new Map();pickOwners=new Map()}
 if(!(inRoom()?room!=='posts':['all','following','picks','results'].includes(view))||query||shared||!wants('picks')){pickMore=false;return}
 if(!pickMore||pickQueue.length>=5)return;
 try{
  // One sport may need a few pages before it fills a screen. RECAP_ON_BUSY_DAYS_20261227: when the first cards on All
  // are all still open, the next pages are read too, until a graded slate turns up.
  const fill=sportOn()?4:1,recapDue=()=>!more&&view==='all'&&!inRoom()&&!pickQueue.some(isRecap);
  for(let page=0;page<4&&pickMore&&(page<fill&&pickQueue.length<5||recapDue());page++){
  const d=await apiCall('/root-zoo/pick-activity?'+new URLSearchParams({view:!inRoom()&&view==='following'?view:'all',mode:pickMode(),offset:pickOffset,...((more||page)&&picksAsOf?{until:picksAsOf}:{}),...(game?{game}:team?{team}:{})}));
  if(ticket!==generation)return;
  if(!more&&!page){lockedDays=d.locked||[];readAt(d.as_of);picksAsOf=Number(d.as_of)||0}
  pickOffset+=d.items.length;pickMore=d.more===true;
  for(const c of d.items.map(onlyMode).map(fitPicks).filter(c=>c.picks.length&&!dayGone(c))){const key=cardKey(c);if(!pickSeen.has(key)){pickSeen.add(key);c.picks.forEach(p=>seed('pick',p));pickQueue.push(c)}}
  }
  pickQueue.sort((a,b)=>pickLow(a)-pickLow(b));
  if(kind()==='all'&&!inRoom())pickQueue=mixed(pickQueue);
 }catch(e){if(ticket===generation)pickMore=Boolean(more)&&pickTab();if(pickTab())throw e}
}
// Keep the reply count on a card the same as the open thread under it.
function watchReplies(el,key,known,update){
 const cache=window.TMRInlineComments._state;
 if(cache?.[key]&&cache[key].total!==known)delete cache[key];
 new MutationObserver(()=>{
  const state=window.TMRInlineComments._state[key];
  if(state&&el.isConnected)update(state.total);
 }).observe(el,{childList:true});
}
function drawPick(p,action){
 const host=$('#pacts-'+p.id);if(!host)return;
 const back=host.contains(document.activeElement);
 host.innerHTML=pickActions(p);icons();
 if(action&&back)host.querySelector(`[data-a=${action}]`)?.focus();
}
// Hook up whatever was just drawn: live reply counts on picks, and the vote buttons on polls.
function wake(){
 window.TMRCoins?.fill();
 for(const [id,p] of pickLines){
  const el=$('#cs-pick-'+id);if(!el||el.dataset.awake)continue;
  el.dataset.awake='1';
  watchReplies(el,'pick:'+id,p.comments_count,n=>{if(n!==p.comments_count){p.comments_count=n;drawPick(p)}});
 }
}
async function votes(id,host,live){
 try{const d=await apiCall('/polls/'+id);if(host.isConnected&&here()&&live())host.innerHTML=TMRPoll.optionsHTML({...d.poll,options:d.options,user_vote:d.user_vote,total_votes:d.total_votes})}catch{}
}
async function pollTalk(id){
 const host=$('#site-talk-'+id),d=await apiCall('/polls/'+id+'/comments');
 if(!host)return;
 const total=d.pagination.total,label=$('#site-poll-'+id+' [data-a=pollComments]');
 if(label)label.lastChild.textContent=replies(total);
 host.innerHTML=`${total>d.comments.length?`<a class="older" href="${polls.link(id)}">See all ${total} replies</a>`:''}${d.comments.slice().reverse().map(c=>`<div class="said">${avatar(c.username)}<div><a href="${profile(c.username)}"><b>${safe(c.display_name||c.username)}</b></a>${speaker(c)} ${since(c.created_at)}<p>${safe(c.content)}</p></div></div>`).join('')}
 ${visiting?`<div class="ic-signin"><a href="${loginUrl()}" data-ic-login="1">Log in</a> to join the conversation</div>`:`<form class="pollreply" data-id="${id}"><input name="content" required maxlength="2000" autocomplete="off" aria-label="Your reply" placeholder="Add a reply"><button class="gold">Reply</button></form>`}`;
 host.hidden=false;
}
// In a team room talk leads: one pick card after every two posts, then the rest under their own heading.
function hubRows(rows,more){
 if(pickTab())return restPicks().map(pickCard).join('');
 let html=rows.map(p=>card(p)+(++postsShown%2?'':takePick())).join('');
 if(!more&&pickQueue.length)html+=(postsShown&&!stream.querySelector('.hubmore')?'<h3 class="hubmore">More picks and results</h3>':'')+restPicks().map(pickCard).join('');
 return html;
}
function hubBlank(){
 if(game){
  const [title,text]=room==='picks'?['No open picks on this game yet','Public verified picks on this game show up here.']:room==='results'?['No graded picks yet','Picks on this game show up here once they are graded.']:['No posts yet','The first take on this game can be yours.'];
  return `<div class="card blank"><h2>${title}</h2><p>${text}</p>${btn('write','Post in Game Room','plus','text','gold')}</div>`;
 }
 const [title,text]=room==='picks'?['No open picks right now','Verified picks on '+hubName(team)+' games show up here.']:room==='results'?['No graded picks yet','Picks on '+hubName(team)+' games show up here once they are graded.']:['Start the '+hubName(team)+' conversation','Be the first fan here with a game take, a prediction or a rivalry question.'];
 return `<div class="card blank"><h2>${safe(title)}</h2><p>${safe(text)}</p>${btn('write','Post in '+hubName(team)+' Hub','plus','text','gold')}</div>`;
}
// Hook up posts just drawn: live reply counts, replies and poll votes.
function wakePosts(rows){
 for(const p of rows)watchReplies($('#cs-fp-'+p.id),'fp:'+p.id,p.comments_count,n=>{
  const b=$('#post-'+p.id+' .actions [data-a=comments]');if(!b)return;
  p.comments_count=n;b.lastChild.textContent=replies(n);
 });
 wake();window.TMRInlineComments.scan();
 for(const p of rows.filter(x=>x.poll_id)){const host=$('#poll-'+p.id);if(host)votes(p.poll_id,host,()=>items.includes(p))}
}
// NEW_ACTIVITY_20261225: a small check while the page is on screen, and one pill when others have posted.
// It only ever counts. Nothing on the page moves until the pill is tapped, and it stays away while a box is
// being typed in. `pulseMark` is when the server read what is on screen, by its own clock (0 = do not ask).
const PULSE=50000,PULSE_MAX=600000;
let pulseMark=0,pulseWait=PULSE,pulseTimer,pulseLast=Date.now(),freshCount=0,freshBusy=false;
const readAt=t=>{if(Number(t)>0)pulseMark=pulseMark?Math.min(pulseMark,Number(t)):Number(t)};
const skipPosts=()=>game?room==='picks':!wants('posts'),skipPicks=()=>game?room==='posts':!wants('picks');
const pulseHere=()=>here()&&pulseMark>0&&!query&&!shared&&(game?room!=='results':view==='all'&&!team&&!sportOn());
const typing=()=>popup.open||Boolean(document.activeElement?.matches?.('textarea,input,select,[contenteditable=true]'));
function setFresh(n){freshCount=n;drawFresh()}
function drawFresh(){
 const host=$('#pulse'),show=freshCount>0&&pulseHere()&&!typing(),label=freshCount>99?'99+':String(freshCount);
 if(!host)return;
 if(!show)return host.replaceChildren();
 if(host.firstChild?.dataset.v===label)return;
 host.innerHTML=btn('fresh',label+(freshCount===1?' new update':' new updates'),'arrow-up',label,'freshpill');icons();
}
function nextPulse(wait=pulseWait){clearTimeout(pulseTimer);pulseTimer=document.hidden?0:setTimeout(checkPulse,wait)}
async function checkPulse(){
 pulseLast=Date.now();
 if(pulseHere()&&!freshBusy){
  const ticket=generation,mark=pulseMark;
  try{
   const d=await apiCall('/root-zoo/pulse?'+new URLSearchParams({since:mark,...(game?{game}:{})}));
   pulseWait=PULSE;
   if(ticket===generation&&mark===pulseMark)setFresh((skipPosts()?0:Number(d.posts)||0)+(skipPicks()?0:Number(d.picks)||0));
  }catch(e){pulseWait=Math.min(pulseWait*2,PULSE_MAX)}
 }
 nextPulse();
}
// Puts what is new on top and leaves every card already there as it is, open replies included.
async function showNew(){
 if(freshBusy||!pulseHere())return;
 freshBusy=true;
 const ticket=generation,mark=pulseMark,where=game?{game}:{};
 try{
  const [data,cards]=await Promise.all([skipPosts()?{items:[]}:apiCall('/root-zoo?'+new URLSearchParams({view:'all',since:mark,...where})),
   skipPicks()?{items:[]}:apiCall('/root-zoo/pick-activity?'+new URLSearchParams({view:'all',mode:pickMode(),offset:0,...where}))]);
  if(ticket!==generation)return;
  const isNew=c=>c.picks.some(p=>new Date(p.locked_at)>=mark),late=cards.items.map(onlyMode).filter(c=>isNew(c)&&!dayGone(c));
  // More than one page of news, or nothing on screen yet: read the whole list again.
  if(data.more||cards.more&&late.length===cards.items.length||!stream.querySelector('article')){scrollTo(0,0);return await load()}
  const rows=data.items.filter(p=>!items.some(x=>x.id===p.id)&&!postGone(p)&&!strayShare(p)),shown=[];
  for(const c of late){
   const key=cardKey(c),old=[...stream.querySelectorAll('[data-card]')].find(x=>x.dataset.card===key);
   if(old&&[...old.querySelectorAll('textarea,input')].some(x=>x.value))continue;
   old?.remove();pickQueue=pickQueue.filter(q=>cardKey(q)!==key);
   if(!pickSeen.has(key)){pickSeen.add(key);if(!picksAsOf)pickOffset++}
   c.picks.forEach(p=>seed('pick',p));shown.push({at:Math.max(...c.picks.map(p=>+new Date(p.locked_at))),draw:()=>pickCard(c)});
  }
  // Later pages keep reading the list as it stood when it was opened, so a new arrival does not move it.
  if(!feedAsOf)offset+=rows.length;
  items.unshift(...rows);
  for(const p of rows){seed('fp',p);shown.push({at:+new Date(p.created_at),draw:()=>card(p)})}
  pulseMark=0;readAt(data.as_of);readAt(cards.as_of);setFresh(0);
  stream.insertAdjacentHTML('afterbegin',shown.sort((a,b)=>b.at-a.at).map(x=>x.draw()).join(''));
  wakePosts(rows);icons();
  const first=stream.querySelector('article');
  if(shown.length&&first){first.tabIndex=-1;first.focus({preventScroll:true});scrollTo(0,Math.max(0,scrollY+first.getBoundingClientRect().top-parked()-12))}
 }finally{freshBusy=false}
}
const SKELETON='<div role="status"><span class="vh">Loading</span>'+'<div class="card pad skel" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'.repeat(3)+'</div>';
async function drawBoard(ticket){
 const live=()=>ticket===generation;
 if(view==='pickem')return drawPickem(ticket);
 if(view==='streaks')return drawStreaks(ticket);
 if(view==='clubs')return drawClubs(ticket);
 if(view==='locker')return drawLocker();
 if(view==='trivia')return trivia.draw(live);
 if(view==='chat')return chat.draw(live);
 if(view==='compete')return drawCompete();
 if(!games.length)await loadGames();
 if(!live())return;
 await polls.draw(live);
 if(live()&&makeFantasy){makeFantasy=false;if(viewer)await polls.fantasyForm();else ask('poll')}
}
async function load(more=false,quiet=false){
 // A quiz being played keeps the page until it is finished or left.
 if(view==='trivia'&&trivia.playing())return;
 const ticket=++generation;
 if(!here())return;
 pageWords();
 closeMenu();
 if(!more){offset=0;items=[];pulseMark=0;feedAsOf=picksAsOf=0;stepped.clear();setFresh(0);if(!quiet){stream.innerHTML=SKELETON;$('#right').replaceChildren()}showWelcome();drawGames();showPickem();if(gamesHere()&&!quiet)loadGames();if(view!=='pickem'&&!quiet)loadPickem();if(view!=='streaks')loadStreaks(ticket);if(view==='streaks'||view==='pickem')loadContest()}
 try{
  if(onBoard()){await drawBoard(ticket);if(ticket!==generation)return}else
  if(view==='drafts'){
   const response=await apiCall('/root-zoo/drafts');
   if(ticket!==generation)return;
   drafts=response.drafts;
   stream.innerHTML=drafts.map(d=>btn('draft',d.title,'pen-line',d.id,'card menu')).join('')||'<div class="card pad">Your private drafts will appear here.</div>';
  }else{
   // A choice made a moment ago reaches the account before the list is read.
   if(saving){await Promise.race([prefLine,new Promise(done=>setTimeout(done,4000))]);if(ticket!==generation)return}
   const params=new URLSearchParams({view,team,q:query,offset});
   if(more&&feedAsOf)params.set('until',feedAsOf);
   if(shared)params.set('post',shared);
   if(game)params.set('game',game);
   const noPosts=pickTab()||!wants('posts'),fansToo=view==='picks'&&mainFeed()&&!more&&prefs.daily&&!ctrl.types.includes('daily');
   let [data,,,fans]=await Promise.all([shared==='invalid'||noPosts?{items:[]}:apiCall('/root-zoo?'+params),loadPicks(ticket,more),loadSite(ticket,more),fansToo?apiCall(SHARES+0).catch(()=>null):null]);
   if(ticket!==generation)return;
   if(!more){readAt(data.as_of);feedAsOf=Number(data.as_of)||0}
   const rows=[];
   for(let page=1;;page++){
    rows.push(...fitPosts(data.items).filter(p=>![...items,...rows].some(x=>x.id===p.id)));offset+=data.items.length;
    if(!data.more||rows.length>4||page>3)break;
    params.set('offset',offset);if(feedAsOf)params.set('until',feedAsOf);data=await apiCall('/root-zoo?'+params);
    if(ticket!==generation)return;
   }
   const shares=fans?fitPosts(fans.items||[]).filter(isShare).slice(0,3):[];
   rows.push(...shares);items.push(...rows);rows.forEach(p=>seed('fp',p));
   if(!more)stream.replaceChildren();
   stream.querySelector('[data-a=next]')?.remove();
   stream.insertAdjacentHTML('beforeend',(inRoom()?hubRows(rows,data.more):noPosts?restSite()+picksList(restPicks(),!more,fanPicks(shares)):withPicks(rows,!more)+(data.more?'':pickGroup()))+(data.more||(noPosts||inRoom())&&pickMore?btn('next','Load more','chevron-down','','sub'):''));
   const empty=!stream.querySelector('article'),quietTab=mainFeed()&&(sportOn()||!wants('posts')||!wants('picks')||ctrl.types.length>0);
   if(empty)stream.innerHTML='<div class="card blank"><h2>'+(view==='picks'?'No open picks right now':view==='results'?'No graded picks yet':'No posts here yet')+'</h2><p>'+(view==='picks'?'Picks members enter for upcoming games show up here.':view==='results'?'Picks show up here once their games are graded.':'Drop a game take, a prediction or a rivalry question, or explore the main feed.')+'</p>'+btn('home','Back to feed','house','','sub')+'</div>';
   if(empty&&quietTab)stream.innerHTML=tunedBlank()+(data.more||pickMore?btn('next','Load more','chevron-down','','sub'):'');
   if(empty&&inRoom())stream.innerHTML=hubBlank();
   if(empty&&!quietTab&&view==='following')stream.innerHTML='<div class="card blank"><h2>No posts or picks from followed fans yet</h2><p>Choose Follow on a post in All to see more from that fan here.</p>'+btn('home','Explore All','users','','sub')+'</div>';
   if(empty&&!quietTab&&view==='following')whoToFollow(ticket);
   if(shared){
    if(!items.length)stream.innerHTML='<div class="card blank"><h2>Post unavailable</h2><p>This post may have been removed or may no longer be visible to you.</p></div>';
    stream.insertAdjacentHTML('afterbegin',items.some(isShare)?btn('pickemView','Shared Picks','arrow-left','shared','sub'):btn('home','Back to feed','arrow-left','','sub'));
   }
   wakePosts(rows);
   for(const q of stream.querySelectorAll('.sitecard .poll:not([data-awake])')){
    q.dataset.awake='1';
    if(q.querySelector('a').textContent==='View poll')votes(q.id.replace('site-votes-',''),q,()=>ticket===generation||q.isConnected);
   }
  }
  pageWords(true);sidebar();icons();showPickem();
  if(!more)loadRest(ticket);
 }catch(e){
  if(ticket!==generation)return;
  if(turnedAway(e))return guest(viewer?'Your session or access changed. Sign in again.':undefined);
  if(more)return notify('Taking longer than usual. Tap Load more to try again.');
  stream.innerHTML='<div class="card pad" role="status">'+slowCard()+'</div>';icons();
 }
}
// Nothing to show because of the reader's own choices: say so and offer the way back.
function tunedBlank(){
 const one=ctrl.sports.length>0,what=!wants('posts')&&!wants('picks')?'':view==='results'?'results':view==='picks'||!wants('posts')?'open picks':view==='posts'||!wants('picks')?'posts':'posts or picks';
 return `<div class="card blank"><h2>${what?`No ${one?sportWords()+' ':''}${what} right now`:'Posts and picks are turned off'}</h2><p>${what?one?'Show every sport, or change what your feed shows.':'Turn on more of the feed to see what members are up to.':'Turn one back on to fill your feed.'}</p><div class="blankacts">${one&&what?btn('prefSport','Show all sports','','all','gold'):''}${btn('customize','Customize','sliders-horizontal','','sub')}</div></div>`;
}
// Remember public feed tabs only. Never store searches, drafts or account data.
function currentTab(){
 const tab=history.state?.zooTab;
 return !shared&&typeof tab==='string'&&Object.hasOwn(feeds,tab)&&!(visiting&&memberOnly.includes(tab))?tab:'all';
}
function navigate(next='all',selected='',q='',restore=false){
 trivia.leave('navigate_away');
 const tab=Object.hasOwn(feeds,next)&&!selected&&!q?next:'all',url='/root-zoo/'+(selected?'?team='+encodeURIComponent(selected):'');
 if(shared){
  shared='';
  history.replaceState({zooTab:tab},'',url);
 }else if(!restore&&(game||onBoard()||tab!==currentTab()||selected!==teamInUrl()||!selected&&pageHere())){
  history.pushState({zooTab:tab},'',url);
 }
 popup.close();view=next;team=selected;game='';gameInfo=null;room='all';query=q;$('#search input').value=q;chrome();load();if(selected)freshHub();scrollTo(0,0)
}
// GAME_ROOMS_20261225: a room has its own address, so it can be shared, reloaded and backed out of.
function openGame(id,restore=false){
 trivia.leave('navigate_away');
 const next=validGame(id);if(!next)return navigate('all');
 const state={zooTab:'all',zooGame:next},url='/root-zoo/?game='+encodeURIComponent(next);
 if(shared){shared='';history.replaceState(state,'',url)}
 else if(!restore&&next!==game)history.pushState(state,'',url);
 popup.close();view='all';team='';query='';room='all';game=next;gameInfo=games.find(g=>g.id===next)||null;$('#search input').value='';
 chrome();load();freshGame();scrollTo(0,0);
}
// Opens a page inside a pillar and gives it its address. Going back reads the address again.
function openBoard(name,restore=false,args={}){
 if(name==='pickem')return openPickem(args.tab,restore,args.of);
 if(name==='streaks')return openStreaks(restore,args.mode);
 if(!Object.hasOwn(BOARD_TITLES,name))return navigate('all');
 if(name==='locker'&&visiting)return ask('locker');
 const q=restore?asked():new URLSearchParams(Object.entries(args).filter(([,x])=>x)),stay=view===name,from=location.search;
 trivia.leave('navigate_away');
 view=name;team='';game='';gameInfo=null;query='';room='all';$('#search input').value='';
 if(name==='polls'){polls.read(q);makeFantasy=q.get('make')==='fantasy'}
 if(name==='trivia')trivia.read(q);
 if(name==='chat')chat.read(q);
 if(name==='clubs')clubsTab=Object.hasOwn(CLUB_TABS,q.get('tab')||'')?q.get('tab'):'teams';
 const state={zooTab:'all',zooBoard:1},url='/root-zoo/'+boardAddress();
 if(shared){shared='';history.replaceState(state,'',url)}
 else if(!restore)history[stay&&from===boardAddress()?'replaceState':'pushState'](state,'',url);
 if(popup.open)popup.close();
 chrome();load();scrollTo(0,0);
}
const openFromUrl=()=>openBoard(boardInUrl(),true);
function openPillar(name){
 if(name==='contests')return openPickem('today');
 if(name==='clubhouse')return navigate('all');
 return openBoard(name);
}
function openStreaks(restore=false,mode=''){
 trivia.leave('navigate_away');
 streakBoard=restore?boardChoices():{mode:mode==='best'?mode:'current',sport:'all',market:'all'};
 const state={zooTab:'all',zooBoard:1},url='/root-zoo/'+boardQuery();
 if(shared){shared='';history.replaceState(state,'',url)}
 else if(!restore)history[view==='streaks'?'replaceState':'pushState'](state,'',url);
 popup.close();view='streaks';team='';game='';gameInfo=null;query='';room='all';$('#search input').value='';
 chrome();load();scrollTo(0,0);
}
const POST_TAGS={game_take:'Game Take',prediction:'Prediction',rivalry:'Rivalry',news:'News',question:'Question'};
function write(mode,draft){
 const quote=mode==='text'?draft?.quote:null;
 const label=quote?{tail:'Tail with a take',fade:'Fade with a take',quote:quote.kind==='pick'?'Quote this pick':'Quote this post'}[quote.stance]:{text:'Create post',photo:'Share a photo',video:'Share a video',link:'Share an article',blog:'Write a blog',poll:'Ask the community'}[mode];
 dialog(label,`<form id="writer" class="fields" data-mode="${mode}" data-hub="${safe(team)}" data-game="${['blog','poll'].includes(mode)?'':safe(game)}" data-key="${draft?.id||crypto.randomUUID()}" data-revision="${draft?.revision||0}"${quote?` data-quote="${quote.kind}" data-quoted="${quote.id}" data-stance="${quote.stance}"`:''}>
 ${game&&gameInfo&&!['blog','poll'].includes(mode)?`<p class="ingame">${mark(gameInfo.away.team)}${mark(gameInfo.home.team)}<span>Posting in the <b>${safe(gameName(gameInfo))}</b> Game Room</span></p>`:''}
 ${mode==='blog'?`<input name="title" required maxlength="140" placeholder="Headline" aria-label="Headline" value="${safe(draft?.title)}">`:''}
 ${mode==='photo'?'<input required type="file" aria-label="Photo" name="image" accept="image/jpeg,image/png,image/webp,image/gif">':''}
 ${mode==='video'?'<label>Direct video link<input required type="url" name="url" placeholder="https://…/highlights.mp4" maxlength="700"></label><small>Use a public MP4 or WebM you have permission to share. Playback connects to the host only when a fan presses play.</small>':''}
 ${mode==='video'&&videoUploads?'<label>Or choose your own video<input type="file" name="clip" accept="video/mp4,video/webm,video/quicktime"></label><small>Up to 200 MB and 30 minutes. Publish sends the file to TMR’s video provider. Upload only material you have permission to share.</small><p role="status" class="upload-progress"></p>':''}
 ${mode==='link'?'<input required type="url" aria-label="Article URL" name="url" placeholder="https://…" maxlength="700">':''}
 <textarea required name="content" aria-label="Content" maxlength="${mode==='blog'?30000:mode==='poll'?500:2000}" placeholder="${mode==='poll'?'Your question':quote?{tail:'Why are you on it?',fade:'Why are you against it?',quote:'Add your take…'}[quote.stance]:mode==='text'?PROMPT:'Say something about it…'}">${safe(draft?.body)}</textarea>
 ${quote?quoteBox(quote,false):''}
 ${mode==='poll'?[1,2,3,4].map(n=>`<input name="option" placeholder="Option ${n}" aria-label="Option ${n}" ${n<=2?'required':''} maxlength="140">`).join('')+'<small>Opinion poll · Voting closes in 24 hours</small>':''}
 ${mode==='poll'?`<a class="fantasycta" href="${polls.link()}&make=fantasy">${icon('trophy')}<span><b>Build a Fantasy Poll</b><small>Passing yards, touchdowns, spreads and team totals. Many questions, with points on every answer.</small></span></a>`:''}
 ${mode==='text'&&!game&&!quote?`<input name="team" aria-label="Team" placeholder="Team (optional)" maxlength="80" value="${safe(team)}">`:''}
 ${mode==='text'&&!quote?`<div class="tagpick" role="group" aria-labelledby="tagWord"><span id="tagWord">Tag it <small>(optional)</small></span>${Object.entries(POST_TAGS).map(([id,name])=>btn('tag',name,'',id,id===draft?.tag?'on':'').replace('<button ',`<button aria-pressed="${id===draft?.tag}" `)).join('')}<input type="hidden" name="tag" value="${safe(draft?.tag)}"></div>`:''}
 <small>Published posts are public on TrustMyRecord.</small>
 ${mode==='blog'?'<button value="draft" class="sub">Save private draft</button>':''}<button value="publish" class="gold">Publish</button></form>`)
}
function pickTag(b){
 const box=b.closest('.tagpick'),field=box.querySelector('[name=tag]');field.value=field.value===b.dataset.v?'':b.dataset.v;
 for(const x of box.querySelectorAll('button')){const on=x.dataset.v===field.value;x.classList.toggle('on',on);x.setAttribute('aria-pressed',String(on))}
}
// Opens the composer with a first few words and the cursor after them. The fan writes the rest.
function startPost(body,tag){
 write('text',{body,tag});const box=$('#writer textarea');box?.focus();box?.setSelectionRange(body.length,body.length);
}
document.addEventListener('change',event=>{
 const input=event.target;
 if(!input.matches('#writer [name=clip]'))return;
 const form=input.form,link=form.elements.url;
 link.required=!input.files.length;link.disabled=!!input.files.length;
 delete form.dataset.uploadId;
 form.querySelector('.upload-progress').textContent='';
});
async function uploadClip(form,file){
 if(!videoUploads||!file.size||!['video/mp4','video/webm','video/quicktime'].includes(file.type)||file.size>200*1024*1024)
  throw Error('Choose an MP4, WebM or MOV file up to 200 MB.');
 const owner=viewer,progress=form.querySelector('.upload-progress');
 const current=()=>{if(!popup.open||!form.isConnected||owner!==viewer||!videoUploads)throw Error('Upload canceled.')};
 let uid=form.dataset.uploadId;
 if(!uid){
  progress.textContent='Preparing your clip…';
  const ticket=await apiCall('/forum/video-upload-url','POST');
  current();
  const target=new URL(ticket.uploadURL);
  if(!/^[0-9a-f]{32}$/i.test(ticket.uid)||target.origin!=='https://upload.videodelivery.net'||target.username||target.password)throw Error('Video upload unavailable.');
  const body=new FormData();body.append('file',file);
  progress.textContent='Uploading your clip…';
  const response=await fetch(target.href,{method:'POST',body,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:form.cancelUpload.signal});
  current();
  if(!response.ok)throw Error('Video upload failed. Please try again.');
  uid=ticket.uid;form.dataset.uploadId=uid;
 }
 progress.textContent='Processing your clip…';
 for(let i=0;i<100;i++){
  current();
  const state=await apiCall('/forum/video-status/'+uid);
  current();
  if(state.error||state.state==='error'){delete form.dataset.uploadId;throw Error('Processing failed. Choose another video.')}
  if(state.ready&&state.uid===uid&&state.playbackUrl==='https://iframe.cloudflarestream.com/'+uid)return state.playbackUrl;
  await new Promise(done=>setTimeout(done,3000));
 }
 throw Error('Still processing. Try Publish again to check this upload.');
}
popup.addEventListener('close',()=>popup.querySelector('#writer')?.cancelUpload?.abort());
async function publish(form,action){
 if(form.dataset.busy)return;
 const f=new FormData(form),content=f.get('content').trim(),mode=form.dataset.mode;
 if(!content)throw Error('Add some text.');
 form.dataset.busy='1';
 try{
  if(mode==='blog'){
   const path='/root-zoo/drafts/'+form.dataset.key;
   const title=f.get('title');
   // Retry a publish whose confirmation was lost without rewriting a published draft.
   const pending=form.pendingBlog;
   if(action==='draft'||!pending||pending.title!==title||pending.content!==content){
    const draft=await apiCall(path,'PUT',{revision:+form.dataset.revision,title,body:content});
    form.dataset.revision=draft.revision;
    if(action==='draft'){navigate('drafts');return}
    form.pendingBlog={title,content,revision:draft.revision};
   }
   await apiCall(path+'/publish','POST',{revision:form.pendingBlog.revision})
  }else if(mode==='poll'){
   const answers=f.getAll('option').map(x=>x.trim()).filter(Boolean);
   if(answers.length<2||new Set(answers.map(x=>x.toLowerCase())).size!==answers.length)throw Error('Enter at least two distinct answers.');
   await apiCall('/polls','POST',{title:content,options:answers.map(text=>({text})),sport:'Other',poll_type:'opinion',expiresIn:86400,root_zoo:true})
   }else{
   const payload={content,context_team:String(f.get('team')||team).trim(),context_source:'feed',...(f.get('tag')?{tag:f.get('tag')}:{}),...(form.dataset.game?{game_id:form.dataset.game}:{}),...(form.dataset.quote?{['quote_'+form.dataset.quote+'_id']:Number(form.dataset.quoted),quote_stance:form.dataset.stance}:{})};
   if(mode==='photo'){
    const image=await window.TMRForumImages.upload(f.get('image'));
    payload.image_id=image.id;
   }
   if(mode==='link'||mode==='video'){
    let target=f.get('url');
    if(mode==='video'&&f.get('clip')?.name){
     if(content.length+69>2000)throw Error('Shorten your caption before uploading.');
     form.cancelUpload=new AbortController();
     const fields=[...form.querySelectorAll('[name=clip],textarea,button')];
     fields.forEach(el=>el.disabled=true);
     try{target=await uploadClip(form,f.get('clip'))}
     finally{fields.forEach(el=>el.disabled=false);form.querySelector('.upload-progress').textContent=''}
    }
    const link=new URL(target);
    if(mode==='video'&&!clipUrl(link))throw Error('Use a direct HTTPS link ending in .mp4 or .webm.');
    if(link.protocol!=='https:'||link.username||link.password)throw Error('Choose a public HTTPS article.');
    payload.post_type='link';payload.content+='\n'+link.href;
    if(payload.content.length>2000)throw Error('Shorten your caption to include the link.');
   }
   await apiCall('/feed','POST',payload)
  }
  if(form.dataset.sim)dropSimDraft();
  // A post made for the open room lands back in that room.
  const hub=form.dataset.hub,at=form.dataset.game;
  if(at&&at===game)openGame(at,true);else navigate('all',hub&&!['blog','poll'].includes(mode)&&String(f.get('team')||hub).trim()===hub?hub:'');notify('Published')
 }finally{delete form.dataset.busy}
}
function fail(error){
 const msg=error.message?.length<180?error.message:'Unable to finish. Please try again.';
 const box=popup.open&&popup.querySelector('.error');
 if(box){box.textContent=msg;box.scrollIntoView?.({block:'nearest'})}else notify(msg)
}
document.addEventListener('submit',e=>{
 const board=[['pollMake','pollFind','quizForm','quizMake'].includes(e.target.id)||e.target.matches('.multivote')?polls:null,['triviaMake','triviaFlag'].includes(e.target.id)?trivia:null,chat.forms.includes(e.target.id)?chat:null].find(Boolean);
 if(board){
  e.preventDefault();const send=e.submitter;if(e.target.dataset.busy)return;
  e.target.dataset.busy='1';if(send)send.disabled=true;
  board.submit(e.target).catch(fail).finally(()=>{delete e.target.dataset.busy;if(send)send.disabled=false});
  return;
 }
 if(e.target.id==='search'){e.preventDefault();if(here())navigate('all','',$('#search input').value.trim())}
 if(e.target.matches('.pollreply')){
  e.preventDefault();
  const form=e.target,send=form.querySelector('button'),content=form.elements.content.value.trim(),id=Number(form.dataset.id);
  if(!viewer||!content||send.disabled)return;
  send.disabled=true;
  apiCall('/polls/'+id+'/comments','POST',{content}).then(()=>pollTalk(id)).catch(fail).finally(()=>{send.disabled=false});
 }
 if(e.target.id==='writer'){e.preventDefault();publish(e.target,e.submitter?.value).catch(fail)}
});
// ROOT_ZOO_RECEIPTS_20261224: the picture is made when the window opens, so Copy works inside the tap itself.
let receipt=null;
const tell=message=>{const host=popup.querySelector('.rsay');if(host)host.textContent=message};
function dropReceipt(){if(receipt?.url)URL.revokeObjectURL(receipt.url);receipt=null}
popup.addEventListener('close',dropReceipt);
async function openReceipt(data){
 // The link says who shared it, so a friend who joins from it is credited to them.
 data={...data,link:TMRReceipt.withRef(data.link,viewer?.username)};
 dropReceipt();const mine=receipt={data};
 dialog(data.kind==='streak'?'Share Winning Streak':data.kind==='pickem'?'Share Pick’em Receipt':'Share Verified Receipt',`<div class="receipt${data.kind==='streak'?' wide':''}"><div class="rpic" role="status">${data.kind==='streak'?'Making the streak card':'Making your receipt'}…</div><div class="racts">${btn('saveReceipt','Download PNG','download','','gold')}${btn('copyReceipt','Copy image','copy','','sub')}${btn('copyReceiptLink','Copy link','link','','sub')}<a class="sub" target="_blank" rel="noopener noreferrer" href="${safe(TMRReceipt.xLink(data))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23zm-1.16 17.52h1.83L7.08 4.13H5.12z"/></svg>Post on X</a></div><div class="rlink"></div><p class="rsay" role="status"></p></div>`);
 const wait=[...popup.querySelectorAll('[data-a=saveReceipt],[data-a=copyReceipt]')];for(const b of wait)b.disabled=true;
 try{
  const blob=await TMRReceipt.png(data);
  if(receipt!==mine||!popup.open)return;
  mine.blob=blob;mine.url=URL.createObjectURL(blob);
  const img=data.kind==='streak'?new Image(1200,630):new Image(1080,1350);img.alt=TMRReceipt.alt(data);img.src=mine.url;
  popup.querySelector('.rpic').replaceChildren(img);for(const b of wait)b.disabled=false;
 }catch(err){if(receipt===mine&&popup.open)popup.querySelector('.rpic').textContent=data.kind==='streak'?'The streak card could not be made. Copy link and Post on X still work.':'The receipt picture could not be made. Copy link and Post on X still work.'}
}
// A streak beside a name in the replies opens the board without leaving the page.
document.addEventListener('click',e=>{
 if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!e.target.closest('a.ic-streak'))return;
 e.preventDefault();if(popup.open)popup.close();openStreaks(false,'current');
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-a]');if(!b||b.disabled)return;
 const {a,v}=b.dataset,id=+v,p=items.find(x=>x.id===id);
 if(a==='close')return popup.close();
 if(a==='retry'&&!here()){b.disabled=true;return startOver()}
 if(!viewer&&(!visiting||a==='account')){location.href=loginUrl();return}
 if(visiting&&(!openToAll.has(a)||a==='view'&&memberOnly.includes(v)))return ask(a);
 if(a==='menu')return openMenu(b);
 if(/^(poll(?!Comments)|quiz|trivia|chat)/.test(a)){
  if(a!=='triviaChoose')b.disabled=true;
  try{await(a.startsWith('chat')?chat:a.startsWith('trivia')?trivia:polls).click(a,v,b)}catch(err){fail(err)}finally{b.disabled=false}
  return;
 }
 if(a==='explain')return explain(b);
 if(a==='explainEnd')return closeMenu(true);
 if(a==='tag')return pickTag(b);
 if(a==='cardDo')return cardDo(v,e.detail===0);
 b.disabled=true;
 try{
  switch(a){
   case 'account':return dialog(viewer.username,`<div class="record"><small>Your TMR record · Includes private picks</small><strong>${Number(viewer.wins||0)}–${Number(viewer.losses||0)}–${Number(viewer.pushes||0)}</strong></div><a class="menu" href="${profile(viewer.username)}">My TMR profile</a>${btn('blocked','Blocked members','ban','','menu')}${btn('logout','Sign out','log-out','','menu')}`);
   case 'report':{
    dialog('Report @'+p.username,'<p>This report concerns the member. It does not include the post. Choose a reason, then submit for review.</p><label>Reason <select required id="reason"><option value="">Select a reason</option><option value="harassment">Harassment</option><option value="spam">Spam</option><option value="abuse">Abuse</option></select></label>'+btn('submitReport','Submit report','flag',id,'gold')+btn('close','Cancel'));
    break;
   }
   case 'submitReport':{
    const reason=$('#reason');
    if(!reason.reportValidity())break;
    try{await apiCall('/moderation/member/'+Number(p.user_id),'POST',{reason:reason.value})}
    catch(err){if(err.status===409)throw Error('A report already exists or this item is unavailable.');throw err}
    if(popup.contains(b)){popup.close();notify('Member report sent for review')}
    break;
   }
   case 'blocked':{
    const data=await apiCall('/social/manage/blocked');
    if(popup.contains(b))dialog('Blocked members','<p>Unblocking makes posts visible again. Previous follows stay removed.</p>'+(data.blocked.map(u=>btn('unblock','Unblock @'+u.username,'user-check',u.id,'menu')).join('')||'<p>No blocked members.</p>'));
    break;
   }
   case 'confirmBlock':
   case 'unblock':{
    const actor=viewer,blocking=a==='confirmBlock';
    await apiCall('/social/block/'+id,blocking?'POST':'DELETE');
    if(actor!==viewer)return;
    if(popup.contains(b))popup.close();
    await load();
    notify(blocking?'Member blocked':'Member unblocked');
    break;
   }
   case 'logout':cleanViewer();await auth.logout();location.reload();break;
   case 'home':navigate();break;
   case 'view':navigate(v);break;
   case 'pillar':if(v==='contests'){pickSurface=b.closest('#side')?'left_nav':'quick_links';if(view!=='pickem')track('pickem_entry_opened',pickSurface)}openPillar(v);break;
   case 'board':{const [name,tab]=v.split(':');openBoard(name,false,{tab});break}
   case 'leadersOf':openPickem('leaders',false,v);break;
   case 'clubs':openBoard('clubs',false,{tab:'hubs'});break;
   case 'join':await apiCall('/root-zoo/teams','PUT',{team:v,joined:!joinedTo(v)});await Promise.all([loadGroups(),loadHubs().catch(()=>{hubs=null})]);chrome();sidebar();icons();break;
   case 'team':navigate('all',v);break;
   case 'game':openGame(v);break;
   case 'streaks':openStreaks(false,v);break;
   case 'fresh':await showNew();break;
   case 'customize':customize();break;
   case 'undoCtrl':{const back=undoLast;undoLast=null;clearTimeout(timer);$('#toast').textContent='';if(back){await back();notify('Restored')}break}
   case 'sendReport':await sendReport();break;
   case 'gamesAll':allGames=true;drawGames();icons();$('#games .gwrap:nth-child(4) .gtile')?.focus();break;
   case 'prefTab':prefTab=v;redrawPrefs(b.dataset);break;
   case 'prefMode':{const [k,m]=v.split(':');setMode(k,m,b.dataset);break}
   case 'prefSport':setSports(v==='all'?[]:ctrl.sports.includes(v)?ctrl.sports.filter(s=>s!==v):[...ctrl.sports,v],b.dataset);break;
   case 'prefTeam':await apiCall('/root-zoo/teams','PUT',{team:v,joined:!joinedTo(v)});await Promise.all([loadGroups(),loadHubs().catch(()=>{hubs=null})]);chrome();sidebar();icons();teamRows();popup.querySelector(`.teamrow[data-v="${CSS.escape(v)}"]`)?.focus();break;
   case 'prefUnfollow':await apiCall('/social/follow/'+id,'DELETE');mgr=null;redrawPrefs();load(false,true);break;
   case 'prefUnblock':await apiCall('/social/block/'+id,'DELETE');mgr=null;redrawPrefs();load(false,true);break;
   case 'unrule':{
    const cut=v.indexOf('|'),action=v.slice(0,cut),key=v.slice(cut+1);
    decide({action,key:action==='mute'?Number(key):key,on:false});redrawPrefs(b.dataset);load(false,true);break;
   }
   case 'prefResetAsk':resetAsk();break;
   case 'prefResetNo':redrawPrefs({a:'prefResetAsk',v:''});break;
   case 'prefReset':resetAll({a:'prefResetAsk',v:''});break;
   case 'pickemView':
    if(quickOpen())pickSurface=quick.surface;
    else if(view!=='pickem'){
     pickSurface=b.closest('#side')||popup.contains(b)?'left_nav':b.closest('.subnav')?'quick_links':b.closest('#pickemRail')?'desktop_right_rail':b.closest('#daily')?'mobile_strip':'daily_page';
     track('pickem_entry_opened',pickSurface);
    }
    openPickem(v);break;
   case 'quickPick':track('pickem_entry_opened',v);openQuick(v);break;
   case 'quickRetry':await quickLoad();break;
   case 'quickChange':quickStep('change');break;
   case 'quickDone':quickStep('done');break;
   case 'sharePick':
    if(quickOpen()){quickStep('share');break}
    clearTimeout(timer);$('#toast').replaceChildren();
    openQuick(v||(b.closest('#pickemRail')?'desktop_right_rail':pickSurface),'share');break;
   case 'pickemWindow':if(view==='pickem'&&Object.hasOwn(PICKEM_WINDOWS,v)){pickemWindow=v;history.replaceState(history.state,'','/root-zoo/'+pickemQuery());redrawHead();load()}break;
   case 'pickemMore':await(pickemTab==='shared'?pastShares():morePast());break;
   case 'streakPick':{
    const [k,x]=v.split(':');if(view!=='streaks'||!Object.hasOwn(STREAK_PICKS,k)||!Object.hasOwn(STREAK_PICKS[k],x))break;
    streakBoard={...streakBoard,[k]:x};history.replaceState(history.state,'','/root-zoo/'+boardQuery());redrawHead();load();break;
   }
   case 'room':if(Object.hasOwn(rooms,v)&&inRoom()){room=v;chrome();$(`#compose [data-a=room][data-v=${v}]`)?.focus();load()}break;
   case 'hubLeague':hubLeague=v;$('#hubFind').value='';drawHubs();break;
   case 'league':league=v;$('#teamFind').value='';drawTeams(true);break;
   case 'teamPick':await pickTeam(v,b);break;
   case 'suggest':await followSuggested(id);break;
   case 'welcomeSkip':welcomeDone();showWelcome();$('#compose .prompt')?.focus({preventScroll:true});break;
   case 'retry':await load();break;
   case 'next':await load(true);break;
   case 'starter':{const s=starters(gameInfo).find(x=>x[0]===v);if(s)startPost(s[2],s[3]);break}
   case 'callScore':postScore();break;
   case 'write':if(v==='video')await groupsOnce();write(v);break;
   case 'draft':write('blog',drafts.find(x=>x.id===v));break;
   case 'follow':{
    if(!p)return;
    const active=!p.is_following,member=!p.author_persona&&!p.author_is_official_bot,user=Number(p.user_id);
    await atOnce('follow'+user,()=>followed(user,active,member),()=>followed(user,!active,member),()=>apiCall('/social/follow/'+user,active?'POST':'DELETE'),async()=>{
     if(view==='following'&&!active)await load();
     notify((active?'Following @':'Unfollowed @')+p.username);
    });
    break;
   }
   case 'bookmark':await apiCall('/root-zoo/bookmarks/'+id,p.saved?'DELETE':'PUT');p.saved=!p.saved;
    if(view==='saved'&&!p.saved){$('#post-'+id).remove();items=items.filter(x=>x!==p);offset--;if(!items.length)await load();else sidebar()}
    else b.outerHTML=btn('bookmark',p.saved?'Saved':'Save',p.saved?'bookmark-check':'bookmark',id,p.saved?'active':'');
    icons();break;
   case 'like':{
    if(!p)return;
    const was=p.liked,flip=on=>{p.liked=on;p.likes_count=Math.max(0,Number(p.likes_count)+(on?1:-1));drawLike(p)};
    await atOnce('like'+id,()=>flip(!was),()=>flip(was),()=>apiCall('/feed/'+id+'/like',was?'DELETE':'POST'));break;
   }
   case 'comments':{
    const k=items.find(x=>Number(x.id)===id),own=b.closest('.actions');if(!k)break;
    if(own){if(visiting)return ask('reply');talk('fp',k);break}
    popup.close();$('#post-'+id).scrollIntoView({block:'center'});showTalk('fp',k,true);window.toggleComments(id,'feed_post');break}
   case 'pickLike':{
    const k=pickLines.get(id);if(!k)return;
    const was={liked:k.liked,likes_count:k.likes_count},on=!k.liked;
    await atOnce('pickLike'+id,()=>{k.liked=on;k.likes_count=Math.max(0,Number(k.likes_count)+(on?1:-1));drawPick(k,a)},()=>{Object.assign(k,was);drawPick(k,a)},
     ()=>apiCall('/picks/'+id+'/like',on?'POST':'DELETE'),d=>{const n=Number(d?.likeCount??k.likes_count);if(n!==k.likes_count){k.likes_count=n;drawPick(k,a)}});
    break;
   }
   case 'pickComments':{const k=pickLines.get(id);if(k)pickTalk(k);break}
   case 'tail':
   case 'fade':{
    const k=pickLines.get(id);if(!k)return;
    const was={reaction:k.reaction,tails:k.tails,fades:k.fades},want=k.reaction===a?null:a,moved=x=>(want===x)-(was.reaction===x);
    try{
     await atOnce('side'+id,()=>{k.reaction=want;k.tails=Math.max(0,Number(was.tails)+moved('tail'));k.fades=Math.max(0,Number(was.fades)+moved('fade'));drawPick(k,a)},
      err=>{Object.assign(k,was);if(err.status===409)k.can_react=false;drawPick(k,a)},()=>apiCall('/feed/open-pick/'+id+'/reaction','PUT',{reaction:want}),
      d=>{k.reaction=d.viewer_reaction||null;k.tails=Number(d.tails_count)||0;k.fades=Number(d.fades_count)||0;drawPick(k,a)});
    }catch(err){if(err.status!==409)throw err;notify('That game has started. Tail and Fade are closed.')}
    break;
   }
   case 'pollComments':{
    const host=$('#site-talk-'+id);
    if(!host.hidden){host.hidden=true;break}
    await pollTalk(id);break;
   }
   case 'play':{
    const url=new URL(v);
    if(!clipUrl(url))return;
    const host=b.parentElement;
    if(streamUrl(url)){
     const frame=document.createElement('iframe');
     frame.title='Member video';frame.referrerPolicy='no-referrer';
     frame.allow='fullscreen; picture-in-picture';
     frame.src=url.href;host.replaceChildren(frame);break;
    }
    const video=document.createElement('video');
    video.controls=true;video.playsInline=true;video.crossOrigin='anonymous';
    video.setAttribute('aria-label','Video from '+url.host);
    video.addEventListener('error',()=>{
     if(host.isConnected)host.innerHTML='<p role="status">Video unavailable here. Try the source link below.</p>';
    },{once:true});
    for(const other of stream.querySelectorAll('video'))other.pause();
    host.replaceChildren(video);video.src=url.href;
    try{await video.play()}catch{ /* Native controls remain available if the browser blocks autoplay. */ }
    break;
   }
   // These open through a link card, so they show a picture on X, iMessage and Discord, then land right here.
   case 'share':case 'sharePoll':{
    const post=a==='share',what=post?'Post':'Poll',link=TMRReceipt.withRef('https://trustmyrecord.com/root-zoo/'+(post?'post/':'poll/')+id+'/',viewer?.username);
    try{await navigator.clipboard.writeText(link);notify(what+' link copied')}
    catch{if(here()){dialog(post?'Share this conversation':'Share this poll','<input readonly aria-label="'+what+' link" value="'+safe(link)+'">');popup.querySelector('input').select()}}
    break;
   }
   case 'receipt':{const k=pickLines.get(id),c=pickOwners.get(id);if(k&&c)openReceipt(TMRReceipt.pick(c,k));break}
   case 'streakCard':{const k=streakRows.find(x=>x.username===v);if(k)openReceipt(TMRReceipt.streak(k,streakBoard));break}
   case 'tip':{
    const [type,n]=v.split(':'),to=type==='pick'?pickOwners.get(+n):items.find(x=>Number(x.id)===+n);
    if(to&&window.TMRCoins)TMRCoins.openTip({type,id:+n,name:to.username,from:b});break}
   case 'quotePost':if(p)write('text',{quote:quotePost(p)});break;
   case 'quotePick':{const [n,stance]=v.split(':'),k=pickLines.get(+n),c=pickOwners.get(+n);if(k&&c)write('text',{quote:quotePick(k,c,stance)});break}
   case 'scoreReceipt':if(viewer&&myScore)openReceipt(TMRReceipt.trivia(viewer,myScore,pacificDay()));break;
   case 'call':if(visiting)holdCall(v);else await makeCall(v);break;
   case 'pickemReceipt':if(viewer&&pickem)openReceipt(TMRReceipt.pickem(viewer,pickem.games.map(g=>({...g,away_short:shortTeam(g.away_team,g.sport),home_short:shortTeam(g.home_team,g.sport)})),pickem.date));break;
   case 'saveReceipt':{
    if(!receipt?.url)return;
    const link=document.createElement('a');link.href=receipt.url;link.download=TMRReceipt.fileName(receipt.data);document.body.append(link);link.click();link.remove();tell('Receipt saved to your downloads');break;
   }
   case 'copyReceipt':
    if(!receipt?.blob)return;
    try{await navigator.clipboard.write([new ClipboardItem({'image/png':receipt.blob})]);tell('Image copied. Paste it into any post or chat.')}
    catch{tell('Press and hold the picture, or right click it, to copy or save it. Download PNG works too.')}
    break;
   case 'copyReceiptLink':{
    if(!receipt)return;
    const link=receipt.data.link;
    try{await navigator.clipboard.writeText(link);tell('Link copied')}
    catch{const host=popup.querySelector('.rlink');if(host){host.innerHTML=`<input readonly aria-label="Receipt link" value="${safe(link)}">`;host.firstChild.select();tell('Copy the link above')}}
    break;
   }
   case 'remove':dialog('Remove this post?',btn('confirm','Remove from TMR','trash-2',id,'dark')+btn('close','Cancel'));break;
   case 'confirm':await apiCall('/feed/'+id,'DELETE');popup.close();await load();break;
  }
 }catch(err){fail(err)}finally{b.disabled=false}
});
// A visitor who taps Play is asked to join first, then comes straight back here.
document.addEventListener('click',e=>{if(visiting&&e.target.closest('a.play[href^="/root-zoo/?board=trivia"]')){e.preventDefault();ask('trivia')}});
// A link to a page in here opens it without loading the site again. A new tab still works.
document.addEventListener('click',e=>{
 const a=e.target.closest?.('a[href^="/root-zoo/?board="]');
 if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!here())return;
 e.preventDefault();const args=Object.fromEntries(new URLSearchParams(a.getAttribute('href').split('?')[1]));openBoard(args.board,false,args);
});
// Signing in while browsing, here or in another tab, brings up the member version.
window.addEventListener('tmr-auth-changed',e=>{if(visiting&&e.detail?.loggedIn===true)location.reload()});
window.addEventListener('storage',e=>{
 if(!visiting||e.key!==window.auth?.sessionKey)return;
 try{if(JSON.parse(e.newValue)?.user?.id)location.reload()}catch{}
});
window.addEventListener('tmr-auth-changed',e=>{if(viewer&&(e.detail?.loggedIn===false||String(e.detail?.user?.id)!==String(viewer.id))){cleanViewer();location.reload()}});
window.addEventListener('storage',event=>{
 if(!viewer || (event.key!==null && event.key!==window.auth?.sessionKey))return;
 let nextId;
 try{nextId=JSON.parse(event.newValue)?.user?.id}catch{}
 if(String(nextId)===String(viewer.id))return;
 guest('Your TMR session changed in another tab. Refresh to continue.');
});
window.addEventListener('popstate',()=>{
 const at=roomInUrl();
 if(here()){if(at)openGame(at,true);else if(boardInUrl())openFromUrl();else{game='';const club=teamInUrl();navigate(club?'all':currentTab(),club,'',true)}}
 else resetSearch();
});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
// The server answers only for a pick this person may see. Anything else opens nothing and says nothing.
async function openWonPick(){
 const id=wonPick,who=viewer;wonPick='';if(!id)return;
 history.replaceState(history.state,'',location.pathname+location.hash);
 try{
  const owner=await apiCall('/root-zoo/receipt?id='+id);
  if(who===viewer&&here()&&!popup.open&&String(owner?.pick?.id)===id)openReceipt(TMRReceipt.pick(owner,owner.pick));
 }catch{}
}
function dropSimDraft(){simDraft='';window.TMRZooBridge?.clear(draftKind)}
function openSimDraft(){
 if(!simDraft)return;
 if(!viewer)return ask(draftKind);
 write('text',{body:simDraft});
 const form=popup.querySelector('#writer'),box=form.elements.content;
 form.dataset.sim='1';box.style.height=box.scrollHeight+8+'px';box.focus();box.setSelectionRange(box.value.length,box.value.length);
 history.replaceState(history.state,'',location.pathname+location.hash);
}
// MENTIONS_20261225: @ and one letter offers members this person may mention, in the composer and every reply box.
const at={box:null,list:null,rows:[],on:0,turn:0,timer:0};
const atSpot=box=>box.selectionStart===box.selectionEnd?/(?:^|[^A-Za-z0-9_@])@([A-Za-z0-9_]{1,30})$/.exec(box.value.slice(0,box.selectionStart)):null;
const atOpen=()=>Boolean(at.list?.isConnected);
function atClose(){
 at.turn++;clearTimeout(at.timer);at.list?.remove();
 if(at.box){at.box.removeAttribute('aria-activedescendant');at.box.removeAttribute('aria-expanded')}
 at.list=at.box=null;at.rows=[];
}
function atMark(){
 [...at.list.children].forEach((row,i)=>row.setAttribute('aria-selected',i===at.on));
 at.box.setAttribute('aria-activedescendant','at-'+at.on);at.list.children[at.on]?.scrollIntoView({block:'nearest'});
}
function atShow(box,rows){
 const reply=box.matches('.ic-input'),list=document.createElement('div');
 at.list?.remove();
 list.className='atlist'+(reply?' above':'');list.setAttribute('role','listbox');list.setAttribute('aria-label','Members');
 list.innerHTML=rows.map((m,i)=>`<button type="button" class="atrow" role="option" tabindex="-1" id="at-${i}" data-at="${i}">${avatar(m.username)}<span><b>${safe(m.display_name||m.username)}</b><small>@${safe(m.username)}</small></span></button>`).join('');
 if(reply)box.closest('.ic-field').append(list);else box.after(list);
 Object.assign(at,{box,list,rows,on:0});box.setAttribute('aria-expanded','true');atMark();
}
function atPick(i){
 const {box,rows}=at,m=rows[i],spot=box&&atSpot(box);atClose();
 if(!m||!spot)return;
 const end=box.selectionStart,from=end-spot[1].length-1,add='@'+m.username+' ',rest=box.value.slice(end).replace(/^ /,'');
 const value=box.value.slice(0,from)+add+rest;
 if(box.maxLength>0&&value.length>box.maxLength)return;
 box.value=value;box.focus();box.setSelectionRange(from+add.length,from+add.length);
 box.dispatchEvent(new Event('input',{bubbles:true}));
}
document.addEventListener('input',e=>{
 const box=e.target;
 if(!viewer||!box.matches?.('#writer textarea,.ic-input'))return;
 const spot=atSpot(box);
 if(!spot)return atClose();
 if(at.box&&at.box!==box)atClose();
 const turn=++at.turn,who=viewer;clearTimeout(at.timer);
 at.timer=setTimeout(async()=>{
  try{
   const {members=[]}=await apiCall('/feed/mention-search?q='+encodeURIComponent(spot[1]));
   if(turn!==at.turn||who!==viewer||!box.isConnected||document.activeElement!==box)return;
   if(members.length)atShow(box,members);else atClose();
  }catch{if(turn===at.turn)atClose()}
 },140);
});
document.addEventListener('keydown',e=>{
 if(!atOpen()||e.target!==at.box||e.isComposing)return;
 const step={ArrowDown:1,ArrowUp:-1}[e.key];
 if(step){at.on=(at.on+step+at.rows.length)%at.rows.length;atMark()}
 else if(e.key==='Enter'||e.key==='Tab')atPick(at.on);
 else if(e.key==='Escape')atClose();
 else return;
 e.preventDefault();e.stopPropagation();
},true);
document.addEventListener('pointerdown',e=>{if(e.target.closest?.('.atrow'))e.preventDefault()});
document.addEventListener('mousedown',e=>{if(e.target.closest?.('.atrow'))e.preventDefault()});
document.addEventListener('click',e=>{
 const row=e.target.closest('.atrow');
 if(row)atPick(+row.dataset.at);else if(at.box&&e.target!==at.box)atClose();
});
popup.addEventListener('close',atClose);
// The quick Pick'em window: what is typed, posting, and every way to close it.
document.addEventListener('input',e=>{if(e.target.id==='quickTake')quickTake=e.target.value});
document.addEventListener('submit',e=>{if(e.target.id==='sharePick'){e.preventDefault();postPick().catch(fail)}});
popup.addEventListener('close',()=>{
 const last=quick;if(!last)return;quick=null;
 // The button that opened it may have been redrawn, so the keyboard goes back to the one in its place.
 setTimeout(()=>{if(!popup.open&&(!document.activeElement||document.activeElement===document.body||popup.contains(document.activeElement)))document.querySelector(`[data-a=quickPick][data-v="${last.surface}"]`)?.focus({preventScroll:true})});
});
// Outside the window closes it, only when the press began outside too. On a phone the sheet also follows a pull down.
{
 const outside=e=>{const r=popup.getBoundingClientRect();return e.target===popup&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)};
 let began=false,from=null,pull=0;
 const settle=()=>{popup.style.transform='';popup.style.transition=''};
 popup.addEventListener('pointerdown',e=>{began=quickOpen()&&outside(e)});
 popup.addEventListener('click',e=>{if(began&&quickOpen()&&outside(e))popup.close();began=false});
 popup.addEventListener('touchstart',e=>{from=quickOpen()&&e.touches.length===1&&popup.scrollTop<=0&&innerWidth<=810&&!e.target.closest('textarea')?{x:e.touches[0].clientX,y:e.touches[0].clientY,at:Date.now()}:null;pull=0},{passive:true});
 popup.addEventListener('touchmove',e=>{
  if(!from)return;
  const dy=e.touches[0].clientY-from.y,dx=e.touches[0].clientX-from.x;
  if(!pull&&(dy<8||Math.abs(dx)>dy)){if(dy<-4||Math.abs(dx)>12)from=null;return}
  pull=Math.max(1,dy);if(e.cancelable)e.preventDefault();popup.style.transition='none';popup.style.transform=`translateY(${pull}px)`;
 },{passive:false});
 const end=e=>{
  if(!from||!pull)return;
  const far=e.type!=='touchcancel'&&(pull>110||pull>40&&pull/(Date.now()-from.at)>.6);
  from=null;pull=0;settle();if(far)popup.close();
 };
 popup.addEventListener('touchend',end);popup.addEventListener('touchcancel',end);
}
// Opens the room named in the address, or the tab this page was on.
async function enter(){
 openPrefs();freshPrefs();
 game=roomInUrl();team=teamInUrl();view=game||team?'all':boardInUrl()||currentTab();if(view==='streaks')streakBoard=boardChoices();if(onBoard()&&view!=='streaks'){view='all';return openFromUrl()}chrome();
 if(game)freshGame();if(team)freshHub();
 await load();
}
async function visit(){
 cleanViewer();visiting=true;document.body.classList.add('visiting');
 // Poll votes and replies use the site's shared kits, which ask for this when nobody is signed in.
 window.openModal=()=>ask();
 $('#start').hidden=true;
 await enter();
 if(visiting){openWonPick();openSimDraft()}
}
async function start(){
 icons();
 try{
  await within(8000,window.api.ready);
  if(!api.isLoggedIn())return await visit();
  const data=await api.getCurrentUser(),user=data.user||data;
  await knownMember();
  if(!user.id||!user.username||!auth.currentUser)return slow();
  if(String(auth.currentUser.id)!==String(user.id))return guest();
  viewer=user;$('#start').hidden=true;document.querySelectorAll('.pagekey[href^="/register/"]').forEach(x=>x.parentNode.remove());
  const sent=held?await Promise.race([sendHeld(),new Promise(done=>setTimeout(done,8000,''))]):'';
  if(viewer!==user)return;
  await enter();
  if(viewer===user){openWonPick();openSimDraft();if(sent)notify(sent)}
 }catch(e){
  if(!api.isLoggedIn())return visit();
  if(turnedAway(e))return guest('We could not verify your session. Please sign in again.');
  slow();
 }
}
// Keeps start times, community calls and final scores current while the card is on screen.
setInterval(()=>{
 if(document.hidden||!here())return;
 if(!pickem||pickem.date!==pacificDay()||pickem.games?.some(g=>!g.winner))loadPickem();else showPickem();
 if(game)freshGame();else if(gamesHere()&&games.some(g=>g.status!=='final'))loadGames();
},60000);
document.addEventListener('visibilitychange',()=>nextPulse(Math.max(0,pulseWait-(Date.now()-pulseLast))));
for(const type of ['focusin','focusout'])document.addEventListener(type,()=>setTimeout(drawFresh));
popup.addEventListener('close',()=>setTimeout(drawFresh));
// The site bar and this page's header both stay on screen, one under the other, at whatever height they really are.
function parked(){
 const root=document.documentElement,bar=document.querySelector('body>nav.ds-nav')?.offsetHeight||0,own=document.querySelector('body>header')?.offsetHeight||0;
 root.style.setProperty('--bar',bar+'px');root.style.setProperty('--zh',own+'px');return bar+own;
}
parked();addEventListener('resize',parked);addEventListener('load',parked);
if(window.ResizeObserver){const seen=new ResizeObserver(parked);for(const el of document.querySelectorAll('body>nav.ds-nav,body>header'))seen.observe(el)}
const kit={$,safe,icon,icons,btn,count,apiCall,clock,since,profile,avatar,speaker,replies,labelled,notify,dialog,stream,popup,loginUrl,joinUrl,ask,shortTeam,
 viewer:()=>viewer,games:()=>games,on:name=>view===name,go:(name,args={})=>openBoard(name,false,args),redraw:()=>redrawHead(),leaders:of=>openPickem('leaders',false,of),pollTalk:id=>pollTalk(id),
 fantasyJs:'/static/js/tmr-fantasy-polls.js?v=c65c3160d236',fantasyCss:'/static/css/tmr-fantasy-polls.css?v=d13bf534e481'};
polls=ZooPolls(kit);trivia=ZooTrivia(kit);chat=ZooChat(kit);
for(const a of [...polls.open,...trivia.open,...chat.open])openToAll.add(a);
nextPulse();
start();
})();
/* PACKET33_DEV_20261227 */
