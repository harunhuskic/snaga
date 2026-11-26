-- Apply after schema.sql, as postgres. No deployment or permissions are granted by this file's existence.
begin;
create table if not exists public.push_subscriptions (
 owner_id uuid not null references auth.users(id) on delete cascade,
 endpoint text primary key, keys jsonb not null, lang text not null check(lang in ('en','bs')),
 created_at timestamptz not null default now()
);
create table if not exists public.reminder_deliveries (
 owner_id uuid not null references auth.users(id) on delete cascade,
 endpoint text not null references public.push_subscriptions(endpoint) on delete cascade,
 local_date date not null, kind text not null check(kind in ('training','weighIn')),
 primary key(owner_id,endpoint,local_date,kind)
);
alter table public.push_subscriptions enable row level security;
alter table public.reminder_deliveries enable row level security;
revoke all on public.push_subscriptions,public.reminder_deliveries from public,anon,authenticated;
create or replace function public.register_push_subscription(p_owner_id uuid,p_endpoint text,p_keys jsonb,p_lang text)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();begin
 if actor is null or actor is distinct from p_owner_id then raise exception 'Account changed'; end if;
 -- Only browser-vendor push endpoints. Never let the delivery worker fetch arbitrary private URLs.
 if p_endpoint !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com|[a-z0-9-]+\.push\.apple\.com)/[^[:space:]#]+$'
   or length(p_endpoint)>2048 or p_lang not in ('en','bs') or jsonb_typeof(p_keys)<>'object'
   or coalesce(p_keys->>'p256dh','') !~ '^[A-Za-z0-9_-]{80,100}={0,2}$'
   or coalesce(p_keys->>'auth','') !~ '^[A-Za-z0-9_-]{20,26}={0,2}$' then raise exception 'Invalid push subscription'; end if;
 insert into public.push_subscriptions(owner_id,endpoint,keys,lang) values(actor,p_endpoint,p_keys,p_lang)
 on conflict(endpoint) do update set owner_id=excluded.owner_id,keys=excluded.keys,lang=excluded.lang;
 delete from public.reminder_deliveries where endpoint=p_endpoint and owner_id<>actor;
end;$$;
create or replace function public.remove_push_subscription(p_owner_id uuid,p_endpoint text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or auth.uid() is distinct from p_owner_id then raise exception 'Account changed';end if;
 delete from public.push_subscriptions where owner_id=auth.uid() and endpoint=p_endpoint;
end;$$;
alter function public.register_push_subscription(uuid,text,jsonb,text) owner to postgres;
alter function public.remove_push_subscription(uuid,text) owner to postgres;
revoke all on function public.register_push_subscription(uuid,text,jsonb,text) from public,anon,authenticated;
revoke all on function public.remove_push_subscription(uuid,text) from public,anon,authenticated;
grant execute on function public.register_push_subscription(uuid,text,jsonb,text) to authenticated;
grant execute on function public.remove_push_subscription(uuid,text) to authenticated;
commit;
