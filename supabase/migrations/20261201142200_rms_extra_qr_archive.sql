begin;

-- A null deadline is active. Scoped to the independent QR menus, never POS/catalogue branches.
alter table rms_qr_extra.menus add column purge_at timestamptz;
create index rms_extra_qr_purge_idx on rms_qr_extra.menus(purge_at) where purge_at is not null;
alter table rms_qr_extra.docs drop constraint docs_branch_id_fkey;
alter table rms_qr_extra.docs add constraint docs_branch_id_fkey
  foreign key (branch_id) references rms_qr_extra.menus(id) on delete cascade;

create function public.rms_extra_qr_list_v2()
returns table(id uuid,name text,item_count integer,live boolean,purge_at timestamptz)
stable language sql security definer set search_path='' as $$
 select m.id,m.name,(select count(*)::integer from jsonb_object_keys(coalesce(d.draft_document->'items','{}'::jsonb))),
        d.live_revision is not null and m.purge_at is null,m.purge_at
 from rms_qr_extra.menus m left join rms_qr_extra.docs d on d.branch_id=m.id
 where public.rms_security_is_protected_admin() is true and (m.purge_at is null or m.purge_at>statement_timestamp())
 order by m.purge_at is not null,m.created_at,m.id
$$;
revoke all on function public.rms_extra_qr_list_v2() from public,anon,authenticated;
grant execute on function public.rms_extra_qr_list_v2() to authenticated;

create function public.rms_extra_qr_set_archived(p_branch uuid,p_archived boolean)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare v_deadline timestamptz;
begin
  if public.rms_security_is_protected_admin() is not true then raise exception 'QR_MENU_FORBIDDEN' using errcode='42501'; end if;
  if p_branch is null or p_archived is null then raise exception 'QR_MENU_INVALID_STATE'; end if;
  select m.purge_at into v_deadline from rms_qr_extra.menus m where m.id=p_branch for update;
  if not found or v_deadline<=clock_timestamp() then raise exception 'QR_MENU_NOT_FOUND'; end if;
  if p_archived then
    -- Idempotent: a repeat confirmation does not reset the original 30-day window.
    if v_deadline is null then
      v_deadline:=clock_timestamp()+interval '720 hours';
      update rms_qr_extra.menus set purge_at=v_deadline where id=p_branch;
    end if;
  else
    update rms_qr_extra.menus set purge_at=null where id=p_branch;
    v_deadline:=null;
  end if;
  return v_deadline;
end $$;
revoke all on function public.rms_extra_qr_set_archived(uuid,boolean) from public,anon,authenticated;
grant execute on function public.rms_extra_qr_set_archived(uuid,boolean) to authenticated;

create or replace function public.rms_extra_qr_read(p_branch uuid)
returns table(revision integer,document jsonb,live_revision integer)
stable language plpgsql security definer set search_path='' as $$
begin
  if public.rms_security_is_protected_admin() is not true then raise exception 'QR_MENU_FORBIDDEN' using errcode='42501'; end if;
  if not exists(select 1 from rms_qr_extra.menus m where m.id=p_branch and m.purge_at is null) then
    raise exception 'QR_MENU_NOT_FOUND';
  end if;
  return query select d.revision,d.draft_document,d.live_revision from rms_qr_extra.docs d where d.branch_id=p_branch;
end $$;


create or replace function public.rms_extra_qr_list()
returns table(id uuid,name text,item_count integer,live boolean)
stable language sql security definer set search_path='' as $$
 select m.id,m.name,(select count(*)::integer from jsonb_object_keys(coalesce(d.draft_document->'items','{}'::jsonb))),
        d.live_revision is not null
 from rms_qr_extra.menus m left join rms_qr_extra.docs d on d.branch_id=m.id
 where public.rms_security_is_protected_admin() is true and m.purge_at is null
 order by m.created_at,m.id
$$;

