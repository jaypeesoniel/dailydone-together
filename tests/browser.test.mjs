import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile, cp } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { chromium } from 'playwright';

const host='https://example.supabase.co';
const [pogi,ganda,outsider,household]=Array.from({length:4},randomUUID);
const db=new PGlite();
const sockets=new Set();
const renewals=[];
const realtimeTokens=[];
const requests=[];
let browser, server, working, origin, rejectSnapshotFor, loseOperation;
let pageErrors=[];
let outages=new Set();
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*',
  'Access-Control-Allow-Methods':'POST, GET, OPTIONS'};
const type={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',
  webmanifest:'application/manifest+json',png:'image/png'};

before(async()=>{
  const baseline=await readFile('tests/audited-schema.sql','utf8');
  await db.exec(baseline);
  for(const [uid,key] of [[pogi,'pogi'],[ganda,'ganda']]){
    await db.query('insert into auth.users values ($1)',[uid]);
    await db.query('insert into public.profiles (id,profile_key,display_name) values ($1,$2,$2)',[uid,key]);
  }
  await db.query('insert into auth.users values ($1)',[outsider]);
  await db.query("insert into public.households (id,name,created_by) values ($1,'Household',$2)",[household,pogi]);
  await db.query('insert into public.household_members (household_id,user_id) values ($1,$2),($1,$3)',[household,pogi,ganda]);
  await db.exec(await readFile('supabase/migrations/20261212010000_cloud_sync_rewards.sql','utf8'));
  working=await mkdtemp(join(tmpdir(),'dailydone-test-'));
  execFileSync(process.execPath,['scripts/build.mjs'],{env:{...process.env,
    DAILYDONE_SUPABASE_URL:host,DAILYDONE_OUTPUT_DIR:join(working,'prod'),
    DAILYDONE_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test'}});
  await cp(join(working,'prod'),join(working,'pwa'),{recursive:true});
  server=createServer(async(req,res)=>{
    const [,prefix,...parts]=new URL(req.url,'http://localhost').pathname.split('/');
    const file=parts.join('/')||'index.html';
    const dir=prefix==='preview'?resolve('.'):join(working,prefix);
    try{
      const data=await readFile(join(dir,file));
      res.writeHead(200,{'Content-Type':type[file.split('.').at(-1)]||'text/plain','Cache-Control':'no-store'});
      res.end(data);
    }catch{res.writeHead(404).end('unavailable');}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
}, {timeout:30000});
after(async()=>{
  await browser?.close();
  await new Promise(r=>server?server.close(r):r());
  await db.close();
  if(working)await rm(working,{recursive:true,force:true});
});

function uidFrom(token){
  return token?JSON.parse(Buffer.from(token.split('.')[1],'base64url')).sub:null;
}
function fakeSession(uid){
  const expires=Math.floor(Date.now()/1000)+3600;
  const jwt=Buffer.from(JSON.stringify({sub:uid,exp:expires,role:'authenticated',token:randomUUID()})).toString('base64url');
  return {access_token:'eyJhbGciOiJIUzI1NiJ9.'+jwt+'.test',refresh_token:uid,
    expires_in:3600,expires_at:expires,token_type:'bearer',user:{id:uid,aud:'authenticated',role:'authenticated'}};
}
async function rpc(uid, name, body){
  return db.transaction(async tx=>{
    await tx.exec('set local role authenticated');
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[uid]);
    const sql=name==='dd_snapshot'?'select public.dd_snapshot() s':'select public.dd_mutate($1,$2) s';
    const args=name==='dd_snapshot'?[]:[body.operation,JSON.stringify(body.payload)];
    return (await tx.query(sql,args)).rows[0].s;
  });
}
function send(socket, topic, event, payload, ref=null, joinRef=socket.joinRef){
  socket.ws.send(JSON.stringify([joinRef,ref,topic,event,payload]));
}
function invalidate(){
  for(const socket of sockets){
    if(socket.topic&&!outages.has(socket.uid))send(socket,socket.topic,'broadcast',{type:'broadcast',event:'changed',payload:{}});
  }
}
async function openContext(options={}){
  const context=await browser.newContext({serviceWorkers:'block',...options});
  await context.route(host+'/**',async route=>{
    const req=route.request(),url=new URL(req.url());
    const body=req.postDataJSON()||{};
    const respond=async(json,status=200)=>route.fulfill({status,json,headers:cors});
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
    if(url.pathname==='/auth/v1/token'){
      if(url.searchParams.get('grant_type')==='refresh_token'){
        renewals.push(body.refresh_token);
        return respond(fakeSession(body.refresh_token));
      }
      if(body.password!=='test-only')return respond({message:'Invalid login credentials',code:'invalid_credentials'},400);
      const uid={pogi,ganda,outsider}[body.email.split('@')[0]];
      return respond(fakeSession(uid));
    }
    if(url.pathname==='/auth/v1/logout')return route.fulfill({status:204,headers:cors});
    const name=url.pathname.split('/').at(-1);
    const uid=uidFrom(req.headers().authorization?.split(' ')[1]);
    requests.push({uid,name,operation:body.operation,request:body.payload?.request_id});
    if(name==='dd_snapshot'&&uid===rejectSnapshotFor){
      rejectSnapshotFor=null;
      return respond({message:'Expired test token',code:'PGRST301'},401);
    }
    try{
      const s=await rpc(uid,name,body);
      if(s.changed)invalidate();
      if(body.operation&&body.operation===loseOperation){
        loseOperation=null;
        return route.abort('connectionreset');
      }
      return respond(s);
    }catch(error){
      return respond({message:error.message,code:error.code},error.code==='42501'?403:400);
    }
  });
  await context.routeWebSocket('wss://example.supabase.co/realtime/v1/websocket**',ws=>{
    const socket={ws,topic:null,uid:null,joinRef:null};
    sockets.add(socket);
    ws.onClose(()=>sockets.delete(socket));
    ws.onMessage(raw=>{
      const [joinRef,ref,topic,event,payload]=JSON.parse(raw.toString());
      if(event==='phx_join'){
        socket.uid=uidFrom(payload.access_token);
        if(outages.has(socket.uid)){
          ws.close({code:1012,reason:'Fixture Realtime unavailable'});
          return;
        }
        assert.ok(payload.config.private);
        assert.equal(topic,'realtime:dailydone:'+household);
        socket.topic=topic;
        socket.joinRef=joinRef??ref;
        send(socket,topic,'phx_reply',{status:'ok',response:{}},ref,socket.joinRef);
      }else if(event==='access_token'){
        realtimeTokens.push(uidFrom(payload.access_token));
      }else if(event==='heartbeat'){
        send(socket,topic,'phx_reply',{status:'ok',response:{}},ref,null);
      }else if(event==='phx_leave'){
        socket.topic=null;
        send(socket,topic,'phx_reply',{status:'ok',response:{}},ref,joinRef);
      }
    });
  });
  const page=await context.newPage();
  page.on('pageerror',error=>pageErrors.push(error.message));
  return {context,page};
}
const withText=(page,selector,text)=>page.locator(selector).filter({hasText:text});
const task=(page,title)=>withText(page,'#tasks article.task',title);
async function signIn(page,name){
  await page.goto(origin+'/prod/');
  await page.locator('#email').fill(name+'@fixture.invalid');
  await page.locator('#password').fill('bad password');
  await page.locator('#signIn').click();
  await withText(page,'#loginError','Invalid login credentials').waitFor();
  await page.locator('#password').fill('test-only');
  await page.locator('#signIn').click();
  await page.locator('#pin').fill('2468');
  await page.locator('#pinSubmit').click();
  await page.waitForFunction(()=>document.querySelector('#syncLabel').textContent==='Live household sync');
}
async function add(page,title){
  await page.locator('#inlineText').fill(title);
  await page.locator('#inlineSubmit').click();
  await page.locator('#assign [data-owner=both]').click();
  await page.locator('#saveTask').click();
  await task(page,title).waitFor();
}
async function rewards(page){
  await page.locator('#openMenu').click();
  await page.locator('#menuRewards').click();
  await page.locator('#rewardPanel').waitFor();
}
async function balance(page,value){
  await withText(page,'#rewardPanel .rewardHero strong',new RegExp('^'+value+'$')).waitFor();
}

test('two independent browser profiles synchronize task and reward actions over Realtime', {timeout:45000},async()=>{
  const {context:pc,page:p}=await openContext({viewport:{width:390,height:844}});
  const {context:gc,page:g}=await openContext({viewport:{width:320,height:700}});
  await Promise.all([signIn(p,'pogi'),signIn(g,'ganda')]);
  for (const page of [p,g]) {
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.ok(await page.locator('#focusTitle img').count());
  }

  await add(p,'Shared errands');
  await task(g,'Shared errands').waitFor({timeout:3000});
  await task(p,'Shared errands').locator('.more').click();
  await p.locator('#taskInput').fill('Changed errands');
  await p.locator('#saveTask').click();
  await task(g,'Changed errands').waitFor({timeout:3000});
  await task(g,'Changed errands').locator('.move').click();
  await g.locator('#ok14').click();
  await task(p,'Changed errands').and(p.locator('.moved')).waitFor({timeout:3000});
  await p.locator('#openMenu').click();
  await p.locator('#menuTomorrow').click();
  await task(p,'Changed errands').locator('.more').click();
  p.once('dialog',dialog=>dialog.accept());
  await p.locator('#deleteTask').click();
  await task(p,'Changed errands').waitFor({state:'detached'});
  await task(g,'Changed errands').waitFor({state:'detached',timeout:3000});
  await p.locator('#openMenu').click();
  await p.locator('#menuFull').click();
  await p.locator('[data-notes-tab=notes]').click();

  await add(p,'Finish together');
  await task(g,'Finish together').waitFor({timeout:3000});
  await task(p,'Finish together').locator('.check').click();
  await task(g,'Finish together').and(g.locator('.complete')).waitFor({timeout:3000});
  await Promise.all([rewards(p),rewards(g)]);
  await Promise.all([balance(p,3),balance(g,3)]);
  await p.locator('#editRewards').click();
  await p.locator('#rp0').fill('3');
  await p.locator('#saveRewards').click();
  await withText(g,'#rewardPanel .rewardTile button','Redeem').first().waitFor({timeout:3000});
  loseOperation='redeem';
  await p.locator('[data-redeem="0"]').click();
  await p.locator('#ok14').click();
  await Promise.all([balance(p,0),balance(g,0)]);
  const retries=requests.filter(x=>x.operation==='redeem');
  await p.waitForFunction(()=>!document.querySelector('#rewardPanel #editRewards').disabled);
  const allRedeems=requests.filter(x=>x.operation==='redeem');
  assert.equal(allRedeems.length,2);
  assert.equal(new Set(allRedeems.map(x=>x.request)).size,1);
  assert.ok(retries.length>=1);
  assert.equal((await rpc(pogi,'dd_snapshot',{})).rewards.redemptions.length,1);

  await g.reload();
  await g.locator('#pin').fill('2468');
  await g.locator('#pinSubmit').click();
  await rewards(g);
  await balance(g,0);
  await withText(g,'#rewardPanel h3','Our Collection (1)').waitFor();
  await g.locator('#closeRewards').click();
  await p.locator('#closeRewards').click();
  await task(g,'Finish together').locator('.check').click();
  await task(p,'Finish together').and(p.locator(':not(.complete)')).waitFor({timeout:3000});
  await Promise.all([rewards(p),rewards(g)]);
  await Promise.all([balance(p,-3),balance(g,-3)]);

  rejectSnapshotFor=ganda;
  await g.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await g.waitForFunction(()=>document.querySelector('#syncLabel').textContent==='Live household sync');
  await g.locator('#closeRewards').click();
  outages.add(ganda);
  await gc.setOffline(true);
  await g.waitForFunction(()=>document.querySelector('#syncLabel').textContent.includes('Offline'));
  await p.locator('#closeRewards').click();
  await add(p,'Missed while offline');
  assert.equal(await task(g,'Missed while offline').count(),0);
  outages.delete(ganda);
  await gc.setOffline(false);
  await task(g,'Missed while offline').waitFor({timeout:3500});
  assert.ok(renewals.includes(ganda));
  assert.ok(realtimeTokens.includes(ganda));
  outages.add(ganda);
  for(const socket of sockets)if(socket.uid===ganda)socket.ws.close({code:1012,reason:'Fixture Realtime unavailable'});
  await g.waitForFunction(()=>document.querySelector('#syncLabel').textContent.includes('reconnecting'));
  await add(p,'Arrived through polling');
  await task(g,'Arrived through polling').waitFor({timeout:15000});
  outages.delete(ganda);
  await g.locator('#openMenu').click();
  await g.locator('#menuPrefs').click();
  await g.locator('#signOut').click();
  await g.locator('#email').waitFor();
  assert.equal(await task(g,'Arrived through polling').count(),0);
  assert.deepEqual(pageErrors,[]);
  for(const page of [p,g]){
    const local=await page.evaluate(()=>localStorage.getItem('dd-couple-review:rewardLedger14'));
    assert.equal(local,null);
  }
  await pc.close();
  await gc.close();
});

test('an authenticated non-member sees the household error and can sign out',async()=>{
  const {context,page}=await openContext();
  await page.goto(origin+'/prod/');
  await page.locator('#email').fill('outsider@fixture.invalid');
  await page.locator('#password').fill('test-only');
  await page.locator('#signIn').click();
  await withText(page,'#loginError','Account not registered in a household.').waitFor();
  assert.equal(await page.locator('#loginForm').isVisible(),false);
  await page.locator('#loginSignOut').click();
  await page.locator('#email').waitFor();
  await context.close();
});

test('preview keeps device profiles and all layout options at mobile widths', {timeout:20000},async()=>{
  const {context,page}=await openContext({viewport:{width:320,height:640}});
  await page.goto(origin+'/preview/');
  await page.locator('[data-person=pogi]').click();
  await page.locator('#pin').fill('1234');
  await page.locator('#pinSubmit').click();
  await add(page,'Local test');
  await task(page,'Local test').locator('.check').click();
  await rewards(page);
  await balance(page,3);
  await page.locator('#closeRewards').click();
  await page.locator('#openMenu').click();
  await page.locator('#menuPrefs').click();
  for(const layout of ['usual','gradient','notes','planner','ribbon','glass']){
    await page.locator('#layout').selectOption(layout);
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.layout),layout);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  }
  await page.locator('#colorMode').selectOption('pastel');
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.palette),'pastel');
  await page.locator('#accent').fill('#584092');
  await page.locator('#accent').dispatchEvent('change');
  assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--accent')),'#584092');
  assert.deepEqual(pageErrors,[]);
  await context.close();
});

