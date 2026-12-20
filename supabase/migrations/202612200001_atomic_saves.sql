begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
create schema uw_restore_20261220;
revoke all on schema uw_restore_20261220 from public, anon, authenticated, service_role;
lock table public.saves in share mode;
create table uw_restore_20261220.saves as table public.saves;
revoke all on uw_restore_20261220.saves from public, anon, authenticated, service_role;
alter table uw_restore_20261220.saves enable row level security;
do $$begin
 if exists(table public.saves except all table uw_restore_20261220.saves)
 or exists(table uw_restore_20261220.saves except all table public.saves)
 then raise exception 'snapshot mismatch'; end if;
end$$;

alter table public.saves add column revision uuid not null default gen_random_uuid();
create function public.uw_stamp_save() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.revision = old.revision then new.revision := gen_random_uuid(); end if;
 return new;
end$$;
revoke execute on function public.uw_stamp_save() from public,anon,authenticated;
create trigger uw_stamp_save before update on public.saves for each row execute function public.uw_stamp_save();

create function public.uw_save(p_owner uuid,p_id uuid,p_changes jsonb)
returns timestamptz language plpgsql security invoker set search_path='' as $$
declare
 u uuid := auth.uid();
 c jsonb;
 s integer;
 expected uuid;
 current_rev uuid;
 current_data jsonb;
 stamp timestamptz := clock_timestamp();
 prior timestamptz;
 matched integer := 0;
 last_slot integer := -1;
begin
 if u is null or p_owner is distinct from u or p_id is null or jsonb_typeof(p_changes) is distinct from 'array'
 then raise exception 'invalid request'; end if;
 if jsonb_array_length(p_changes) not between 1 and 2 then raise exception 'invalid size'; end if;
 for c in select value from jsonb_array_elements(p_changes) order by (value->>'slot')::int loop
  s := (c->>'slot')::int;
  expected := (c->>'base')::uuid;
  if s is null or s <= last_slot or s not in (0,1,2,3,4,100) or not (c ? 'base')
   or jsonb_typeof(c->'data') is distinct from 'object'
   or (s=100 and jsonb_typeof(c->'data'->'items') is distinct from 'array')
   or (s<>100 and jsonb_typeof(c->'data'->'player') is distinct from 'object')
  then raise exception 'invalid save'; end if;
  last_slot := s;
  select revision,data,updated_at into current_rev,current_data,prior from public.saves
   where user_id=u and slot=s for update;
  if current_rev=p_id and current_data=c->'data' then
   matched := matched+1;
  elsif current_rev is distinct from expected or current_rev=p_id then
   raise exception 'uw_conflict';
  elsif current_rev is null then
   insert into public.saves(user_id,slot,data,updated_at,revision) values(u,s,c->'data',stamp,p_id)
    on conflict(user_id,slot) do nothing;
   if not found then raise exception 'uw_conflict'; end if;
  else
   update public.saves set data=c->'data',updated_at=stamp,revision=p_id where user_id=u and slot=s;
   if not found then raise exception 'uw_conflict'; end if;
  end if;
 end loop;
 if jsonb_array_length(p_changes)=2 and last_slot<>100 then raise exception 'invalid pair'; end if;
 if matched=jsonb_array_length(p_changes) then return prior; end if;
 if matched<>0 then raise exception 'uw_conflict'; end if;
 return stamp;
end$$;
revoke execute on function public.uw_save(uuid,uuid,jsonb) from public,anon;
grant execute on function public.uw_save(uuid,uuid,jsonb) to authenticated;
commit;
