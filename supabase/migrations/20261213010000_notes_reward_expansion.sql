-- Additive catalog only. Apply and test in staging before production.
-- Existing reward IDs, names, costs, task rows, redemptions and policies are preserved.
with seed(name,points,budget,icon) as (values
  ('Warm Hug',1,0,'dd18_r01_heart'),
  ('Sweet Kiss',1,0,'dd18_r02_kiss'),
  ('Long Hug',2,0,'dd18_r03_heart'),
  ('Ten Kisses',3,0,'dd18_r04_kiss'),
  ('Holding Hands',3,0,'dd18_r05_hands'),
  ('Sweet Love Message',3,0,'dd18_r06_letter'),
  ('Ten-Minute Cuddle',5,0,'dd18_r07_heart'),
  ('Head Massage',5,0,'dd18_r08_hands'),
  ('Morning Coffee in Bed',5,0,'dd18_r09_coffee'),
  ('Fifteen-Minute Massage',10,0,'dd18_r10_hands'),
  ('Thirty-Minute Me Time',10,0,'dd18_r11_moon'),
  ('Cook My Favorite Meal',15,0,'dd18_r12_dinner'),
  ('Princess or King Treatment',20,0,'dd18_r13_crown'),
  ('Chore-Free Evening',20,0,'dd18_r14_home'),
  ('Breakfast in Bed',5,0,'dd18_r15_dinner'),
  ('Household Chore Pass',10,0,'dd18_r16_home'),
  ('Favorite Dessert',10,150,'dd18_r17_ice'),
  ('One Hour Me Time',15,0,'dd18_r18_moon'),
  ('Massage Night',15,0,'dd18_r19_hands'),
  ('Milk Tea Date',20,250,'dd18_r20_coffee'),
  ('Surprise Gift',30,300,'dd18_r21_gift'),
  ('Shopping Treat',40,500,'dd18_r22_gift'),
  ('Romantic Dinner',50,1000,'dd18_r23_dinner'),
  ('Family Staycation',100,3000,'dd18_r24_home'),
  ('Weekend Getaway',150,5000,'dd18_r25_mountain'),
  ('Dream Vacation',500,15000,'dd18_r26_ticket'),
  ('Compliment of the Day',1,0,'dd18_r27_letter'),
  ('Forehead Kiss',1,0,'dd18_r28_kiss'),
  ('Goodnight Hug',1,0,'dd18_r29_heart'),
  ('Slow Dance at Home',5,0,'dd18_r30_music'),
  ('Choose the Movie',3,0,'dd18_r31_movie'),
  ('Choose the Music',2,0,'dd18_r32_music'),
  ('Sunset Walk',5,0,'dd18_r33_sun'),
  ('Phone-Free Quality Time',5,0,'dd18_r34_heart'),
  ('A Handwritten Love Note',3,0,'dd18_r35_letter'),
  ('Sleep In Pass',10,0,'dd18_r36_moon'),
  ('Breakfast Date',15,350,'dd18_r37_dinner'),
  ('Home Spa Night',10,0,'dd18_r38_hands'),
  ('Laundry Pass',10,0,'dd18_r39_home'),
  ('Dishwashing Pass',5,0,'dd18_r40_home'),
  ('Favorite Street Food',5,100,'dd18_r41_snack'),
  ('Bake Together',10,250,'dd18_r42_dinner'),
  ('Picnic Date',20,400,'dd18_r43_sun'),
  ('Karaoke Night',15,200,'dd18_r44_music'),
  ('Photo Date',15,0,'dd18_r45_camera'),
  ('Bookstore Date',20,500,'dd18_r46_book'),
  ('Board Game Night',5,0,'dd18_r47_star'),
  ('Family Park Day',15,300,'dd18_r48_family'),
  ('Road Trip',75,1500,'dd18_r49_car'),
  ('Anniversary Surprise',75,1500,'dd18_r50_gift')
), owners as (
 select distinct on (household_id) household_id, created_by_user_id from public.reward_catalog order by household_id, created_at, id
)
insert into public.reward_catalog(household_id,name,description,points_cost,budget_php,icon_key,created_by_user_id)
select o.household_id,s.name,'Optional reward, subject to mutual agreement.',s.points,s.budget,s.icon,o.created_by_user_id
from owners o cross join seed s
where not exists (select 1 from public.reward_catalog r where r.household_id=o.household_id and (r.icon_key=s.icon or lower(r.name)=lower(s.name)));

create or replace function public.award_task_completion()
returns trigger language plpgsql security definer set search_path = pg_catalog
as $$
declare
  v_items constant text[] := array['seoul', 'cruise', 'roadster', 'golden', 'coffee', 'cozy', 'mountain', 'sweet', 'lucky', 'adventure', 'dd18_c01', 'dd18_c02', 'dd18_c03', 'dd18_c04', 'dd18_c05', 'dd18_c06', 'dd18_c07', 'dd18_c08', 'dd18_c09', 'dd18_c10', 'dd18_c11', 'dd18_c12', 'dd18_c13', 'dd18_c14', 'dd18_c15', 'dd18_c16', 'dd18_c17', 'dd18_c18', 'dd18_c19', 'dd18_c20', 'dd18_c21', 'dd18_c22', 'dd18_c23', 'dd18_c24', 'dd18_c25', 'dd18_c26', 'dd18_c27', 'dd18_c28', 'dd18_c29', 'dd18_c30', 'dd18_c31', 'dd18_c32', 'dd18_c33', 'dd18_c34', 'dd18_c35', 'dd18_c36', 'dd18_c37', 'dd18_c38', 'dd18_c39', 'dd18_c40', 'dd18_c41', 'dd18_c42', 'dd18_c43', 'dd18_c44', 'dd18_c45', 'dd18_c46', 'dd18_c47', 'dd18_c48', 'dd18_c49', 'dd18_c50'];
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
