import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';

function openDatabase(){
  const connectionString=process.env.DAILYDONE_TEST_DATABASE;
  if(!connectionString)return new PGlite();
  const uri=new URL(connectionString);
  if(uri.hostname!=='127.0.0.1'||uri.pathname!=='/dailydone_test'){
    throw new Error('Use a disposable local PostgreSQL database named dailydone_test.');
  }
  const pool=new pg.Pool({connectionString});
  return {
    query:(sql,params)=>pool.query(sql,params),
    exec:sql=>pool.query(sql),
    close:()=>pool.end(),
    async transaction(fn){
      const connection=await pool.connect();
      try{
        await connection.query('begin');
        const tx={query:(sql,params)=>connection.query(sql,params),exec:sql=>connection.query(sql)};
        const result=await fn(tx);
        await connection.query('commit');
        return result;
      }catch(error){
        await connection.query('rollback');
        throw error;
      }finally{
        connection.release();
      }
    },
  };
}
const db=openDatabase();
const baseline = await readFile(new URL('./audited-schema.sql', import.meta.url), 'utf8');
const migration = await readFile(new URL('../supabase/migrations/20261212010000_cloud_sync_rewards.sql', import.meta.url), 'utf8');
const [pogi, ganda, outsider, otherPartner, household, otherHousehold, stranger] = Array.from({length:7}, randomUUID);
let day;
const query = (statement, values) => db.query(statement, values);
const first = async (statement, values) => (await query(statement, values)).rows[0];
async function as(user, fn, role = 'authenticated') {
  return db.transaction(async tx => {
    await tx.exec(`set local role ${role};`);
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user]);
    return fn(tx);
  });
}
async function snapshot(user) {
  return as(user,async tx => (await tx.query('select public.dd_snapshot() as s')).rows[0].s);
}
async function mutate(user, op, payload = {}, request = randomUUID()) {
  return as(user,async tx => (await tx.query('select public.dd_mutate($1,$2) as s',
    [op, JSON.stringify({...payload, request_id:request})])).rows[0].s);
}
const version = t => ({id:t.id,expected_updated_at:t.updated_at});
function find(s, id) { return s.tasks.find(t=>t.id===id); }
function assertDenied(code) { return e=>e.code===code; }
async function add(user, owner='both', due=day) {
  const draft = {id:randomUUID(),title:'Test household task',owner,day:due,priority:2};
  return find(await mutate(user,'add',draft),draft.id);
}

before(async () => {
  await db.exec(baseline);
  for (const id of [pogi,ganda,outsider,otherPartner,stranger]) await query('insert into auth.users values ($1)',[id]);
  for (const [id,key] of [[pogi,'pogi'],[ganda,'ganda'],[outsider,'pogi'],[otherPartner,'ganda'],[stranger,'pogi']]) {
    await query('insert into public.profiles (id,profile_key,display_name) values ($1,$2,$2)',[id,key]);
  }
  for (const [home,owner,partner] of [[household,pogi,ganda],[otherHousehold,outsider,otherPartner]]) {
    await query("insert into public.households (id,name,created_by) values ($1,'Fixture',$2)",[home,owner]);
    await query("insert into public.household_members (household_id,user_id,role) values ($1,$2,'owner'),($1,$3,'member')",[home,owner,partner]);
  }
  // Keep a record created under the previous trigger definition to verify compatibility.
  const legacy=await addLegacy();
  await db.exec(migration);
  assert.equal((await snapshot(outsider)).rewards.awards.find(a=>a.task===legacy).active,true);
  day=(await first("select to_char((now() at time zone 'Asia/Manila')::date,'YYYY-MM-DD') as day")).day;
});
async function addLegacy(){
  const id=randomUUID();
  await query("insert into public.tasks (id,household_id,title,created_by_user_id,due_date) values ($1,$2,'Legacy task',$3,(now() at time zone 'Asia/Manila')::date)",[id,otherHousehold,outsider]);
  await db.transaction(async tx=>{
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[outsider]);
    await tx.query('update public.tasks set is_completed=true where id=$1',[id]);
  });
  return id;
}
after(async () => db.close());

