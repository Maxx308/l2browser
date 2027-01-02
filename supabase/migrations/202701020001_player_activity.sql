-- Run once in Supabase SQL Editor as project owner.
begin;
create schema if not exists uw_activity;
revoke all on schema uw_activity from public, anon, authenticated;
create table uw_activity.owner_id (
  singleton boolean primary key default true check(singleton),
  uid uuid not null references auth.users(id) on delete cascade
);
do $$
declare owner_uid uuid;
begin
  select id into strict owner_uid from auth.users
    where lower(email)='dolgiy05@mail.ru' and email_confirmed_at is not null;
  insert into uw_activity.owner_id(uid) values(owner_uid);
end $$;

create table uw_activity.players (
  player_key text primary key,
  uid uuid unique references auth.users(id) on delete cascade,
  hero text not null, race text, class_id text, lvl integer,
  seen timestamptz not null, seconds bigint not null default 0,
  from_save boolean not null default false
);
alter table uw_activity.players enable row level security;
alter table uw_activity.owner_id enable row level security;
revoke all on all tables in schema uw_activity from public, anon, authenticated;

-- Historical fallback only. A save is not proof of a visit.
insert into uw_activity.players(player_key,uid,hero,race,class_id,lvl,seen,from_save)
select distinct on (s.user_id) 'u:'||s.user_id,s.user_id,left(p->>'name',48),
  left(p->>'raceId',48),left(p->>'classId',48),
  case when p->>'level' ~ '^[0-9]{1,6}$' then (p->>'level')::integer end,s.updated_at,true
from public.saves s join auth.users u on u.id=s.user_id
cross join lateral (select s.data->'player' as p) h
where s.slot between 0 and 4 and s.updated_at is not null and length(p->>'name')>0
order by s.user_id,s.updated_at desc,s.slot;

create function public.uw_record_activity(nick text, race_id text, profession text, hero_level integer,
  guest_token text, expected_uid uuid)
returns void language plpgsql security definer set search_path='' as $$
declare
  account uuid := auth.uid();
  guest_key text;
  carried bigint := 0;
begin
  if account is distinct from expected_uid or (account is null and guest_token is null)
    or (guest_token is not null and guest_token !~ '^[0-9a-f]{64}$')
    or coalesce(length(trim(nick)),0) not between 1 and 48
    or length(race_id)>48 or length(profession)>48 or coalesce(hero_level,0) not between 1 and 999999
  then raise exception 'Invalid activity'; end if;
  if guest_token is not null then
    guest_key := 'g:'||encode(sha256(convert_to(guest_token,'UTF8')),'hex');
    if account is not null then
      delete from uw_activity.players where player_key=guest_key returning seconds into carried;
    end if;
  end if;
  insert into uw_activity.players as old(player_key,uid,hero,race,class_id,lvl,seen,seconds)
  values(coalesce('u:'||account,guest_key), account,nick,race_id,profession,hero_level,now(),coalesce(carried,0))
  on conflict(player_key) do update set
    hero=excluded.hero,race=excluded.race,class_id=excluded.class_id,lvl=excluded.lvl,
    seconds=old.seconds+excluded.seconds+case when not old.from_save and excluded.seen-old.seen
      between interval '0 seconds' and interval '150 seconds'
      then floor(extract(epoch from excluded.seen-old.seen))::bigint else 0 end,
    seen=greatest(old.seen,excluded.seen),from_save=false;
end $$;

create function public.uw_activity_owner() returns boolean language sql stable security definer set search_path='' as $$
  select exists(select from uw_activity.owner_id where uid=auth.uid())
$$;
create function public.uw_list_players() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not public.uw_activity_owner() then raise exception 'Forbidden' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'guest',uid is null,'hero',hero,'race',race,'class_id',class_id,'lvl',lvl,
    'seen',seen,'seconds',seconds,'from_save',from_save) order by seen desc),'[]'::jsonb)
    from uw_activity.players);
end $$;
revoke all on function public.uw_record_activity(text,text,text,integer,text,uuid),public.uw_activity_owner(),public.uw_list_players() from public,anon,authenticated;
grant execute on function public.uw_record_activity(text,text,text,integer,text,uuid) to anon,authenticated;
grant execute on function public.uw_activity_owner(),public.uw_list_players() to authenticated;
commit;
