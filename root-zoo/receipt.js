// ROOT_ZOO_RECEIPTS_20261224: the picture a pick, result or trivia score is shared as.
// It is drawn in the browser from what the public card already shows. Every field is copied by name
// below, so anything else that ever rides along on a pick can never reach the picture or the link.
(() => {
'use strict';
const SITE='https://trustmyrecord.com';
// A shared pick opens through its link card, then lands on the receipt here. See routes/sharePreview.js on the server.
const SHARE='https://api.trustmyrecord.com/s';
// REFERRAL_20261226: ?ref= says which member shared the link, the same way their own invite link does.
const withRef=(link,username)=>{
 if(!/^[A-Za-z0-9_.-]{2,40}$/.test(username||''))return link;
 const [,main,hash]=/^([^#]*)(#.*)?$/.exec(link);
 return main+(main.includes('?')?'&':'?')+'ref='+encodeURIComponent(username)+(hash||'');
};
const STATUS={open:'OPEN',won:'WON',lost:'LOST',push:'PUSH',void:'VOID',cancelled:'VOID'};
// Hidden and direction-changing characters could make a receipt read as something it is not.
const clean=(value,max=80)=>{
 const text=String(value??'').replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g,' ').replace(/\s+/g,' ').trim(),all=Array.from(text);
 return all.length>max?all.slice(0,max-1).join('').trimEnd()+'…':text;
};
const whole=n=>Number.isInteger(n)&&n>=0;
const tally=r=>`${r.won}–${r.lost}${r.push?'–'+r.push:''}`;
const badge=p=>p.author_persona?clean(p.author_persona.badge||'TMR Persona',24):p.author_is_official_bot===true?'Official':'';
function record(r){
 if(!r||!whole(r.won)||!whole(r.lost)||r.won+r.lost+(r.push||0)<1)return null;
 const n=r.net_units;
 return {score:tally({won:r.won,lost:r.lost,push:whole(r.push)?r.push:0}),
  units:typeof n==='number'&&Number.isFinite(n)?(n>0?'+':n<0?'−':'')+Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+'u':'',up:n>0,down:n<0};
}
const longDay=day=>/^\d{4}-\d\d-\d\d$/.test(day||'')?new Date(day+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'';
// The moment the pick was locked, always in Pacific time, the clock the site keeps its days by.
function lockTime(value){
 const d=new Date(value||NaN);if(Number.isNaN(d.getTime()))return '';
 const say=o=>d.toLocaleString('en-US',{timeZone:'America/Los_Angeles',...o});
 return `Locked ${say({month:'short',day:'numeric',year:'numeric'})}, ${say({hour:'numeric',minute:'2-digit'}).replace(/\s/g,' ')} PT`;
}
function person(p){
 const username=clean(p.username,40);
 return {username,name:clean(p.display_name,40)||username,team:clean(p.favorite_team,32),badge:badge(p)};
}
function pick(card,p){
 const who=person(card),odds=Number(p.odds);
 return {kind:'pick',...who,record:record(card.record),text:clean(p.text,90),
  odds:p.odds==null||p.odds===''||!Number.isFinite(odds)?'':(odds>0?'+':'')+odds,
  league:clean(p.league,24),matchup:clean(p.matchup,80),day:longDay(card.day),locked:lockTime(p.locked_at),status:STATUS[p.status]||'',
  link:/^[1-9]\d{0,9}$/.test(p.id)?SITE+'/root-zoo/pick/'+p.id+'/':SITE+'/profile/?user='+encodeURIComponent(card.username),shown:'trustmyrecord.com/profile/?user='+who.username,file:Number(p.id)||0};
}
function trivia(member,mine,day){
 return {kind:'trivia',...person(member),category:clean(mine.category,40),score:`${Number(mine.correct)}/${Number(mine.total)}`,perfect:Number(mine.correct)>=Number(mine.total),
  day:longDay(day),link:SITE+'/root-zoo/',shown:'trustmyrecord.com/root-zoo/',file:0};
}
// Daily Pick'em is a free game with its own score. It is never called a verified betting record.
function pickem(member,games,day){
// PICKEM_LINES_20261225: one game can hold a winner or spread call and a total call. Each is its own row, at the number it was made.
 const slate=Array.isArray(games)?games:[],side=s=>s==='away'||s==='home',num=n=>typeof n==='number'&&Number.isFinite(n);
 const made=g=>{
  const name=s=>clean(g[s+'_short']||g[s+'_team'],40),sp=g.spread,t=g.totals;
  const row=(team,result,at)=>{const final=['won','lost','push'].includes(result);
   return {team,matchup:`${name('away')}${final?' '+Number(g.away_score):''} at ${name('home')}${final?' '+Number(g.home_score):''}`,sport:clean(g.sport,10),locked:lockTime(at),status:final?STATUS[result]:'OPEN'}};
  return [side(g.my_call)&&row(name(g.my_call),g.result,g.my_call_at),
   sp&&side(sp.my_call)&&num(sp.my_line)&&row(`${name(sp.my_call)} ${sp.my_line===0?'PK':(sp.my_line>0?'+':'-')+Math.abs(sp.my_line)}`,sp.result,sp.my_call_at),
   t&&(t.my_call==='over'||t.my_call==='under')&&num(t.my_line)&&row(`${t.my_call==='over'?'Over':'Under'} ${t.my_line}`,t.result,t.my_call_at)].filter(Boolean);
 };
 const all=slate.flatMap(made),rows=all.slice(0,6);
 const n=s=>all.filter(x=>x.status===s).length,won=n('WON'),lost=n('LOST'),push=n('PUSH');
 return {kind:'pickem',...person(member),score:`${won}-${lost}${push?'-'+push:''}`,sweep:won>1&&won===all.length&&slate.every(g=>made(g).length),rows,
  day:longDay(day),link:SITE+'/root-zoo/',shown:'trustmyrecord.com/root-zoo/',file:0};
}
const daily=d=>d.score+(d.sweep?' SWEEP':'');
const quiz=d=>/trivia$/i.test(d.category)?d.category:(d.category+' Trivia').trim();
const dare=d=>d.perfect?'Can you match it?':'Can you beat it?';
// "@name" on X would tag a stranger who happens to use the same name there.
const untag=text=>text.replace(/\s@\s/g,' at ').replace(/[@#]/g,'');
// STREAK_CARD_20261225: the server draws this one, from the same count as the board, so a shared picture and
// the preview of the shared link are always the same image.
function streak(p,board){
 const page='/streak/'+[encodeURIComponent(p.username),...(board.sport==='all'&&board.market==='all'?[]:[board.sport,board.market])].join('~');
 const file=SHARE+'/og'+page+'.png',n=Number(p.net_units);
 return {kind:'streak',username:p.username,name:p.display_name||p.username,wins:Number(p.current_streak),units:(n>0?'+':n<0?'-':'')+Math.abs(n).toFixed(2)+'u',score:`${p.won}–${p.lost}${p.push?'–'+p.push:''}`,link:SITE+'/root-zoo'+page+'/',image:file};
}
function words(d){
 if(d.kind==='streak')return untag(`${d.name} is on a ${d.wins}W Verified Streak. ${d.units}, ${d.score}. Every pick graded on TrustMyRecord.`);
 if(d.kind==='pickem')return untag(`${d.score}${d.sweep?' sweep':''} in today’s Daily Pick’em: ${d.rows.map(x=>x.team).join(', ')}. Call tomorrow’s games free in The Root Zoo.`);
 if(d.kind==='trivia')return untag(`${d.score} on ${quiz(d)}. ${dare(d)}`);
 const say={OPEN:'Open pick',WON:'Winner',LOST:'Loss',PUSH:'Push',VOID:'Void'}[d.status]||'Pick';
 return untag(`${say} from ${d.name}: ${d.text}${d.odds?` (${d.odds})`:''}${d.matchup?`, ${d.matchup}`:''}. Verified on TrustMyRecord.`);
}
const xLink=d=>'https://x.com/intent/post?'+new URLSearchParams({text:words(d),url:d.link});
const alt=d=>d.kind==='streak'?`${d.name}, @${d.username}. ${d.wins}W Verified Streak. ${d.units}, ${d.score}. Verified on TrustMyRecord.com`:d.kind==='pickem'?`Daily Pick’em receipt. ${d.name}, @${d.username}. ${daily(d)}. ${d.day}. ${d.rows.map(x=>[x.team,x.matchup,x.status,x.locked].filter(Boolean).join(', ')).join('. ')}. Played on TrustMyRecord.com`
 :d.kind==='trivia'?`${d.name} scored ${d.score} on ${quiz(d)}. ${dare(d)} Verified on TrustMyRecord.com`
 :[`${d.name}, @${d.username}`,d.record&&`${d.record.units?d.record.units+', ':''}${d.record.score}`,`${d.text} ${d.odds}`.trim(),d.league,d.matchup,d.locked||d.day,d.status].filter(Boolean).join('. ')+'. Verified on TrustMyRecord.com';
const fileName=d=>`trustmyrecord-${d.username.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'member'}-${['trivia','pickem','streak'].includes(d.kind)?d.kind:d.file}.png`;

const W=1080,H=1350,PAD=72,GOLD='#ffbd25',SOFT='#9fb6d3';
const HEAD='"Barlow Condensed",Sport,"Arial Narrow",Arial,sans-serif',BODY='B,Inter,Arial,sans-serif';
const TONE={OPEN:['#1d6fb8','#fff'],WON:['#12a05c','#fff'],LOST:['#c93a3a','#fff'],PUSH:['#8795a8','#0b1d36'],VOID:['#8795a8','#0b1d36']};
function box(g,x,y,w,h,r){g.beginPath();g.roundRect(x,y,w,h,r)}
function shield(g,x,y,size){
 const s=size/54;g.save();g.translate(x,y);g.scale(s,s);
 g.lineJoin='round';g.strokeStyle=GOLD;g.lineWidth=2;const body=new Path2D('M26 1 50 9 47 35 26 53 5 35 2 9Z');
 g.fillStyle='#0d3059';g.fill(body);g.stroke(body);g.fillStyle=GOLD;
 g.fill(new Path2D('M8 13 26 6 44 13 42 16 26 11 10 16Z'));
 for(const [cx,cy,rx,ry,a] of [[13,26,3.2,5.6,-24],[21,21,3.6,6,-12],[31,21,3.6,6,12],[39,26,3.2,5.6,24]]){g.beginPath();g.ellipse(cx,cy,rx,ry,a*Math.PI/180,0,7);g.fill()}
 g.fill(new Path2D('M15 36 Q26 17 37 36 Q39 43 30 40 L26 39 22 40Q13 43 15 36'));g.restore();
}
function tick(g,x,y,r,color){
 g.save();g.strokeStyle=color;g.lineWidth=r*.24;g.lineCap=g.lineJoin='round';
 g.beginPath();g.arc(x,y,r,0,7);g.stroke();g.beginPath();g.moveTo(x-r*.42,y+r*.03);g.lineTo(x-r*.1,y+r*.36);g.lineTo(x+r*.46,y-r*.32);g.stroke();g.restore();
}
const font=(g,weight,size,family)=>{g.font=`${weight} ${size}px ${family}`};
const shorten=(g,text,max)=>{let all=Array.from(text);if(g.measureText(text).width<=max)return text;while(all.length&&g.measureText(all.join('').trimEnd()+'…').width>max)all.pop();return all.join('').trimEnd()+'…'};
// One line: shrink to the smallest allowed size, then cut.
function fit(g,text,x,y,max,weight,size,least,family){
 for(;size>least;size-=2){font(g,weight,size,family);if(g.measureText(text).width<=max)break}
 font(g,weight,size,family);const shown=shorten(g,text,max);g.fillText(shown,x,y);return g.measureText(shown).width;
}
function lines(g,text,max){
 const out=[];let line='';
 for(const word of text.split(' ')){const next=line?line+' '+word:word;if(line&&g.measureText(next).width>max){out.push(line);line=word}else line=next}
 return out.concat(line||[]);
}
// The pick itself: one line if it stays big, else up to three, always inside the room between top and bottom.
function wrap(g,text,x,top,bottom,max){
 const tall=(n,size)=>size*(1.02*(n-1)+.72);let set=[],size=36;
 pick:for(const [rows,least] of [[1,84],[2,64],[3,36]])for(size=104;size>=least;size-=4){
  font(g,800,size,HEAD);set=lines(g,text,max);
  if(set.length<=rows&&tall(set.length,size)<=bottom-top&&set.every(l=>g.measureText(l).width<=max))break pick;
 }
 size=Math.max(size,36);font(g,800,size,HEAD);
 if(set.length>3)set=[...set.slice(0,2),set.slice(2).join(' ')];
 const first=(top+bottom-tall(set.length,size))/2+size*.72;
 set.forEach((l,i)=>g.fillText(shorten(g,l,max),x,first+i*size*1.02));
}
function draw(d){
 const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
 const sky=g.createLinearGradient(0,0,W,H);sky.addColorStop(0,'#0c2c55');sky.addColorStop(.55,'#071d3c');sky.addColorStop(1,'#04122a');
 g.fillStyle=sky;g.fillRect(0,0,W,H);
 g.save();g.globalAlpha=.05;shield(g,430,330,860);g.restore();
 g.fillStyle=GOLD;g.fillRect(0,0,W,14);
 g.textBaseline='alphabetic';
 shield(g,PAD,62,96);
 g.fillStyle='#fff';font(g,800,58,HEAD);g.fillText('TRUST',PAD+116,130);let at=PAD+116+g.measureText('TRUST').width;
 g.fillStyle=GOLD;g.fillText('MY',at,130);at+=g.measureText('MY').width;g.fillStyle='#fff';g.fillText('RECORD',at,130);
 g.textAlign='right';g.fillStyle=SOFT;font(g,700,34,HEAD);g.fillText({trivia:'DAILY TRIVIA',pickem:'DAILY PICK’EM RECEIPT'}[d.kind]||'VERIFIED RECEIPT',W-PAD,126);g.textAlign='left';
 g.fillStyle='#ffffff24';g.fillRect(PAD,192,W-2*PAD,2);

 g.fillStyle=GOLD;g.beginPath();g.arc(PAD+58,292,58,0,7);g.fill();
 g.fillStyle='#092342';g.textAlign='center';font(g,800,68,HEAD);g.fillText((Array.from(d.name)[0]||'').toUpperCase(),PAD+58,315);g.textAlign='left';
 const x=PAD+144,room=W-PAD-x;
 g.fillStyle='#fff';const wide=fit(g,d.name,x,286,room-(d.badge?210:0),800,72,44,HEAD);
 if(d.badge){font(g,700,28,HEAD);const text=shorten(g,d.badge.toUpperCase(),170),w=g.measureText(text).width+30;g.fillStyle='#ffffff1f';box(g,x+wide+18,244,w,42,8);g.fill();g.fillStyle='#fff';g.fillText(text,x+wide+33,275)}
 g.fillStyle=SOFT;const handle=fit(g,'@'+d.username,x,336,d.team?room*.52:room,600,34,24,BODY);
 if(d.team){
  font(g,700,30,HEAD);const left=x+handle+22,text=shorten(g,d.team.toUpperCase(),W-PAD-left-40);
  g.strokeStyle=GOLD;g.lineWidth=2;box(g,left,302,g.measureText(text).width+36,46,23);g.stroke();g.fillStyle=GOLD;g.fillText(text,left+18,335);
 }
 let y=400;
 if(d.record){
  g.fillStyle='#ffffff12';box(g,PAD,y,W-2*PAD,168,20);g.fill();
  const cells=[d.record.units&&['NET UNITS',d.record.units,d.record.up?'#46d48b':d.record.down?'#ff8b8b':'#fff'],['VERIFIED RECORD',d.record.score,'#fff']].filter(Boolean),w=(W-2*PAD)/cells.length;
  g.textAlign='center';
  cells.forEach(([label,value,color],i)=>{const mid=PAD+w*(i+.5);g.fillStyle=SOFT;font(g,700,28,HEAD);g.fillText(label,mid,y+48);g.fillStyle=color;fit(g,value,mid,y+132,w-50,800,84,40,HEAD)});
  g.textAlign='left';if(cells.length>1){g.fillStyle='#ffffff24';g.fillRect(W/2-1,y+30,2,108)}
  y+=196;
 }
 const base=1082,h=base-y,mid=y+h/2;
 g.fillStyle='#fff';box(g,PAD,y,W-2*PAD,h,24);g.fill();
 g.fillStyle=d.kind!=='pick'?GOLD:TONE[d.status]?.[0]||GOLD;box(g,PAD,y,14,h,[24,0,0,24]);g.fill();
 const l=PAD+54,inner=W-2*PAD-100;
 if(d.kind==='pickem'){
  g.fillStyle='#092342';fit(g,daily(d),l,y+144,inner-(d.day?300:0),900,150,80,HEAD);
  if(d.day){g.textAlign='right';g.fillStyle='#4d6078';font(g,700,34,HEAD);g.fillText(d.day,W-PAD-46,y+92);g.textAlign='left'}
  const top=y+184,step=(base-top)/Math.max(3,d.rows.length),tight=d.rows.length>3;
  d.rows.forEach((x,i)=>{
   const at=top+i*step;g.fillStyle='#dde4ec';g.fillRect(l,at,inner,2);
   if(tight){
    const mid=at+step/2;font(g,800,32,HEAD);const w=g.measureText(x.status).width+32;g.fillStyle=TONE[x.status][0];box(g,W-PAD-46-w,mid-22,w,44,8);g.fill();g.fillStyle=TONE[x.status][1];g.fillText(x.status,W-PAD-46-w+16,mid+11);
    g.fillStyle='#092342';fit(g,x.team,l,mid+3,inner-w-24,800,42,26,HEAD);
    g.fillStyle='#40556b';fit(g,[x.sport,x.matchup,x.locked].filter(Boolean).join(' · '),l,mid+31,inner-w-24,600,22,14,BODY);return;
   }
   font(g,800,40,HEAD);const w=g.measureText(x.status).width+44;g.fillStyle=TONE[x.status][0];box(g,W-PAD-46-w,at+28,w,60,10);g.fill();g.fillStyle=TONE[x.status][1];g.fillText(x.status,W-PAD-46-w+22,at+72);
   g.fillStyle='#092342';fit(g,x.team,l,at+72,inner-w-24,800,64,34,HEAD);
   g.fillStyle='#40556b';fit(g,`${x.sport} · ${x.matchup}`,l,at+110,inner,600,28,20,BODY);
   g.fillStyle='#4d6078';fit(g,x.locked,l,at+145,inner,600,24,18,BODY);
  });
 }else if(d.kind==='trivia'){
  g.textAlign='center';g.fillStyle='#4d6078';fit(g,quiz(d).toUpperCase(),W/2,y+92,inner,700,50,30,HEAD);
  g.fillStyle='#092342';fit(g,d.score,W/2,mid+112,inner,900,330,150,HEAD);
  g.fillStyle='#12578c';font(g,800,64,HEAD);g.fillText(dare(d),W/2,base-74);
  if(d.day){g.fillStyle='#4d6078';font(g,600,28,BODY);g.fillText(d.day,W/2,base-28)}
  g.textAlign='left';
 }else{
  let right=W-PAD-44;
  if(d.status){font(g,800,48,HEAD);const w=g.measureText(d.status).width+52;right-=w;g.fillStyle=TONE[d.status][0];box(g,right,y+36,w,70,12);g.fill();g.fillStyle=TONE[d.status][1];g.fillText(d.status,right+26,y+88)}
  // The lock time is never cut: a long league name gives way to it.
  const space=right-l-24,when=d.locked||d.day;font(g,700,28,HEAD);
  const league=shorten(g,d.league.toUpperCase(),space-g.measureText('  ·  '+when).width-2);
  g.fillStyle='#4d6078';fit(g,[league,when].filter(Boolean).join('  ·  '),l,y+84,space,700,38,28,HEAD);
  const low=base-(d.matchup?128:50);
  g.fillStyle='#092342';wrap(g,d.text,l,y+124,low-(d.odds?82:0),inner);
  if(d.odds){g.fillStyle='#12578c';font(g,800,72,HEAD);g.fillText(d.odds,l,low)}
  if(d.matchup){g.fillStyle='#dde4ec';g.fillRect(l,base-100,inner,2);g.fillStyle='#40556b';fit(g,d.matchup,l,base-40,inner,600,36,24,BODY)}
 }
 g.strokeStyle=GOLD;g.lineWidth=4;box(g,PAD,1118,W-2*PAD,104,16);g.stroke();
 font(g,800,50,HEAD);const seal=d.kind==='pickem'?'PLAYED ON TRUSTMYRECORD.COM':'VERIFIED ON TRUSTMYRECORD.COM',w=g.measureText(seal).width,start=(W-w-70)/2;
 tick(g,start+25,1170,24,GOLD);g.fillStyle=GOLD;g.fillText(seal,start+70,1188);
 g.textAlign='center';g.fillStyle='#d5e1f0';fit(g,d.shown,W/2,1286,W-2*PAD,600,32,20,BODY);
 return c;
}
// The fonts are part of the design, but a slow font never holds the picture back for long.
async function png(d){
 // The streak card is the same picture the shared link shows, made by the server.
 if(d.kind==='streak'){const r=await fetch(d.image);if(!r.ok)throw new Error('The streak card could not be made. Please try again.');return r.blob()}
 const text=[d.name,d.text||d.category||'',d.team,d.matchup||'',...(d.rows||[]).map(x=>x.team+x.matchup)].join(' ')+'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+−–/@.';
 try{await Promise.race([Promise.all([`900 80px "Barlow Condensed"`,`800 80px "Barlow Condensed"`,`700 80px "Barlow Condensed"`,'700 80px Sport','600 40px B'].map(f=>document.fonts.load(f,text))),new Promise(r=>setTimeout(r,2500))])}catch{}
 return new Promise((yes,no)=>draw(d).toBlob(b=>b?yes(b):no(new Error('The receipt could not be made. Please try again.')),'image/png'));
}
window.TMRReceipt={pick,streak,trivia,pickem,words,xLink,alt,fileName,png,withRef};
})();