test('schema, RPC grants, RLS and Realtime household authorization', async () => {
  const index = await query("select indexname from pg_indexes where tablename in ('collectible_awards','together_point_events')");
  for(const key of ['collectible_awards_task_id_key','together_point_events_source_task_id_key','together_point_events_source_redemption_id_key'])
    assert.ok(index.rows.some(i=>i.indexname===key));
  const triggers=await query("select tgname from pg_trigger where tgrelid='public.tasks'::regclass and not tgisinternal");
  assert.deepEqual(triggers.rows.map(r=>r.tgname).sort(),['trg_award_task_completion','trg_prepare_task_update']);
  await assert.rejects(as('',tx=>tx.query('select public.dd_snapshot()'),'anon'),assertDenied('42501'));
  await assert.rejects(snapshot(stranger),assertDenied('42501'));
  await assert.rejects(as(pogi,tx=>tx.query("update public.profiles set profile_key='ganda'")),assertDenied('42501'));
  await assert.rejects(as(ganda,tx=>tx.query('delete from public.tasks')),assertDenied('42501'));
  await assert.rejects(as(pogi,tx=>tx.query("update public.reward_catalog set points_cost=1")),assertDenied('42501'));
  await assert.rejects(as(ganda,tx=>tx.query("insert into public.task_activity (details) values ('{}')")),assertDenied('42501'));
  assert.equal((await as(outsider,tx=>tx.query('select public.are_household_users($1,$2) ok',[pogi,ganda]))).rows[0].ok,false);
  const typed=await add(pogi);
  assert.equal((await as(outsider,tx=>tx.query('select id from public.tasks where id=$1',[typed.id]))).rows.length,0);
  await assert.rejects(mutate(outsider,'delete',version(typed)),assertDenied('P0002'));
  const messages = await as(ganda,async tx=>{
    await tx.query("select set_config('realtime.topic',$1,true)",['dailydone:'+household]);
    return tx.query('select topic, payload, private from realtime.messages');
  });
  assert.deepEqual(messages.rows,[{topic:'dailydone:'+household,payload:{},private:true}]);
  const foreign=await as(outsider,async tx=>{
    await tx.query("select set_config('realtime.topic',$1,true)",['dailydone:'+household]);
    return tx.query('select topic from realtime.messages');
  });
  assert.equal(foreign.rows.length,0);
  await assert.rejects(as(ganda,tx=>tx.query("insert into realtime.messages (topic,extension) values ('fake','broadcast')")),assertDenied('42501'));
  assert.equal((await query("select * from pg_publication_tables where pubname='supabase_realtime' and schemaname='public'")).rows.length,0);
  await mutate(pogi,'delete',version(typed));
});

test('two distinct users see add, edit, carry, complete, reopen, archive and delete, with replay and stale-write protection', async () => {
  const draft={id:randomUUID(),owner:'both',title:'Carry this forward',priority:2,day};
  const request=randomUUID();
  const submissions=await Promise.all([mutate(pogi,'add',draft,request),mutate(pogi,'add',draft,request)]);
  const added=submissions.find(result=>result.changed);
  assert.equal(submissions.filter(result=>result.replayed).length,1);
  assert.equal(added.tasks.filter(t=>t.id===draft.id).length,1);
  await assert.rejects(mutate(ganda,'add',draft,request),assertDenied('22023'));
  const saved=find(added,draft.id);
  assert.deepEqual(find(await snapshot(ganda),draft.id),saved);
  await assert.rejects(mutate(ganda,'edit',{...draft,...version(saved)}),assertDenied('42501'));
  const edited=find(await mutate(pogi,'edit',{...draft,...version(saved),title:'Edited title'}),draft.id);
  await assert.rejects(mutate(pogi,'edit',{...draft,...version(saved)}),assertDenied('40001'));
  const next=(await first("select to_char($1::date+1,'YYYY-MM-DD') as day",[day])).day;
  const carried=find(await mutate(ganda,'carry',{...version(edited),day:next}),draft.id);
  assert.deepEqual(carried.moved_from,[day]);
  const early=await mutate(ganda,'toggle',{...version(carried),done:true});
  assert.equal(early.rewards.awards.length,0);
  const reopened=find(await mutate(pogi,'toggle',{...version(find(early,draft.id)),done:false}),draft.id);
  await mutate(pogi,'delete',version(reopened));
  assert.equal(find(await snapshot(ganda),draft.id),undefined);

  const personal=await add(pogi,'ganda');
  await assert.rejects(mutate(pogi,'toggle',{...version(personal),done:true}),assertDenied('42501'));
  const completed=await mutate(ganda,'toggle',{...version(personal),done:true});
  assert.equal(completed.rewards.awards.length,1);
  assert.equal(completed.rewards.totals.balance,0);
  await mutate(ganda,'archive');
  assert.equal(find(await snapshot(pogi),personal.id).archived,true);
  const current=find(await snapshot(ganda),personal.id);
  await mutate(ganda,'toggle',{...version(current),done:false});
  assert.equal(find(await snapshot(pogi),personal.id).archived,false);
  await mutate(pogi,'delete',version(find(await snapshot(pogi),personal.id)));
  assert.equal((await snapshot(ganda)).rewards.awards[0].active,false);
});

