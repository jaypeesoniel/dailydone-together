begin;

alter table public.tasks
  add column archived boolean not null default false,
  add column deleted_at timestamptz;
alter table public.collectible_awards
  add column is_active boolean not null default true,
  add column reward_day date;
alter table public.reward_catalog add column updated_at timestamptz not null default now();
alter table public.reward_redemptions add column reward_name text;
update public.reward_redemptions e set reward_name = r.name
from public.reward_catalog r where r.id = e.reward_id and r.household_id = e.household_id;

-- The receipt also covers successful no-ops and survives the deletion of a task.
create schema if not exists dailydone_private;
revoke all on schema dailydone_private from public, anon, authenticated;
create table dailydone_private.mutation_receipts (
  household_id uuid not null references public.households(id) on delete cascade,
  request_id uuid not null,
  actor_id uuid not null,
  operation text not null,
  payload_hash bytea not null,
  primary key (household_id, request_id)
);
alter table dailydone_private.mutation_receipts enable row level security;

revoke insert, update, delete, truncate, references, trigger, maintain on
  public.profiles, public.households, public.household_members, public.tasks,
  public.task_activity, public.collectible_awards, public.reward_catalog,
  public.reward_redemptions, public.together_point_events, public.monthly_awards
  from public, anon, authenticated;
revoke select on public.profiles, public.households, public.household_members, public.tasks,
  public.task_activity, public.collectible_awards, public.reward_catalog,
  public.reward_redemptions, public.together_point_events, public.monthly_awards
  from public, anon;

drop policy profiles_insert on public.profiles;
drop policy profiles_update on public.profiles;
drop policy households_insert on public.households;
drop policy households_update on public.households;
drop policy tasks_insert on public.tasks;
drop policy tasks_update on public.tasks;
drop policy tasks_delete on public.tasks;
drop policy activity_insert on public.task_activity;
drop policy rewards_insert on public.reward_catalog;
drop policy rewards_update on public.reward_catalog;
drop policy rewards_delete on public.reward_catalog;
alter policy tasks_read on public.tasks
  using (deleted_at is null and public.is_household_member(household_id));

alter function public.is_household_member(uuid) set search_path = pg_catalog;
alter function public.is_household_user(uuid, uuid) set search_path = pg_catalog;
revoke execute on function public.is_household_user(uuid, uuid) from public, anon, authenticated;
create or replace function public.are_household_users(p_user_a uuid, p_user_b uuid)
returns boolean language sql stable security definer set search_path = pg_catalog
as $$
  select p_user_a = auth.uid() and exists (
    select 1 from public.household_members a
    join public.household_members b using (household_id)
    where a.user_id = p_user_a and b.user_id = p_user_b
  );
$$;

create or replace function public.prepare_task_update()
returns trigger language plpgsql set search_path = pg_catalog
as $$
begin
  if new.is_completed is distinct from old.is_completed then
    new.archived := false;
    if new.is_completed then
      new.completed_at := now();
      new.completed_by_user_id := auth.uid();
    else
      new.completed_at := null;
      new.completed_by_user_id := null;
    end if;
  end if;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

create or replace function public.award_task_completion()
returns trigger language plpgsql security definer set search_path = pg_catalog
as $$
declare
  v_items constant text[] := array[
    'seoul', 'cruise', 'roadster', 'golden', 'coffee',
    'cozy', 'mountain', 'sweet', 'lucky', 'adventure'
  ];
begin
  if new.is_completed = old.is_completed then
    return new;
  end if;
  if not new.is_completed then
    update public.collectible_awards set is_active = false where task_id = new.id;
    return new;
  end if;
  if new.completed_by_user_id is null
      or (new.completed_at at time zone 'Asia/Manila')::date <> new.due_date then
    return new;
  end if;

  insert into public.collectible_awards as award
    (household_id, task_id, user_id, collectible_key, reward_day)
  values (new.household_id, new.id, new.completed_by_user_id,
          v_items[1 + floor(random() * cardinality(v_items))::int], new.due_date)
  on conflict (task_id) do update
    set is_active = true,
        reward_day = excluded.reward_day,
        user_id = case
          when coalesce(award.reward_day, (award.created_at at time zone 'Asia/Manila')::date)
               = excluded.reward_day then award.user_id
          else excluded.user_id
        end;

  if new.assigned_to_user_id is null then
    insert into public.together_point_events
      (household_id, source_task_id, event_type, points, created_by_user_id)
    values (new.household_id, new.id, 'shared_task_completed', 1, new.completed_by_user_id)
    on conflict (source_task_id) do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.prepare_task_update(), public.award_task_completion()
  from public, anon, authenticated;

