'use strict';
// Together views use the household snapshot in cloud mode and the existing preview ledger in preview.
const v14Key='rewardLedger14', R=()=>get(v14Key,{earned:{},redemptions:[],rewards:null});
const stockRewards=[['Movie night at home',5,100,'movie'],['Ice cream date',10,200,'ice'],['Favorite snacks',15,250,'snack'],['Coffee date for two',20,500,'coffee'],['Casual dinner date',30,600,'dinner'],['Family outing',40,1000,'family']];
const prizes=[['Seoul boarding pass','Epic','ticket'],['Sunset cruise','Rare','ship'],['Dream roadster','Rare','car'],['Golden trophy','Legendary','trophy'],['Coffee club mug','Common','coffee'],['Cozy movie pass','Common','movie'],['Mountain getaway','Rare','mountain'],['Sweet treat','Common','ice'],['Lucky gift card','Epic','ticket'],['Family adventure','Common','family']];
const collectibleArtwork={
  seoul:prizes[0], cruise:prizes[1], roadster:prizes[2], golden:prizes[3], coffee:prizes[4],
  cozy:prizes[5], mountain:prizes[6], sweet:prizes[7], lucky:prizes[8], adventure:prizes[9],
  ticket:prizes[0], star:prizes[3], heart:prizes[9], gem:prizes[8],
};
function rewardOptions(t){
  if(!preview)return cloudRewards?.catalog||[];
  return (t.r.rewards||stockRewards).map(([name,cost,budget,art],id)=>({id,name,cost,budget,art}));
}
const art=(kind)=>{let shapes={ticket:'<g transform="rotate(-9 90 62)"><rect x="26" y="29" width="128" height="65" rx="12" fill="#fff4df" stroke="#b98970" stroke-width="2"/><path d="M112 30v63" stroke="#c8a09c" stroke-dasharray="4 4"/><path d="m47 57 23 7 22-15-4-4-20 9-12-11-6 2 7 13z" fill="#5279ac"/><path d="M43 78h50m-50 6h36" stroke="#c9a7b0" stroke-width="2"/><path d="M124 45v33m4-33v33m6-33v33m4-33v33m5-33v33" stroke="#9b738a" stroke-width="2"/></g>',ship:'<circle cx="136" cy="27" r="13" fill="#ffe3a1"/><path d="M0 95q22-10 45 0t45 0t45 0t45 0v35H0" fill="#7dbcc8"/><path d="M20 80h140l-20 23H44z" fill="#f9fafc" stroke="#6a83a8" stroke-width="2"/><rect x="50" y="51" width="79" height="29" rx="7" fill="#f5f8ff" stroke="#6a83a8"/><rect x="75" y="35" width="32" height="17" rx="4" fill="#e89db3"/><path d="M58 63h62" stroke="#648eb4" stroke-width="7" stroke-dasharray="9 5"/>',car:'<path d="M28 79l17-30h77l22 30 15 8v14H20V88z" fill="#7196cf" stroke="#3b5e9a" stroke-width="2"/><path d="M52 54h66l17 25H39z" fill="#d6edfc"/><circle cx="48" cy="100" r="15" fill="#34465a"/><circle cx="135" cy="100" r="15" fill="#34465a"/><circle cx="48" cy="100" r="7" fill="#cdd9eb"/><circle cx="135" cy="100" r="7" fill="#cdd9eb"/>',trophy:'<path d="M61 27h58v38c0 16-14 29-29 29S61 81 61 65z" fill="url(#gold)" stroke="#b38642" stroke-width="2"/><path d="M61 37H40q-7 39 26 40M119 37h21q7 39-26 40" stroke="#bd8d43" fill="none" stroke-width="7"/><path d="M90 94v14m-23 8h46" stroke="#aa7841" stroke-width="7" stroke-linecap="round"/><path d="m90 43 5 12 13 1-10 9 3 13-11-7-11 7 3-13-10-9 13-1z" fill="#fff9e2"/>',coffee:'<g transform="translate(0 2)"><path d="M34 46h48l-5 52H40z" fill="#fcf2e5" stroke="#a88676" stroke-width="2"/><path d="M29 45h58v-9H29z" fill="#9e7665"/><path d="M38 59h40v24H38z" fill="#81b2a0"/><path d="M99 42h48l-5 56h-37z" fill="#fff2e9" stroke="#a88676" stroke-width="2"/><path d="M94 41h58v-9H94z" fill="#9e7665"/><path d="M103 56h40v25h-40z" fill="#d59aaf"/><path d="M53 68q-8-9-13 0 0 7 13 12 13-5 13-12-5-9-13 0M123 65q-8-9-13 0 0 7 13 12 13-5 13-12-5-9-13 0" fill="#fff9ef"/></g>',movie:'<rect x="37" y="27" width="106" height="76" rx="10" fill="#56547c"/><path d="M37 45h106" stroke="#d8c2ec" stroke-width="4"/><path d="m49 28 14 16m15-16 14 16m15-16 14 16" stroke="#f5deeb" stroke-width="7"/><path d="m80 58 29 15-29 16z" fill="#ffedcc"/>',ice:'<path d="M63 68h55l-28 48z" fill="#dca76d" stroke="#b57f49" stroke-width="2"/><path d="m71 80 31 24m-26-31 33 24m-30 10 31-30" stroke="#bd8959"/><circle cx="76" cy="53" r="24" fill="#f7b9c9"/><circle cx="104" cy="53" r="24" fill="#b9d7e9"/><circle cx="90" cy="29" r="21" fill="#fff1c6"/>',snack:'<rect x="39" y="34" width="102" height="70" rx="13" fill="#f6d5a0"/><path d="M39 48h102M39 91h102" stroke="#cf946b" stroke-width="4"/><circle cx="90" cy="69" r="19" fill="#b8855c"/><circle cx="82" cy="64" r="3" fill="#795239"/><circle cx="98" cy="77" r="3" fill="#795239"/>',dinner:'<circle cx="90" cy="67" r="42" fill="#fff9ed" stroke="#caa8a1" stroke-width="3"/><circle cx="90" cy="67" r="29" fill="#e5eedc"/><path d="M68 64q20-30 43 4t-38 13z" fill="#c48b65"/><path d="M78 51l12 29m9-33-12 34" stroke="#7fa772" stroke-width="4"/><path d="M24 36v60m-7-60v24h14V36m125 0v60" stroke="#997f83" stroke-width="4" fill="none"/>',mountain:'<circle cx="130" cy="28" r="15" fill="#ffe3a1"/><path d="m10 105 55-75 41 52 26-39 48 62z" fill="#86a6c7"/><path d="m65 30-18 25 18-8 14 11z" fill="#fff"/><path d="m0 110 48-45 44 45 30-26 58 26v20H0" fill="#8ab8a0"/>',family:'<circle cx="90" cy="42" r="12" fill="#e8ba9d"/><circle cx="53" cy="37" r="16" fill="#e8ba9d"/><circle cx="128" cy="37" r="16" fill="#e8ba9d"/><rect x="33" y="58" width="41" height="48" rx="19" fill="#83a9d6"/><rect x="107" y="58" width="41" height="48" rx="19" fill="#dfa2bc"/><rect x="75" y="58" width="30" height="43" rx="14" fill="#e6bf77"/><path d="M90 110C35 85 64 62 90 87c26-25 55-2 0 23" fill="#e29fb7"/>'};return `<svg viewBox="0 0 180 130" aria-hidden="true"><defs><linearGradient id="gold" x2="1" y2="1"><stop stop-color="#fff1ae"/><stop offset="1" stop-color="#d5a14f"/></linearGradient></defs><circle cx="90" cy="65" r="57" fill="#fff" opacity=".48"/><path d="M16 23l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM156 8l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff"/>${shapes[kind]||shapes.trophy}</svg>`};
const shieldURL='data:image/svg+xml;charset=utf-8,'+encodeURIComponent("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 120 120\"><defs><linearGradient id=\"rim\" x1=\"0\" y1=\"0\" x2=\".8\" y2=\"1\"><stop stop-color=\"#fdf5d6\"/><stop offset=\".26\" stop-color=\"#d6b26d\"/><stop offset=\".5\" stop-color=\"#fff1c0\"/><stop offset=\"1\" stop-color=\"#a87735\"/></linearGradient><linearGradient id=\"blue\" x1=\"0\" y1=\"0\" x2=\".8\" y2=\"1\"><stop stop-color=\"#63b9f9\"/><stop offset=\".42\" stop-color=\"#2867b0\"/><stop offset=\"1\" stop-color=\"#152d62\"/></linearGradient><linearGradient id=\"shine\"><stop stop-color=\"white\" stop-opacity=\"0\"/><stop offset=\".5\" stop-color=\"white\" stop-opacity=\".6\"/><stop offset=\"1\" stop-color=\"white\" stop-opacity=\"0\"/></linearGradient><clipPath id=\"clip\"><path d=\"M60 19 91 30V57C91 76 78 91 60 101 42 91 29 76 29 57V30Z\"/></clipPath><radialGradient id=\"halo\"><stop stop-color=\"#9fc7ff\" stop-opacity=\".65\"/><stop offset=\"1\" stop-color=\"#9fc7ff\" stop-opacity=\"0\"/></radialGradient></defs><style>.beam{animation:sweep 3.6s ease-in-out infinite}.spark{transform-box:fill-box;transform-origin:center;animation:glint 2.4s ease-in-out infinite}.s2{animation-delay:.8s}.s3{animation-delay:1.5s}@keyframes sweep{0%,22%{transform:translateX(-95px)}65%,100%{transform:translateX(125px)}}@keyframes glint{0%,100%{opacity:.4;transform:scale(.75)}50%{opacity:1;transform:scale(1.12)}}@media(prefers-reduced-motion:reduce){.beam,.spark{animation:none}}</style><circle cx=\"60\" cy=\"60\" r=\"57\" fill=\"url(#halo)\"/><g fill=\"#b38a49\" stroke=\"#faf0d1\" stroke-width=\".6\"><path d=\"M42 94C19 87 10 66 13 44 12 68 26 85 44 90Z\"/><path d=\"M78 94C101 87 110 66 107 44 108 68 94 85 76 90Z\"/><g id=\"leaves\"><path d=\"M17 57Q5 49 10 38Q20 44 17 57M20 69Q5 65 5 54Q17 55 20 69M27 80Q11 80 8 70Q21 67 27 80M37 90Q22 94 16 84Q27 79 37 90M17 58Q26 48 25 40Q15 43 17 58M22 71Q32 60 28 52Q19 57 22 71M30 82Q38 71 34 64Q25 71 30 82\"/></g><use href=\"#leaves\" transform=\"translate(120 0) scale(-1 1)\"/></g><path d=\"M60 14 96 27V57C96 80 80 97 60 108 40 97 24 80 24 57V27Z\" fill=\"#163568\" opacity=\".16\" transform=\"translate(0 2)\"/><path d=\"M60 12 96 25V57C96 80 80 97 60 108 40 97 24 80 24 57V25Z\" fill=\"url(#rim)\" stroke=\"#a87b3c\" stroke-width=\"1.2\"/><path d=\"M60 19 91 30V57C91 76 78 91 60 101 42 91 29 76 29 57V30Z\" fill=\"url(#blue)\" stroke=\"#fbe9ac\" stroke-width=\"1.2\"/><path d=\"M60 22V98C43 88 32 76 32 57V32Z\" fill=\"#fff\" opacity=\".09\"/><path d=\"M39 33 60 25 81 33\" fill=\"none\" stroke=\"#d1e8ff\" stroke-width=\"1.5\" opacity=\".8\"/><path d=\"m42 56 12 12 25-27\" stroke=\"#102f62\" stroke-width=\"10\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\" opacity=\".4\" transform=\"translate(0 2)\"/><path d=\"m42 56 12 12 25-27\" stroke=\"#fffae9\" stroke-width=\"8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/><path d=\"m60 75 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z\" fill=\"url(#rim)\"/><path class=\"beam\" d=\"M-18 5 3 5 68 120 47 120Z\" fill=\"url(#shine)\" clip-path=\"url(#clip)\"/><g fill=\"#e8c078\" stroke=\"#fff6d6\" stroke-width=\".7\"><path class=\"spark\" d=\"M60 1 62.6 7.5 69 10 62.6 12.5 60 19 57.4 12.5 51 10 57.4 7.5Z\"/><path class=\"spark s2\" d=\"M105 14 107 20 113 22 107 24 105 30 103 24 97 22 103 20Z\"/><path class=\"spark s3\" d=\"M12 15 14 20 19 22 14 24 12 29 10 24 5 22 10 20Z\"/></g></svg>");const shield='<img class="championShield" src="'+shieldURL+'" alt="">';
const familyIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="5" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="12" cy="12" r="2.5"/><path d="M1 15v-2a5 5 0 0 1 10-1m12 3v-2a5 5 0 0 0-10-1M7 23v-2a5 5 0 0 1 10 0v2"/></svg>';
const rb=document.createElement('div');rb.id='shieldMark';rb.innerHTML=shield;$('focusTitle').prepend(rb);
const headerBlock=document.createElement('div');headerBlock.id='sticky14';const main=document.querySelector('main');main.prepend(headerBlock);while(headerBlock.nextElementSibling){let el=headerBlock.nextElementSibling;headerBlock.append(el);if(el.id==='compactProgress')break;}
$('openMenu').innerHTML='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>';
$('settings').setAttribute('aria-label','Settings');$('listSub').style.display='none';
const extraMenu=document.createElement('div');extraMenu.innerHTML='<button class="setting" id="menuRewards">Couple Race & Rewards</button><button class="setting" id="menuClear">Clear Completed</button><button class="setting" id="menuTomorrow">Tomorrow</button>';$('focusMenu').append(extraMenu);
const dock=document.createElement('section');dock.id='race14';dock.innerHTML='<div class="raceTitle"><h2>Couple Race</h2><button id="openRewards" class="quiet" aria-label="Open rewards">♜</button></div><div id="racePlayers" class="racePlayers"></div><p id="raceMessage"></p><div id="nextReward"></div>';main.append(dock);
const modal=document.createElement('dialog');modal.id='rewardPanel';modal.innerHTML='<div class="dialoghead"><div><span class="eyebrow">LITTLE WINS, REAL MEMORIES</span><h2>Couple Race & Rewards</h2></div><button class="close" id="closeRewards" aria-label="Close">×</button></div><p class="error" id="rewardError" role="alert"></p><div id="rewardContent"></div>';document.body.append(modal);
const confirmDialog=document.createElement('dialog');confirmDialog.id='confirm14';confirmDialog.innerHTML='<div class="dialoghead"><h2 id="confirmTitle"></h2><button class="close" id="confirmX" aria-label="Cancel">×</button></div><p id="confirmBody"></p><div class="confirmActions"><button class="quiet" id="cancel14">Cancel</button><button class="save" id="ok14">Confirm</button></div>';document.body.append(confirmDialog);
let confirmFn=null;function ask14(title,body,fn){$('confirmTitle').textContent=title;$('confirmBody').textContent=body;confirmFn=fn;confirmDialog.showModal()};$('cancel14').onclick=$('confirmX').onclick=()=>confirmDialog.close();$('ok14').onclick=()=>{let f=confirmFn;confirmDialog.close();f?.()};
const celebr=document.createElement('div');celebr.id='celebrate14';celebr.setAttribute('role','status');document.body.append(celebr);function celebrate(text,full=false){celebr.replaceChildren();const label=document.createElement('div');label.className='celebrateLabel';label.textContent=text;celebr.append(label);for(let i=0;i<(full?65:30);i++){let p=document.createElement('i');p.style.cssText=`left:${Math.random()*100}%;background:${['#e6a4bd','#80a9df','#e7bf66','#9ac9ab','#a68dd1'][i%5]};animation-delay:${Math.random()*.35}s;transform:rotate(${Math.random()*360}deg)`;celebr.append(p)}setTimeout(()=>celebr.replaceChildren(),2400)}
function eligible(t){return t&&t.day===today()&&t.done_by&&date(new Date(t.completed_at||0))===t.day}
function cloudTally(){
  const r=cloudRewards;
  const earned=(r?.awards||[]).filter(a=>a.active).map(a=>({
    ...a,item:Object.hasOwn(collectibleArtwork,a.key)?collectibleArtwork[a.key]:null,
  }));
  return {r:{redemptions:r?.redemptions||[]},earned,...(r?.totals||{balance:0,shared:0,bonus:0,streak:0})};
}
function tally(){if(!preview)return cloudTally();let r=R(),earned=Object.values(r.earned).filter(e=>e.active),byDay={};for(let e of earned.filter(e=>e.shared)){(byDay[e.day]??=[]).push(e)}let days=Object.keys(byDay).sort(),bonus=0,streak=0,prevDay='';for(let d of days){let all=tasks.filter(t=>t.owner==='both'&&(t.day===d||t.moved_from?.includes(d)));let full=all.length>0&&all.every(t=>t.day===d&&t.done_by&&byDay[d].some(e=>e.task===t.id));if(full){bonus+=2;streak=prevDay===shift(d,-1)?streak+1:1;if(streak%7===0)bonus+=5;prevDay=d}else{streak=0;prevDay=''}}let shared=earned.filter(e=>e.shared).length;let spent=r.redemptions.reduce((a,b)=>a+b.cost,0);return{r,earned,shared,bonus,balance:shared+bonus-spent,streak:prevDay===today()||prevDay===shift(today(),-1)?streak:0}}
function earn(t,done){if(!preview)return;let r=R();let key=t.id+'|'+t.day;let existing=r.earned[key];if(!done){if(existing)existing.active=false;t.archived=false;put('tasks',tasks)}else if(eligible(t)){if(existing){existing.active=true}else{let item=prizes[Math.floor(Math.random()*prizes.length)];r.earned[key]={task:t.id,day:t.day,winner:t.done_by,shared:t.owner==='both',item,active:true}}}put(v14Key,r)}
const baseMutate14=mutate;
mutate=async function(op,p){
  const result=await baseMutate14(op,p);
  if(!result||op!=='toggle')return result;
  const task=tasks.find(t=>t.id===p.id);
  if(!task)return result;
  if(preview)earn(task,p.done);
  if(p.done&&(preview||result.changed)){
    const awarded=preview?eligible(task):cloudRewards.awards.some(a=>a.task===task.id&&a.active);
    const text=awarded?(task.owner==='both'?'Great teamwork! +1 Together Point':'Nice work! Collectible unlocked!')
      :'Nice work! Task completed.';
    celebrate(text,tasks.filter(x=>x.day===today()).every(x=>x.done_by));
  }
  draw();
  return result;
};
// Whole-row tap, accessible action icons, and pointer swipes. All layouts use the same row factory.
const baseRow14=row;row=function(t){let r=baseRow14(t);let allowed=mark(t),canEdit=edit(t);let meta=r.querySelector('.taskmeta');if(t.owner==='pogi'){meta.querySelector('.tag').insertAdjacentHTML('afterbegin',shield)}if(t.owner==='both'){let tag=meta.querySelector('.tag');tag.prepend(document.createRange().createContextualFragment(familyIcon))}let note=meta.querySelector('span:last-child');if(note&&note!==meta.querySelector('.prioritytag')&&!t.moved&&!t.done_by&&!t.moved_from?.length)note.remove();let move=r.querySelector('.move');if(move){move.innerHTML='<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-12 5h7m-3-3 3 3-3 3"/></svg>';move.setAttribute('aria-label','Move to next day');move.onclick=e=>{e.stopPropagation();requestMove(t)}}let more=r.querySelector('.more');if(more){more.textContent='✎';more.setAttribute('aria-label','Edit task');more.onclick=e=>{e.stopPropagation();openEditor(t)}}if(allowed&&!busy){r.classList.add('tap14');r.tabIndex=0;r.setAttribute('role','group');r.setAttribute('aria-label',t.title);r.addEventListener('click',e=>{if(e.target.closest('button')||r.dataset.swiped==='1')return;mutate('toggle',{id:t.id,done:!t.done_by,...taskVersion(t)})});r.addEventListener('keydown',e=>{if(e.target===r&&(e.key==='Enter'||e.key===' ')){e.preventDefault();mutate('toggle',{id:t.id,done:!t.done_by,...taskVersion(t)})}})}let start=null;let hint=document.createElement('div');hint.className='swipeHint';r.append(hint);r.addEventListener('pointerdown',e=>{if(e.target.closest('button')||(!allowed&&!canEdit)||busy)return;start={x:e.clientX,y:e.clientY,id:e.pointerId};});r.addEventListener('pointermove',e=>{if(!start)return;let x=e.clientX-start.x,y=e.clientY-start.y;if(Math.abs(y)>18&&Math.abs(y)>Math.abs(x)){start=null;return}if(Math.abs(x)>15&&Math.abs(x)>Math.abs(y)){r.dataset.swiped='1';r.setPointerCapture(e.pointerId);let valid=x<0?canEdit:allowed&&!t.done_by&&!t.moved;hint.innerHTML=valid?(x<0?'<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2m3 0-1 15H6L5 6m4 4v7m6-7v7"/></svg>':'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-12 5h7m-3-3 3 3-3 3"/></svg>'):lockSVG;hint.className='swipeHint visible '+(x<0?'left':'right');hint.style.width=Math.min(Math.abs(x),85)+'px'}});function end(e){if(!start){hint.className='swipeHint';return}let x=e.clientX-start.x;start=null;hint.className='swipeHint';if(Math.abs(x)>65&&r.dataset.swiped==='1'){if(x<0&&canEdit)ask14('Delete this task?',t.title,()=>mutate('delete',{id:t.id,...taskVersion(t)}));else if(x>0&&allowed&&!t.done_by&&!t.moved)requestMove(t)}setTimeout(()=>delete r.dataset.swiped,350)}r.addEventListener('pointerup',end);r.addEventListener('pointercancel',()=>{start=null;hint.className='swipeHint';setTimeout(()=>delete r.dataset.swiped,350)});return r};
function requestMove(t){let d=shift(t.day,1);ask14('Move to next day?',`${t.title} → ${new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'})}`,()=>mutate('carry',{id:t.id,day:d,...taskVersion(t)}))}
// Archived tasks stay in history and in accomplishment counts.
const baseDraw14=draw;draw=function(){baseDraw14();document.querySelectorAll('[data-person=pogi] .avatar,[data-owner=pogi] .avatar').forEach(el=>el.innerHTML=shield);if(actor==='pogi'&&!locked)$('avatar').innerHTML=shield;root.dataset.locked=locked?'yes':'no';root.dataset.actor=actor||'pogi';let a=actor||'pogi';if(locked)return;const t=tally();let daily=k=>t.earned.filter(e=>e.day===today()&&e.winner===k).length;let pp=daily('pogi'),gg=daily('ganda');$('racePlayers').replaceChildren(...['pogi','ganda'].map(k=>{let b=document.createElement('div');b.className='racePlayer '+k;let n=document.createElement('b');n.textContent=names[k];let strong=document.createElement('strong');strong.textContent=daily(k);b.append(n,strong);return b}));$('raceMessage').textContent=pp===gg?'Neck and neck! Every little win counts.':`${names[pp>gg?'pogi':'ganda']} leads by ${Math.abs(pp-gg)} — habol na!`;const rewards=rewardOptions(t),next=rewards.find(r=>r.cost>t.balance)||rewards.at(-1);$('nextReward').textContent=next?`${t.balance} Together Points · ${next.name} ${t.balance>=next.cost?'ready!':`${next.cost-t.balance} to go`}`:`${t.balance} Together Points`;if(modal.open&&!rewardDraft)renderRewards()};
const escape14=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function monthly14(t){let m=today().slice(0,7),last=shift(m+'-01',-1).slice(0,7);function counts(month){return ['pogi','ganda'].map(k=>t.earned.filter(e=>e.winner===k&&e.day.startsWith(month)).length)}function winner(v){return v[0]===v[1]?(v[0]?'Tie':'No winner yet'):escape14(names[v[0]>v[1]?'pogi':'ganda'])}let personal=['pogi','ganda'].map(k=>t.earned.filter(e=>!e.shared&&e.winner===k&&e.day.startsWith(m)).length);let streak=['pogi','ganda'].map(k=>{let ds=[...new Set(t.earned.filter(e=>e.winner===k&&e.day.startsWith(m)).map(e=>e.day))].sort(),n=0,best=0,prev='';for(let d of ds){n=d===shift(prev||'1900-01-01',1)?n+1:1;best=Math.max(best,n);prev=d}return best});let shared=t.earned.filter(e=>e.shared&&e.day.startsWith(m)).length;return `<div class="monthlyList"><p>Productivity Champion <b>${winner(personal)}</b></p><p>Consistency Champion <b>${winner(streak)}</b></p><p>Teamwork <b>${shared} shared wins</b></p><p>Last Month's Collector <b>${winner(counts(last))}</b></p></div>`}
let rewardDraft=false;
function renderRewards(){
  const t=tally(),rewards=rewardOptions(t),month=today().slice(0,7);
  const counts=['pogi','ganda'].map(k=>t.earned.filter(e=>e.winner===k&&e.day.startsWith(month)).length);
  const lead=counts[0]===counts[1]?'Tie':names[counts[0]>counts[1]?'pogi':'ganda'];
  const monthLabel=new Date(today()+'T12:00:00').toLocaleDateString('en-US',{month:'long'});
  $('rewardContent').innerHTML=`
    <section class="rewardHero"><small>TOGETHER POINTS</small><strong>${t.balance}</strong>
      <span>${t.shared} task points + ${t.bonus} bonus · ${t.streak}-day streak</span>
      <p>Real treats, funded by you both. Redeem only when you agree.</p></section>
    <h3>Real-Life Rewards</h3><div class="rewardGrid">${rewards.map((r,i)=>{
      const enough=t.balance>=r.cost;
      return `<article class="rewardTile"><div class="rewardArt">${art(r.art)}</div><b>${escape14(r.name)}</b>
        <small>₱${r.budget} budget · ${r.cost} pts</small>
        <div class="rewardTrack"><i style="width:${Math.max(0,Math.min(100,t.balance/r.cost*100))}%"></i></div>
        <button data-redeem="${i}" ${enough&&canWrite()?'':'disabled'}>${enough?'Redeem':`${r.cost-t.balance} to go`}</button></article>`;
    }).join('')}</div>
    <button class="setting" id="editRewards" ${rewards.length&&canWrite()?'':'disabled'}>Customize Rewards</button>
    <h3>Monthly Race · ${monthLabel}</h3><div class="award14">${art('trophy')}<div>
      <b>${escape14(lead)}${lead==='Tie'?'':' leads'}</b>
      <p>${escape14(names.pogi)} ${counts[0]} · ${escape14(names.ganda)} ${counts[1]}</p>
      <small>Most collectibles this month</small></div></div>${monthly14(t)}
    <h3>Our Collection (${t.earned.length})</h3>
    <div class="rewardGrid">${t.earned.length?t.earned.slice().reverse().map(e=>{
      const item=e.item||prizes[8];
      return `<article class="rewardTile"><div class="rewardArt">${art(item[2])}</div>
        <b>${escape14(item[0])}</b><small>${escape14(item[1])} · ${escape14(names[e.winner]||e.winner)}</small></article>`;
    }).join(''):'<p class="sub">Complete a task to unlock your first collectible.</p>'}</div>
    <h3>Redeemed Rewards</h3>${t.r.redemptions.length?t.r.redemptions.map(e=>
      `<p class="sub">${escape14(e.name)} · ${e.cost} points · ${escape14(e.day)}${e.status==='cancelled'?' · Cancelled':''}</p>`
    ).join(''):'<p class="sub">No rewards redeemed yet.</p>'}
    <p class="sub">Virtual collectibles have no cash value. Rewards are self-funded.${preview?' Preview data stays on this device.':''}</p>`;
  document.querySelectorAll('[data-redeem]').forEach(b=>b.onclick=()=>{
    const r=rewards[Number(b.dataset.redeem)];
    $('rewardError').textContent='';
    ask14('Redeem together?',`${r.name} · ${r.cost} points · budget ₱${r.budget}`,async()=>{
      if(!canWrite())return;
      if(preview){
        const now=tally();
        if(now.balance<r.cost)return;
        now.r.redemptions.push({name:r.name,cost:r.cost,day:today()});
        put(v14Key,now.r);
        draw();
        celebrate('Date unlocked! Enjoy your time together.',true);
      }else{
        const result=await mutate('redeem',{id:r.id,expected_updated_at:r.updated_at});
        if(result?.changed)celebrate('Date unlocked! Enjoy your time together.',true);
      }
    });
  });
  $('editRewards').onclick=()=>editCatalog(rewards);
}
function editCatalog(rewards){
  $('rewardError').textContent='';
  rewardDraft=true;
  const div=document.createElement('div');
  div.innerHTML='<h3>Customize Rewards</h3>'+rewards.map((r,i)=>
    `<label for="rn${i}">${escape14(r.name)}</label><input id="rn${i}" maxlength="50" value="${escape14(r.name)}">
      <div class="rewardEdit"><label>Points<input id="rp${i}" type="number" min="1" value="${r.cost}"></label>
      <label>Budget (PHP)<input id="rb${i}" type="number" min="0" value="${r.budget}"></label></div>`
  ).join('')+'<button class="save" id="saveRewards">Save Rewards</button><button class="setting" id="cancelRewards">Cancel</button>';
  $('rewardContent').replaceChildren(div);
  $('cancelRewards').onclick=()=>{rewardDraft=false;$('rewardError').textContent='';renderRewards()};
  $('saveRewards').onclick=async()=>{
    if(!canWrite()){
      $('rewardError').textContent='Reconnect before saving rewards.';
      return;
    }
    $('rewardError').textContent='';
    const out=rewards.map((r,i)=>({
      id:r.id,name:$('rn'+i).value.trim()||r.name,cost:Math.max(1,Math.round(+$('rp'+i).value||1)),
      budget:Math.max(0,Math.round(+$('rb'+i).value||0)),expected_updated_at:r.updated_at,
    }));
    if(preview){
      const ledger=R();
      ledger.rewards=out.map((r,i)=>[r.name,r.cost,r.budget,rewards[i].art]);
      put(v14Key,ledger);
    }else{
      const changed=out.filter((r,i)=>r.name!==rewards[i].name||r.cost!==rewards[i].cost||r.budget!==rewards[i].budget);
      if(changed.length&&!await mutate('save_rewards',{rewards:changed}))return;
    }
    rewardDraft=false;
    draw();
  };
}
function showRewards(){if(locked)return;rewardDraft=false;$('rewardError').textContent='';renderRewards();modal.showModal()}
$('openRewards').onclick=showRewards;
$('closeRewards').onclick=()=>modal.close();
$('menuRewards').onclick=()=>menu(showRewards);
$('menuTomorrow').onclick=()=>menu(()=>{day=shift(today(),1);draw()});
$('menuClear').onclick=()=>menu(()=>ask14(
  'Clear completed tasks?','Completed tasks will be hidden from Today but remain in your history and scores.',
  ()=>mutate('archive',{})
));
// Keep a stable visible identifier on each row for archive filtering and test automation.
const rowWithId=row;row=function(t){let r=rowWithId(t);r.dataset.taskId=t.id;if(t.archived&&t.done_by&&day===today())r.hidden=true;return r};
// Profiles are always selected at launch, before showing household tasks.
const authBase=openAuth;openAuth=function(m='switch'){authBase(m);if(preview&&m==='switch'&&locked){target=null;$('authTitle').textContent='Choose Your Profile';$('pinHint').textContent='Enter your personal four-digit PIN.';$('pinSubmit').disabled=true;$('pinError').textContent='';document.querySelectorAll('[data-person]').forEach(b=>b.classList.remove('active'))}};document.querySelectorAll('[data-person]').forEach(b=>{let old=b.onclick;b.onclick=()=>{old?.();if(target)$('pinSubmit').disabled=false}});const pinOld=$('pinForm').onsubmit;$('pinForm').onsubmit=e=>{if(!target){e.preventDefault();return}pinOld(e);if(!locked){$('pinSubmit').disabled=false;draw()}};const personBase=person;person=function(k){personBase(k);$('pinSubmit').disabled=false};
quotes.push('Make room for little joys.','Kindness is productive too.','One small win is still a win.','A calmer home starts with one task.','You are building something good together.','Do what you can with what you have.','Celebrate effort, not just results.','A fresh day is a fresh chance.','Less rushing, more living.','Rest is part of progress.','Small habits shape big days.','Teamwork makes the ordinary special.','Start where you are.','Keep going at your own pace.','Choose progress over pressure.','A tidy moment can change a day.','Together is a good place to be.','Make the next step easy.','Every finished task frees a little time.','Today is worth showing up for.','One thing at a time.','Good things grow with patience.','Make time for a smile.','Little steps make lovely memories.','Finish what matters, leave room for life.','A shared goal brings you closer.','Be gentle with yourself today.');
// Consistent capitalization in the preferences sheet, without uppercasing user input.
for(let n of $('prefs').querySelectorAll('label,h2,h3,button,option')){if(n.children.length===0)n.textContent=n.textContent.replace(/\b[a-z]/g,x=>x.toUpperCase())}
// Existing app's profile settings are preserved; reward backup included in local export.
if($('quickVisibility').querySelector('option[value="show"]'))$('quickVisibility').querySelector('option[value="show"]').textContent='Show Quick Add';
if($('quickVisibility').querySelector('option[value="hide"]'))$('quickVisibility').querySelector('option[value="hide"]').textContent='Hide Quick Add';
$('export').onclick=()=>{if(locked)return;let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(preview?{version:14,tasks,rewards:R()}:{version:2,tasks,rewards:cloudRewards},null,2)],{type:'application/json'}));a.download='DailyDone-backup-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
function validRewardBackup(r){return r&&Array.isArray(r.redemptions)&&r.redemptions.every(e=>typeof e.name==='string'&&Number.isSafeInteger(e.cost)&&e.cost>0&&typeof e.day==='string')&&r.earned&&typeof r.earned==='object'&&Object.values(r.earned).every(e=>typeof e.day==='string'&&typeof e.task==='string'&&['pogi','ganda'].includes(e.winner)&&Array.isArray(e.item)&&prizes.some(p=>JSON.stringify(p)===JSON.stringify(e.item)))&&(!r.rewards||Array.isArray(r.rewards)&&r.rewards.length===stockRewards.length&&r.rewards.every((v,i)=>Array.isArray(v)&&typeof v[0]==='string'&&Number.isSafeInteger(v[1])&&v[1]>0&&Number.isSafeInteger(v[2])&&v[2]>=0&&v[3]===stockRewards[i][3]))};const oldRestore14=$('backup').onchange;$('backup').onchange=async()=>{let file=$('backup').files[0];if(!file)return;let data;try{data=JSON.parse(await file.text())}catch{};await oldRestore14();if(data?.version===14&&validRewardBackup(data.rewards)&&JSON.stringify(tasks)===JSON.stringify(data.tasks)){put(v14Key,data.rewards);draw()}};
let lastDay14=today();setInterval(()=>{if(today()!==lastDay14){if(day===lastDay14)day=today();lastDay14=today();draw()}},30000);
if(preview){locked=true;draw();openAuth()}else{draw()}