create or replace function public.rms_extra_qr_name(p_branch uuid,p_name text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 if public.rms_security_is_protected_admin() is not true then raise exception 'QR_MENU_FORBIDDEN' using errcode='42501'; end if;
 if p_name is null or length(btrim(p_name)) not between 1 and 80 or p_name ~ '[[:cntrl:]]' then raise exception 'QR_MENU_NAME_INVALID'; end if;
 if p_branch is null then
   insert into rms_qr_extra.menus(name) values(btrim(p_name)) returning id into v_id;
 else
   update rms_qr_extra.menus set name=btrim(p_name) where id=p_branch and purge_at is null returning id into v_id;
   if v_id is null then raise exception 'QR_MENU_NOT_FOUND'; end if;
 end if;
 return v_id;
end $$;

create or replace function public.rms_extra_qr_published(p_branch uuid)
returns table(revision integer,document jsonb,branch_name text)
stable language sql security definer set search_path='' as $$
 select d.live_revision,
 jsonb_strip_nulls(jsonb_build_object(
   'items',coalesce((select jsonb_object_agg(key, jsonb_build_object('kind','new','category',value->'category','price_cents',value->'price_cents',
       'image',value->'image','tags',value->'tags','copy',jsonb_build_object('names',value->'copy'->'names','descriptions',value->'copy'->'descriptions')))
       from jsonb_each(d.live_document->'items') where value->'hidden' is distinct from 'true'::jsonb),'{}'::jsonb),
   'categories',coalesce((select jsonb_object_agg(key,jsonb_build_object('names',value->'names')) from jsonb_each(d.live_document->'categories')),'{}'::jsonb),
   'order',d.live_document->'order','offer',d.live_document->'offer','display_schedule',d.live_document->'display_schedule',
   'winter_featured',d.live_document->'winter_featured'
 )),m.name
 from rms_qr_extra.docs d join rms_qr_extra.menus m on m.id=d.branch_id
 where d.branch_id=p_branch and d.live_revision is not null and m.purge_at is null
$$;

create or replace function public.rms_extra_qr_save(p_branch uuid,p_revision integer,p_document jsonb,p_publish boolean default false)
returns integer language plpgsql security definer set search_path='' as $$
declare
  ver integer;
  k text; item jsonb;
begin
  if p_branch is null or p_revision is null or p_revision < 0 or p_publish is null then
    raise exception 'QR_BUILDER_INVALID_SCOPE';
  end if;
  if public.rms_security_is_protected_admin() is not true or not exists (
      select 1 from rms_qr_extra.menus m where m.id=p_branch and m.purge_at is null
  ) then raise exception 'QR_BUILDER_FORBIDDEN' using errcode='42501'; end if;
  if p_document is null or octet_length(p_document::text)>700000 or jsonb_typeof(p_document) is distinct from 'object'
    or (p_document - array['items','categories','order','offer','winter_featured','display_schedule','product_facts','archived_source_categories']) <> '{}'::jsonb
    or jsonb_typeof(p_document->'items') is distinct from 'object' or jsonb_typeof(p_document->'categories') is distinct from 'object'
  then raise exception 'QR_BUILDER_INVALID_DOCUMENT'; end if;

  for k,item in select key,value from jsonb_each(p_document->'categories') loop
    if k !~ '^cat:[0-9a-f-]{36}$' or jsonb_typeof(item->'names') is distinct from 'object'
       or length(btrim(coalesce(item->'names'->>'ru',item->'names'->>'az',item->'names'->>'en',''))) not between 1 and 100 then
      raise exception 'QR_BUILDER_INVALID_CATEGORY'; end if;
  end loop;
  for k,item in select key,value from jsonb_each(p_document->'items') loop
    if length(k) not between 1 and 180 or k in ('__proto__','constructor','prototype')
      or jsonb_typeof(item) is distinct from 'object' or coalesce(item->>'kind','') <> 'new'
      or coalesce(length(item->>'category'),0)>180
      or coalesce(item->>'image','') !~ '^(https://[^[:space:]]+|/menu/[A-Za-z0-9_.-]+|)$' then
      raise exception 'QR_BUILDER_INVALID_ITEM'; end if;
    if (item->>'category') like 'cat:%' and not ((p_document->'categories') ? (item->>'category')) then raise exception 'QR_BUILDER_MISSING_CATEGORY'; end if;
    if item ? 'tags' and (jsonb_typeof(item->'tags') is distinct from 'array'
      or not ((item->'tags') <@ '["new","chef","bestseller","sale"]'::jsonb)) then raise exception 'QR_BUILDER_INVALID_TAG'; end if;
    if item->>'kind'='new' and (k !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or coalesce(length(item->>'category'),0)<1
      or coalesce(item->>'price_cents','') !~ '^[0-9]{1,7}$'
      or length(btrim(coalesce(item->'copy'->'names'->>'ru',item->'copy'->'names'->>'az',item->'copy'->'names'->>'en',''))) not between 1 and 160)
    then raise exception 'QR_BUILDER_INVALID_NEW_ITEM'; end if;
  end loop;
  if p_document->'offer' is distinct from 'null'::jsonb and (jsonb_typeof(p_document->'offer') is distinct from 'object'
     or coalesce(p_document->'offer'->>'seconds','') !~ '^([3-9]|1[0-2])$'
     or (p_document->'offer'->>'enabled'='true' and coalesce(length(p_document->'offer'->>'product_id'),0) not between 1 and 180)
     or jsonb_typeof(p_document->'offer'->'enabled') is distinct from 'boolean'
     or coalesce(p_document->'offer'->>'image','') !~ '^(https://[^[:space:]]+|/menu/[A-Za-z0-9_.-]+|)$') then
     raise exception 'QR_BUILDER_INVALID_OFFER';
  end if;


  perform pg_advisory_xact_lock(hashtextextended('rms_extra_qr:' || p_branch::text,0));
  perform 1 from rms_qr_extra.menus m where m.id=p_branch and m.purge_at is null for update;
  if not found then raise exception 'QR_MENU_NOT_FOUND'; end if;
  select revision into ver from rms_qr_extra.docs where branch_id=p_branch;
  if coalesce(ver,0) <> p_revision then raise exception 'QR_BUILDER_STALE'; end if;
  ver := p_revision + 1;
  insert into rms_qr_extra.docs as e (branch_id,revision,draft_document,live_revision,live_document)
    values (p_branch,ver,p_document,case when p_publish then ver end,case when p_publish then p_document end)
    on conflict (branch_id) do update set revision=excluded.revision,
      draft_document=excluded.draft_document, updated_at=now(),
      live_revision=coalesce(excluded.live_revision,e.live_revision),
      live_document=coalesce(excluded.live_document,e.live_document);
  return ver;
end $$;

-- The deadline is enforced in all read/restore paths even between job runs.
create extension if not exists pg_cron;
select cron.schedule('rms-extra-qr-purge-v1','* * * * *',
  $job$delete from rms_qr_extra.menus where purge_at <= statement_timestamp()$job$);
notify pgrst, 'reload schema';

commit;