test('missing config fails closed and the service worker updates a coherent offline shell', {timeout:20000},async()=>{
  const built=join(working,'pwa');
  await writeFile(join(built,'config.js'),"window.DAILYDONE_CONFIG={preview:false,url:'',publishableKey:''};");
  const context=await browser.newContext();
  const page=await context.newPage();
  page.on('pageerror',error=>pageErrors.push(error.message));
  await page.goto(origin+'/pwa/');
  await withText(page,'#loginError','Production needs a valid Supabase URL').waitFor();
  await page.waitForFunction(()=>navigator.serviceWorker.controller);
  const readBuild=()=>page.evaluate(async()=> (await caches.keys()).find(k=>k.startsWith('dd-together-shell:')));
  const old=await readBuild();
  const worker=await readFile(join(built,'sw.js'),'utf8');
  const index=await readFile(join(built,'index.html'),'utf8');
  await writeFile(join(built,'index.html'),index.replace('<title>Ganda &amp; Pogi Notes</title>','<title>DailyDone Together Updated</title>'));
  await writeFile(join(built,'sw.js'),worker.replace(/const BUILD = '[^']+';/,"const BUILD = 'local-sw-update';"));
  await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});
  await page.waitForFunction(()=>document.title==='DailyDone Together Updated');
  const updated=await readBuild();
  assert.notEqual(updated,old);
  assert.ok(updated.endsWith('local-sw-update'));
  await context.setOffline(true);
  await page.reload();
  assert.equal(await page.title(),'DailyDone Together Updated');
  await withText(page,'#loginError','Production needs a valid Supabase URL').waitFor();
  assert.deepEqual(pageErrors,[]);
  await context.close();
});