-- Defaults are the existing v1.5 catalog. An existing household catalog is preserved.
insert into public.reward_catalog
  (household_id, name, points_cost, budget_php, icon_key, created_by_user_id)
select h.id, r.name, r.cost, r.budget, r.icon, h.created_by
from public.households h
cross join (values
  ('Movie night at home', 5, 100, 'movie'),
  ('Ice cream date', 10, 200, 'ice'),
  ('Favorite snacks', 15, 250, 'snack'),
  ('Coffee date for two', 20, 500, 'coffee'),
  ('Casual dinner date', 30, 600, 'dinner'),
  ('Family outing', 40, 1000, 'family')
) as r(name, cost, budget, icon)
where not exists (select 1 from public.reward_catalog c where c.household_id = h.id);

create function dailydone_private.reward_totals(p_household uuid)
returns jsonb language sql stable set search_path = pg_catalog
as $$
  with shared_awards as (
    select a.task_id, coalesce(a.reward_day, (a.created_at at time zone 'Asia/Manila')::date) as day
    from public.collectible_awards a
    join public.tasks t on t.id = a.task_id and t.household_id = a.household_id
    where a.household_id = p_household and a.is_active and t.is_completed
      and t.deleted_at is null and t.assigned_to_user_id is null
  ), full_days as (
    select distinct a.day
    from shared_awards a
    where not exists (
      select 1 from public.tasks t
      where t.household_id = p_household and t.deleted_at is null and t.assigned_to_user_id is null
        and (t.due_date = a.day or t.moved_from_date = a.day or exists (
          select 1 from public.task_activity h
          where h.household_id = p_household and h.task_id = t.id
            and h.event_type = 'moved' and h.details->>'from_day' = to_char(a.day, 'YYYY-MM-DD')
        ))
        and not exists (select 1 from shared_awards b where b.task_id = t.id and b.day = a.day
                        and t.due_date = a.day)
    )
  ), runs as (
    select max(day) as last_day, count(*) as days
    from (select day, day - row_number() over (order by day)::int as run from full_days) d
    group by run
  ), bonus as (
    select coalesce(sum(days * 2 + (days / 7) * 5), 0)::bigint as points,
      coalesce(max(days) filter (where last_day between (now() at time zone 'Asia/Manila')::date - 1
                                                  and (now() at time zone 'Asia/Manila')::date),0) as streak
    from runs
  ), ledger as (
    select coalesce(sum(e.points) filter (where a.task_id is not null), 0) as shared,
      coalesce(sum(e.points) filter (where e.event_type <> 'shared_task_completed'), 0) as other
    from public.together_point_events e
    left join shared_awards a on a.task_id = e.source_task_id and e.event_type = 'shared_task_completed'
    where e.household_id = p_household
  )
  select jsonb_build_object(
    'balance', ledger.shared + ledger.other + bonus.points,
    'shared', ledger.shared, 'bonus', bonus.points, 'streak', bonus.streak
  )
  from ledger cross join bonus;
$$;

create or replace function public.dd_snapshot()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog
as $$
declare
  v_household uuid;
  v_role text;
