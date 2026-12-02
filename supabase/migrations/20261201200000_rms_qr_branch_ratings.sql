begin;

-- Existing independent menus keep all previously cast scores. Future submissions cannot change them.
create or replace function public.rms_extra_qr_rating(p_menu uuid,p_item uuid,p_voter uuid,p_score integer default null)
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
    insert into rms_qr_extra.ratings (menu_id,item_id,voter_id,score)
    values(p_menu,p_item,p_voter,p_score)
    on conflict (menu_id,item_id,voter_id) do nothing;
  end if;

  return query select count(*),round(avg(r.score),1),max(r.score) filter(where r.voter_id=p_voter)
  from rms_qr_extra.ratings r where r.menu_id=p_menu and r.item_id=p_item;
end $$;

-- Static BC4/BC5 product keys come from the exact deployed catalogue projections.
-- Builder-created items and the native BC2 catalogue are checked against the live sources instead.
create table rms_qr_extra.branch_rating_catalogue (
  branch_code text not null check (branch_code in ('BC4','BC5')),
  item_key text not null check (length(item_key) between 1 and 180),
  primary key (branch_code,item_key)
);
insert into rms_qr_extra.branch_rating_catalogue(branch_code,item_key)
select b.code,i.value from (values
('BC4','["clopos-bc4-1-bekon-yumurta","clopos-bc4-1-beyql-qizilbaliq-ile","clopos-bc4-1-breakfast-set","clopos-bc4-1-ev-sayagi-kesmik","clopos-bc4-1-hise-verilmis-ordek-krem-ciz","clopos-bc4-1-klassik-omlet","clopos-bc4-1-nyu-york-seher-yemeyi","clopos-bc4-1-ovsyanaya-kasha","clopos-bc4-1-pankeyk-nutella","clopos-bc4-1-pasot-yumurta-feta-muss","clopos-bc4-1-pasot-yumurta-humus","clopos-bc4-1-qayganaq","clopos-bc4-1-qranola","clopos-bc4-1-saksuka","clopos-bc4-1-sirniki","clopos-bc4-1-tost-encir-rukkola","clopos-bc4-1-tost-pomidor-avokado","clopos-bc4-1-tost-pomidor-pendirli","clopos-bc4-10-americano","clopos-bc4-10-cappuccino","clopos-bc4-10-coffee-latte","clopos-bc4-10-double-espresso","clopos-bc4-10-espresso","clopos-bc4-10-espresso-machiato","clopos-bc4-10-flat-white","clopos-bc4-10-grande-cappuccino","clopos-bc4-10-raf-qehve","clopos-bc4-11-affogato","clopos-bc4-11-bambl-bee","clopos-bc4-11-caramelita","clopos-bc4-11-espresso-tonik","clopos-bc4-11-liquid-cheesecake","clopos-bc4-11-soyuq-americano","clopos-bc4-11-soyuq-latte","clopos-bc4-11-soyuq-raf","clopos-bc4-11-velvet","clopos-bc4-12-aeropress","clopos-bc4-12-pour-over-v60","clopos-bc4-12-vacuum-syphon","clopos-bc4-13-belyj-goryachij-shokolad","clopos-bc4-13-goryachij-shokolad","clopos-bc4-13-kakao","clopos-bc4-14-aloe-edviyyatli-nar","clopos-bc4-14-ananas-rozmarin","clopos-bc4-14-grapefruit-lemonade","clopos-bc4-14-kivi-boom","clopos-bc4-14-marakuya-sumax","clopos-bc4-14-pina-colada","clopos-bc4-14-red-bull-infusion","clopos-bc4-14-saftali-benovse","clopos-bc4-14-sarikok-zencefil","clopos-bc4-14-summer-vibes","clopos-bc4-14-tropical-vibes","clopos-bc4-14-yodas-love","clopos-bc4-14-yuzu-limon","clopos-bc4-15-cobanyastigi-yemis","clopos-bc4-15-jasmin-mango","clopos-bc4-15-mentol-saftali","clopos-bc4-16-special-tea","clopos-bc4-17-bananli-seyk","clopos-bc4-17-bounty-seyk","clopos-bc4-17-carli-sokoladli-fabrika","clopos-bc4-17-ciyelekli-seyk","clopos-bc4-17-mms-qehve-seyk","clopos-bc4-17-snikersli-seyk","clopos-bc4-18-americano-pie","clopos-bc4-18-bourbonish","clopos-bc4-18-cherry-daiquiri","clopos-bc4-18-grog","clopos-bc4-18-jager-fizz","clopos-bc4-18-jagermeister-shot","clopos-bc4-18-jagerrita","clopos-bc4-18-japanese-market","clopos-bc4-18-little-asia","clopos-bc4-18-martini-bianco-tonic","clopos-bc4-18-martini-fiero-tonic","clopos-bc4-18-martini-rosato-tonic","clopos-bc4-18-mulled-wine","clopos-bc4-18-sangria","clopos-bc4-19-coca-cola","clopos-bc4-19-coca-cola-zero","clopos-bc4-19-fanta","clopos-bc4-19-pive","clopos-bc4-19-qazli-su","clopos-bc4-19-red-bull","clopos-bc4-19-sireler","clopos-bc4-19-sprite","clopos-bc4-19-su","clopos-bc4-19-tonik","clopos-bc4-2-bekon","clopos-bc4-2-dietik-tost","clopos-bc4-2-ekstra-brios","clopos-bc4-2-ekstra-pita","clopos-bc4-2-ekstra-sous","clopos-bc4-2-gobelek","clopos-bc4-2-meyveler","clopos-bc4-2-pendir","clopos-bc4-2-souslar","clopos-bc4-2-special-order","clopos-bc4-20-ag-turskemsirin","clopos-bc4-20-astoria-butterfly-prosecco-treviso-doc","clopos-bc4-20-astoria-mina-rose-doc","clopos-bc4-20-cehrayi-turs","clopos-bc4-20-chabiant-bottle","clopos-bc4-20-qirmizi-turskemsirin","clopos-bc4-25-alternativ-sud-120g","clopos-bc4-25-qaymaq","clopos-bc4-25-sirop","clopos-bc4-25-special-coffee","clopos-bc4-25-sud-120g","clopos-bc4-25-x-shot","clopos-bc4-29-cheese-plate","clopos-bc4-29-lemon-butter-chicken","clopos-bc4-29-rockefeller-burger","clopos-bc4-29-truffle-burger","clopos-bc4-3-cheese-plate","clopos-bc4-3-harlem-cipsi","clopos-bc4-3-rokefeller-fri","clopos-bc4-3-sefden-brusketta-seti","clopos-bc4-3-tost-bliker-strit","clopos-bc4-3-toyuq-nagetsleri","clopos-bc4-3-yankis-humus","clopos-bc4-3-yuxari-manhetten","clopos-bc4-30-new-york-roast-beef-demi-glace-golden-potatoes","clopos-bc4-30-roast-beef-cream-pizza-new-york-style","clopos-bc4-30-sandwich-west-side","clopos-bc4-37-extra-1","clopos-bc4-37-extra-2","clopos-bc4-4-endi-vorhol-gobelek-sorbasi","clopos-bc4-4-gambino-tomati-sorbasi","clopos-bc4-4-kicik-italia-ordek-sorbasi","clopos-bc4-41-vitello-tonnato-wine-pairing","clopos-bc4-5-boul","clopos-bc4-5-salat-medison-garden","clopos-bc4-5-salat-merkezi-park","clopos-bc4-5-salat-orqanik-soho","clopos-bc4-5-salat-uol-strit","clopos-bc4-6-carlston-burgeri","clopos-bc4-6-caynataun-toyugu","clopos-bc4-6-grinvic-burger-vegeterian","clopos-bc4-6-midtown-cheesy-meat","clopos-bc4-6-park-avenyu-et","clopos-bc4-6-rockefeller-burger","clopos-bc4-6-ruzvelt-burger","clopos-bc4-6-sendvic-brayton","clopos-bc4-6-sendvic-cenubi-cersi","clopos-bc4-6-sendvic-ist-sayd","clopos-bc4-6-sendvic-qerbi-bronks","clopos-bc4-6-sendvic-simali-nyu-york","clopos-bc4-6-sendvic-ucuncu-avenyu","clopos-bc4-6-staten-aylend-ordeyi","clopos-bc4-6-trump-steyk","clopos-bc4-6-vegan-grinvic","clopos-bc4-6-vilyams-bekon-albali-burger","clopos-bc4-6-vilyams-burger","clopos-bc4-6-vilyams-qaymaqli-gobelekli-burger","clopos-bc4-7-nagets-kartof-fri-usaq-menyusu","clopos-bc4-7-pure-can-etinden-kotlet-usaq-menyusu","clopos-bc4-8-pizza-chicken-bbq","clopos-bc4-8-pizza-chicken-fungi","clopos-bc4-8-pizza-diavola","clopos-bc4-8-pizza-dord-pendir","clopos-bc4-8-pizza-fungi","clopos-bc4-8-pizza-margarita","clopos-bc4-8-pizza-meat-lovers","clopos-bc4-8-pizza-pepperoni","clopos-bc4-8-pizza-salami-fungi","clopos-bc4-8-pizza-smoke-duck","clopos-bc4-9-busvik-dondurmasi","clopos-bc4-9-cia-pudinq","clopos-bc4-9-ekler-bruklin","clopos-bc4-9-kruassan","clopos-bc4-9-lafayet-fondan","clopos-bc4-9-monroe-brownie","clopos-bc4-9-muss-cizkeyk-nyu-york","clopos-bc4-9-toffi-cizkeyk","clopos-bc4-9-vintur-keyk","clopos-bc4-new-lemon-butter-chicken","clopos-bc4-new-truffle-burger"]'::jsonb),
('BC5','["10:104:espresso","10:105:double-espresso","10:106:espresso-machiato","10:107:americano","10:108:cappuccino","10:109:flat-white","10:110:coffee-latte","10:111:grande-cappuccino","10:112:raf-coffee","11:114:liquid-cheesecake","11:115:espresso-tonik","11:116:bumble-bee","11:117:affogato","11:118:caramellita","11:119:raf-ice","11:120:americano-ice","11:121:latte-ice","13:123:orange-hot-chocolate","13:124:cherry-hot-chocolate","13:125:hot-chocolate-dark","13:126:white-hot-chocolate","13:127:cocoa","14:129:grapefruit-lemonade","14:130:red-bull-infusion","14:131:summer-vibes","14:132:tropical-vibes","14:133:peach-violet","14:134:pineapple-rosemary","14:135:passion-fruit-sumakh","14:136:aloe-spicy-pomegranate","14:137:kiwi-boom","14:138:turmeric-ginger","14:139:strawberry-lemonade","14:140:yuzu-lemonadee","14:141:pina-colada","14:142:yodas-love","15:144:jasmin-mango","15:145:mentol-peach","15:146:chamomile-melon","15:147:rose-lychee","16:149:special-tea","17:151:mms-coffee-shake","17:152:banana-shake","17:153:snickers-shake","17:154:charlie-and-the-chocolate-factory","17:155:strawberry-shake","17:156:bounty-shake","18:158:sangria","18:159:mulled-white-wine","18:160:mulled-wine","18:161:japanese-market","18:162:martini-rosato-tonic","18:163:martini-fiero-tonic","18:164:martini-bianco-tonic","18:165:bourbonish","18:166:cherry-daiquiri","18:167:little-asia","18:168:grog","18:169:american-pie","18:170:jagerrita","18:171:jager-fizz","18:172:jagermeister-shot","19:174:still-water","19:175:sparking-watter","19:176:juices","19:177:coca-cola","19:178:coca-cola-zero","19:179:fanta","19:180:sprite","19:181:tonic","19:182:red-bull","19:183:beer","19:184:red-bull","1:27:breakfast-set","1:28:pancakes-nutella-marshmallow","1:29:syrniki","1:30:bagel-with-salmon","1:31:tost-fig-arugula","1:32:toast-tomatoes-avocado","1:33:toast-tomatoes-avocadowith-cheese","1:34:smoke-duck-cream-cheese","1:35:poached-egg-fetta-mousse","1:36:poached-egg-hummus","1:37:bacon-egg","1:38:shakshouka","1:39:new-york-breakfast","1:40:granola","1:41:oatmeal-with-milk","1:42:fried-eggs","1:43:classic-omelette","25:186:alternative-milk","25:187:milk-120g","25:188:x-shot","25:189:syrop","25:190:whipped-cream","25:191:special-coffee","25:192:extra-2","25:193:extra-1","25:194:lactose-free-milk","25:195:extra-marshmallow","27:10:5th-avenue-steak","27:11:bruschetta-with-seafood","27:12:egg-benedict-salmon","27:13:croissant-with-meat","27:14:croissant-with-salmon","27:15:croissant","27:16:washington-state-chestnut-soup","27:17:forel-citrus-butter","27:18:monroe-brownie","27:19:tribeca-salad-with-seafood","27:20:flatiron-squid","27:21:oatmeal-with-belgian-chocolate","27:22:cheese-plate","27:23:pate-po-brodvejski","27:24:truffle-burger","27:25:lemon-butter-chicken","27:9:rockefeller-burger","33:6:new-york-roast-beef-demi-glace-golden-potatoes","33:7:roast-beef-cream-pizza-new-york-style","34:102:vitello-tonnato-wine-pairing","3:45:yankees-hummus","3:46:upper-manhattan","3:47:rockefeller-fries","3:48:toast-bleecker-street","3:49:chicken-nuggets","3:50:chefs-bruschetta-set","3:51:cheese-balls","3:52:cheese-plate","43:197:mushroom","43:198:cheese","43:199:bacon","43:200:sauces","43:201:fruits","43:202:black-toast","43:203:extra-brioche","43:204:extra-pita","43:205:extra-salmon","43:206:extra-ice-cream","43:207:extra-vegetable","4:54:andy-warhol-mushroom-soup","4:55:gambino-tomato-soup","4:56:little-italy-duck-soup","4:57:washington-state-chestnut-soup","5:59:salad-medison-garden","5:60:salad-organic-soho","5:61:salad-wall-street","5:62:salad-central-park","6:64:trump-steyk","6:65:staten-island-duck","6:66:burger-williams","6:67:bacon-cherry-williams-burger","6:68:creamy-mushroom-burger-williams","6:69:rockefeller-burger","6:70:charleston-burger","6:71:roosevelt-burger","6:72:3rd-avenue-sandwich","6:73:bowl","6:74:sandwich-west-bronx","6:75:brayton-falafel","6:76:sandwich-north-new-york","6:77:chinatown-chicken","6:78:park-avenue","6:79:midtown-chessy-meat","7:90:nagets-fri-1","7:91:pure-cutlet-2","7:92:makaron-mitbols-3","8:100:pizza-meat-lovers","8:94:pizza-margarita","8:95:pizza-chicken-fungi","8:96:pizza-chicken-bbq","8:97:pizza-salami-fungi","8:98:pizza-pepperoni","8:99:pizza-4-cheese","9:81:toffee-cheesecake","9:82:monroe-brownie","9:83:chia-pudding","9:84:lafayette-fondant","9:85:new-york-cheesecake","9:86:vintur-cake","9:87:eclair-brooklyn","9:88:bushvik-ice-cream","new:2:lemon-butter-chicken","new:3:vitello-tonnato-wine-pairing","new:4:truffle-burger"]'::jsonb)
) b(code,items) cross join lateral jsonb_array_elements_text(b.items) i(value);

