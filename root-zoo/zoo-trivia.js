// ZOO_TRIVIA_20261228: Sports Trivia lives in Contests. The server keeps the clock, the order and the score.
// This file only shows them, and keeps the one rule a player has to know: a live question is answered here, in one sitting.
(() => {
'use strict';
const LEFT={tab_hidden:'You switched away while the question was live.',window_blur:'You left the page while the question was live.',navigate_away:'You left the question while it was live.',page_hide:'The page was closed while the question was live.',manual_exit:'You left the quiz while the question was live.'};
const REPORTS={wrong_answer:'The answer is wrong',inappropriate:'It is inappropriate',too_easy:'It is too easy',too_hard:'It is too hard',spam:'It is spam',other:'Something else'};
const LENGTHS=[5,10,20],LEVELS={mixed:'Mixed',easy:'Easy',medium:'Medium',hard:'Hard'},WORTH={easy:100,medium:125,hard:150};
const BOARDS={career:'All time',weekly:'This week',monthly:'This month',accuracy:'Accuracy',streak:'Best run'};
window.ZooTrivia=kit=>{
 const {$,safe,icon,icons,btn,count,apiCall,since,profile,avatar,notify,dialog,stream,popup,loginUrl}=kit;
 let tab='play',slug='',whose='',cats=null,length=10,level='mixed',window_='career';
 // The quiz being played: session, live question, chosen answer, and what has happened so far.
 let quiz=null,ticker=0,touched=0;
 const query=()=>'?board=trivia'+(tab==='history'?'&tab=history'+(whose?'&user='+encodeURIComponent(whose):''):slug?'&play='+slug:'');
 const link=s=>'/root-zoo/?board=trivia'+(s?'&play='+encodeURIComponent(s):'');
 function read(q){
  leave('navigate_away');
  // Another member's trivia record is public, so it opens for everyone. Your own needs you to be signed in.
  const who=(q.get('user')||'').trim(),me=String(kit.viewer()?.username||'');
  whose=/^[\w.-]{1,40}$/.test(who)&&who.toLowerCase()!==me.toLowerCase()?who:'';
  tab=q.get('tab')==='history'&&(whose||me)?'history':'play';
  slug=/^[a-z0-9-]{1,60}$/.test(q.get('play')||'')?q.get('play'):'';
 }
 const head=()=>quiz?'':`<section class="zoohead"><h1>Sports Trivia</h1><p>Faster right answers score more. Pick a sport and go.</p></section>${kit.viewer()?`<nav class="pills" aria-label="Trivia">${[['play','Play'],['history','My History']].map(([k,t])=>btn('triviaTab',t,'',k,k===tab&&!whose?'on':'').replace('<button ',`<button aria-pressed="${k===tab&&!whose}" `)).join('')}${btn('triviaWrite','Write a question','pen-line')}</nav>`:''}`;

 /* ---------- choosing ---------- */
 async function draw(live){
  if(quiz)return;
  if(tab==='history'){await history(live,1);return}
  if(!cats)cats=((await apiCall('/trivia/v2/categories')).categories||[]).filter(c=>Number(c.question_count)>0);
  if(!live())return;
  const chosen=cats.find(c=>c.slug===slug);
  const set=(a,list,on)=>Object.entries(list).map(([v,t])=>btn(a,t,'',v,String(v)===String(on)?'on':'').replace('<button ',`<button aria-pressed="${String(v)===String(on)}" `)).join('');
  stream.innerHTML=`<div class="card triviaset"><div><b>Questions</b><nav class="pills small" aria-label="Number of questions">${set('triviaLength',Object.fromEntries(LENGTHS.map(n=>[n,n])),length)}</nav></div><div><b>Difficulty</b><nav class="pills small" aria-label="Difficulty">${set('triviaLevel',LEVELS,level)}</nav></div></div>
  ${chosen?`<div class="card triviapick"><div><h2>${safe(chosen.name)} Trivia</h2><p>${count(Number(chosen.question_count),'question')} in the bank. The clock starts as soon as you press play.</p></div><div class="joinrow">${kit.viewer()?btn('triviaPlay','Play '+chosen.name,'play',chosen.slug,'gold'):`<a class="gold play" href="${loginUrl()}">Log in to play</a>`}${btn('triviaTab','All sports','','play','sub')}</div></div>`:''}
  <div class="triviagrid">${cats.map(c=>`<article class="card triviacat${c.slug===slug?' on':''}"><h3>${safe(c.name)}</h3><p>${count(Number(c.question_count),'question')}${Number(c.players_count)?' · '+count(Number(c.players_count),'player'):''}</p>${c.mine&&Number(c.mine.attempts)?`<p class="mine">You: ${Number(c.mine.correct)||0} of ${Number(c.mine.attempts)} right</p>`:''}${btn('triviaPlay','Play','play',c.slug,'gold')}</article>`).join('')}</div>
  <p class="triviarule">${icon('timer')}Stay on the page while a question is live. Leaving it ends that question at 0 points.</p>`;
  icons();
 }

 /* ---------- playing ---------- */
 const liveQ=()=>Boolean(quiz&&quiz.attempt&&!quiz.locked);
 const left=()=>Math.max(0,quiz.deadline-(Date.now()+quiz.offset));
 async function start(name){
  if(!kit.viewer()){kit.ask('trivia');return}
  if(quiz)return;
  quiz={slug:name,starting:true,seen:0,right:0,points:0,run:0,best:0};
  try{
   const s=await apiCall('/trivia/v2/sessions','POST',{category_slug:name,question_count:length,...(level==='mixed'?{}:{difficulty:level})});
   if(!kit.on('trivia')){quiz=null;return}
   Object.assign(quiz,{id:s.session_id,total:Number(s.question_count)||length,starting:false});
   document.body.classList.add('playing');kit.redraw();
   await next();
  }catch(e){stop();kit.redraw();notify(e?.status===409?(e.message||'No new questions there right now. Try another sport.'):e?.message||'The quiz did not start. Please try again.');await draw(()=>kit.on('trivia')&&!quiz)}
 }
 function stop(){clearInterval(ticker);ticker=0;quiz=null;document.body.classList.remove('playing')}
 async function next(){
  const mine=quiz;
  if(!mine||mine.loading)return;
  mine.loading=true;
  try{
   const d=await apiCall('/trivia/v2/sessions/'+mine.id+'/next');
   if(quiz!==mine)return;
   if(d.session_complete){finish(d.results||{});return}
   Object.assign(mine,{attempt:d.attempt_id,deadline:new Date(d.deadline_at).getTime(),offset:new Date(d.server_time).getTime()-Date.now(),choice:null,locked:false,q:d.question,answers:d.answers||[],number:Number(d.question_number)||mine.seen+1,limit:Number(d.question.time_limit_seconds)||30});
   show(d.expired_notice);
  }catch(e){
   if(quiz!==mine)return;
   stream.innerHTML=`<div class="card blank"><h2>The next question did not load</h2><p>${safe(e?.message||'Check your connection and try again.')}</p>${btn('triviaNext','Try again','','','gold')}${btn('triviaExit','Leave quiz','','','sub')}</div>`;
  }finally{mine.loading=false}
 }
 function show(late){
  const q=quiz.q;
  stream.innerHTML=`<section class="card triviaq" aria-label="Trivia question"><div class="triviatop"><b>Question ${quiz.number} of ${quiz.total}</b><span id="triviaScore">${quiz.points.toLocaleString('en-US')} pts</span>${btn('triviaExit','Leave','x','','sub')}</div>
  <div class="triviaclock"><i id="triviaBar"></i></div><p class="triviatime" id="triviaTime" role="timer"></p>
  ${late?'<p class="closes">Your earlier question ran out of time and scored 0.</p>':''}
  <h2 tabindex="-1">${safe(q.question_text)}</h2><p class="closes">${safe(q.category_name||'')}${q.difficulty?' · '+safe(LEVELS[q.difficulty]||q.difficulty):''}</p>
  <div class="triviaanswers" role="group" aria-label="Answers">${quiz.answers.map((a,i)=>`<button type="button" data-a="triviaChoose" data-v="${Number(a.id)}" aria-pressed="false"><b>${'ABCDEFGHI'[i]||i+1}</b><span>${safe(a.answer_text)}</span></button>`).join('')}</div>
  <div class="triviaend">${btn('triviaLock','Lock it in','','','gold')}</div><div id="triviaResult" role="status"></div></section>`;
  $('[data-a=triviaLock]').disabled=true;icons();
  stream.querySelector('h2').focus({preventScroll:true});stream.firstElementChild.scrollIntoView({block:'nearest'});
  clearInterval(ticker);ticker=setInterval(tick,200);tick();
 }
 function tick(){
  if(!liveQ())return;
  const ms=left(),bar=$('#triviaBar'),time=$('#triviaTime');
  if(bar)bar.style.width=Math.min(100,ms/(quiz.limit*10))+'%';
  if(time){time.textContent=Math.ceil(ms/1000)+' s';time.classList.toggle('low',ms<=5000)}
  if(ms<=0)lock(true).catch(()=>{});
 }
 function choose(id){
  if(!liveQ())return;
  quiz.choice=Number(id);
  for(const b of stream.querySelectorAll('[data-a=triviaChoose]')){const on=Number(b.dataset.v)===quiz.choice;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}
  $('[data-a=triviaLock]').disabled=false;
 }
 // A locked question is over here at once, whatever the network does next.
 function freeze(){quiz.locked=true;clearInterval(ticker);for(const b of stream.querySelectorAll('.triviaanswers button,[data-a=triviaLock]'))b.disabled=true}
 async function lock(timeUp=false){
  if(!liveQ()||!timeUp&&!quiz.choice)return;
  const mine=quiz;freeze();
  let r;
  try{r=await apiCall('/trivia/v2/attempts/'+mine.attempt+'/answer','POST',{answer_id:mine.choice})}
  catch(e){r=e?.data?.result||(timeUp?{expired:true}:null)}
  if(quiz!==mine)return;
  if(!r){
   // The answer never arrived. The question stays live on the server, so let the player send it again.
   mine.locked=false;ticker=setInterval(tick,200);
   for(const b of stream.querySelectorAll('.triviaanswers button,[data-a=triviaLock]'))b.disabled=false;
   notify('That did not send. Lock it in again.');return;
  }
  settle(r);
 }
 function settle(r,why=''){
  const right=r.is_correct===true,points=Number(r.points_earned)||0;
  quiz.attempt=null;quiz.seen++;quiz.points+=points;quiz.run=right?quiz.run+1:0;quiz.best=Math.max(quiz.best,quiz.run);if(right)quiz.right++;
  const text=quiz.answers.find(a=>a.answer_text===r.correct_answer);
  for(const b of stream.querySelectorAll('[data-a=triviaChoose]')){if(text&&Number(b.dataset.v)===Number(text.id))b.classList.add('right');else if(Number(b.dataset.v)===quiz.choice)b.classList.add('wrong')}
  $('#triviaScore').textContent=quiz.points.toLocaleString('en-US')+' pts';$('#triviaTime').textContent='';
  const last=quiz.number>=quiz.total;
  $('#triviaResult').innerHTML=`<div class="triviaresult ${right?'good':'bad'}"><b>${right?'Correct. +'+points+' pts':why?'Question over. 0 points':r.expired?'Time ran out. 0 points':'Not this time. 0 points'}</b>${why?`<p>${safe(why)}</p>`:''}${!right&&r.correct_answer?`<p>Correct answer: <strong>${safe(r.correct_answer)}</strong></p>`:''}${r.explanation?`<p>${safe(r.explanation)}</p>`:''}<div>${btn('triviaNext',last?'See my score':'Next question','','','gold')}${btn('triviaReport','Report question','flag',quiz.q.id,'textlink')}</div></div>`;
  $('.triviaend').hidden=true;icons();$('[data-a=triviaNext]').focus({preventScroll:true});$('#triviaResult').scrollIntoView({block:'nearest'});
 }
 // Leaving a live question gives it up. The request has to outlive the page.
 function giveUp(reason){
  const base=window.api?.baseUrl||'',token=window.api?.token||localStorage.getItem('trustmyrecord_token')||localStorage.getItem('accessToken');
  return fetch(base+'/trivia/v2/attempts/'+quiz.attempt+'/forfeit',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({reason})});
 }
 function leave(reason){if(liveQ()){giveUp(reason).catch(()=>{});quiz.locked=true}if(quiz)stop()}
 async function forfeit(reason){
  if(!liveQ())return;
  const mine=quiz;freeze();
  let r={};try{const res=await giveUp(reason);const d=await res.json();r=d.result||d}catch{ /* the clock ends it on the server */ }
  if(quiz===mine)settle({...r,is_correct:false,points_earned:0},LEFT[reason]);
 }
 function finish(r){
  const total=Number(r.total_questions)||quiz.seen,right=Number(r.correct_answers)||0,name=quiz.slug,best=quiz.best;
  stop();kit.redraw();
  stream.innerHTML=`<section class="card triviadone"><p class="kind">${icon('trophy')}Quiz complete</p><h2>${right} of ${total} right</h2><dl><div><dt>Points</dt><dd>${Number(r.total_points||0).toLocaleString('en-US')}</dd></div><div><dt>Accuracy</dt><dd>${total?Math.round(right/total*100):0}%</dd></div><div><dt>Best run</dt><dd>${best}</dd></div></dl><div class="joinrow">${btn('triviaPlay','Play again','rotate-ccw',name,'gold')}${btn('triviaTab','Pick another sport','','play','sub')}${btn('triviaLeaders','Leaderboard','trophy','','sub')}</div></section>`;
  icons();
 }

 /* ---------- history, standings, writing ---------- */
 async function history(live,page,add=''){
  const me=encodeURIComponent(whose||kit.viewer().username);
  const [d,s]=await Promise.all([apiCall('/trivia/v2/users/'+me+'/history?limit=25&page='+page),page===1&&!whose?apiCall('/trivia/v2/me/stats').catch(()=>null):null]);
  if(!live())return;
  const rows=(d.attempts||[]).map(a=>`<li><div><b>${safe(a.question_text)}</b><small>${[safe(a.category_name||a.category_slug||''),LEVELS[a.difficulty]||'',a.settled_at?since(a.settled_at):''].filter(Boolean).join(' · ')}</small>${a.is_correct?'':`<small>Answer: ${safe(a.correct_answer)}</small>`}</div><span class="verdict ${a.is_correct?'good':'bad'}">${a.forfeited?'Left early':a.expired?'Out of time':a.is_correct?'+'+Number(a.points_earned||0):'Missed'}</span></li>`).join('');
  const st=s?.stats,all=Number(d.pagination?.total)||0;
  const more=page<Number(d.pagination?.pages||1)?btn('triviaOlder','Show older','',page+1,'sub wide'):'';
  if(add){$('#triviaPast').insertAdjacentHTML('beforeend',rows);$('[data-a=triviaOlder]').outerHTML=more||'';return}
  const right=Number(st?.correct_answers??st?.correct??NaN),pts=Number(st?.total_points??st?.points??NaN);
  stream.innerHTML=rows?`<section class="card"><h2>${whose?safe(whose)+' on trivia':'My trivia history'}</h2><p class="closes">${[count(all,'question')+' played',Number.isFinite(right)?right.toLocaleString('en-US')+' right':'',Number.isFinite(pts)?pts.toLocaleString('en-US')+' pts':''].filter(Boolean).join(' · ')}</p><ol class="triviapast" id="triviaPast">${rows}</ol>${more}</section>`:`<div class="card blank"><h2>No trivia played yet</h2><p>${whose?'Answers':'Your answers'} and points land here.</p>${btn('triviaTab','Play now','','play','gold')}</div>`;
  icons();
 }
 async function leaders(host,live){
  const d=await apiCall('/trivia/v2/leaderboards?board='+window_+'&offset=0&limit=50');
  if(!live())return;
  const rows=d.leaderboard||[],val=p=>window_==='accuracy'?Number(p.accuracy||0)+'%':window_==='streak'?count(Number(p.best_streak)||0,'in a row','in a row'):Number(p.points||0).toLocaleString('en-US')+' pts';
  host.innerHTML=`<nav class="pills small" aria-label="Trivia standings">${Object.entries(BOARDS).map(([k,t])=>btn('triviaBoard',t,'',k,k===window_?'on':'').replace('<button ',`<button aria-pressed="${k===window_}" `)).join('')}</nav>`+(rows.length?`<section class="card"><h2>Trivia leaders</h2><ol class="leaders">${rows.map((p,i)=>`<li><span class="rank">${Number(p.rank)||i+1}</span><a class="by" href="${profile(p.username)}">${avatar(p.username)}<div><b>${safe(p.username)}</b><small>${Number(p.correct)||0} of ${Number(p.attempts)||0} right</small></div></a><strong>${val(p)}</strong></li>`).join('')}</ol></section>`:'<div class="card blank"><h2>No scores here yet</h2><p>Play a round and take the top spot.</p></div>');
  icons();
 }
 async function write(){
  if(!cats)cats=(await apiCall('/trivia/v2/categories')).categories||[];
  dialog('Write a trivia question',`<form id="triviaMake" class="fields"><textarea name="ask" required minlength="10" maxlength="500" placeholder="Your question" aria-label="Your question"></textarea><fieldset class="triviawrite"><legend>Four answers. Mark the right one.</legend>${[0,1,2,3].map(i=>`<label><input type="radio" name="right" value="${i}" aria-label="Answer ${i+1} is right"${i?'':' checked'}><input name="answer" required maxlength="200" placeholder="Answer ${i+1}" aria-label="Answer ${i+1}" autocomplete="off"></label>`).join('')}</fieldset><div class="two"><label>Sport<select name="category">${cats.map(c=>`<option value="${Number(c.id)}">${safe(c.name)}</option>`).join('')}</select></label><label>Difficulty<select name="level">${['easy','medium','hard'].map(l=>`<option value="${l}">${LEVELS[l]}</option>`).join('')}</select></label></div><input name="why" maxlength="500" placeholder="Why it is right (optional)" aria-label="Why it is right"><button class="gold">Submit question</button></form>`);
 }

 /* ---------- watching for somebody leaving ---------- */
 const inside=()=>{touched=Date.now()};
 document.addEventListener('pointerdown',inside,true);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')forfeit('tab_hidden')});
 addEventListener('blur',()=>{
  if(!liveQ()||Date.now()-touched<700)return;
  const id=quiz.attempt;
  setTimeout(()=>{if(liveQ()&&quiz.attempt===id&&!document.hasFocus())forfeit('window_blur')},400);
 });
 addEventListener('pagehide',()=>leave('page_hide'));
 document.addEventListener('keydown',e=>{
  if(!quiz||popup.open||e.ctrlKey||e.metaKey||e.altKey||e.target?.matches?.('input,textarea,select'))return;
  inside();
  const at=/^[1-9]$/.test(e.key)?Number(e.key)-1:/^[a-i]$/i.test(e.key)?e.key.toLowerCase().charCodeAt(0)-97:-1;
  if(at>=0&&liveQ()&&quiz.answers[at]){e.preventDefault();choose(quiz.answers[at].id)}
  else if(e.key==='Enter'&&liveQ()&&quiz.choice&&!e.target?.matches?.('[data-a=triviaExit]')){e.preventDefault();lock().catch(()=>{})}
 });

 async function click(a,v,el){
  const mine=()=>kit.on('trivia')&&!quiz;
  if(a==='triviaTab'){kit.go('trivia',v==='history'?{tab:'history'}:{});return true}
  if(a==='triviaLength'){length=Number(v);await draw(mine);return true}
  if(a==='triviaLevel'){level=v;await draw(mine);return true}
  if(a==='triviaPlay'){await start(v);return true}
  if(a==='triviaChoose'){choose(v);return true}
  if(a==='triviaLock'){await lock();return true}
  if(a==='triviaNext'){el.disabled=true;await next();return true}
  if(a==='triviaExit'){leave('manual_exit');slug='';kit.go('trivia',{});return true}
  if(a==='triviaOlder'){el.disabled=true;await history(mine,Number(v),'more');return true}
  if(a==='triviaLeaders'){kit.leaders('trivia');return true}
  if(a==='triviaBoard'){window_=Object.hasOwn(BOARDS,v)?v:'career';await leaders($('#leaderBox'),()=>Boolean($('#leaderBox')));return true}
  if(a==='triviaWrite'){await write();return true}
  if(a==='triviaReport'){dialog('Report this question',`<form id="triviaFlag" class="fields" data-id="${Number(v)}"><label>What is wrong with it?<select name="reason">${Object.entries(REPORTS).map(([k,t])=>`<option value="${k}">${t}</option>`).join('')}</select></label><textarea name="details" maxlength="500" placeholder="Tell us more (optional)" aria-label="More detail"></textarea><button class="gold">Send report</button></form>`);return true}
  return false;
 }
 async function submit(form){
  if(form.id==='triviaFlag'){const f=new FormData(form);await apiCall('/trivia/questions/'+form.dataset.id+'/report','POST',{reason:f.get('reason'),details:String(f.get('details')||'').trim()});popup.close();notify('Thanks. We will take a look.');return true}
  if(form.id==='triviaMake'){
   const f=new FormData(form),out=popup.querySelector('.error'),answers=f.getAll('answer').map((t,i)=>({answer_text:String(t).trim(),is_correct:i===Number(f.get('right'))}));
   if(new Set(answers.map(a=>a.answer_text.toLowerCase())).size<4){out.textContent='Use four different answers.';return true}
   const send=form.querySelector('button.gold');send.disabled=true;
   try{await apiCall('/trivia/questions','POST',{category_id:Number(f.get('category')),question_text:String(f.get('ask')).trim(),difficulty:f.get('level'),points:WORTH[f.get('level')],time_limit_seconds:30,...(String(f.get('why')||'').trim()?{explanation:String(f.get('why')).trim()}:{}),answers});popup.close();notify('Question submitted. Thank you.')}
   catch(e){out.textContent=e?.message||'Your question was not saved. Please try again.';send.disabled=false}
   return true;
  }
  return false;
 }
 return {read,query,link,head,draw,click,submit,leaders,leave,playing:()=>Boolean(quiz),open:['triviaTab','triviaLength','triviaLevel','triviaPlay','triviaBoard','triviaLeaders']};
};
})();