begin
  select hm.household_id, p.profile_key into v_household, v_role
  from public.household_members hm join public.profiles p on p.id = hm.user_id
  where hm.user_id = auth.uid();
  if not found then
    raise exception using errcode = '42501', message = 'Account not registered in a household.';
  end if;
  return jsonb_build_object(
    'version', 2, 'household_id', v_household, 'role', v_role,
    'tasks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'title', t.title, 'owner', case when t.assigned_to_user_id is null then 'both' else assigned.profile_key end,
        'done_by', case when t.is_completed then completed.profile_key end, 'priority', t.priority,
        'day', t.due_date, 'moved_from', coalesce((
          select jsonb_agg(h.move_day order by h.move_day)
          from (
            select to_char(t.moved_from_date, 'YYYY-MM-DD') as move_day where t.moved_from_date is not null
            union
            select a.details->>'from_day' from public.task_activity a
            where a.household_id = v_household and a.task_id = t.id and a.event_type = 'moved'
              and a.details->>'from_day' ~ '^\d{4}-\d{2}-\d{2}$'
          ) h
        ), '[]'::jsonb),
        'created_by', creator.profile_key, 'created_at', t.created_at, 'completed_at', t.completed_at,
        'updated_at', t.updated_at, 'archived', t.archived,
        'has_award', exists (select 1 from public.collectible_awards a where a.task_id = t.id)
      ) order by t.due_date, t.sort_order, t.created_at, t.id)
      from public.tasks t
      left join public.profiles assigned on assigned.id = t.assigned_to_user_id
      left join public.profiles completed on completed.id = t.completed_by_user_id
      left join public.profiles creator on creator.id = t.created_by_user_id
      where t.household_id = v_household and t.deleted_at is null
    ), '[]'::jsonb),
    'rewards', jsonb_build_object(
      'totals', dailydone_private.reward_totals(v_household),
      'awards', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', a.id, 'task', a.task_id, 'key', a.collectible_key,
          'day', coalesce(a.reward_day, (a.created_at at time zone 'Asia/Manila')::date),
          'winner', p.profile_key, 'shared', t.assigned_to_user_id is null,
          'active', a.is_active and t.is_completed and t.deleted_at is null
        ) order by a.created_at, a.id)
        from public.collectible_awards a
        join public.tasks t on t.id = a.task_id and t.household_id = a.household_id
        join public.profiles p on p.id = a.user_id
        where a.household_id = v_household
      ), '[]'::jsonb),
      'catalog', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', r.id, 'name', r.name, 'cost', r.points_cost, 'budget', r.budget_php,
          'art', r.icon_key, 'updated_at', r.updated_at
        ) order by array_position(array['movie','ice','snack','coffee','dinner','family'], r.icon_key), r.created_at, r.id)
        from public.reward_catalog r where r.household_id = v_household and r.is_active
      ), '[]'::jsonb),
      'redemptions', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', e.id, 'name', coalesce(e.reward_name, r.name), 'cost', e.points_spent,
          'day', (e.created_at at time zone 'Asia/Manila')::date,
          'status', e.status, 'winner', p.profile_key
        ) order by e.created_at desc, e.id)
        from public.reward_redemptions e
        join public.reward_catalog r on r.id = e.reward_id and r.household_id = e.household_id
        left join public.profiles p on p.id = e.redeemed_by_user_id
        where e.household_id = v_household
      ), '[]'::jsonb),
      'point_events', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', e.id, 'task', e.source_task_id, 'redemption', e.source_redemption_id,
          'type', e.event_type, 'points', e.points, 'created_at', e.created_at,
          'active', e.source_task_id is null or coalesce(a.is_active and t.is_completed
            and t.deleted_at is null and t.assigned_to_user_id is null, false)
        ) order by e.created_at, e.id)
        from public.together_point_events e
        left join public.collectible_awards a on a.task_id = e.source_task_id and a.household_id = e.household_id
        left join public.tasks t on t.id = e.source_task_id and t.household_id = e.household_id
        where e.household_id = v_household
      ), '[]'::jsonb),
      'monthly_awards', coalesce((
        select jsonb_agg(jsonb_build_object('month', m.month_start, 'category', m.category,
          'title', m.award_title, 'winner', p.profile_key) order by m.month_start desc, m.category)
        from public.monthly_awards m left join public.profiles p on p.id = m.winner_user_id
        where m.household_id = v_household
      ), '[]'::jsonb)
    )
  );
end;
$$;

create or replace function public.dd_mutate(operation text, payload jsonb)
returns jsonb language plpgsql security definer set search_path = pg_catalog
as $$
declare
  v_uid uuid := auth.uid();
  v_household uuid;
  v_op text := lower(btrim(coalesce(operation, '')));
  v_payload jsonb := coalesce(payload, '{}'::jsonb);
  v_request uuid;
  v_payload_hash bytea;
  v_previous dailydone_private.mutation_receipts%rowtype;
  v_task public.tasks%rowtype;
  v_reward public.reward_catalog%rowtype;
  v_id uuid;
  v_owner text;
  v_assigned uuid;
  v_title text;
  v_priority smallint;
  v_day date;
  v_done boolean;
  v_event text;
  v_details jsonb;
  v_item jsonb;
  v_cost int;
  v_budget numeric;
  v_changed boolean := false;
