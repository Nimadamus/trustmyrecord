// ZOO_CHAT_20261228: one Live Chat. Everyone talks in the room at the top, and a topic that deserves its own
// conversation opens from the list under it. Both keep the messages and topics members have already written.
(() => {
'use strict';
const EVERY=4000,FIRST=60,MAX=500,PAGE=25;
const SORTS={latest:'Latest',active:'Most active'};
window.ZooChat=kit=>{
 const {$,safe,icon,icons,btn,count,apiCall,since,profile,avatar,notify,dialog,stream,popup,loginUrl,joinUrl,ask}=kit;
 let thread=0,page=1,sport='',sort='latest';
 let timer=0,busy=false,last=0,active=null,said=[],unsent='',sending=false;
 let sports=null,topics=[],open=null,replyText='';
 const num=v=>/^[1-9]\d{0,9}$/.test(v||'')?Number(v):0;
 const query=()=>'?board=chat'+(thread?'&thread='+thread+(page>1?'&page='+page:''):sport?'&category='+encodeURIComponent(sport):'');
 function read(q){
  stop();const was=thread;
  thread=num(q.get('thread'));page=num(q.get('page'))||1;
  sport=/^[a-z0-9-]{1,60}$/.test(q.get('category')||'')?q.get('category'):'';
  if(thread!==was)replyText='';
  open=null;
 }
 const head=()=>`<section class="zoohead chathead"><h1>Live Chat</h1><p>One room for every game and every sport. Jump in.</p></section>`;
 const joinRow=`<div class="joinrow"><a class="gold" href="JOIN">Join Free</a><a class="sub" href="LOGIN">Log In</a></div>`;
 const joinLinks=()=>joinRow.replace('JOIN',joinUrl()).replace('LOGIN',loginUrl());
 const staff=()=>['admin','moderator'].includes(kit.viewer()?.account_type);
 const mine=id=>kit.viewer()&&Number(kit.viewer().id)===Number(id);
 const linked=text=>safe(text).replace(/https?:\/\/[^\s<]+/g,u=>`<a href="${u}" target="_blank" rel="noopener noreferrer nofollow ugc">${u}</a>`);
 const lines=text=>linked(text).replace(/\n/g,'<br>');
 function clockOf(at){
  const d=new Date(at);if(Number.isNaN(+d))return '';
  const time=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
  return d.toDateString()===new Date().toDateString()?time:d.toLocaleDateString([],{month:'short',day:'numeric'})+' '+time;
 }

 /* ---------- the room ---------- */
 const here=()=>kit.on('chat')&&!thread;
 const log=()=>$('#chatLog');
 const near=el=>el.scrollHeight-el.scrollTop-el.clientHeight<80;
 const row=m=>`<li data-id="${Number(m.id)}">${avatar(m.username)}<div><p class="who"><a href="${profile(m.username)}">${safe(m.username)}</a>${m.author_is_staff===true?'<span class="tag staff">Staff</span>':m.author_is_bot===true?'<span class="tag">Bot</span>':''}<time datetime="${safe(m.created_at)}">${safe(clockOf(m.created_at))}</time></p><p class="said">${linked(m.content)}</p></div>${mine(m.user_id)||staff()?btn('chatDrop','','trash-2',Number(m.id),'drop').replace('<button ','<button aria-label="Delete this message" '):''}</li>`;
 const blank='<li class="none">Nothing here yet. Be the first to say something.</li>';
 const hereNow=()=>Number(active)>0?count(Number(active),'person','people')+' active':'Live';
 const roomHtml=()=>`<section class="card chatroom" aria-label="Live Chat"><header><b>${icon('radio')}Everyone</b><span id="chatActive">${hereNow()}</span></header>
  <div class="chatwrap"><ol id="chatLog" role="log" aria-label="Messages" tabindex="0">${said.map(row).join('')||blank}</ol>${btn('chatLatest','New messages','arrow-down','','freshpill').replace('<button ','<button id="chatNew" hidden ')}</div>
  ${kit.viewer()?`<form id="chatSay"><textarea name="content" rows="1" maxlength="${MAX}" required aria-label="Message" placeholder="Say something about tonight’s games"></textarea><button class="gold" aria-label="Send">${icon('send')}<span>Send</span></button></form>`
   :`<div class="chatjoin"><p>Join free to talk in the room.</p>${joinLinks()}</div>`}
  <details class="chatrules"><summary>Room rules</summary><ul><li>Talk about anything: picks, games, bad beats or life.</li><li>Your username links to your public record.</li><li>No spam, no harassment, no selling picks in chat. Use <a href="/marketplace/">Sell Your Picks</a> for that.</li></ul></details></section>`;
 function add(rows){
  const fresh=(rows||[]).filter(m=>!said.some(x=>Number(x.id)===Number(m.id)));
  for(const m of rows||[])last=Math.max(last,Number(m.id)||0);
  if(!fresh.length)return;
  said=[...said,...fresh].sort((a,b)=>a.id-b.id).slice(-300);
  const el=log();if(!el)return;
  const stick=near(el);el.querySelector('.none')?.remove();
  el.insertAdjacentHTML('beforeend',fresh.map(row).join(''));icons();
  if(stick||fresh.some(m=>mine(m.user_id)))latest();else $('#chatNew').hidden=false;
 }
 function latest(){const el=log();if(!el)return;el.scrollTop=el.scrollHeight;$('#chatNew').hidden=true}
 function people(n){active=n;const el=$('#chatActive');if(el)el.textContent=hereNow()}
 function stop(){clearTimeout(timer);timer=0}
 function wait(){stop();if(here()&&!document.hidden)timer=setTimeout(poll,EVERY)}
 async function poll(){
  if(!here()){stop();return}
  if(busy||document.hidden)return;
  busy=true;
  try{const d=await apiCall('/chat/messages?after='+last+'&limit=100');if(here()){add(d.messages);people(d.active_users)}}
  catch{ /* the next look tries again */ }
  finally{busy=false;wait()}
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else if(here()&&log())poll()});
 async function say(form){
  const box=form.elements.content,text=box.value.trim();
  if(!text||sending)return;
  sending=true;box.value='';unsent='';grow(box);
  try{const d=await apiCall('/chat/messages','POST',{content:text});if(d.message)add([d.message])}
  catch(e){
   // Nothing typed is lost: it goes back in the box unless something new is already there.
   const now=$('#chatSay')?.elements.content;
   if(now&&!now.value){now.value=unsent=text;grow(now)}else if(!now)unsent=text;
   throw Error(e?.status&&e.message?e.message:'Connection problem. Your message was not sent, try again.');
  }finally{sending=false}
 }
 const grow=box=>{box.style.height='auto';box.style.height=Math.min(120,box.scrollHeight)+'px'};
 document.addEventListener('input',e=>{
  if(e.target.closest?.('#chatSay')){unsent=e.target.value;grow(e.target)}
  if(e.target.closest?.('#chatReply'))replyText=e.target.value;
 });
 document.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.shiftKey||e.isComposing||!e.target.closest?.('#chatSay'))return;
  e.preventDefault();e.target.form.requestSubmit();
 });

 /* ---------- topics ---------- */
 const sportName=slug=>sports?.find(c=>c.slug===slug)?.name||'';
 const topicRow=t=>`<li><a href="/root-zoo/?board=chat&amp;thread=${Number(t.id)}">${avatar(t.username)}<div><h3>${safe(t.title)}</h3><p>${[safe(t.category_name||sportName(t.category_slug)||''),'@'+safe(t.username)+(t.author_is_official_bot?' <span class="tag">Bot</span>':''),t.last_post_at||t.created_at?since(t.last_post_at||t.created_at):''].filter(Boolean).join(' · ')}${t.is_pinned?' <span class="tag">Pinned</span>':''}${t.is_locked?' <span class="tag">Closed</span>':''}</p></div><span class="n">${count(Number(t.reply_count)||0,'reply','replies')}</span></a></li>`;
 function topicList(){
  const rows=[...topics];
  if(sort==='active')rows.sort((a,b)=>(Number(b.reply_count)||0)-(Number(a.reply_count)||0));
  return rows.length?`<ul class="topics">${rows.map(topicRow).join('')}</ul>`:`<div class="blank"><h2>No topics here yet</h2><p>Start the first one and get the room talking.</p></div>`;
 }
 const topicsHtml=()=>`<section class="card chattopics" aria-label="Topics"><div class="spread"><h2>Topics</h2>${btn('chatStart','Start a topic','plus','','gold')}</div>
  <div class="topictools"><select id="chatSport" aria-label="Sport"><option value="">All sports</option>${(sports||[]).map(c=>`<option value="${safe(c.slug)}"${c.slug===sport?' selected':''}>${safe(c.name)}</option>`).join('')}</select><nav class="pills small" aria-label="Order">${Object.entries(SORTS).map(([k,t])=>btn('chatSort',t,'',k,k===sort?'on':'').replace('<button ',`<button aria-pressed="${k===sort}" `)).join('')}</nav></div>
  <div id="chatTopics">${topicList()}</div></section>`;
 document.addEventListener('change',e=>{if(e.target.id==='chatSport'&&kit.on('chat'))kit.go('chat',{category:e.target.value})});
 async function readTopics(){
  const [cats,list]=await Promise.all([sports?null:apiCall('/forum/categories?area=sports_talk'),
   sport?apiCall('/forum/categories/'+encodeURIComponent(sport)+'?page=1&limit='+PAGE):apiCall('/forum/threads/recent?area=sports_talk&limit=30')]);
  if(cats)sports=cats.categories||[];
  return list;
 }
 const forum=path=>{location.replace(path)};
 async function draw(live){
  if(thread)return topic(live);
  const room=apiCall('/chat/messages?limit='+FIRST),list=readTopics();
  // A topic list that does not load never takes the room down with it.
  const [now,them]=await Promise.allSettled([room,list]);
  if(!live())return;
  if(now.status==='rejected'&&them.status==='rejected')throw now.reason;
  if(them.status==='fulfilled'){
   const c=them.value.category;
   if(sport&&c&&c.content_area&&c.content_area!=='sports_talk')return forum('/forum/?category='+encodeURIComponent(sport));
   topics=them.value.threads||[];if(c)for(const t of topics)t.category_name=t.category_name||c.name;
  }else topics=[];
  if(now.status==='fulfilled'){said=now.value.messages||[];last=Math.max(0,...said.map(m=>Number(m.id)||0));active=now.value.active_users}
  stream.innerHTML=roomHtml()+(them.status==='fulfilled'?topicsHtml():'');
  const box=$('#chatSay')?.elements.content;if(box&&unsent){box.value=unsent;grow(box)}
  icons();latest();wait();
  if(sport)$('.chattopics')?.scrollIntoView({block:'start'});
 }

 /* ---------- one topic ---------- */
 function told(raw){
  let out='',rest=String(raw||'');const quote=/\[quote=([^\]]{1,60})\]([\s\S]*?)\[\/quote\]/i;
  for(let n=0;n<50;n++){
   const m=quote.exec(rest);if(!m)break;
   out+=lines(rest.slice(0,m.index))+`<blockquote><cite>${safe(m[1])} said:</cite>${lines(m[2].trim())}</blockquote>`;rest=rest.slice(m.index+m[0].length);
  }
  return out+lines(rest);
 }
 const likeBtn=(a,x)=>btn(a,Number(x.like_count)>0?count(Number(x.like_count),'like'):'Like','heart',Number(x.id),x.liked_by_me?'on':'').replace('<button ',`<button aria-pressed="${Boolean(x.liked_by_me)}" `);
 const sayer=x=>`<header>${avatar(x.username)}<div><a href="${profile(x.username)}">${safe(x.username)}</a>${x.author_is_official_bot?'<span class="tag">Bot</span>':''}<time datetime="${safe(x.created_at)}">${safe(since(x.created_at))}</time></div></header>`;
 function postHtml(p){return `<li id="post-${Number(p.id)}">${sayer(p)}<div class="told">${told(p.content)}</div><div class="topicacts">${likeBtn('chatLikePost',p)}${open.thread.is_locked?'':btn('chatQuote','Quote','quote',Number(p.id))}</div></li>`}
 async function topic(live){
  let d;
  try{d=await apiCall('/forum/threads/'+thread+'?page='+page+'&limit='+PAGE)}
  catch(e){
   if(!live())return;
   if(e?.status!==404)throw e;
   stream.innerHTML=`<div class="card blank"><h2>This topic is gone</h2><p>It may have been removed.</p>${btn('chatBack','Back to Live Chat','arrow-left','','gold')}</div>`;icons();return;
  }
  if(!live())return;
  const t=d.thread||{};
  // A longer Forums thread keeps its own home.
  if(t.category_slug&&!/^talk-/.test(t.category_slug))return forum('/forum/?thread='+thread+location.hash);
  open={thread:t,posts:d.posts||[],pages:Number(d.pagination?.pages)||1};
  document.title=(t.title?t.title+' | ':'')+'Live Chat | TrustMyRecord';
  const pager=open.pages>1?`<nav class="topicpages" aria-label="Pages">${page>1?btn('chatPage','Earlier','chevron-left',page-1,'sub'):''}<span>Page ${page} of ${open.pages}</span>${page<open.pages?btn('chatPage','Newer','chevron-right',page+1,'sub'):''}</nav>`:'';
  stream.innerHTML=`${btn('chatBack','Back to Live Chat','arrow-left','','sub topicback')}<article class="card topic"><p class="closes">${safe(t.category_name||'')}${t.is_pinned?' <span class="tag">Pinned</span>':''}${t.is_locked?' <span class="tag">Closed</span>':''}</p><h2 tabindex="-1">${safe(t.title)}</h2>
  ${sayer(t)}<div class="told">${told(t.content)}</div><div class="topicacts">${likeBtn('chatLike',t)}${t.is_locked?'':btn('chatQuote','Quote','quote','0')}${kit.viewer()?btn('chatFollow',t.subscribed_by_me?'Following':'Follow',t.subscribed_by_me?'bell-off':'bell','',t.subscribed_by_me?'on':'').replace('<button ',`<button aria-pressed="${Boolean(t.subscribed_by_me)}" `):''}</div></article>
  <section class="card topicposts" aria-label="Replies"><h2>${count(Number(t.reply_count)||open.posts.length,'reply','replies')}</h2>${open.posts.length?`<ol>${open.posts.map(postHtml).join('')}</ol>`:'<p class="closes">No replies yet. Be the first.</p>'}${pager}
  ${t.is_locked?`<p class="closes">${icon('lock')}This topic is closed to new replies.</p>`:kit.viewer()?`<form id="chatReply"><textarea name="content" rows="3" maxlength="50000" required aria-label="Your reply" placeholder="Write a reply. Mention people with @username."></textarea><button class="gold">Reply</button></form>`:`<div class="chatjoin"><p>Join free to reply.</p>${joinLinks()}</div>`}</section>`;
  if(replyText&&$('#chatReply'))$('#chatReply').elements.content.value=replyText;
  icons();
  const at=/^#post-\d+$/.test(location.hash)?stream.querySelector(location.hash):null;
  if(at){at.classList.add('lit');at.scrollIntoView({block:'center'})}
 }
 async function reply(form){
  const content=form.elements.content.value.trim(),id=thread;if(!content)return;
  await apiCall('/forum/threads/'+id+'/posts','POST',{content});
  replyText='';if(!kit.on('chat')||thread!==id)return;
  // The new reply is on the last page, which may be one more than there was.
  page=Math.max(1,Math.ceil(((Number(open?.thread.reply_count)||0)+1)/PAGE));
  history.replaceState(history.state,'','/root-zoo/'+query());
  await topic(()=>kit.on('chat')&&thread===id);
  const end=stream.querySelector('.topicposts li:last-child');end?.classList.add('lit');end?.scrollIntoView({block:'center'});notify('Reply posted');
 }
 function startTopic(){
  if(!kit.viewer()){ask('chat');return}
  dialog('Start a topic',`<form id="chatTopic" class="fields"><label>Sport <select name="category" required><option value="">Choose one</option>${(sports||[]).map(c=>`<option value="${Number(c.id)}"${c.slug===sport?' selected':''}>${safe(c.name)}</option>`).join('')}</select></label><label>Title <input name="title" required minlength="5" maxlength="300" autocomplete="off"></label><label>What do you want to talk about? <textarea name="content" required minlength="10" maxlength="50000" rows="5"></textarea></label><p class="error" role="alert"></p><button class="gold">Post topic</button></form>`);
 }
 async function makeTopic(form){
  const f=form.elements,title=f.title.value.trim(),content=f.content.value.trim();
  if(title.length<5)throw Error('Give the topic a title of at least 5 letters.');
  if(content.length<10)throw Error('Say a little more, at least 10 letters.');
  const d=await apiCall('/forum/threads','POST',{category_id:Number(f.category.value),title,content});
  popup.close();if(d.thread?.id)kit.go('chat',{thread:String(d.thread.id)});notify('Topic posted');
 }

 async function submit(form){
  if(!kit.viewer()){ask('chat');return}
  return form.id==='chatSay'?say(form):form.id==='chatReply'?reply(form):makeTopic(form);
 }
 async function click(a,v,b){
  if(a==='chatLatest')return latest();
  if(a==='chatBack')return kit.go('chat');
  if(a==='chatStart')return startTopic();
  if(a==='chatPage')return kit.go('chat',{thread:String(thread),page:String(v)});
  if(a==='chatSort'){
   sort=v;$('#chatTopics').innerHTML=topicList();icons();
   for(const x of stream.querySelectorAll('[data-a=chatSort]')){const on=x.dataset.v===sort;x.classList.toggle('on',on);x.setAttribute('aria-pressed',String(on))}
   return;
  }
  if(a==='chatDrop'){
   if(!b.classList.contains('sure')){b.classList.add('sure');b.setAttribute('aria-label','Tap again to delete');b.append('Delete?');return}
   await apiCall('/chat/messages/'+Number(v),'DELETE');
   said=said.filter(m=>Number(m.id)!==Number(v));b.closest('li')?.remove();if(!said.length&&log())log().innerHTML=blank;return;
  }
  if(!open||!kit.viewer())return;
  if(a==='chatLike'||a==='chatLikePost'){
   const x=a==='chatLike'?open.thread:open.posts.find(p=>Number(p.id)===Number(v));if(!x)return;
   const d=await apiCall(a==='chatLike'?'/forum/threads/'+thread+'/like':'/forum/posts/'+Number(v)+'/like','POST');
   x.liked_by_me=Boolean(d.liked);x.like_count=Number(d.like_count)||0;b.outerHTML=likeBtn(a,x);icons();return;
  }
  if(a==='chatFollow'){
   const d=await apiCall('/forum/threads/'+thread+'/subscribe','POST'),on=open.thread.subscribed_by_me=Boolean(d.subscribed);
   b.innerHTML=icon(on?'bell-off':'bell')+(on?'Following':'Follow');b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));icons();return;
  }
  if(a==='chatQuote'){
   const x=Number(v)?open.posts.find(p=>Number(p.id)===Number(v)):open.thread,box=$('#chatReply')?.elements.content;if(!x||!box)return;
   const plain=String(x.content||'').replace(/\[quote=[^\]]*\][\s\S]*?\[\/quote\]/gi,'').trim().slice(0,240);
   box.value=replyText=(box.value?box.value.trimEnd()+'\n':'')+`[quote=${x.username}]${plain}[/quote]\n`;box.focus();box.scrollIntoView({block:'center'});
  }
 }
 return {read,query,head,draw,click,submit,stop,forms:['chatSay','chatReply','chatTopic'],open:['chatLatest','chatBack','chatPage','chatSort']};
};
})();
