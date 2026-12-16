-- CameoCreatine: Weighted Calisthenics & Skill Progression Tracker
-- Supabase PostgreSQL Schema, Row-Level Security (RLS), and Official Skill Tree Seeds
-- Run this entire script once in Supabase SQL Editor.

-- ---------------------------------------------------------------------------
-- 1. Private schema for RLS helpers & security triggers (not exposed to Data API)
-- ---------------------------------------------------------------------------
create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Tables (SQL-standard bigint identity PKs + strict constraints)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Athlete' check (char_length(trim(display_name)) between 1 and 40),
  role text not null default 'athlete' check (role in ('admin', 'athlete')),
  preferred_unit text not null default 'kg' check (preferred_unit in ('kg', 'lb')),
  default_bodyweight_kg numeric(5, 1) not null default 72.0 check (default_bodyweight_kg between 30 and 250),
  created_at timestamptz not null default now()
);

create table if not exists public.skill_trees (
  id bigint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(trim(name)) between 2 and 60),
  category text not null check (category in ('push', 'pull', 'static', 'strength')),
  description text not null check (char_length(trim(description)) between 8 and 300),
  is_official boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.skill_stages (
  id bigint generated always as identity primary key,
  skill_tree_id bigint not null references public.skill_trees (id) on delete cascade,
  stage_order smallint not null check (stage_order between 1 and 20),
  name text not null check (char_length(trim(name)) between 2 and 80),
  metric_type text not null check (metric_type in ('weighted_reps', 'reps', 'hold_seconds')),
  target_sets smallint not null default 3 check (target_sets between 1 and 10),
  target_reps smallint check (target_reps is null or target_reps between 1 and 50),
  target_hold_seconds smallint check (target_hold_seconds is null or target_hold_seconds between 3 and 180),
  target_added_weight_pct_bw numeric(5, 1) check (target_added_weight_pct_bw is null or target_added_weight_pct_bw between -50 and 200),
  max_rpe numeric(3, 1) not null default 8.5 check (max_rpe between 6 and 10),
  form_cues text not null check (char_length(trim(form_cues)) between 5 and 320),
  prerequisite_note text check (prerequisite_note is null or char_length(prerequisite_note) <= 200),
  unique (skill_tree_id, stage_order)
);

create table if not exists public.bodyweight_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  weight_kg numeric(5, 1) not null check (weight_kg between 30 and 250),
  recorded_at timestamptz not null default now(),
  note text check (note is null or char_length(note) <= 140)
);

create table if not exists public.workouts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 80),
  performed_at timestamptz not null default now(),
  bodyweight_kg numeric(5, 1) not null check (bodyweight_kg between 30 and 250),
  notes text check (notes is null or char_length(notes) <= 400),
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.workout_sets (
  id bigint generated always as identity primary key,
  workout_id bigint not null references public.workouts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  skill_tree_id bigint not null references public.skill_trees (id) on delete cascade,
  skill_stage_id bigint not null references public.skill_stages (id) on delete cascade,
  set_number smallint not null default 1 check (set_number between 1 and 30),
  added_weight_kg numeric(5, 2) not null default 0 check (added_weight_kg between -60 and 200),
  reps smallint check (reps is null or reps between 1 and 100),
  hold_seconds smallint check (hold_seconds is null or hold_seconds between 1 and 300),
  rpe numeric(3, 1) check (rpe is null or rpe between 5 and 10),
  is_warmup boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  check (reps is not null or hold_seconds is not null)
);

