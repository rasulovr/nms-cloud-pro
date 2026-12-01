begin;

-- The shared guest renderer uses only published dietary fields on visible products.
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

notify pgrst, 'reload schema';
commit;
