-- Conserva las entradas anuladas en el historial y exclúyelas del aforo activo.
begin;

alter table pase.tickets
  add column if not exists "cancelled" boolean not null default false;

alter table pase.tickets drop constraint if exists tickets_cancelled_not_checked_in;
alter table pase.tickets add constraint tickets_cancelled_not_checked_in
  check (not ("cancelled" and "checkedIn"));

create or replace function public.is505_pase(expected integer default null, payload jsonb default null)
returns jsonb language plpgsql security invoker set search_path = '' as $body$
declare
  wid text := pase.space_id();
  ver integer;
  result jsonb;
begin
  if wid is null then raise exception 'Falta la sesión' using errcode='42501'; end if;
  if payload is not null then
    if octet_length(payload::text)>360000 or jsonb_typeof(payload->'events') is distinct from 'array'
      or jsonb_typeof(payload->'tickets') is distinct from 'array' then
      raise exception 'Datos incorrectos' using errcode='22023';
    end if;
    if jsonb_array_length(payload->'events')>1000 or jsonb_array_length(payload->'tickets')>1000 then
      raise exception 'Demasiados registros' using errcode='22023';
    end if;
    insert into pase.spaces(space) values(wid) on conflict do nothing;
    select revision into ver from pase.spaces where space=wid for update;
    if ver is distinct from expected then return jsonb_build_object('conflict',true); end if;
    delete from pase.tickets where space=wid;
    delete from pase.events where space=wid;
    insert into pase.events(space,position,"id","name","date","capacity","startTime","endTime")
    select wid,i::int,(r->>'id')::text,(r->>'name')::text,(r->>'date')::date,(r->>'capacity')::integer,
      coalesce(nullif(r->>'startTime','')::time,time '09:00'),
      coalesce(nullif(r->>'endTime','')::time,time '10:00')
    from jsonb_array_elements(payload->'events') with ordinality as records(r,i);
    insert into pase.tickets(space,position,"id","eventId","name","code","checkedIn","cancelled")
    select wid,i::int,(r->>'id')::text,(r->>'eventId')::text,(r->>'name')::text,(r->>'code')::text,
      (r->>'checkedIn')::boolean,coalesce(nullif(r->>'cancelled','')::boolean,false)
    from jsonb_array_elements(payload->'tickets') with ordinality as records(r,i);

    if exists(select 1 from pase.events e where e.space=wid and
       e.capacity < (select count(*) from pase.tickets t where t.space=wid and t."eventId"=e.id and not t."cancelled"))
       then raise exception 'Aforo superado' using errcode='23514'; end if;

    update pase.spaces set revision=revision+1,updated_at=now() where space=wid;
  end if;
  select jsonb_build_object('revision',revision,'data',case when revision=0 then null else
    jsonb_build_object('events', (select coalesce(jsonb_agg((to_jsonb(q)-'space'-'position') order by q.position),'[]'::jsonb) from pase.events q where space=wid),'tickets', (select coalesce(jsonb_agg((to_jsonb(q)-'space'-'position') order by q.position),'[]'::jsonb) from pase.tickets q where space=wid)) end)
    into result from pase.spaces where space=wid;
  return coalesce(result,jsonb_build_object('revision',0,'data',null));
end
$body$;

revoke all on function public.is505_pase(integer,jsonb) from public, anon, authenticated;
grant execute on function public.is505_pase(integer,jsonb) to anon;
notify pgrst, 'reload schema';
commit;
