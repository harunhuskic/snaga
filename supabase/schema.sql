-- Run in the Supabase SQL editor as postgres. No service-role key belongs in the app.
-- Keep tombstones: deleting them would let a stale device resurrect deleted records.
begin;

create table if not exists public.journal_records (
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  id text not null check (length(id) between 1 and 120),
  data jsonb,
  revision bigint not null check (revision > 0 and revision <= 9007199254740991),
  primary key (owner_id, kind, id),
  check (kind <> 'profile' or id = 'profile'),
  check (data is null or (jsonb_typeof(data) = 'object' and data->>'id' = id and length(data::text) <= 2097152))
);
-- CREATE IF NOT EXISTS does not upgrade constraints on an existing installation.
alter table public.journal_records drop constraint if exists journal_records_kind_check;
alter table public.journal_records add constraint journal_records_kind_check
  check (kind in ('profile','workout','foodLog','recipe','food','measurement',
    'schedule','favorite','mealPlan','dayReview','checkIn','preferences'));
alter table public.journal_records drop constraint if exists journal_records_preferences_check;
alter table public.journal_records add constraint journal_records_preferences_check
  check (kind <> 'preferences' or id = 'preferences');
create table if not exists public.journal_operations (
  owner_id uuid not null references auth.users(id) on delete cascade,
  op_id uuid not null,
  kind text not null,
  id text not null,
  expected_revision bigint not null,
  data jsonb,
  result jsonb not null,
  primary key (owner_id, op_id)
);

alter table public.journal_records enable row level security;
alter table public.journal_operations enable row level security;
drop policy if exists journal_select_own on public.journal_records;
create policy journal_select_own on public.journal_records for select to authenticated
  using ((select auth.uid()) = owner_id);
revoke all on table public.journal_records from public, anon, authenticated;
revoke all on table public.journal_operations from public, anon, authenticated;
grant select on table public.journal_records to authenticated;

-- Only this RPC may write records: direct REST writes cannot bypass revision checks.
-- Remove obsolete unbound signatures; deploy this migration with the updated frontend.
drop function if exists public.apply_record(text,text,jsonb,bigint,uuid);
create or replace function public.apply_record(
  p_kind text, p_id text, p_data jsonb, p_expected_revision bigint, p_op_id uuid, p_owner_id uuid
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  previous public.journal_records%rowtype;
  operation public.journal_operations%rowtype;
  payload jsonb;
  result jsonb;
begin
  if actor is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_owner_id is distinct from actor then raise exception 'Account changed' using errcode = '28000'; end if;
  if p_kind is null or p_kind not in ('profile','workout','foodLog','recipe','food','measurement','schedule','favorite','mealPlan','dayReview','checkIn','preferences')
    or p_id is null or length(p_id) not between 1 and 120
    or (p_kind = 'profile' and p_id <> 'profile')
    or (p_kind = 'preferences' and p_id <> 'preferences')
    or p_op_id is null or p_expected_revision is null or p_expected_revision < 0 or p_expected_revision >= 9007199254740991
    or (p_data is not null and (jsonb_typeof(p_data) <> 'object' or p_data->>'id' is distinct from p_id or length(p_data::text) > 2097152))
  then raise exception 'Invalid journal operation' using errcode = '22023'; end if;

  -- The transaction lock also serializes simultaneous first inserts for an absent row.
  perform pg_advisory_xact_lock(hashtextextended(actor::text || ':' || p_kind || ':' || p_id, 0));
  select * into operation from public.journal_operations where owner_id = actor and op_id = p_op_id;
  if found then
    if operation.kind <> p_kind or operation.id <> p_id or operation.expected_revision <> p_expected_revision or operation.data is distinct from p_data
    then raise exception 'Operation ID was reused with different data' using errcode = '22023'; end if;
    return operation.result;
  end if;

  select * into previous from public.journal_records where owner_id = actor and kind = p_kind and id = p_id for update;
  if coalesce(previous.revision, 0) <> p_expected_revision then
    payload := jsonb_build_object('kind', previous.kind, 'id', previous.id, 'data', previous.data, 'revision', previous.revision);
    result := jsonb_build_object('applied', false, 'record', payload);
  else
    insert into public.journal_records(owner_id, kind, id, data, revision)
      values (actor, p_kind, p_id, p_data, p_expected_revision + 1)
      on conflict (owner_id, kind, id) do update set data = excluded.data, revision = excluded.revision;
    payload := jsonb_build_object('kind', p_kind, 'id', p_id, 'data', p_data, 'revision', p_expected_revision + 1);
    result := jsonb_build_object('applied', true, 'record', payload);
  end if;
  insert into public.journal_operations(owner_id, op_id, kind, id, expected_revision, data, result)
    values(actor, p_op_id, p_kind, p_id, p_expected_revision, p_data, result);
  return result;
end;
$$;
alter function public.apply_record(text,text,jsonb,bigint,uuid,uuid) owner to postgres;
revoke all on function public.apply_record(text,text,jsonb,bigint,uuid,uuid) from public, anon, authenticated;
grant execute on function public.apply_record(text,text,jsonb,bigint,uuid,uuid) to authenticated;

-- Account deletion removes the actual authenticated user, not merely their journal.
-- auth.uid() authorizes deletion; the expected owner prevents auth-switch races.
drop function if exists public.delete_account();
create or replace function public.delete_account(p_owner_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid();
begin
  if actor is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_owner_id is distinct from actor then raise exception 'Account changed' using errcode = '28000'; end if;
  delete from auth.users where id = actor;
  if not found then raise exception 'Account no longer exists' using errcode = '28000'; end if;
end;
$$;
alter function public.delete_account(uuid) owner to postgres;
revoke all on function public.delete_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_account(uuid) to authenticated;

commit;
