'use strict';const $=x=>document.getElementById(x),C=window.DAILYDONE_CONFIG||{},preview=C.preview===true, names={pogi:'Pogi',ganda:'Ganda',both:'Both'},K='dd-couple-review:';const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(K+k))??d}catch{return d}},put=(k,v)=>localStorage.setItem(K+k,JSON.stringify(v));const date=d=>{d=d||new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`},today=()=>preview?date():new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),shift=(s,n)=>{let d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return date(d)},id=()=>crypto.randomUUID();
let tasks=preview?get('tasks',[]):[],actor=preview?get('actor','pogi'):null,day=today(),filter='mine',sort=get('sort','priority'),priority=2,hide=false,locked=false,owner=actor,target=actor,editing=null,mode='switch',attempts=0,blocked=0,busy=false;
const seed=()=>[['Follow up pending accounts','pogi',null,3],['Prepare tomorrow’s class','ganda',null,3],['Wash the dishes','both',null,2],['Send client quotations','pogi','pogi',2],['Prepare lesson materials','ganda','ganda',1],['Pay electricity bill','both','ganda',3],['Take out the trash','pogi',null,1],['Buy household supplies','both',null,1]].map(([title,owner,done_by,priority],i)=>({id:id(),title,owner,done_by,priority,moved_from:[],day:today(),created_by:i%2?'ganda':'pogi',created_at:new Date(Date.now()+i).toISOString()}));
if(preview&&!get('v14Migrated',false)){let oldSeed=seed();if(tasks.length===oldSeed.length&&oldSeed.every(z=>tasks.some(t=>t.title===z.title&&t.owner===z.owner&&t.done_by===z.done_by&&t.priority===z.priority&&!t.moved_from?.length))){tasks=[];put('tasks',tasks)}put('v14Migrated',true)};let role=null,cloud=null,cloudRewards=null,cloudState='',cloudLive=false,newTaskId;if(!preview)locked=true
const canWrite=()=>!locked&&!busy&&!!actor&&(preview||cloud?.canMutate());
const mark=t=>!t.moved&&canWrite()&&(t.owner===actor||t.owner==='both'),edit=t=>!t.moved&&canWrite()&&t.created_by===actor&&!t.done_by;const lockSVG='<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',checkSVG='<svg viewBox="0 0 24 24"><path d="m5 12 4 4 10-10"/></svg>';function msg(s){$('status').textContent=s}function stat(a){let n=a.filter(t=>t.done_by).length;return {n,total:a.length,pct:a.length?Math.round(n/a.length*100):0}}
const level=t=>[1,2,3].includes(Number(t.priority))?Number(t.priority):2, levelNames={1:'Low',2:'Medium',3:'High'};const quotes=['Small steps today make tomorrow lighter.','Progress, not perfection.','Make time for what matters most.','A little effort every day goes a long way.','One task at a time is still progress.','Together, ordinary days become meaningful.','Celebrate the small wins.'];function row(t){let r=document.createElement('article');r.className='task owner-'+t.owner+(t.done_by?' complete':'')+(t.moved?' moved':'');let b=document.createElement('button');b.className='check'+(t.done_by?' checked':'');b.disabled=!mark(t)||busy;b.setAttribute('aria-label',(!mark(t)?'Locked: ':t.done_by?'Reopen ':'Complete ')+t.title);b.innerHTML=t.moved?'↪':t.done_by?checkSVG:!mark(t)?lockSVG:'';b.onclick=()=>mark(t)&&mutate('toggle',{id:t.id,done:!t.done_by,...taskVersion(t)});let body=document.createElement('div');body.className='taskbody';let title=document.createElement('div');title.className='tasktitle';title.textContent=t.title;let meta=document.createElement('div');meta.className='taskmeta';let tag=document.createElement('span');tag.className='tag '+t.owner;tag.textContent=names[t.owner];let note=document.createElement('span');note.textContent=t.moved?'Carried forward':t.done_by?'Done by '+names[t.done_by]:mark(t)?'Tap to complete':'View only · '+names[t.owner]+' can complete';if(!t.moved&&t.moved_from?.length&&!t.done_by){note.textContent='Moved from earlier day';note.classList.add('carrynote');}if(t.day!==day)note.textContent+=' · '+t.day;let lv=document.createElement('span');lv.className='prioritytag l'+level(t);lv.textContent='L'+level(t)+' · '+levelNames[level(t)];meta.append(tag,lv,note);body.append(title,meta);if(!t.done_by&&!t.moved&&mark(t)){let mv=document.createElement('button');mv.className='move';let dest=t.day<today()?today():shift(t.day,1);mv.textContent=t.day<today()?'↪ Move to today':'↪ Move to next day';mv.setAttribute('aria-label',mv.textContent+' '+t.title);mv.disabled=busy;mv.onclick=()=>mutate('carry',{id:t.id,day:dest,...taskVersion(t)});body.append(mv)}r.append(b,body);if(edit(t)){let m=document.createElement('button');m.className='more';m.textContent='⋯';m.setAttribute('aria-label','Edit '+t.title);m.onclick=()=>openEditor(t);r.append(m)}return r}
function draw(){let a=actor||'pogi';document.documentElement.dataset.actor=a;let hour=new Date().getHours();$('greeting').textContent=(hour<12?'Good morning':hour<18?'Good afternoon':'Good evening')+', '+names[a]+'!';let qIndex=Math.floor(Date.parse(today()+'T00:00:00Z')/86400000)%quotes.length;$('quote').textContent=quotes[qIndex];$('partnerFilter').textContent=names[a==='pogi'?'ganda':'pogi'];$('profileName').textContent=locked?'Locked':names[a];$('avatar').textContent=locked?'–':names[a][0];$('avatar').className='avatar '+(a==='ganda'?'g':'p');$('lock').textContent=locked?'Unlock profile':'Lock profile';$('dayLabel').textContent=day===today()?'Today':day===shift(today(),-1)?'Yesterday':day===shift(today(),1)?'Tomorrow':'Selected day';$('dateLabel').textContent=new Date(day+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'long',day:'numeric',year:'numeric'});let list=tasks.filter(t=>t.day===day).concat(tasks.filter(t=>t.day!==day&&(t.moved_from||[]).includes(day)).map(t=>({...t,day,done_by:null,moved:true}))),s=stat(list);$('ring').style.setProperty('--progress',s.pct);$('pct').textContent=s.pct+'%';$('heroTitle').textContent=s.total&&s.n===s.total?'All done, together!':'Little wins add up.';$('heroSummary').textContent=`${s.n} of ${s.total} tasks complete`;$('heroRemain').textContent=`${s.total-s.n} still to do`;let sh=stat(list.filter(t=>t.owner==='both'));$('sharedStat').textContent=`Shared ${sh.n}/${sh.total}`;for(let k of ['pogi','ganda']){let p=stat(list.filter(t=>t.owner===k)),j=k[0];$(j+'Pct').textContent=p.total?p.pct+'%':'—';$(j+'Bar').style.width=p.pct+'%';$(j+'Count').textContent=`${p.n}/${p.total} personal tasks`}$('listTitle').textContent=day===today()?"Today's tasks":'Tasks for this day';$('listSub').textContent=locked?'Unlock to change tasks.':filter==='mine'?'Your individual + shared tasks.':'Tap an assigned task to complete it.';$('allCount').textContent=list.length;$('hideDone').textContent=hide?'Show done':'Hide done';document.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('active',b.dataset.filter===filter));let partner=a==='pogi'?'ganda':'pogi';let match=t=>(filter==='all'||filter==='mine'&&(t.owner===a||t.owner==='both')||filter==='personal'&&t.owner===a||filter==='partner'&&t.owner===partner||filter==='both'&&t.owner==='both')&&(!hide||!t.done_by);let compare=(a,b)=>Number(!!a.moved)-Number(!!b.moved)||Number(!!a.done_by)-Number(!!b.done_by)||(sort==='priority'?level(b)-level(a):sort==='low'?level(a)-level(b):sort==='recent'?b.created_at.localeCompare(a.created_at):sort==='name'?a.title.localeCompare(b.title):0)||a.created_at.localeCompare(b.created_at);let v=list.filter(match).sort(compare);$('tasks').replaceChildren(...v.map(row));if(!v.length){let e=document.createElement('div');e.className='empty';e.textContent='No tasks in this view.';$('tasks').append(e)}let other=list.filter(t=>t.owner===partner&&(!hide||!t.done_by)).sort(compare);$('partnerSection').hidden=filter!=='mine'||!other.length;$('partnerSummary').textContent=names[partner]+'’s individual tasks · '+other.length;$('partnerTasks').replaceChildren(...other.map(row));let old=day===today()?tasks.filter(t=>t.day<day&&!t.done_by&&match(t)).sort(compare):[];$('earlier').hidden=!old.length;$('earlierTasks').replaceChildren(...old.map(row));$('quickAdd').disabled=$('voice').disabled=!canWrite();$('home').classList.toggle('selected',day===today());$('history').classList.toggle('selected',day!==today());$('syncLabel').textContent=preview?'Local preview':cloudState;document.querySelector('.connection').classList.toggle('live',cloudLive);$('focusSync').textContent=cloudState;$('focusSync').hidden=preview||cloudLive}
async function mutate(op,p){
  if(!canWrite())return false;
  busy=true;
  $('taskSaveError').textContent='';
  draw();
  try{
    let result;
    if(preview){
      let t=tasks.find(t=>t.id===p.id);
      const assigned=t&&(t.owner===actor||t.owner==='both');
      const editable=t&&t.created_by===actor&&!t.done_by;
      if(op==='toggle'){
        if(!assigned)throw Error('Not assigned to you.');
        t.done_by=p.done?actor:null;
        t.completed_at=p.done?new Date().toISOString():null;
      }else if(op==='carry'){
        if(!assigned||t.done_by||p.day<=t.day)throw Error('Only an assigned unfinished task can be moved forward.');
        t.moved_from=[...new Set([...(t.moved_from||[]),t.day])];
        t.day=p.day;
      }else if(op==='add')tasks.push({...p,created_by:actor,created_at:new Date().toISOString(),done_by:null});
      else if(op==='edit'){
        if(!editable)throw Error('Only the creator can edit an unfinished task.');
        Object.assign(t,p);
      }else if(op==='delete'){
        if(!editable)throw Error('Only the creator can delete an unfinished task.');
        tasks=tasks.filter(x=>x.id!==p.id);
      }else if(op==='archive'){
        for(const t of tasks)if(t.day===today()&&t.done_by&&(t.owner===actor||t.owner==='both'))t.archived=true;
      }
      put('tasks',tasks);
      result=true;
    }else{
      result=await cloud.mutate(op,p);
      if(!result)return false;
    }
    if(op==='toggle')msg(p.done?'Task completed.':'Task reopened.');
    else if(op==='carry')msg('Task moved to '+p.day+'.');
    else if(['add','edit','delete'].includes(op))msg(op==='delete'?'Task deleted.':'Task saved.');
    return result;
  }catch(error){
    msg(error.message);
    if($('editor').open)$('taskSaveError').textContent=error.message;
    if($('rewardPanel')?.open)$('rewardError').textContent=error.message;
    return false;
  }finally{
    busy=false;
    draw();
  }
}
function taskVersion(t){return preview?{}:{expected_updated_at:t.updated_at}}
function assign(k){owner=k;document.querySelectorAll('[data-owner]').forEach(b=>b.classList.toggle('active',b.dataset.owner===k));$('assignmentNote').textContent=k==='both'?'Either of you can complete this shared task. It counts once in Together.':`Only ${names[k]} can mark this task done. Both can see it.`}function setPriority(n){priority=Number(n);document.querySelectorAll('[data-priority]').forEach(b=>{b.classList.toggle('active',Number(b.dataset.priority)===priority);b.setAttribute('aria-pressed',Number(b.dataset.priority)===priority)})}function openEditor(t=null,voice=false){if(!canWrite())return;editing=t;newTaskId=t?null:id();$('taskSaveError').textContent='';$('editorTitle').textContent=t?'Edit task':'New task';$('taskInput').value=t?t.title:'';$('template').value='';setPriority(t?level(t):2);$('taskDate').value=t?t.day:day;$('deleteTask').hidden=!t;$('voiceNote').textContent='Type or use your keyboard microphone.';assign(t?t.owner:actor);$('editor').showModal();if(voice)dictate()}
$('taskForm').onsubmit=async e=>{e.preventDefault();let title=$('taskInput').value.trim(),d=$('taskDate').value;if(!title||!d)return;if(await mutate(editing?'edit':'add',{id:editing?editing.id:newTaskId,title,owner,priority,day:d,...(editing?taskVersion(editing):{})})){$('editor').close();day=d;filter=owner===actor||owner==='both'?'mine':'all';hide=false;draw()}};$('deleteTask').onclick=async()=>{if(editing&&confirm('Delete this task?')&&await mutate('delete',{id:editing.id,...taskVersion(editing)}))$('editor').close()};function dictate(){let R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R){$('voiceNote').textContent='Browser mic unavailable. Use keyboard Dictation.';$('taskInput').focus();return}try{let r=new R();r.lang=get('lang','en-PH');r.onstart=()=>$('voiceNote').textContent='Listening…';r.onresult=e=>{$('taskInput').value=e.results[0][0].transcript;$('voiceNote').textContent='Review, choose an assignee, then save.'};r.onerror=()=>{$('voiceNote').textContent='Mic unavailable. Use keyboard Dictation or type.';$('taskInput').focus()};r.onend=()=>{if($('voiceNote').textContent==='Listening…')$('voiceNote').textContent='No speech captured. Try again.'};r.start()}catch{$('voiceNote').textContent='Use keyboard Dictation or type.'}}
$('template').onchange=()=>{if($('template').value)$('taskInput').value=$('template').value};document.querySelectorAll('[data-priority]').forEach(b=>b.onclick=()=>setPriority(b.dataset.priority));$('sortTasks').value=sort;$('sortTasks').onchange=()=>{sort=$('sortTasks').value;put('sort',sort);draw()};$('quickAdd').onclick=()=>openEditor();$('voice').onclick=()=>openEditor(null,true);$('dictate').onclick=dictate;document.querySelectorAll('[data-owner]').forEach(b=>b.onclick=()=>assign(b.dataset.owner));document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;draw()});document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());$('prev').onclick=()=>{day=shift(day,-1);draw()};$('next').onclick=()=>{day=shift(day,1);draw()};$('home').onclick=()=>{day=today();filter='mine';$('partnerSection').open=false;draw();scrollTo(0,0)};$('history').onclick=()=>{day=shift(today(),-1);draw();scrollTo(0,0)};$('hideDone').onclick=()=>{hide=!hide;draw()};
const pins=()=>get('pins',preview?{pogi:'1234',ganda:'5678'}:{});function person(k){target=k;document.querySelectorAll('[data-person]').forEach(b=>{b.classList.toggle('active',b.dataset.person===k);b.hidden=!preview&&b.dataset.person!==role});$('pin').value='';$('pinError').textContent=''}function openAuth(m='switch'){mode=m;person(actor||role||'pogi');$('authTitle').textContent=m==='setup'?'Set your PIN':m==='change'?'Change your PIN':locked?'Unlock profile':'Switch profile';$('authText').textContent=m==='setup'?'Create a 4-digit device PIN.':m==='change'?'Verify your current PIN first.':'Enter your 4-digit PIN to prevent accidental task changes.';$('pinSubmit').textContent=m==='setup'?'Save PIN':m==='change'?'Verify PIN':'Unlock profile';$('pinHint').textContent=preview?'Review only: Pogi 1234 · Ganda 5678':'PIN is a device lock, not your online password.';$('closeAuth').hidden=locked||m==='setup';if(!$('auth').open)$('auth').showModal()}
$('profile').onclick=()=>{if(actor)openAuth();else if(!preview&&!$('login').open)$('login').showModal()};$('lock').onclick=()=>{if(actor){locked=true;draw();openAuth()}};document.querySelectorAll('[data-person]').forEach(b=>b.onclick=()=>{if(preview&&mode==='switch')person(b.dataset.person)});$('closeAuth').onclick=()=>{if(!locked)$('auth').close()};$('auth').addEventListener('cancel',e=>{if(locked||mode==='setup')e.preventDefault()});$('pinForm').onsubmit=e=>{e.preventDefault();let pin=$('pin').value;if(Date.now()<blocked){$('pinError').textContent='Too many attempts. Wait 30 seconds.';return}if(mode==='setup'||mode==='new'){if(!/^\d{4}$/.test(pin))return;let p=pins();p[target]=pin;put('pins',p);actor=target;locked=false;filter='mine';$('partnerSection').open=false;$('auth').close();draw();return}if(pins()[target]!==pin){if(++attempts>=5){blocked=Date.now()+30000;attempts=0}$('pinError').textContent='Incorrect PIN. Try again.';return}attempts=0;if(mode==='change'){mode='new';$('authTitle').textContent='Set new PIN';$('authText').textContent='Choose a new 4-digit PIN.';$('pinSubmit').textContent='Save new PIN';$('pin').value='';return}actor=target;locked=false;filter='mine';$('partnerSection').open=false;if(preview)put('actor',actor);$('auth').close();draw()};
function theme(){let t=get('theme','auto');document.documentElement.dataset.theme=t==='auto'?(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'):t;$('theme').value=t}theme();$('theme').onchange=()=>{put('theme',$('theme').value);theme()};$('lang').value=get('lang','en-PH');$('lang').onchange=()=>put('lang',$('lang').value);$('settings').onclick=()=>{$('settingsSync').textContent=preview?'Local review data only. Cloud sync is not connected.':'Household sync requires internet. Offline changes are disabled.';$('restore').hidden=!preview;$('signOut').hidden=preview||!role;$('prefs').showModal()};$('changePin').onclick=()=>{if(!locked){$('prefs').close();openAuth('change')}};$('export').onclick=()=>{if(locked)return;let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({version:2,tasks},null,2)],{type:'application/json'}));a.download='DailyDone-backup-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};$('restore').onclick=()=>{if(preview&&!locked)$('backup').click()};$('backup').onchange=async()=>{try{let d=JSON.parse(await $('backup').files[0].text());if(!Array.isArray(d.tasks)||!d.tasks.every(t=>typeof t.title==='string'&&typeof t.id==='string'&&['pogi','ganda','both'].includes(t.owner)&&['pogi','ganda'].includes(t.created_by)&&(!t.done_by||['pogi','ganda'].includes(t.done_by))&&/^\d{4}-\d{2}-\d{2}$/.test(t.day)&&typeof t.created_at==='string'))throw Error('Invalid backup');if(confirm('Replace local tasks?')){tasks=d.tasks;put('tasks',tasks);draw()}}catch(e){msg(e.message)}$('backup').value=''};
if(preview){
  window.addEventListener('storage',e=>{
    if(e.key===K+'tasks'||e.key===K+'rewardLedger14'){tasks=get('tasks',[]);draw()}
  });
}else{
  let signature='';
  let cloudHasUser=false;
  let loginPending=false;
  function clearHousehold(authenticated){
    cloudHasUser=authenticated;
    role=null;
    actor=null;
    locked=true;
    editing=null;
    $('taskInput').value='';
    $('rewardContent').replaceChildren();
    $('racePlayers').replaceChildren();
    $('raceMessage').textContent='';
    $('nextReward').textContent='';
    tasks=[];
    cloudRewards=null;
    signature='';
    for(const dialog of document.querySelectorAll('dialog[open]:not(#login)'))dialog.close();
    $('loginSignOut').hidden=!authenticated;
    $('loginForm').hidden=authenticated;
    $('loginError').textContent='';
    if(!$('login').open)$('login').showModal();
    draw();
  }
  cloud=createDailyDoneCloud({
    config:C,
    onIdentity:clearHousehold,
    onSnapshot(snapshot){
      const next=JSON.stringify([snapshot.role,snapshot.tasks,snapshot.rewards]);
      if(signature===next)return;
      signature=next;
      tasks=snapshot.tasks;
      cloudRewards=snapshot.rewards;
      role=snapshot.role;
      $('loginError').textContent='';
      if($('login').open)$('login').close();
      if(!actor){
        actor=role;
        locked=true;
        openAuth(pins()[actor]?'switch':'setup');
      }
      draw();
    },
    onStatus(state,live){
      if(cloudState===state&&cloudLive===live)return;
      cloudState=state;
      cloudLive=live;
      draw();
    },
    onError(message){
      $('loginError').textContent=message;
      if(!role&&!$('login').open)$('login').showModal();
    },
  });
  $('login').addEventListener('cancel',e=>e.preventDefault());
  $('signIn').disabled=true;
  $('loginForm').onsubmit=async e=>{
    e.preventDefault();
    if(loginPending||cloudHasUser)return;
    loginPending=true;
    $('signIn').disabled=true;
    $('loginError').textContent='';
    try{await cloud.signIn($('email').value.trim(),$('password').value)}
    catch(error){$('loginError').textContent=error.message}
    finally{$('password').value='';loginPending=false;$('signIn').disabled=false}
  };
  $('signOut').onclick=$('loginSignOut').onclick=async ()=>{
    try{await cloud.signOut()}
    catch(error){$('loginError').textContent=$('settingsSync').textContent=error.message;msg(error.message)}
  };
  document.addEventListener('DOMContentLoaded',async ()=>{
    if(!$('login').open)$('login').showModal();
    $('signIn').disabled=!await cloud.start();
  });
}
draw();
if('serviceWorker'in navigator&&location.protocol!=='file:'){
  let worker=navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(worker&&worker!==navigator.serviceWorker.controller)location.reload();
    worker=navigator.serviceWorker.controller;
  });
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});
}
