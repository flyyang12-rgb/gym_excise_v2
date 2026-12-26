-- 每人每类一份 JSON 快照，主键同时提供按用户查询的唯一索引。
begin;
create table if not exists public.profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null default 0,
 payload jsonb not null check (jsonb_typeof(payload) = 'object'),
 updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
drop policy if exists own_data on public.profiles;
create policy own_data on public.profiles for all to authenticated
 using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists public.workout_logs (
 user_id uuid primary key references auth.users(id) on delete cascade,
 payload jsonb not null check (jsonb_typeof(payload) = 'object'),
 updated_at timestamptz not null default now()
);
alter table public.workout_logs enable row level security;
revoke all on public.workout_logs from public, anon, authenticated;
grant select, insert, update, delete on public.workout_logs to authenticated;
drop policy if exists own_data on public.workout_logs;
create policy own_data on public.workout_logs for all to authenticated
 using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists public.training_notes (
 user_id uuid primary key references auth.users(id) on delete cascade,
 payload jsonb not null check (jsonb_typeof(payload) = 'array'),
 updated_at timestamptz not null default now()
);
alter table public.training_notes enable row level security;
revoke all on public.training_notes from public, anon, authenticated;
grant select, insert, update, delete on public.training_notes to authenticated;
drop policy if exists own_data on public.training_notes;
create policy own_data on public.training_notes for all to authenticated
 using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists public.nutrition_logs (
 user_id uuid primary key references auth.users(id) on delete cascade,
 payload jsonb not null check (jsonb_typeof(payload) = 'array'),
 updated_at timestamptz not null default now()
);
alter table public.nutrition_logs enable row level security;
revoke all on public.nutrition_logs from public, anon, authenticated;
grant select, insert, update, delete on public.nutrition_logs to authenticated;
drop policy if exists own_data on public.nutrition_logs;
create policy own_data on public.nutrition_logs for all to authenticated
 using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists public.plan_overrides (
 user_id uuid primary key references auth.users(id) on delete cascade,
 payload jsonb not null check (jsonb_typeof(payload) = 'object'),
 updated_at timestamptz not null default now()
);
alter table public.plan_overrides enable row level security;
revoke all on public.plan_overrides from public, anon, authenticated;
grant select, insert, update, delete on public.plan_overrides to authenticated;
drop policy if exists own_data on public.plan_overrides;
create policy own_data on public.plan_overrides for all to authenticated
 using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists public.workout_sessions (
 user_id uuid primary key references auth.users(id) on delete cascade,
 payload jsonb not null check (jsonb_typeof(payload) = 'object'),
 updated_at timestamptz not null default now()
);
alter table public.workout_sessions enable row level security;
revoke all on public.workout_sessions from public, anon, authenticated;
grant select, insert, update, delete on public.workout_sessions to authenticated;
drop policy if exists own_data on public.workout_sessions;
create policy own_data on public.workout_sessions for all to authenticated
 using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 读操作在同一条查询中完成，写操作按用户串行并核对版本号。
create or replace function public.fitness_sync(expected bigint default null, snapshot jsonb default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
 uid uuid := auth.uid();
 rev bigint;
 result jsonb;
begin
 if uid is null then raise exception 'unauthorized'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text, 0));
 select coalesce((select revision from public.profiles where user_id=uid),0) into rev;
 if snapshot is null then
  select jsonb_build_object('version',2,
   'profile',(select payload from public.profiles where user_id=uid),
   'progress',(select payload from public.workout_logs where user_id=uid),
   'notes',(select payload from public.training_notes where user_id=uid),
   'nutrition',(select payload from public.nutrition_logs where user_id=uid),
   'overrides',(select payload from public.plan_overrides where user_id=uid),
   'sessions',(select payload from public.workout_sessions where user_id=uid)
  ) into result;
  return jsonb_build_object('revision',rev,'data',case when rev=0 then null else result end);
 end if;
 if expected is distinct from rev then return jsonb_build_object('conflict',true); end if;
 rev:=rev+1;
 insert into public.profiles(user_id,revision,payload)
 values(uid,rev,snapshot->'profile')
 on conflict(user_id) do update set revision=excluded.revision, payload=excluded.payload, updated_at=now();
 insert into public.workout_logs(user_id,payload)
 values(uid,snapshot->'progress')
 on conflict(user_id) do update set payload=excluded.payload, updated_at=now();
 insert into public.training_notes(user_id,payload)
 values(uid,snapshot->'notes')
 on conflict(user_id) do update set payload=excluded.payload, updated_at=now();
 insert into public.nutrition_logs(user_id,payload)
 values(uid,snapshot->'nutrition')
 on conflict(user_id) do update set payload=excluded.payload, updated_at=now();
 insert into public.plan_overrides(user_id,payload)
 values(uid,snapshot->'overrides')
 on conflict(user_id) do update set payload=excluded.payload, updated_at=now();
 insert into public.workout_sessions(user_id,payload)
 values(uid,snapshot->'sessions')
 on conflict(user_id) do update set payload=excluded.payload, updated_at=now();
 return jsonb_build_object('revision',rev);
end;
$$;
revoke all on function public.fitness_sync(bigint,jsonb) from public, anon;
grant execute on function public.fitness_sync(bigint,jsonb) to authenticated;
commit;