test('simultaneous completion and redemption preserve one award and debit, and reopening preserves history', async () => {
  const task=await add(pogi);
  const v=version(task);
  const done=await Promise.allSettled([mutate(pogi,'toggle',{...v,done:true}),mutate(ganda,'toggle',{...v,done:true})]);
  assert.equal(done.filter(i=>i.status==='fulfilled').length,1);
  assert.equal(done.find(i=>i.status==='rejected').reason.code,'40001');
  let s=await snapshot(ganda);
  const award=s.rewards.awards.find(a=>a.task===task.id);
  assert.equal(award.active,true);
  assert.deepEqual(s.rewards.totals,{balance:3,shared:1,bonus:2,streak:1});
  assert.deepEqual((await snapshot(pogi)).rewards,s.rewards);
  const reward=s.rewards.catalog[0];
  await assert.rejects(mutate(ganda,'redeem',{...version(reward),cost:1}),assertDenied('22023'));
  const foreign=(await snapshot(outsider)).rewards.catalog[0];
  await assert.rejects(mutate(pogi,'redeem',version(foreign)),assertDenied('P0002'));
  await mutate(pogi,'save_rewards',{rewards:[{...version(reward),name:'Movie together',cost:3,budget:100}]});
  await assert.rejects(mutate(ganda,'redeem',version(reward)),assertDenied('40001'));
  s=await snapshot(ganda);
  const valid=version(s.rewards.catalog[0]);
  const one=randomUUID(),two=randomUUID();
  const redemptions=await Promise.allSettled([mutate(pogi,'redeem',valid,one),mutate(ganda,'redeem',valid,two)]);
  const winner=redemptions[0].status==='fulfilled'?pogi:ganda;
  const winningRequest=winner===pogi?one:two;
  assert.equal(redemptions.filter(i=>i.status==='fulfilled').length,1);
  assert.equal((await mutate(winner,'redeem',valid,winningRequest)).replayed,true);
  s=await snapshot(ganda);
  assert.equal(s.rewards.redemptions.length,1);
  assert.equal(s.rewards.point_events.filter(e=>e.type==='reward_redeemed').length,1);
  assert.equal(s.rewards.totals.balance,0);

  s=await mutate(ganda,'toggle',{...version(find(s,task.id)),done:false});
  assert.equal(s.rewards.totals.balance,-3);
  assert.equal(s.rewards.awards.find(a=>a.task===task.id).active,false);
  s=await mutate(ganda,'toggle',{...version(find(s,task.id)),done:true});
  assert.deepEqual(s.rewards.awards.find(a=>a.task===task.id),award);
  assert.equal(s.rewards.point_events.filter(e=>e.task===task.id).length,1);
  assert.equal(s.rewards.redemptions[0].name,'Movie together');
  assert.equal(s.rewards.totals.balance,0);
});

test('seven consecutive completed household days get two points a day and a five-point milestone', async () => {
  for(let offset=1;offset<=6;offset++){
    const id=randomUUID();
    await query(`insert into public.tasks
      (id,household_id,title,created_by_user_id,due_date,is_completed,completed_at,completed_by_user_id)
      values ($1,$2,'Historical test task',$3,(now() at time zone 'Asia/Manila')::date-$4::int,true,now()-$4::int*interval '1 day',$3)`,
      [id,household,pogi,offset]);
    await query(`insert into public.collectible_awards (household_id,task_id,user_id,collectible_key,reward_day)
      values ($1,$2,$3,'coffee',(now() at time zone 'Asia/Manila')::date-$4::int)`,[household,id,pogi,offset]);
    await query(`insert into public.together_point_events (household_id,source_task_id,event_type,points,created_by_user_id)
      values ($1,$2,'shared_task_completed',1,$3)`,[household,id,pogi]);
  }
  const s=await snapshot(pogi);
  assert.deepEqual(s.rewards.totals,{balance:23,shared:7,bonus:19,streak:7});
});
