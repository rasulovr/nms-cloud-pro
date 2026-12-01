import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {qrInfoUrl,qrWifiEscape} from '../src/qrExtraInfo.mjs';
import {cleanQrBuilder} from '../src/qrMenuBuilder.mjs';

const db=new PGlite();
const migration=name=>readFileSync(new URL('../supabase/migrations/'+name,import.meta.url),'utf8');
const query=async(sql,args=[]) => (await db.query(sql,args)).rows;
const one=async(sql,args=[]) => (await query(sql,args))[0];
const call=async(sql,args=[]) => Object.values(await one(sql,args))[0];
const builder=readFileSync(new URL('../src/QRMenu.jsx',import.meta.url),'utf8');
assert.match(builder,/const blockOfferPageScroll = !preview && dayOfferPhase !== "hidden" && Boolean\(shownDayOffer\)/);
assert.match(builder,/if \(!blockOfferPageScroll\) return undefined;[\s\S]*document.body.style.overflow = "hidden"/);
assert.match(builder,/\{isIndependent&&builderLive\?\.ratings_enabled===true&&<QRExtraDishRating/);
assert.equal(qrInfoUrl('instagram','@cafe'),'https://www.instagram.com/cafe');
assert.equal(qrInfoUrl('tiktok','@demo'),'https://www.tiktok.com/@demo');
assert.equal(qrInfoUrl('facebook','https://facebook.com.evil.invalid/cafe'),'');
assert.equal(qrInfoUrl('website','javascript:alert(1)'),'');
assert.equal(qrInfoUrl('website','https://user:password@example.com'),'');
assert.equal(qrWifiEscape('a;b:c,d"e\\f'),'a\\;b\\:c\\,d\\"e\\\\f');
assert.equal(cleanQrBuilder({ratings_enabled:'false'}).ratings_enabled,undefined);
assert.equal(cleanQrBuilder({venue_info:{working_hours:' 09:00–21:00 '},ratings_enabled:true}).venue_info.working_hours,'09:00–21:00');
try {
  await db.exec(`create role anon; create role authenticated;
    create function public.rms_security_is_protected_admin() returns boolean language sql stable
    as $$select current_setting('test.admin',true)='yes'$$;
    create table public.rms_qr_tables (
      branch_id text,table_number text,qr_code_url text,is_active boolean,primary key(branch_id,table_number)
    );
    create schema cron;
    create table cron.fixture (name text, timing text, command text);
    create function cron.schedule(text,text,text) returns bigint language sql
    as $$insert into cron.fixture values($1,$2,$3) returning 1::bigint$$;`);
  for(const name of ['20261201125500_rms_independent_qr_menus','20261201142200_rms_extra_qr_archive','20261201143900_rms_qr_bc5_starter',
    '20261201145100_rms_qr_generic_starter','20261201150800_rms_extra_qr_public_facts','20261201191800_rms_extra_qr_info_ratings']){
    await db.exec(migration(name+'.sql').replace('create extension if not exists pg_cron;',''));
  }
  const admin=()=>db.exec("reset role; set role authenticated; set test.admin='yes'");
  const anon=()=>db.exec("reset role; set role anon; set test.admin='no'");
  await admin();
  const menu=await call("select public.rms_extra_qr_create_from_starter('Cafe')");
  const other=await call("select public.rms_extra_qr_create_from_starter('Other')");
  const read=()=>one('select * from public.rms_extra_qr_read($1)',[menu]);
  const pub=(id=menu)=>one('select * from public.rms_extra_qr_published($1)',[id]);
  const save=(rev,doc,publish=false,id=menu)=>call('select public.rms_extra_qr_save($1,$2,$3,$4)',[id,rev,doc,publish]);
  const initial=(await read()).document;
  assert.equal(initial.ratings_enabled,undefined);
  assert.equal((await pub()),undefined);
  await assert.rejects(save(1,{...initial,ratings_enabled:'true'}),/INVALID_RATINGS/);
  await assert.rejects(save(1,{...initial,venue_info:{private:'do not publish'}}),/INVALID_INFO/);
  await assert.rejects(save(1,{...initial,venue_info:{wifi_name:true}}),/INVALID_INFO/);
  await assert.rejects(save(1,{...initial,venue_info:{phone:'1'.repeat(41)}}),/INVALID_INFO/);
  const [item,hidden]=Object.keys(initial.items);
  const doc={...initial,venue_info:{wifi_name:'Cafe Guests',wifi_password:'synthetic guest password',website:'https://example.com',working_hours:'09:00–23:00'},ratings_enabled:true};
  doc.items[hidden].hidden=true;
  doc.product_facts={[item]:{calories:230,allergens:{en:'Milk',private:'not public'}}};
  assert.equal(await save(1,doc),2);
  assert.equal(await pub(),undefined);
  assert.equal(await save(2,doc,true),3);
  assert.equal(await save(1,initial,true,other),2);
  await anon();
  assert.equal((await pub(other)).document.ratings_enabled,false);
  assert.deepEqual((await pub()).document.venue_info,doc.venue_info);
  assert.deepEqual((await pub()).document.product_facts,{[item]:{calories:230,allergens:{en:'Milk'}}});
  await assert.rejects(query('select * from rms_qr_extra.ratings'),/permission denied/);
  await assert.rejects(save(3,doc,true),/permission denied/);
  const voter1='e2bd9a24-fc5a-4b14-950d-1ca65226743a',voter2='a34694a5-31f3-447a-b36c-91d12a0c89df';
  const vote=(score=null,who=voter1,forItem=item,id=menu)=>one('select * from public.rms_extra_qr_rating($1,$2,$3,$4)',[id,forItem,who,score]);
  assert.equal((await vote()).votes,0);
  await assert.rejects(vote(9),/QR_RATING_INVALID/);
  await assert.rejects(vote(4,voter1,hidden),/QR_RATING_UNAVAILABLE/);
  await assert.rejects(vote(4,voter1,item,other),/QR_RATING_UNAVAILABLE/);
  assert.deepEqual(await vote(4),{votes:1,average_score:'4.0',my_score:4});
  assert.deepEqual(await vote(2,voter2),{votes:2,average_score:'3.0',my_score:2});
  assert.deepEqual(await vote(4),{votes:2,average_score:'3.0',my_score:4});
  assert.deepEqual(await vote(5),{votes:2,average_score:'3.5',my_score:5});
  await admin();
  assert.equal(await save(3,{...doc,ratings_enabled:false}),4);
  await anon(); assert.equal((await pub()).document.ratings_enabled,true);
  await admin(); assert.equal(await save(4,{...doc,ratings_enabled:false},true),5);
  await anon(); await assert.rejects(vote(3),/QR_RATING_UNAVAILABLE/);
  await admin(); assert.equal(await save(5,doc,true),6);
  await anon(); assert.deepEqual(await vote(),{votes:2,average_score:'3.5',my_score:5});
  await admin(); await call('select public.rms_extra_qr_set_archived($1,true)',[menu]);
  await anon(); assert.equal(await pub(),undefined); await assert.rejects(vote(),/QR_RATING_UNAVAILABLE/);
  console.log('PASS draft/publish isolation, explicit public Info fields, scoped ratings and role permissions, disabled/hidden/archived rejection, same-browser updates and preservation');
} finally {await db.close();}
