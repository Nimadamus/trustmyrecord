// ZOO_POLLS_20261228: Opinion Polls live in the Clubhouse. One list for fan polls and TMR polls, voting and
// answering in place, and a poll form at the top. zoo.js hands over its helpers and asks for the pieces it needs.
(() => {
'use strict';
const SHOWS={open:'Open now',closed:'Results',mine:'My votes'},SPORTS=['NFL','NBA','MLB','NHL','WNBA','Other'];
const CLOSES={86400:'1 day',259200:'3 days',604800:'7 days'},PAGE=20,MIN_Q=3,MAX_Q=10;
const truthy=v=>v===true||v==='t'||v==='true'||v===1;
window.ZooPolls=kit=>{
 const {$,safe,icon,icons,btn,count,apiCall,clock,since,profile,avatar,speaker,replies,labelled,notify,dialog,stream,popup,loginUrl}=kit;
 let show='open',sport='',find='',poll=0,page=1,rows=[],more=false,board=null,scoring=false;
 const link=(id=0)=>'/root-zoo/?board=polls'+(id?'&poll='+id:'');
 const query=()=>'?board=polls'+(poll?'&poll='+poll:(show==='open'?'':'&show='+show)+(sport?'&sport='+sport:'')+(find?'&q='+encodeURIComponent(find):''));
 function read(q){
  // poll=today is the old address of the poll of the day. It turns into that poll's own number once it is known.
  poll=/^\d{1,12}$/.test(q.get('poll')||'')?Number(q.get('poll')):q.get('poll')==='today'?'today':0;
  show=Object.hasOwn(SHOWS,q.get('show')||'')?q.get('show'):'open';
  sport=SPORTS.find(s=>s.toLowerCase()===(q.get('sport')||'').toLowerCase())||'';
  find=(q.get('q')||'').slice(0,80);scoring=false;
  if(show==='mine'&&!kit.viewer())show='open';
 }
 const ended=p=>['closed','resolved','canceled','cancelled'].includes(String(p.status))||Boolean(p.voting_deadline&&new Date(p.voting_deadline).getTime()<=Date.now());
 // Notes to the page travel inside a description. They are never words for a reader.
 const words=p=>String(p.description||'').replace(/\[[a-z-]+\]/g,'').trim();
 const isGame=p=>Number(p.question_count)>1||p.poll_type==='game';
 const owns=p=>Boolean(kit.viewer())&&String(kit.viewer().username||'').toLowerCase()===String(p.username||'').toLowerCase();

 /* ---------- making a poll ---------- */
 const field=(n,must)=>`<input name="option" placeholder="Choice ${n}" aria-label="Choice ${n}" maxlength="140" autocomplete="off"${must?' required':''}>`;
 function starters(){
  return kit.games().filter(g=>g.home?.team&&g.away?.team&&(!g.starts_at||new Date(g.starts_at)>new Date())).slice(0,3).map(g=>
   btn('pollFill',kit.shortTeam(g.away.team,g.league)+' or '+kit.shortTeam(g.home.team,g.league)+'?','zap',JSON.stringify([g.away.team,g.home.team,g.league]))).join('');
 }
 // The day's games can land after the form is on screen. A form already in use keeps its words.
 function gamesIn(){
  const el=$('#pollMake .pollquick'),quick=el?.hidden?starters():'';
  if(quick){el.innerHTML='<span>Today:</span>'+quick;el.hidden=false;icons()}
 }
 function maker(){
  if(!kit.viewer())return `<div class="pollmake card"><div class="pollask"><b>Ask the crowd</b><span>Join free to post a poll of your own. It takes a few seconds.</span></div><div class="joinrow"><a class="gold" href="${kit.joinUrl()}">Join Free</a><a class="sub" href="${loginUrl()}">Log In</a></div></div>`;
  const quick=starters();
  return `<form class="pollmake card" id="pollMake"><label class="pollask" for="pollAsk"><b>Ask the crowd</b></label>
  <input id="pollAsk" name="content" required minlength="5" maxlength="300" autocomplete="off" placeholder="Best quarterback in the league right now?">
  <div class="pollopts">${field(1,true)}${field(2,true)}</div>
  <div class="pollquick" role="group" aria-label="Start with one of today’s games"${quick?'':' hidden'}><span>Today:</span>${quick}</div>
  <div class="pollend">${btn('pollAdd','Add a choice','plus')}<label>Closes in <select name="expires">${Object.entries(CLOSES).map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label><button class="gold">Post poll</button></div>
  <p class="error" role="alert"></p>
  <div class="pollbig"><span>Want more than one question?</span>${btn('pollFantasy','Fantasy poll','trophy')}${btn('pollQuiz','Prediction quiz','list-checks')}</div></form>`;
 }
 function head(){
  if(poll)return `<div class="pollback">${btn('pollBack','All polls','arrow-left','','sub')}</div>`;
  return `<section class="zoohead"><h1>Opinion Polls</h1><p>Vote in one tap, or put your own question to the crowd.</p></section>${maker()}
  <nav class="pills" aria-label="Polls to show">${Object.entries(SHOWS).filter(([k])=>k!=='mine'||kit.viewer()).map(([k,t])=>btn('pollShow',t,'',k,k===show?'on':'').replace('<button ',`<button aria-pressed="${k===show}" `)).join('')}</nav>
  <div class="pollfilter"><nav class="pills small" aria-label="Sport">${['',...SPORTS].map(s=>btn('pollSport',s||'All sports','',s,s===sport?'on':'').replace('<button ',`<button aria-pressed="${s===sport}" `)).join('')}</nav>
  <form id="pollFind" role="search"><input name="q" type="search" maxlength="80" value="${safe(find)}" placeholder="Find a poll" aria-label="Find a poll"></form></div>`;
 }
 async function publish(form){
  const f=new FormData(form),title=String(f.get('content')||'').trim(),choices=f.getAll('option').map(v=>String(v).trim()).filter(Boolean);
  const out=form.querySelector('.error');
  out.textContent='';
  if(title.length<5){out.textContent='Use at least 5 characters for your question.';return}
  if(new Set(choices.map(c=>c.toLowerCase())).size<Math.max(2,choices.length)){out.textContent='Add at least two choices, each one different.';return}
  // The shared submit listener already locks the form and disables the submitter.
  try{
   const made=await apiCall('/polls','POST',{title,options:choices.map(text=>({text})),sport:'Other',poll_type:'opinion',expiresIn:Number(f.get('expires'))||86400,root_zoo:true});
   const id=Number(made?.poll?.id||made?.id);
   if(!Number.isSafeInteger(id)||id<1)throw new Error('Missing poll ID');
   notify('Your poll is live.');show='open';sport='';find='';
   kit.go('polls',{poll:id});
  }catch(e){
   const reason=e?.data?.errors?.[0]?.msg;
   out.textContent=e?.status===401?'Please sign in again to post your poll.':
    !e?.status||e.status>=500?'Could not confirm publication. Check open polls before retrying.':
    reason||e.message||'Your poll was not posted. Please try again.';
  }
 }

 /* ---------- the list ---------- */
 function options(p){
  if(p.poll_type==='prediction_multi')return `<div class="poll" data-live="${Number(p.id)}"></div>`;
  return `<div class="poll">${window.TMRPoll.optionsHTML({...p,options:p.options||[],user_vote:p.user_vote||(p.user_vote_option_id?{option_id:p.user_vote_option_id}:null)})}</div>`;
 }
 function card(p,open=false){
  const id=Number(p.id),game=isGame(p),over=ended(p),note=words(p),fantasy=/fantasy poll/i.test(p.title);
  const official=p.author_is_official_bot===true;
  return `<article class="card sitecard pollrow" id="site-poll-${id}"><div class="head"><a class="by" href="${profile(p.username)}">${avatar(p.username)}<div><b>${safe(p.username)}${speaker({is_official_bot:official,author_is_official_bot:official})}</b><small>${p.created_at?clock(p.created_at,true):''}</small></div></a><span class="kind">${icon('chart-column')}${fantasy?'Fantasy Poll':game?'Quiz':'Poll'}</span></div>
  <h2 class="ask">${open?safe(p.title):`<a href="${link(id)}" data-a="pollOpen" data-v="${id}">${safe(p.title)}</a>`}</h2>${note&&note!==p.title?`<p class="pollnote">${safe(note)}</p>`:''}
  <p class="closes">${[game?count(Number(p.question_count),'question'):'',over?'Voting closed':p.voting_deadline?labelled('Closes',clock(p.voting_deadline,true)):'',p.sport&&!/^(other|general|sports?)$/i.test(p.sport)?safe(p.sport):''].filter(Boolean).join(' · ')}</p>
  ${game?`<div class="pollplay"><a class="gold play" href="${link(id)}" data-a="pollOpen" data-v="${id}">${icon(over?'chart-column':'list-checks')}${over?'See results':p.user_voted?'See or change my picks':'Make your picks'}</a><span>${Number(p.vote_count)?count(Number(p.vote_count),'player'):''}</span></div>`:options(p)}
  <div class="actions">${btn('pollComments',replies(p.comment_count||0),'message-circle',id)}${btn('sharePoll','Share','send',id)}</div><div class="talk" id="site-talk-${id}" hidden></div></article>`;
 }
 async function fillMulti(live){
  for(const host of stream.querySelectorAll('[data-live]')){
   const id=host.dataset.live;host.removeAttribute('data-live');
   try{const d=await apiCall('/polls/'+id);if(live()&&host.isConnected)host.innerHTML=multi(d)}catch{ /* the title still opens the poll */ }
  }
 }
 // Pick as many as the poll allows, then send them together.
 function multi(d){
  const p=d.poll,mine=new Set((d.user_vote?.selected_option_ids||[d.user_vote?.option_id]).filter(Boolean).map(Number)),shut=ended(p),seen=shut||mine.size,max=Number(p.max_select)||d.options.length;
  return `<form class="multivote" data-id="${Number(p.id)}" data-max="${max}"><small>Pick up to ${max}</small>${d.options.map(o=>`<label class="${mine.has(Number(o.id))?'on':''}"><input type="checkbox" name="option" value="${Number(o.id)}"${mine.has(Number(o.id))?' checked':''}${shut?' disabled':''}><span>${safe(o.option_text)}</span>${seen?`<b>${Math.round(Number(o.vote_percentage)||0)}%</b>`:''}</label>`).join('')}${shut?'':`<button class="gold">${mine.size?'Update my vote':'Vote'}</button>`}<p class="error" role="alert"></p></form>`;
 }
 async function list(live,add){
  const wanted=new URLSearchParams({page:String(page),limit:String(show==='mine'?50:PAGE),status:show==='open'?'active':show==='closed'?'closed':'all'});
  if(sport)wanted.set('leagueKey',sport);
  if(find)wanted.set('q',find);
  const d=await apiCall('/polls?'+wanted);
  if(!live())return;
  // The open list never carries a poll whose voting time has passed.
  const fresh=(d.polls||[]).filter(p=>show==='mine'?p.user_voted:show!=='open'||!ended(p));
  rows=add?rows.concat(fresh):fresh;
  more=Boolean(d.pagination&&page<Number(d.pagination.pages));
  const blank={open:['No open polls here yet','Be the first to ask the crowd something.'],closed:['No finished polls here yet','Polls land here once voting closes.'],mine:['No votes on this page yet','Polls you vote in show up here.']}[show];
  stream.innerHTML=(rows.length?rows.map(p=>card(p)).join(''):more?'':`<div class="card blank"><h2>${blank[0]}</h2><p>${blank[1]}</p></div>`)+(more?btn('pollMore','Load more','','','sub wide'):'');
  icons();window.TMRInlineComments?.scan?.();
  await fillMulti(live);
 }

 /* ---------- one poll ---------- */
 async function one(live){
  if(poll==='today'){
   const day=await apiCall('/polls/featured').catch(()=>null);
   if(!live())return;
   const found=Number(day?.featured?.id)||0;
   if(!found){kit.go('polls',{});return}
   poll=found;history.replaceState(history.state,'','/root-zoo/'+query());
  }
  const id=poll;
  let d;
  try{d=await apiCall('/polls/'+id)}
  catch(e){if(e?.status===404||e?.status===403){if(live()){stream.innerHTML=`<div class="card blank"><h2>This poll is no longer here</h2><p>There are plenty more to vote in.</p>${btn('pollBack','See open polls','','','gold')}</div>`;icons()}return}throw e}
  if(!live())return;
  let game=null;
  // A question inside a larger quiz opens the whole quiz.
  if(d.poll.parent_poll_id||Number(d.poll.question_count)>1||!(d.options||[]).length)try{game=await apiCall('/polls/'+(d.poll.parent_poll_id||id)+'/game')}catch{ /* a plain poll */ }
  if(!live())return;
  if(game?.questions?.length){await drawGame(game,live);return}
  const p={...d.poll,options:d.options,user_vote:d.user_vote,total_votes:d.total_votes};
  stream.innerHTML=p.poll_type==='prediction_multi'?card({...p,question_count:1},true):card(p,true);
  icons();
  const host=stream.querySelector('[data-live]');
  if(host){host.removeAttribute('data-live');host.innerHTML=multi(d)}
  // Replies are extra: a slow comment list must never take the poll down with it.
  if(live())await kit.pollTalk(Number(p.id)).catch(()=>{});
 }

 /* ---------- quizzes: several questions on one card ---------- */
 const shutQ=q=>q.graded||String(q.status)==='resolved'||Boolean(q.voting_deadline&&new Date(q.voting_deadline).getTime()<=Date.now());
 async function drawGame(g,live){
  board=g;
  if(g.fantasy||(g.parent&&g.parent.fantasy)){
   await fantasyKit();
   if(!live())return;
   stream.innerHTML='<div class="card zoofantasy" id="pollDetail"></div>';
   window.TMRFantasy.render(g);icons();return;
  }
  const p=g.parent,over=['resolved','canceled','cancelled'].includes(String(p.status)),me=Boolean(kit.viewer()),openQs=over?[]:g.questions.filter(q=>!shutQ(q)),had=g.questions.some(q=>q.user_answer);
  const mine=owns(p)&&!over,leaders=(g.leaderboard||[]).slice(0,10);
  stream.innerHTML=`<article class="card sitecard quiz" id="site-poll-${Number(p.id)}"><div class="head"><a class="by" href="${profile(p.username)}">${avatar(p.username)}<div><b>${safe(p.username)}</b><small>${count(g.questions.length,'question')}</small></div></a><span class="kind">${icon('list-checks')}${over?'Final':openQs.length?'Open':'Locked'}</span></div>
  <h2 class="ask">${safe(p.title)}</h2>${words(p)?`<p class="pollnote">${safe(words(p))}</p>`:''}
  <form id="quizForm" data-id="${Number(p.id)}"${scoring?' data-score="1"':''}>${scoring?'<p class="closes">Choose the correct answer to every question. This sets the final scores.</p>':''}${g.questions.map((q,i)=>question(q,i,scoring?false:!me||over||shutQ(q))).join('')}
  <p class="error" role="alert"></p>${scoring?`<div class="quizend"><button class="gold">Score this quiz</button>${btn('quizScore','Back','','','sub')}</div>`:!openQs.length?'':me?`<div class="quizend"><button class="gold">${had?'Update my picks':'Lock in my picks'}</button></div>`:`<div class="quizend"><a class="gold play" href="${loginUrl()}">Log in to play</a></div>`}</form>
  ${mine&&!scoring?`<div class="quizown">${btn('quizScore','Enter the results','flag','on','sub')}${btn('quizCancel','Cancel this quiz','','','sub')}</div>`:''}
  ${leaders.length?`<div class="quizboard"><h3>${over?'Final standings':'Players'}</h3><ol class="leaders">${leaders.map((l,i)=>{const pts=over?l.final_points:l.live_points;return `<li><span class="rank">${Number(l.rank)||i+1}</span><a class="by" href="${profile(l.username)}">${avatar(l.username)}<div><b>${safe(l.username)}</b><small>${count(Number(l.questions_answered)||0,'pick')} in</small></div></a>${pts==null?'':`<strong>${Number(pts)} pts</strong>`}</li>`}).join('')}</ol></div>`:''}
  <div class="actions">${btn('pollComments','Replies','message-circle',p.id)}${btn('sharePoll','Share','send',p.id)}</div><div class="talk" id="site-talk-${Number(p.id)}" hidden></div></article>`;
  icons();
  // Replies are extra: a slow comment list must never take the poll down with it.
  if(live())await kit.pollTalk(Number(p.id)).catch(()=>{});
 }
 function question(q,i,shut){
  const a=q.user_answer,id=Number(q.id);
  if(q.scoring_mode==='closest')return `<fieldset class="quizq"><legend>${i+1}. ${safe(q.title)}</legend>${shut?`<p>${a?.numeric_value!=null?'Your number: <b>'+Number(a.numeric_value)+'</b>':'Closest number wins.'}${q.graded&&q.numeric_target!=null?' · Result: <b>'+Number(q.numeric_target)+'</b>':''}</p>`:`<input type="number" inputmode="decimal" step="any" name="n_${id}" aria-label="${safe(q.title)}" placeholder="Your number" value="${!scoring&&a?.numeric_value!=null?Number(a.numeric_value):''}">`}</fieldset>`;
  const seen=shut&&(shutQ(q)||a);
  return `<fieldset class="quizq"><legend>${i+1}. ${safe(q.title)}</legend>${(q.options||[]).map(o=>{
   const mine=!scoring&&Number(a?.option_id)===Number(o.id),won=q.graded&&truthy(o.is_correct);
   return `<label class="${mine?'on':''}${won?' won':''}"><input type="radio" name="q_${id}" value="${Number(o.id)}"${mine?' checked':''}${shut?' disabled':''}><span>${safe(o.option_text)}</span>${won?'<em>Correct</em>':q.graded&&mine?'<em class="no">Your pick</em>':''}${seen?`<b>${Math.round(Number(o.vote_percentage)||0)}%</b>`:''}</label>`}).join('')}</fieldset>`;
 }
 async function answer(form){
  const f=new FormData(form),out=form.querySelector('.error'),score=form.dataset.score==='1',id=Number(form.dataset.id);
  const answers=board.questions.flatMap(q=>{
   const num=f.get('n_'+q.id),one=f.get('q_'+q.id);
   if(q.scoring_mode==='closest')return num==null||num===''?[]:[score?{question_id:q.id,numeric_answer:Number(num)}:{question_id:q.id,numeric_value:Number(num)}];
   return one?[score?{question_id:q.id,winning_option_id:Number(one)}:{question_id:q.id,option_id:Number(one)}]:[];
  });
  out.textContent='';
  if(!answers.length||score&&answers.length<board.questions.length){out.textContent=score?'Set the answer to every question first.':'Answer at least one question first.';return}
  try{
   const d=await apiCall('/polls/'+id+(score?'/game/resolve':'/game/vote'),score?'PUT':'POST',{answers});
   if(!d?.success){out.textContent='Could not confirm the update. Refresh the quiz to check it.';return}
   if(!score&&d.saved===0){out.textContent='No picks were saved. Refresh the quiz to check which questions are open.';return}
   const late=Array.isArray(d.locked)?d.locked.length:Number(d.locked)||0;
   scoring=false;
   notify(score?'Scored. The standings are final.':late?'Saved. '+count(late,'question')+' had already locked.':'Your picks are in.');
   if(poll===id&&kit.on('polls')&&d.game)await drawGame(d.game,()=>kit.on('polls')&&poll===id);
  }catch(e){out.textContent=e?.message||'Not saved. Please try again.'}
 }

 /* ---------- write a quiz ---------- */
 const quizOption=n=>`<input name="choice" placeholder="Choice ${n}" aria-label="Choice ${n}" maxlength="140" autocomplete="off">`;
 const quizBlock=n=>`<fieldset class="quizwrite"><legend>Question ${n}</legend><input name="ask" placeholder="Your question" aria-label="Question ${n}" maxlength="300" autocomplete="off"><div>${quizOption(1)}${quizOption(2)}</div>${btn('quizChoice','Add a choice','plus')}</fieldset>`;
 function quizForm(){
  dialog('Make a prediction quiz',`<form id="quizMake" class="fields"><p>Three to ten questions on one card. You enter the results when the games end, and the standings score themselves.</p><input name="title" required minlength="5" maxlength="120" placeholder="Name your quiz" aria-label="Quiz name"><div class="two"><label>League<select name="sport">${SPORTS.map(s=>`<option>${s}</option>`).join('')}</select></label><label>Picks close<input type="datetime-local" name="closes" required></label></div><div id="quizQs">${[1,2,3].map(quizBlock).join('')}</div>${btn('quizMore','Add a question','plus')}<button class="gold">Publish quiz</button></form>`);
 }
 async function publishQuiz(form){
  const out=popup.querySelector('.error'),f=new FormData(form),closes=new Date(f.get('closes'));
  const qs=[...form.querySelectorAll('.quizwrite')].map(b=>({title:b.querySelector('[name=ask]').value.trim(),scoring_mode:'binary',base_points:10,options:[...b.querySelectorAll('[name=choice]')].map(i=>i.value.trim()).filter(Boolean).map(text=>({text}))})).filter(q=>q.title||q.options.length);
  out.textContent='';
  const bad=qs.findIndex(q=>q.title.length<5||new Set(q.options.map(o=>o.text.toLowerCase())).size<2);
  if(!(closes>new Date())){out.textContent='Choose a closing time that has not passed.';return}
  if(bad>=0){out.textContent=`Question ${bad+1} needs at least 5 characters and two different choices.`;return}
  if(qs.length<MIN_Q){out.textContent=`Add at least ${MIN_Q} questions.`;return}
  try{
   const league=f.get('sport'),title=String(f.get('title')).trim();
   let category=0;try{category=(await apiCall('/polls/categories')).categories?.find(c=>[c.name,c.slug].some(v=>String(v||'').toUpperCase()===league))?.id||0}catch{ /* the league still files it */ }
   const made=await apiCall('/polls','POST',{title,question:title,sport:league,league,scoring_mode:'binary',options:[],sub_questions:qs,voting_deadline:closes.toISOString(),...(category?{category_id:category}:{})});
   const id=Number(made?.poll?.id||made?.id);
   if(!Number.isSafeInteger(id)||id<1){out.textContent='Could not confirm publication. Check open polls before retrying.';return}
   popup.close();notify('Your quiz is live. Make your own picks.');
   kit.go('polls',{poll:id});
  }catch(e){out.textContent=e?.data?.errors?.[0]?.msg||e?.message||'Your quiz was not published. Please try again.'}
 }

 /* ---------- fantasy polls ---------- */
 // The fantasy builder and card are the ones members already know. They ask their page for a few helpers.
 let kitted=null;
 function fantasyKit(){
  if(kitted)return kitted;
  Object.assign(window,{escHtml:safe,truthy,isLoggedIn:()=>Boolean(kit.viewer()),currentUsername:()=>kit.viewer()?.username||null,showToast:text=>notify(text),
   closeCreatePollModal:()=>popup.close(),loadSection:()=>{},openPoll:id=>kit.go('polls',{poll:id}),closePollDetail:()=>kit.go('polls',{}),
   TMRFantasyGame:next=>{if(next){if(Number(next.parent?.id)!==poll||!kit.on('polls'))return false;board=next}return board},
   collectGameAnswers:()=>board.questions.flatMap(q=>{
    if(q.scoring_mode==='closest'){const n=stream.querySelector(`.tmr-q-numinput[data-qid="${q.id}"]`);return n&&n.value!==''&&!isNaN(Number(n.value))?[{question_id:q.id,numeric_value:Number(n.value)}]:[]}
    const o=stream.querySelector(`input[name="q_${q.id}"]:checked`);return o?[{question_id:q.id,option_id:Number(o.value)}]:[]}),
   discussionShellHtml:id=>`<div class="talk" id="site-talk-${Number(id)}" hidden></div>`,mountDiscussion:id=>{kit.pollTalk(Number(id)).catch(()=>{})}});
  kitted=Promise.all([new Promise((ok,no)=>{const s=document.createElement('script');s.src=kit.fantasyJs;s.onload=ok;s.onerror=()=>no(new Error('Fantasy polls did not load. Please try again.'));document.head.append(s)}),
   new Promise(ok=>{const l=document.createElement('link');l.rel='stylesheet';l.href=kit.fantasyCss;l.onload=l.onerror=ok;document.head.append(l)})]);
  kitted.catch(()=>{kitted=null});
  return kitted;
 }
 async function fantasyForm(){
  await fantasyKit();
  dialog('Create a Fantasy Poll','<div id="createPollModal" class="zoofantasy"><span id="createPollHeading" hidden></span><i id="createTypeStep" hidden></i><i id="createFormStep" hidden></i><i id="createPreviewStep" hidden></i><div id="createFantasyStep"></div></div>','wide');
  window.TMRFantasy.open(['NBA'].includes(sport)?'nba':'nfl');
 }

 /* ---------- standings ---------- */
 async function leaders(host,live){
  const d=await apiCall('/polls/leaderboard?period=all&league=all&limit=50&avatars=path');
  if(!live())return;
  const people=d.leaderboard||[];
  host.innerHTML=people.length?`<section class="card"><h2>Poll and quiz leaders</h2><ol class="leaders">${people.map((p,i)=>`<li><span class="rank">${Number(p.rank)||i+1}</span><a class="by" href="${profile(p.username)}">${avatar(p.username)}<div><b>${safe(p.display_name||p.username)}</b><small>${Number(p.correct_predictions)||0} of ${Number(p.scored_predictions)||0} right</small></div></a><strong>${Number(p.total_points||0).toLocaleString('en-US')} pts</strong></li>`).join('')}</ol></section>`:'<div class="card blank"><h2>No scores yet</h2><p>Quiz results land here once they are graded.</p></div>';
  icons();
 }

 async function draw(live){page=1;if(poll)await one(live);else await list(live,false)}
 async function click(a,v,el){
  const mine=()=>kit.on('polls');
  if(a==='pollOpen'){kit.go('polls',{poll:Number(v)});return true}
  if(a==='pollBack'){kit.go('polls',{});return true}
  if(a==='pollShow'){kit.go('polls',{show:v,sport});return true}
  if(a==='pollSport'){kit.go('polls',{show,sport:v});return true}
  if(a==='pollMore'){el.disabled=true;page++;try{await list(mine,true)}catch(e){page--;el.disabled=false;throw e}return true}
  if(a==='pollAdd'){const box=$('.pollopts'),n=box.children.length;if(n<6){box.insertAdjacentHTML('beforeend',field(n+1));box.lastElementChild.focus()}if(n>=5)el.hidden=true;return true}
  if(a==='pollFill'){const form=$('#pollMake'),[away,home,league]=JSON.parse(v),boxes=form.querySelectorAll('[name=option]');form.elements.content.value=`${kit.shortTeam(away,league)} at ${kit.shortTeam(home,league)}: who are you with?`;boxes[0].value=away;boxes[1].value=home;form.querySelector('.gold').focus();return true}
  if(a==='pollFantasy'){await fantasyForm();return true}
  if(a==='pollQuiz'){quizForm();return true}
  if(a==='quizChoice'){const box=el.previousElementSibling,n=box.children.length;if(n<6)box.insertAdjacentHTML('beforeend',quizOption(n+1));if(n>=5)el.hidden=true;return true}
  if(a==='quizMore'){const box=$('#quizQs'),n=box.children.length;if(n<MAX_Q){box.insertAdjacentHTML('beforeend',quizBlock(n+1));icons()}if(n>=MAX_Q-1)el.hidden=true;return true}
  if(a==='quizScore'){scoring=v==='on';await drawGame(board,mine);return true}
  if(a==='quizCancel'){
   if(el.dataset.sure!=='1'){el.dataset.sure='1';el.textContent='Tap again to cancel it for everyone';return true}
   el.disabled=true;await apiCall('/polls/'+poll+'/cancel','PUT',{});notify('Quiz canceled.');kit.go('polls',{});return true;
  }
  return false;
 }
 async function submit(form){
  if(form.id==='pollMake'){await publish(form);return true}
  if(form.id==='pollFind'){kit.go('polls',{show,sport,q:form.elements.q.value.trim()});return true}
  if(form.id==='quizForm'){await answer(form);return true}
  if(form.id==='quizMake'){await publishQuiz(form);return true}
  if(form.classList.contains('multivote')){
   const picked=[...form.querySelectorAll(':checked')].map(i=>Number(i.value)),out=form.querySelector('.error');
   if(!kit.viewer()){kit.ask('vote');return true}
   if(!picked.length||picked.length>Number(form.dataset.max)){out.textContent=`Pick between 1 and ${form.dataset.max}.`;return true}
   await apiCall('/polls/'+form.dataset.id+'/vote','POST',{option_ids:picked});
   const d=await apiCall('/polls/'+form.dataset.id);if(form.isConnected)form.outerHTML=multi(d);notify('Vote counted.');return true;
  }
  return false;
 }
 return {read,query,link,head,draw,click,submit,leaders,fantasyForm,gamesIn,open:['pollOpen','pollBack','pollShow','pollSport','pollMore','pollComments']};
};
})();
