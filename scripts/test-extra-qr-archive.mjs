import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'
import {starterDocument} from './generate-qr-starter.mjs'
const db=new PGlite()
const migration=name=>readFileSync(new URL('../supabase/migrations/'+name,import.meta.url),'utf8')
const query=async(sql,args=[]) => (await db.query(sql,args)).rows
const call=async(sql,args=[])=> Object.values((await query(sql,args))[0])[0]
try {
  await db.exec(`create role anon; create role authenticated;
    create function public.rms_security_is_protected_admin() returns boolean language sql stable
    as $$select current_setting('test.admin',true)='yes'$$;
    create table public.rms_qr_tables (
      branch_id text,table_number text,qr_code_url text,is_active boolean,primary key(branch_id,table_number)
    );
    insert into public.rms_qr_tables values
      ('BC5','__QR_BRANCH_MENU_V1__','{"ids":[1,2],"overrides":{"1":{"name":"Existing"}},"special_offer":{"enabled":true},"background_theme":"paper"}',false),
      ('BC4','__QR_BRANCH_MENU_V1__','{"ids":[8,9]}',false),
      ('BC1','__QR_BRANCH_MENU_V1__','{"ids":[10]}',false),
      ('BC5','5','https://example.com/qr',true);
    create schema cron;
    create table cron.fixture (name text, timing text, command text);
    create function cron.schedule(text,text,text) returns bigint language sql
    as $$insert into cron.fixture values($1,$2,$3) returning 1::bigint$$;`)
  await db.exec(migration('20261201125500_rms_independent_qr_menus.sql'))
  const sql=migration('20261201142200_rms_extra_qr_archive.sql')
  assert.match(sql,/create extension if not exists pg_cron;/)
  await db.exec(sql.replace('create extension if not exists pg_cron;', ''))
  await db.exec(migration('20261201143900_rms_qr_bc5_starter.sql'))
  await db.exec(migration('20261201145100_rms_qr_generic_starter.sql'))
  await db.exec(migration('20261201150800_rms_extra_qr_public_facts.sql'))
  const snapshot=()=>query('select * from public.rms_qr_tables order by branch_id,table_number')
  const baseline=await snapshot()
  await db.exec("set role authenticated; set test.admin='yes'")
  const seeded=await call("select public.rms_extra_qr_create_from_starter('Starter copy')")
  const docResult=await query('select * from public.rms_extra_qr_read($1)',[seeded])
  const docStats=docResult[0].document
  assert.deepEqual(docStats,starterDocument())
  assert.equal(docResult[0].revision,1)
  assert.equal(docResult[0].live_revision,null)
  assert.equal(Object.keys(docStats.categories).length,4)
  assert.equal(Object.keys(docStats.items).length,8)
  assert(Object.values(docStats.order).every(x=>x.length===2))
  for(const item of Object.values(docStats.items)){
    assert.match(item.image,/^\/menu\/starter-[a-z]+\.jpg$/);
    assert.equal(readFileSync(new URL('../public'+item.image,import.meta.url)).readUInt16BE(0),0xffd8);
  }
  assert.deepEqual(await query('select * from public.rms_extra_qr_published($1)',[seeded]),[])
  const [visible,hidden]=Object.keys(docStats.items)
  docStats.items[hidden].hidden=true
  docStats.product_facts={
    [visible]:{calories:250,approximate:true,preparationMinutes:[5,8],allergens:{ru:'Молоко',en:'Milk',private:'not public'},detail:'not public'},
    [hidden]:{calories:100},
  }
  await call('select public.rms_extra_qr_save($1,1,$2,true)',[seeded,docStats])
  const [{document:publicDoc}]=await query('select * from public.rms_extra_qr_published($1)',[seeded])
  assert.deepEqual(publicDoc.product_facts,{[visible]:{calories:250,approximate:true,preparationMinutes:[5,8],allergens:{ru:'Молоко',en:'Milk'}}})
  assert.ok(!publicDoc.items[hidden])

  const branchRename=(id,name)=>call('select public.rms_qr_branch_menu_name($1,$2)',[id,name])
  await assert.rejects(branchRename('BC1','Not allowed'),/QR_MENU_NOT_FOUND/)
  await assert.rejects(branchRename('BC5',' '),/QR_MENU_NAME_INVALID/)
  assert.equal(await branchRename('BC5',' New name '),'New name')
  await db.exec('reset role')
  const after=await snapshot()
  assert.deepEqual(after.filter(x=>x.branch_id!=='BC5'),baseline.filter(x=>x.branch_id!=='BC5'))
  assert.deepEqual(after.find(x=>x.branch_id==='BC5'&&x.table_number==='5'),baseline.find(x=>x.branch_id==='BC5'&&x.table_number==='5'))
  const readConfig=rows=>JSON.parse(rows.find(x=>x.branch_id==='BC5'&&x.table_number==='__QR_BRANCH_MENU_V1__').qr_code_url)
  assert.deepEqual(readConfig(after),{...readConfig(baseline),branch_name:'New name'})
  await db.exec("set role authenticated; set test.admin='no'")
  await assert.rejects(branchRename('BC5','Nope'),/QR_MENU_FORBIDDEN/)
  await assert.rejects(call("select public.rms_extra_qr_create_from_starter('Nope')"),/QR_MENU_FORBIDDEN/)
  await db.exec("set test.admin='yes'")
  const create=name=>call('select public.rms_extra_qr_name(null,$1)',[name])
  const id=await create('Тестовое меню'), other=await create('Не трогать')
  const read=x=>query('select * from public.rms_extra_qr_read($1)',[x])
  const guest=x=>query('select * from public.rms_extra_qr_published($1)',[x])
  const list=()=>query('select * from public.rms_extra_qr_list_v2()')
  const archive=(branch,status)=>call('select public.rms_extra_qr_set_archived($1,$2)',[branch,status])
  assert.deepEqual(await read(id),[])
  assert.deepEqual(await guest(id),[])
  assert.equal(await call('select public.rms_extra_qr_name($1,$2)',[id,'Переименовано']),id)
  const doc={items:{},categories:{},order:{},offer:null}
  const save=(branch,rev,publish)=>call('select public.rms_extra_qr_save($1,$2,$3,$4)',[branch,rev,doc,publish])
  assert.equal(await save(id,0,true),1)
  assert.equal((await guest(id))[0].branch_name,'Переименовано')
  await db.exec("set test.admin='no'")
  await assert.rejects(archive(id,true),/QR_MENU_FORBIDDEN/)
  assert.deepEqual(await list(),[])
  await db.exec("set test.admin='yes'")
  const removeArchived=x=>call('select public.rms_extra_qr_delete_archived($1)',[x])
  await assert.rejects(removeArchived(other),/QR_MENU_NOT_ARCHIVED/)
  const deletable=await create('Проверка удаления из архива')
  await save(deletable,0,true)
  await archive(deletable,true)
  await db.exec("set test.admin='no'")
  await assert.rejects(removeArchived(deletable),/QR_MENU_FORBIDDEN/)
  await db.exec("set test.admin='yes'")
  assert.equal(await removeArchived(deletable),deletable)
  assert.deepEqual(await guest(deletable),[])
  assert.ok(!(await list()).some(x=>x.id===deletable))
  const deadline=await archive(id,true)
  assert(Math.abs(+new Date(deadline)-Date.now()-30*86400000)<10000)
  assert.equal(+new Date(await archive(id,true)),+new Date(deadline))
  assert.equal((await list()).find(r=>r.id===id).live,false)
  assert.deepEqual(await query('select id from public.rms_extra_qr_list() where id=$1',[id]),[])
  assert.deepEqual(await guest(id),[])
  await assert.rejects(read(id),/QR_MENU_NOT_FOUND/)
  await assert.rejects(save(id,1,false),/QR_BUILDER_FORBIDDEN/)
  await assert.rejects(call('select public.rms_extra_qr_name($1,$2)',[id,'не менять']),/QR_MENU_NOT_FOUND/)
  await assert.rejects(archive('11111111-1111-1111-1111-111111111111',true),/QR_MENU_NOT_FOUND/)
  assert.equal(await archive(id,false),null)
  assert.equal((await read(id))[0].revision,1)
  assert.equal((await guest(id))[0].branch_name,'Переименовано')
  await archive(id,true)
  const stillArchived=await create('Другой архив')
  await archive(stillArchived,true)
  await db.exec('reset role')
  const [{timing,command}]=await query("select timing,command from cron.fixture where name='rms-extra-qr-purge-v1'")
  assert.equal(timing,'* * * * *')
  await query("update rms_qr_extra.menus set purge_at=now()-interval '1 second' where id=$1",[id])
  assert.ok(!(await list()).some(r=>r.id===id))
  await assert.rejects(archive(id,false),/QR_MENU_NOT_FOUND/)
  await db.exec(command)
  assert.deepEqual((await query('select id from rms_qr_extra.menus')).map(x=>x.id).sort(),[other,stillArchived,seeded].sort())
  assert.equal(await call('select count(*)::int from rms_qr_extra.docs'),1)
  console.log('QR SQL: generic template isolation, branch title preservation, no auto-publication, manual delete, archive/restore and automatic purge passed')
} finally {await db.close()}
