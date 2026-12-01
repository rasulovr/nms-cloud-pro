begin;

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
    or (p_document - array['items','categories','order','offer','winter_featured','display_schedule','product_facts','archived_source_categories','venue_info','ratings_enabled']) <> '{}'::jsonb
    or jsonb_typeof(p_document->'items') is distinct from 'object' or jsonb_typeof(p_document->'categories') is distinct from 'object'
  then raise exception 'QR_BUILDER_INVALID_DOCUMENT'; end if;

  if p_document ? 'ratings_enabled'
    and jsonb_typeof(p_document->'ratings_enabled') is distinct from 'boolean' then
    raise exception 'QR_BUILDER_INVALID_RATINGS';
  end if;
  if p_document ? 'venue_info' then
    if jsonb_typeof(p_document->'venue_info') is distinct from 'object' then
      raise exception 'QR_BUILDER_INVALID_INFO';
    end if;
    if exists (
      select 1 from jsonb_each(p_document->'venue_info') as f(key,value)
      left join (values ('about',600),('working_hours',200),('address',240),('phone',40),('wifi_name',64),
        ('wifi_password',64),('instagram',300),('facebook',300),('tiktok',300),('website',300)) lim(key,max_len) using(key)
      where lim.key is null or jsonb_typeof(f.value) is distinct from 'string' or length(f.value #>> '{}') > lim.max_len
    ) then raise exception 'QR_BUILDER_INVALID_INFO'; end if;
  end if;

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
   'winter_featured',d.live_document->'winter_featured',
   'ratings_enabled',d.live_document->'ratings_enabled' is not distinct from 'true'::jsonb,
   'venue_info',(select jsonb_object_agg(key,d.live_document->'venue_info'->key)
     from unnest(array['about','working_hours','address','phone','wifi_name','wifi_password','instagram','facebook','tiktok','website']) as field(key)
     where jsonb_typeof(d.live_document->'venue_info'->key)='string'),
   'product_facts',coalesce((
      select jsonb_object_agg(i.key,jsonb_strip_nulls(jsonb_build_object(
        'calories',case when jsonb_typeof(f.value->'calories')='number' then f.value->'calories' end,
        'approximate',case when jsonb_typeof(f.value->'approximate')='boolean' then f.value->'approximate' end,
        'preparationMinutes',case when jsonb_typeof(f.value->'preparationMinutes')='array' then
          case when jsonb_array_length(f.value->'preparationMinutes') between 1 and 2
            and not jsonb_path_exists(f.value->'preparationMinutes','$[*] ? (@.type() != "number")'::jsonpath)
          then f.value->'preparationMinutes' end end,
        'allergens',(select jsonb_object_agg(lang,left(f.value->'allergens'->>lang,240))
          from unnest(array['ru','az','en']) as locale(lang)
          where jsonb_typeof(f.value->'allergens'->lang)='string')
      )))
      from jsonb_each(d.live_document->'items') i
      join lateral (select d.live_document->'product_facts'->i.key as value) f on jsonb_typeof(f.value)='object'
      where i.value->'hidden' is distinct from 'true'::jsonb
   ),'{}'::jsonb)
 )),m.name
 from rms_qr_extra.docs d join rms_qr_extra.menus m on m.id=d.branch_id
 where d.branch_id=p_branch and d.live_revision is not null and m.purge_at is null
$$;

-- Expose aggregates and the caller's own score only. Browser ID is random and not an account identifier.
create table rms_qr_extra.ratings (
  menu_id uuid not null references rms_qr_extra.menus(id) on delete cascade,
  item_id uuid not null,
  voter_id uuid not null,
  score smallint not null check (score between 1 and 5),
  primary key (menu_id, item_id, voter_id)
);
alter table rms_qr_extra.ratings enable row level security;
revoke all on table rms_qr_extra.ratings from public, anon, authenticated;

create function public.rms_extra_qr_rating(p_menu uuid,p_item uuid,p_voter uuid,p_score integer default null)
returns table(votes bigint, average_score numeric, my_score smallint)
language plpgsql security definer set search_path='' as $$
begin
  if p_menu is null or p_item is null or p_voter is null or (p_score is not null and p_score not between 1 and 5) then
    raise exception 'QR_RATING_INVALID' using errcode='22023';
  end if;

  -- Independent menus only, and only visible items in an enabled, live revision.
  perform 1
  from rms_qr_extra.docs d join rms_qr_extra.menus m on m.id=d.branch_id
  where d.branch_id=p_menu and m.purge_at is null and d.live_revision is not null
    and d.live_document->'ratings_enabled'='true'::jsonb
    and d.live_document->'items'->p_item::text->>'kind'='new'
    and d.live_document->'items'->p_item::text->'hidden' is distinct from 'true'::jsonb
  for share of m,d;
  if not found then raise exception 'QR_RATING_UNAVAILABLE' using errcode='42501'; end if;

  if p_score is not null then
    insert into rms_qr_extra.ratings as r (menu_id,item_id,voter_id,score)
    values(p_menu,p_item,p_voter,p_score)
    on conflict (menu_id,item_id,voter_id) do update set score=excluded.score
    where r.score is distinct from excluded.score;
  end if;

  return query select count(*),round(avg(r.score),1),max(r.score) filter(where r.voter_id=p_voter)
  from rms_qr_extra.ratings r where r.menu_id=p_menu and r.item_id=p_item;
end $$;
revoke all on function public.rms_extra_qr_rating(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.rms_extra_qr_rating(uuid,uuid,uuid,integer) to anon,authenticated;

notify pgrst, 'reload schema';
commit;