create table if not exists public.coach_recommendations (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  skill_tree_id bigint not null references public.skill_trees (id) on delete cascade,
  focus_stage_id bigint references public.skill_stages (id) on delete set null,
  model_name text not null,
  readiness_status text not null check (readiness_status in ('building', 'close', 'ready_to_progress', 'deload_suggested')),
  recommended_sets smallint not null default 3 check (recommended_sets between 1 and 8),
  recommended_added_weight_kg numeric(5, 2),
  recommended_reps smallint,
  recommended_hold_seconds smallint,
  target_rpe numeric(3, 1) not null default 8.0,
  next_progression_stage text,
  estimated_weeks_to_next_stage text,
  rationale text not null,
  cues text[] not null default '{}',
  deload_warning boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3. Indexes on every foreign key & RLS lookup column
-- ---------------------------------------------------------------------------
create index if not exists idx_skill_stages_tree_order
  on public.skill_stages (skill_tree_id, stage_order);

create index if not exists idx_bodyweight_logs_user_date
  on public.bodyweight_logs (user_id, recorded_at desc);

create index if not exists idx_workouts_user_date
  on public.workouts (user_id, performed_at desc)
  where deleted_at is null;

create index if not exists idx_workout_sets_workout_id
  on public.workout_sets (workout_id);

create index if not exists idx_workout_sets_user_stage
  on public.workout_sets (user_id, skill_stage_id, created_at desc)
  where deleted_at is null;

create index if not exists idx_workout_sets_tree_id
  on public.workout_sets (skill_tree_id);

create index if not exists idx_coach_recs_user_created
  on public.coach_recommendations (user_id, created_at desc);

create index if not exists idx_coach_recs_tree_id
  on public.coach_recommendations (skill_tree_id);

-- ---------------------------------------------------------------------------
-- 4. Private RLS helper & anti-privilege-escalation triggers
-- ---------------------------------------------------------------------------
create or replace function private.is_admin()
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.profiles
    where user_id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

-- Automatically create a profile row whenever a new Supabase Auth user signs up
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := split_part(coalesce(new.email, 'Athlete'), '@', 1);
begin
  insert into public.profiles (user_id, display_name, role)
  values (new.id, left(trim(v_name), 40), 'athlete')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Prevent athletes from elevating their own role to 'admin' via client UPDATE
create or replace function private.prevent_role_self_escalation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    -- Allow direct SQL Editor / postgres superuser updates (auth.uid() is null) or existing admins
    if (select auth.uid()) is not null and not private.is_admin() then
      raise exception 'Only an Admin can change user roles.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_self_escalation on public.profiles;
create trigger trg_prevent_role_self_escalation
  before update on public.profiles
  for each row execute function private.prevent_role_self_escalation();

-- ---------------------------------------------------------------------------
-- 5. Grant Data API table/sequence privileges to authenticated + Enable RLS
-- ---------------------------------------------------------------------------
-- Newer Supabase projects require explicit GRANTs for SQL-created tables.
-- Row-Level Security (RLS) below still enforces every row and role rule!
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.profiles,
  public.skill_trees,
  public.skill_stages,
  public.bodyweight_logs,
  public.workouts,
  public.workout_sets,
  public.coach_recommendations
to authenticated;
grant usage, select on all sequences in schema public to authenticated;

alter table public.profiles enable row level security;
alter table public.skill_trees enable row level security;
alter table public.skill_stages enable row level security;
alter table public.bodyweight_logs enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_sets enable row level security;
alter table public.coach_recommendations enable row level security;

-- ---------------------------------------------------------------------------
-- 6. Granular RLS Policies (TO authenticated + USING + WITH CHECK)
-- ---------------------------------------------------------------------------

-- PROFILES: users read/update only their own profile; admins can read all profiles
drop policy if exists "profiles_select_self_or_admin" on public.profiles;
create policy "profiles_select_self_or_admin"
  on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self"
  on public.profiles for insert to authenticated
  with check (user_id = (select auth.uid()) and role = 'athlete');

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
  on public.profiles for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- SKILL TREES & STAGES: readable by all authenticated athletes; mutable ONLY by Admins
drop policy if exists "skill_trees_select_authenticated" on public.skill_trees;
create policy "skill_trees_select_authenticated"
  on public.skill_trees for select to authenticated
  using (true);

drop policy if exists "skill_trees_insert_admin" on public.skill_trees;
create policy "skill_trees_insert_admin"
  on public.skill_trees for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists "skill_trees_update_admin" on public.skill_trees;
create policy "skill_trees_update_admin"
  on public.skill_trees for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "skill_trees_delete_admin" on public.skill_trees;
create policy "skill_trees_delete_admin"
  on public.skill_trees for delete to authenticated
  using ((select private.is_admin()));

drop policy if exists "skill_stages_select_authenticated" on public.skill_stages;
create policy "skill_stages_select_authenticated"
  on public.skill_stages for select to authenticated
  using (true);

drop policy if exists "skill_stages_insert_admin" on public.skill_stages;
create policy "skill_stages_insert_admin"
  on public.skill_stages for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists "skill_stages_update_admin" on public.skill_stages;
create policy "skill_stages_update_admin"
  on public.skill_stages for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "skill_stages_delete_admin" on public.skill_stages;
create policy "skill_stages_delete_admin"
  on public.skill_stages for delete to authenticated
  using ((select private.is_admin()));

-- BODYWEIGHT LOGS: strictly private per user
drop policy if exists "bodyweight_select_own" on public.bodyweight_logs;
create policy "bodyweight_select_own"
  on public.bodyweight_logs for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "bodyweight_insert_own" on public.bodyweight_logs;
create policy "bodyweight_insert_own"
  on public.bodyweight_logs for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "bodyweight_delete_own" on public.bodyweight_logs;
create policy "bodyweight_delete_own"
  on public.bodyweight_logs for delete to authenticated
  using (user_id = (select auth.uid()));

-- WORKOUTS: strictly private per user
drop policy if exists "workouts_select_own" on public.workouts;
create policy "workouts_select_own"
  on public.workouts for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "workouts_insert_own" on public.workouts;
create policy "workouts_insert_own"
  on public.workouts for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "workouts_update_own" on public.workouts;
create policy "workouts_update_own"
  on public.workouts for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "workouts_delete_own" on public.workouts;
create policy "workouts_delete_own"
  on public.workouts for delete to authenticated
  using (user_id = (select auth.uid()));

-- WORKOUT SETS: strictly private per user (and must belong to own workout)
drop policy if exists "sets_select_own" on public.workout_sets;
create policy "sets_select_own"
  on public.workout_sets for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "sets_insert_own" on public.workout_sets;
create policy "sets_insert_own"
  on public.workout_sets for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.workouts w
      where w.id = workout_id and w.user_id = (select auth.uid())
    )
  );

