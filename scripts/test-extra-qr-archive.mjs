import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'
const db=new PGlite()
const migration=name=>readFileSync(new URL('../supabase/migrations/'+name,import.meta.url),'utf8')
const query=async(sql,args=[]) => (await db.query(sql,args)).rows
const call=async(sql,args=[])=> Object.values((await query(sql,args))[0])[0]
try {
  await db.exec(`create role anon; create role authenticated;
    create function public.rms_security_is_protected_admin() returns boolean language sql stable
    as $$select current_setting('test.admin',true)='yes'$$;
    create schema cron;
    create table cron.fixture (name text, timing text, command text);
    create function cron.schedule(text,text,text) returns bigint language sql
    as $$insert into cron.fixture values($1,$2,$3) returning 1::bigint$$;`)
  await db.exec(migration('20261201125500_rms_independent_qr_menus.sql'))
  const sql=migration('20261201142200_rms_extra_qr_archive.sql')
  assert.match(sql,/create extension if not exists pg_cron;/)
  await db.exec(sql.replace('create extension if not exists pg_cron;', ''))
  await db.exec("set role authenticated; set test.admin='yes'")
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
  assert.deepEqual((await query('select id from rms_qr_extra.menus')).map(x=>x.id).sort(),[other,stillArchived].sort())
  assert.equal(await call('select count(*)::int from rms_qr_extra.docs'),0)
  console.log('QR SQL: create, empty-read, rename, publish, permission, archive, restore and expired-only purge passed')
} finally {await db.close()}