begin
  -- Lock before reading any mutable household data, including totals.
  select h.id into v_household
  from public.household_members m
  join public.households h on h.id = m.household_id
  join public.profiles p on p.id = m.user_id
  where m.user_id = v_uid and p.profile_key in ('pogi', 'ganda')
  for update of h;
  if not found then
    raise exception using errcode = '42501', message = 'Account not registered in a household.';
  end if;

  v_request := nullif(v_payload->>'request_id', '')::uuid;
  if v_request is null then
    raise exception using errcode = '22023', message = 'A mutation request ID is required.';
  end if;
  v_payload := v_payload - 'request_id';
  v_payload_hash := sha256(convert_to(v_payload::text, 'UTF8'));
  select * into v_previous from dailydone_private.mutation_receipts r
    where r.household_id = v_household and r.request_id = v_request;
  if found then
    if v_previous.actor_id <> v_uid or v_previous.operation <> v_op or v_previous.payload_hash <> v_payload_hash then
      raise exception using errcode = '22023', message = 'Request ID is already in use.';
    end if;
    return public.dd_snapshot() || jsonb_build_object('changed', false, 'replayed', true);
  end if;

  if v_op in ('edit', 'toggle', 'carry', 'delete') then
    v_id := nullif(v_payload->>'id', '')::uuid;
    select * into v_task from public.tasks
      where id = v_id and household_id = v_household and deleted_at is null;
    if not found then
      raise exception using errcode = 'P0002', message = 'Task not found.';
    end if;
    if v_op in ('edit', 'delete') and (v_task.created_by_user_id <> v_uid or v_task.is_completed) then
      raise exception using errcode = '42501', message = 'Only the creator can change an unfinished task.';
    end if;
    if v_op in ('toggle', 'carry') and v_task.assigned_to_user_id is not null
       and v_task.assigned_to_user_id <> v_uid then
      raise exception using errcode = '42501', message = 'Only the assigned profile can do that.';
    end if;
    if v_task.updated_at is distinct from (v_payload->>'expected_updated_at')::timestamptz then
      raise exception using errcode = '40001', message = 'Task changed. Refresh and try again.';
    end if;
  end if;

  if v_op in ('add', 'edit') then
    v_title := btrim(coalesce(v_payload->>'title', ''));
    v_priority := (v_payload->>'priority')::smallint;
    v_day := (v_payload->>'day')::date;
    v_owner := coalesce(v_payload->>'owner', '');
    if char_length(v_title) not between 1 and 200 or v_priority is null
       or v_priority not between 1 and 3 or v_day is null or not isfinite(v_day)
       or v_owner not in ('pogi', 'ganda', 'both') then
      raise exception using errcode = '22023', message = 'Invalid task settings.';
    end if;
    if v_owner <> 'both' then
      select m.user_id into strict v_assigned
      from public.household_members m join public.profiles p on p.id = m.user_id
      where m.household_id = v_household and p.profile_key = v_owner;
    end if;
    if v_op = 'add' then
      v_id := (v_payload->>'id')::uuid;
      if v_id is null then
        raise exception using errcode = '22023', message = 'A task ID is required.';
      end if;
      insert into public.tasks (id, household_id, title, assigned_to_user_id, priority, due_date, created_by_user_id)
      values (v_id, v_household, v_title, v_assigned, v_priority, v_day, v_uid);
      v_event := 'created';
    else
      update public.tasks set title = v_title, assigned_to_user_id = v_assigned,
        priority = v_priority, due_date = v_day where id = v_id;
      v_event := 'edited';
    end if;
    v_details := jsonb_build_object('title', v_title);
  elsif v_op = 'toggle' then
    if jsonb_typeof(v_payload->'done') is distinct from 'boolean' then
      raise exception using errcode = '22023', message = 'Completion status is required.';
    end if;
    v_done := (v_payload->>'done')::boolean;
    if v_task.is_completed is distinct from v_done then
      update public.tasks set is_completed = v_done where id = v_id;
      v_event := case when v_done then 'completed' else 'reopened' end;
      v_details := jsonb_build_object('title', v_task.title);
    end if;
  elsif v_op = 'carry' then
    v_day := (v_payload->>'day')::date;
    if v_task.is_completed or v_day is null or not isfinite(v_day) or v_day <= v_task.due_date then
      raise exception using errcode = '22023', message = 'Only unfinished tasks can be moved to a later date.';
    end if;
    update public.tasks set moved_from_date = due_date, due_date = v_day where id = v_id;
    v_event := 'moved';
    v_details := jsonb_build_object('from_day', v_task.due_date, 'to_day', v_day);
  elsif v_op = 'delete' then
    update public.tasks set deleted_at = now() where id = v_id;
    v_event := 'deleted';
    v_details := jsonb_build_object('task_id', v_id, 'title', v_task.title);
  elsif v_op = 'archive' then
    update public.tasks set archived = true
    where household_id = v_household and due_date = (now() at time zone 'Asia/Manila')::date
      and is_completed and not archived and deleted_at is null
      and (assigned_to_user_id is null or assigned_to_user_id = v_uid);
    v_changed := found;
  elsif v_op = 'redeem' then
    select * into v_reward from public.reward_catalog
    where id = (v_payload->>'id')::uuid and household_id = v_household and is_active;
    if not found then
      raise exception using errcode = 'P0002', message = 'Reward is no longer available.';
    end if;
    if v_reward.updated_at is distinct from (v_payload->>'expected_updated_at')::timestamptz then
      raise exception using errcode = '40001', message = 'Reward changed. Review the updated cost.';
    end if;
    if (dailydone_private.reward_totals(v_household)->>'balance')::bigint < v_reward.points_cost then
      raise exception using errcode = '22023', message = 'Not enough Together Points.';
    end if;
    insert into public.reward_redemptions
      (id, household_id, reward_id, redeemed_by_user_id, points_spent, reward_name)
    values (v_request, v_household, v_reward.id, v_uid, v_reward.points_cost, v_reward.name);
    insert into public.together_point_events
      (household_id, source_redemption_id, event_type, points, created_by_user_id)
    values (v_household, v_request, 'reward_redeemed', -v_reward.points_cost, v_uid);
    v_changed := true;
  elsif v_op = 'save_rewards' then
    if jsonb_typeof(v_payload->'rewards') is distinct from 'array' then
      raise exception using errcode = '22023', message = 'Invalid reward list.';
    end if;
    for v_item in select value from jsonb_array_elements(v_payload->'rewards') loop
      v_title := btrim(coalesce(v_item->>'name', ''));
      v_cost := (v_item->>'cost')::int;
      v_budget := (v_item->>'budget')::numeric;
      if char_length(v_title) not between 1 and 50 or v_cost is null or v_cost < 1
         or v_budget is null or not (v_budget between 0 and 999999999) then
        raise exception using errcode = '22023', message = 'Invalid reward settings.';
      end if;
      update public.reward_catalog set name = v_title, points_cost = v_cost,
        budget_php = v_budget, updated_at = clock_timestamp()
      where id = (v_item->>'id')::uuid and household_id = v_household and is_active
        and updated_at = (v_item->>'expected_updated_at')::timestamptz;
      if not found then
        raise exception using errcode = '40001', message = 'Reward changed. Review the current catalog.';
      end if;
      v_changed := true;
    end loop;
  else
    raise exception using errcode = '22023', message = 'Unsupported household operation.';
  end if;

  if v_event is not null then
    insert into public.task_activity (household_id, task_id, actor_user_id, event_type, details)
    values (v_household, v_id, v_uid, v_event, v_details);
    v_changed := true;
  end if;
  insert into dailydone_private.mutation_receipts (household_id, request_id, actor_id, operation, payload_hash)
  values (v_household, v_request, v_uid, v_op, v_payload_hash);
  if v_changed then
    perform realtime.send('{}'::jsonb, 'changed', 'dailydone:' || v_household, true);
  end if;
  return public.dd_snapshot() || jsonb_build_object('changed', v_changed, 'replayed', false);
end;
$$;
revoke execute on function public.dd_snapshot(), public.dd_mutate(text, jsonb) from public, anon;
grant execute on function public.dd_snapshot(), public.dd_mutate(text, jsonb) to authenticated;

create policy dailydone_receive_household_changes on realtime.messages
for select to authenticated using (
  extension = 'broadcast'
  and exists (
    select 1 from public.household_members m
    where m.user_id = auth.uid() and (select realtime.topic()) = 'dailydone:' || m.household_id
  )
);

-- This app uses private invalidations instead of exposing row changes through Realtime.
do $$
declare v_table text;
begin
  for v_table in
    select tablename from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename in
      ('profiles', 'households', 'household_members', 'tasks', 'task_activity',
       'collectible_awards', 'reward_catalog', 'reward_redemptions', 'together_point_events', 'monthly_awards')
  loop
    execute format('alter publication supabase_realtime drop table public.%I', v_table);
  end loop;
end;
$$;

commit;