create table rms_qr_extra.branch_ratings (
  branch_code text not null check (branch_code in ('BC2','BC4','BC5')),
  item_key text not null check (length(item_key) between 1 and 180),
  voter_id uuid not null,
  score smallint not null check(score between 1 and 5),
  primary key (branch_code,item_key,voter_id)
);
alter table rms_qr_extra.branch_ratings enable row level security;
alter table rms_qr_extra.branch_rating_catalogue enable row level security;
revoke all on table rms_qr_extra.branch_ratings,rms_qr_extra.branch_rating_catalogue from public,anon,authenticated;

create function rms_qr_extra.branch_rating_item(p_branch text,p_item text,p_doc jsonb)
returns boolean
language sql stable set search_path='' as $$
  select
    p_branch in ('BC2','BC4','BC5')
    and p_doc->'ratings_enabled'='true'::jsonb
    and p_doc->'items'->p_item->'hidden' is distinct from 'true'::jsonb
    and case when p_branch='BC2' then
      exists(select 1 from public.qr_get_public_menu('BC2') x where x.id::text=p_item)
    else
      coalesce(p_doc->'items'->p_item->>'kind'='new',false)
      or exists (select 1 from rms_qr_extra.branch_rating_catalogue x where x.branch_code=p_branch and x.item_key=p_item)
    end
