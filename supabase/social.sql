-- Run in the Supabase SQL editor as postgres, after schema.sql. Safe to run again.
begin;

create table if not exists public.social_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null check (length(btrim(display_name)) between 1 and 40),
  created_at timestamptz not null default now(),
  weekly_days integer not null default 0 check (weekly_days between 0 and 7),
  xp integer not null default 0 check (xp between 0 and 2147483600),
  stats_week date not null default date_trunc('week', now())::date,
  updated_at timestamptz not null default now()
);
create table if not exists public.friendships (
  requester uuid not null references public.social_profiles(user_id) on delete cascade,
  addressee uuid not null references public.social_profiles(user_id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
create unique index if not exists friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee on public.friendships(addressee);
create table if not exists public.social_blocks (
  blocker uuid not null references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  primary key (blocker, blocked), check (blocker <> blocked)
);
create table if not exists public.social_posts (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.social_profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  kind text not null default 'workout' check (kind = 'workout'),
  summary jsonb not null
);
create index if not exists social_posts_order on public.social_posts(created_at desc, id desc);
create table if not exists public.social_likes (
  post_id uuid not null references public.social_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (post_id, user_id)
);
create table if not exists public.report_content (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references auth.users(id) on delete cascade,
  target_user uuid references auth.users(id) on delete cascade,
  target_post uuid references public.social_posts(id) on delete cascade,
  reason text not null check (length(btrim(reason)) between 1 and 500),
  created_at timestamptz not null default now(),
  check ((target_user is null) <> (target_post is null))
);

-- A strict allow-list prevents accidental uploads of journal notes, food or body measurements.
create or replace function public.social_summary_valid(s jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(s) = 'object' and octet_length(s::text) <= 4096
    and s ?& array['title','date','working_sets','exercises','best_set','volume_kg']
    and s - array['title','date','working_sets','exercises','best_set','volume_kg','note'] = '{}'::jsonb
    and jsonb_typeof(s->'title') = 'string' and length(s->>'title') <= 150
    and jsonb_typeof(s->'date') = 'string' and s->>'date' ~ '^\d{4}-\d{2}-\d{2}$'
    and jsonb_typeof(s->'best_set') = 'string' and length(s->>'best_set') <= 200
    and jsonb_typeof(s->'working_sets') = 'number' and (s->>'working_sets')::numeric between 0 and 900
    and (s->>'working_sets')::numeric = trunc((s->>'working_sets')::numeric)
    and jsonb_typeof(s->'exercises') = 'number' and (s->>'exercises')::numeric between 0 and 30
    and (s->>'exercises')::numeric = trunc((s->>'exercises')::numeric)
    and jsonb_typeof(s->'volume_kg') = 'number' and (s->>'volume_kg')::numeric between 0 and 450000000
    and (not s ? 'note' or (jsonb_typeof(s->'note') = 'string' and length(s->>'note') <= 280)), false)
$$;
alter table public.social_posts drop constraint if exists social_posts_summary_check;
alter table public.social_posts add constraint social_posts_summary_check check (public.social_summary_valid(summary));

-- Definers avoid recursive RLS. Helpers reveal only the caller's own relationship to one user.
create or replace function public.social_is_blocked(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.social_blocks b where
    (b.blocker = auth.uid() and b.blocked = target) or (b.blocker = target and b.blocked = auth.uid()))
$$;
create or replace function public.social_is_friend(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and not public.social_is_blocked(target) and exists(
    select 1 from public.friendships f where f.status = 'accepted' and
    ((f.requester = auth.uid() and f.addressee = target) or (f.addressee = auth.uid() and f.requester = target)))
$$;
create or replace function public.social_can_read_post(post uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.social_posts p where p.id = post and
    (p.owner = auth.uid() or public.social_is_friend(p.owner)))
$$;

alter table public.social_profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.social_blocks enable row level security;
alter table public.social_posts enable row level security;
alter table public.social_likes enable row level security;
alter table public.report_content enable row level security;
revoke all on public.social_profiles, public.friendships, public.social_blocks, public.social_posts, public.social_likes, public.report_content from public, anon, authenticated;
grant select, insert on public.social_profiles to authenticated;
grant update(handle, display_name, weekly_days, xp, stats_week, updated_at) on public.social_profiles to authenticated;
grant select, insert, delete on public.friendships to authenticated;
grant update(status) on public.friendships to authenticated;
grant select on public.social_blocks to authenticated;
grant select, insert, delete on public.social_posts, public.social_likes to authenticated;
grant insert on public.report_content to authenticated;

drop policy if exists social_profiles_read on public.social_profiles;
create policy social_profiles_read on public.social_profiles for select to authenticated using (user_id = (select auth.uid()) or public.social_is_friend(user_id));
drop policy if exists social_profiles_insert on public.social_profiles;
create policy social_profiles_insert on public.social_profiles for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists social_profiles_update on public.social_profiles;
create policy social_profiles_update on public.social_profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists friendships_read on public.friendships;
create policy friendships_read on public.friendships for select to authenticated using (
  (requester = (select auth.uid()) or addressee = (select auth.uid())) and
  not public.social_is_blocked(case when requester = (select auth.uid()) then addressee else requester end));
drop policy if exists friendships_insert on public.friendships;
create policy friendships_insert on public.friendships for insert to authenticated with check (requester = (select auth.uid()) and status = 'pending' and not public.social_is_blocked(addressee));
drop policy if exists friendships_accept on public.friendships;
create policy friendships_accept on public.friendships for update to authenticated using (addressee = (select auth.uid()) and status = 'pending' and not public.social_is_blocked(requester)) with check (addressee = (select auth.uid()) and status = 'accepted' and not public.social_is_blocked(requester));
drop policy if exists friendships_delete on public.friendships;
create policy friendships_delete on public.friendships for delete to authenticated using (requester = (select auth.uid()) or addressee = (select auth.uid()));
drop policy if exists social_blocks_read on public.social_blocks;
create policy social_blocks_read on public.social_blocks for select to authenticated using (blocker = (select auth.uid()));
drop policy if exists social_posts_read on public.social_posts;
create policy social_posts_read on public.social_posts for select to authenticated using (owner = (select auth.uid()) or public.social_is_friend(owner));
drop policy if exists social_posts_insert on public.social_posts;
create policy social_posts_insert on public.social_posts for insert to authenticated with check (owner = (select auth.uid()));
drop policy if exists social_posts_delete on public.social_posts;
create policy social_posts_delete on public.social_posts for delete to authenticated using (owner = (select auth.uid()));
drop policy if exists social_likes_read on public.social_likes;
create policy social_likes_read on public.social_likes for select to authenticated using (public.social_can_read_post(post_id));
drop policy if exists social_likes_insert on public.social_likes;
create policy social_likes_insert on public.social_likes for insert to authenticated with check (user_id = (select auth.uid()) and public.social_can_read_post(post_id));
drop policy if exists social_likes_delete on public.social_likes;
create policy social_likes_delete on public.social_likes for delete to authenticated using (user_id = (select auth.uid()));
drop policy if exists report_content_insert on public.report_content;
create policy report_content_insert on public.report_content for insert to authenticated with check (reporter = (select auth.uid()) and (target_post is null or public.social_can_read_post(target_post)));

-- No directory: authenticated callers can only resolve one complete handle, excluding blocks.
create or replace function public.find_profile(p_handle text)
returns table(user_id uuid, handle text, display_name text)
language sql stable security definer set search_path = '' as $$
  select p.user_id, p.handle, p.display_name from public.social_profiles p
  where auth.uid() is not null and p.handle = p_handle and not public.social_is_blocked(p.user_id)
$$;
-- Pending identities are disclosed only to the two participants, not via profile SELECT.
create or replace function public.list_social_friends()
returns table(requester uuid, addressee uuid, status text, user_id uuid, handle text, display_name text)
language sql stable security definer set search_path = '' as $$
  select f.requester, f.addressee, f.status, p.user_id, p.handle, p.display_name
  from public.friendships f join public.social_profiles p on p.user_id =
    case when f.requester = auth.uid() then f.addressee else f.requester end
  where (f.requester = auth.uid() or f.addressee = auth.uid()) and not public.social_is_blocked(p.user_id)
  order by f.created_at desc
$$;
create or replace function public.block_social_user(p_target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_target = auth.uid() then raise exception 'Invalid block'; end if;
  insert into public.social_blocks(blocker, blocked) values(auth.uid(), p_target) on conflict do nothing;
  delete from public.friendships where (requester = auth.uid() and addressee = p_target) or (requester = p_target and addressee = auth.uid());
end;
$$;
create or replace function public.friend_leaderboard()
returns table(user_id uuid, handle text, display_name text, weekly_days integer, xp integer, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.user_id, p.handle, p.display_name,
    case when p.stats_week = date_trunc('week', now())::date then p.weekly_days else 0 end as weekly_days,
    p.xp, p.updated_at from public.social_profiles p
  where p.user_id = auth.uid() or public.social_is_friend(p.user_id)
  order by weekly_days desc, p.xp desc, p.handle
$$;

alter function public.social_summary_valid(jsonb) owner to postgres;
alter function public.social_is_blocked(uuid) owner to postgres;
alter function public.social_is_friend(uuid) owner to postgres;
alter function public.social_can_read_post(uuid) owner to postgres;
alter function public.find_profile(text) owner to postgres;
alter function public.list_social_friends() owner to postgres;
alter function public.block_social_user(uuid) owner to postgres;
alter function public.friend_leaderboard() owner to postgres;
revoke all on function public.social_summary_valid(jsonb), public.social_is_blocked(uuid), public.social_is_friend(uuid), public.social_can_read_post(uuid), public.find_profile(text), public.list_social_friends(), public.block_social_user(uuid), public.friend_leaderboard() from public, anon, authenticated;
grant execute on function public.social_summary_valid(jsonb), public.social_is_blocked(uuid), public.social_is_friend(uuid), public.social_can_read_post(uuid), public.find_profile(text), public.list_social_friends(), public.block_social_user(uuid), public.friend_leaderboard() to authenticated;
commit;