drop policy if exists "sets_update_own" on public.workout_sets;
create policy "sets_update_own"
  on public.workout_sets for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "sets_delete_own" on public.workout_sets;
create policy "sets_delete_own"
  on public.workout_sets for delete to authenticated
  using (user_id = (select auth.uid()));

-- COACH RECOMMENDATIONS: strictly private per user
drop policy if exists "coach_recs_select_own" on public.coach_recommendations;
create policy "coach_recs_select_own"
  on public.coach_recommendations for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "coach_recs_insert_own" on public.coach_recommendations;
create policy "coach_recs_insert_own"
  on public.coach_recommendations for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "coach_recs_delete_own" on public.coach_recommendations;
create policy "coach_recs_delete_own"
  on public.coach_recommendations for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 7. Idempotent Seed Data: 5 Starter Skill Trees (extensible in Admin Studio)
-- ---------------------------------------------------------------------------
insert into public.skill_trees (slug, name, category, description, is_official)
values
  ('weighted-pull-up', 'Weighted Pull-Up', 'strength', 'Vertical pulling strength foundation driving Bar Muscle-Up explosiveness and Front Lever lockouts.', true),
  ('weighted-dip', 'Weighted Dip', 'strength', 'Heavy vertical pushing builder for triceps, anterior delts, and straight-bar lockout power.', true),
  ('hspu', 'Handstand Push-Up (HSPU)', 'push', 'Overhead vertical pressing progression from pike push-ups to freestanding handstand push-ups.', true),
  ('bar-muscle-up', 'Bar Muscle-Up', 'pull', 'Explosive high-pulling power and bar transition from sternum pull-ups to strict muscle-ups.', true),
  ('front-lever', 'Front Lever', 'static', 'Straight-arm horizontal pulling static skill building lat, core, and scapular retraction strength.', true)
on conflict (slug) do nothing;