$$;
revoke all on function rms_qr_extra.branch_rating_item(text,text,jsonb) from public,anon,authenticated;

create function public.rms_branch_qr_rating(p_branch text,p_item text,p_voter uuid,p_score integer default null)
returns table(votes bigint,average_score numeric,my_score smallint)
language plpgsql security definer set search_path='' as $$
declare
  doc jsonb;
begin
  if p_branch is null or p_branch not in ('BC2','BC4','BC5') or p_item is null or length(p_item) not between 1 and 180
    or p_voter is null or (p_score is not null and p_score not between 1 and 5) then
    raise exception 'QR_RATING_INVALID' using errcode='22023';
  end if;
  select l.document into doc from public.rms_qr_builder_live l where l.branch_code=p_branch for share;
  if rms_qr_extra.branch_rating_item(p_branch,p_item,doc) is not true then
    raise exception 'QR_RATING_UNAVAILABLE' using errcode='42501';
  end if;
  if p_score is not null then
    insert into rms_qr_extra.branch_ratings(branch_code,item_key,voter_id,score)
    values(p_branch,p_item,p_voter,p_score)
    on conflict(branch_code,item_key,voter_id) do nothing;
  end if;
  return query select count(*),round(avg(r.score),1),max(r.score) filter(where r.voter_id=p_voter)
    from rms_qr_extra.branch_ratings r where r.branch_code=p_branch and r.item_key=p_item;
end $$;
revoke all on function public.rms_branch_qr_rating(text,text,uuid,integer) from public,anon,authenticated;
grant execute on function public.rms_branch_qr_rating(text,text,uuid,integer) to anon,authenticated;

-- One small aggregate response per menu. No voter identifiers or guest activity history.
create function public.rms_qr_rating_summaries(p_scope text)
returns table(item_id text,votes bigint,average_score numeric)
stable language plpgsql security definer set search_path='' as $$
declare
  doc jsonb;
  mid uuid;
begin
  if p_scope in ('BC2','BC4','BC5') then
    select l.document into doc from public.rms_qr_builder_live l where l.branch_code=p_scope;
    if doc->'ratings_enabled' is distinct from 'true'::jsonb then return; end if;
    return query select h.item_key,h.votes,h.average_score from (
      select r.item_key,count(*) as votes,round(avg(r.score),1) as average_score
      from rms_qr_extra.branch_ratings r where r.branch_code=p_scope group by r.item_key
    ) h where rms_qr_extra.branch_rating_item(p_scope,h.item_key,doc) order by h.item_key limit 1000;
  elsif p_scope ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    mid:=p_scope::uuid;
    select d.live_document into doc from rms_qr_extra.docs d join rms_qr_extra.menus m on m.id=d.branch_id
      where m.id=mid and m.purge_at is null and d.live_revision is not null;
    if doc->'ratings_enabled' is distinct from 'true'::jsonb then return; end if;
    return query select r.item_id::text,count(*),round(avg(r.score),1)
      from rms_qr_extra.ratings r
      where r.menu_id=mid and doc->'items'->r.item_id::text->>'kind'='new'
        and doc->'items'->r.item_id::text->'hidden' is distinct from 'true'::jsonb
      group by r.item_id order by r.item_id limit 1000;
  end if;
end $$;
revoke all on function public.rms_qr_rating_summaries(text) from public,anon,authenticated;
grant execute on function public.rms_qr_rating_summaries(text) to anon,authenticated;

notify pgrst, 'reload schema';
commit;