-- Seed stages per skill tree (idempotent via unique (skill_tree_id, stage_order))
insert into public.skill_stages (
  skill_tree_id, stage_order, name, metric_type, target_sets, target_reps, target_hold_seconds, target_added_weight_pct_bw, max_rpe, form_cues, prerequisite_note
)
select t.id, v.stage_order, v.name, v.metric_type, v.target_sets, v.target_reps, v.target_hold_seconds, v.target_pct, v.max_rpe, v.form_cues, v.prereq
from public.skill_trees t
join (values
  ('weighted-pull-up', 1, 'Strict Bodyweight Pull-Up', 'weighted_reps', 3, 10, null::int, 0::numeric, 8.5::numeric, 'Dead hang start, depressed scapulae, chin clearly over bar without kipping.', 'Own 3x10 strict reps before strapping on a dip belt.'),
  ('weighted-pull-up', 2, 'Novice Weighted (+15% BW)', 'weighted_reps', 3, 6, null::int, 15::numeric, 8.5::numeric, 'Drive elbows to ribs, pause briefly at top, controlled 2s eccentric.', 'Builds connective tissue tolerance for heavier dip-belt loads.'),
  ('weighted-pull-up', 3, 'Intermediate Weighted (+35% BW)', 'weighted_reps', 4, 5, null::int, 35::numeric, 8.5::numeric, 'Keep hollow body tension; avoid crossing ankles excessively or swinging.', 'Key strength benchmark for Bar Muscle-Up & Adv. Tuck Front Lever.'),
  ('weighted-pull-up', 4, 'Advanced Weighted (+55% BW)', 'weighted_reps', 4, 4, null::int, 55::numeric, 8.5::numeric, 'Explosive concentric pull with full dead-hang reset every rep.', 'Strong base for Straddle/Full Front Lever & One-Arm Pull-Up prep.'),

  ('weighted-dip', 1, 'Strict Bodyweight Dip', 'weighted_reps', 3, 12, null::int, 0::numeric, 8.5::numeric, 'Shoulders below elbows at bottom, full locked-out depression at top.', 'Pain-free full ROM before loading weight.'),
  ('weighted-dip', 2, 'Novice Weighted (+20% BW)', 'weighted_reps', 3, 8, null::int, 20::numeric, 8.5::numeric, 'Slight forward torso lean, elbows tracking back rather than flaring out.', 'Solid hypertrophy & tendon adaptation range.'),
  ('weighted-dip', 3, 'Intermediate Weighted (+45% BW)', 'weighted_reps', 4, 5, null::int, 45::numeric, 8.5::numeric, 'Brace core hard at bottom reversal; maintain steady bar path.', 'Directly carries over to HSPU lockout & Muscle-Up straight-bar dip.'),
  ('weighted-dip', 4, 'Advanced Weighted (+70% BW)', 'weighted_reps', 4, 4, null::int, 70::numeric, 8.5::numeric, 'Full 90-degree+ depth with deliberate control; zero bounce out of the hole.', 'Elite weighted pushing strength.'),

  ('hspu', 1, 'Pike Push-Up (Floor)', 'reps', 3, 10, null::int, null::numeric, 8.0::numeric, 'Shift head forward of hands to form a tripod; elbows stacked over wrists.', 'Learn the forward-lean pressing path before inverting.'),
  ('hspu', 2, 'Box-Elevated Pike Push-Up', 'reps', 3, 8, null::int, null::numeric, 8.5::numeric, 'Hips stacked directly over shoulders; touch head in front of fingertips.', 'Loads ~75-85% of bodyweight vertically.'),
  ('hspu', 3, 'Chest-to-Wall HeSPU (Controlled)', 'reps', 3, 6, null::int, null::numeric, 8.5::numeric, 'Hollow ribs, toes lightly brushing wall, full lockout shrug at top.', 'Builds 100% bodyweight vertical pressing strength.'),
  ('hspu', 4, 'Deficit Wall HSPU (Parallettes)', 'reps', 3, 5, null::int, null::numeric, 8.5::numeric, 'Lower shoulders between parallettes cleanly without arching lower back.', 'Full-ROM overhead strength required for strict freestanding HSPU.'),
  ('hspu', 5, 'Freestanding HSPU', 'reps', 3, 3, null::int, null::numeric, 8.5::numeric, 'Start from a 2s solid handstand, control descent, press back to vertical balance.', 'Requires 30s+ consistent freestanding handstand balance.'),

  ('bar-muscle-up', 1, 'Explosive Chest-to-Bar Pull-Up', 'reps', 4, 6, null::int, null::numeric, 8.0::numeric, 'Pull fast in a C-curve around the bar until lower chest touches bar.', 'Speed off the bottom matters more than grinding slow reps.'),
  ('bar-muscle-up', 2, 'High Pull-Up (Belly-to-Bar)', 'reps', 4, 4, null::int, null::numeric, 8.5::numeric, 'Sweep straight arms back slightly then drive elbows aggressively downward.', 'Once hips/navel clear bar height, the transition unlocks.'),
  ('bar-muscle-up', 3, 'Band-Assisted Bar Muscle-Up', 'weighted_reps', 4, 4, null::int, -15::numeric, 8.0::numeric, 'Log band assistance as negative kg (e.g. -10 kg). Keep knees straight; fast wrist turnover.', 'Grooves the exact timing of pull -> lean over bar -> straight-bar dip.'),
  ('bar-muscle-up', 4, 'Strict Bar Muscle-Up', 'reps', 3, 3, null::int, null::numeric, 8.5::numeric, 'Minimal hip drive, both elbows turn over together (no chicken-winging).', 'Clean strict bar muscle-up unlocks weighted & slow false-grip work.'),

  ('front-lever', 1, 'Tuck Front Lever', 'hold_seconds', 4, null::int, 20, null::numeric, 8.0::numeric, 'Locked straight elbows, shoulders depressed & retracted, back parallel to floor.', 'Never bend elbows to fake horizontal height.'),
  ('front-lever', 2, 'Advanced Tuck Front Lever', 'hold_seconds', 4, null::int, 15, null::numeric, 8.5::numeric, 'Open hip angle past 90 degrees so knees sit past hips while keeping lower back flat.', 'First major torque jump for lats and posterior chain.'),
  ('front-lever', 3, 'One-Leg / Straddle Front Lever', 'hold_seconds', 4, null::int, 12, null::numeric, 8.5::numeric, 'Hips locked in line with shoulders; squeeze glutes and point toes.', 'Pair with Front Lever raises/pulls for fastest gains.'),
  ('front-lever', 4, 'Full Front Lever', 'hold_seconds', 3, null::int, 10, null::numeric, 9.0::numeric, 'Legs together, straight body line completely parallel to ground, locked arms.', 'Milestone straight-arm pulling mastery.')
) as v(slug, stage_order, name, metric_type, target_sets, target_reps, target_hold_seconds, target_pct, max_rpe, form_cues, prereq)
  on t.slug = v.slug
on conflict (skill_tree_id, stage_order) do nothing;
