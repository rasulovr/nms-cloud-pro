import { PGlite } from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {qrBuilderOverlay} from '../src/qrMenuBuilder.mjs'
const db=new PGlite()
try{
 await db.exec(`create role anon; create role authenticated;
 create function public.rms_security_is_protected_admin() returns boolean language sql stable as $$ select current_setting('fixture.admin',true)='yes' $$;
 create table public.rms_qr_builder_live(branch_code text,document jsonb);
 insert into public.rms_qr_builder_live values ('BC1','{"original":true}');`)
 await db.exec(readFileSync(new URL('../supabase/migrations/20261201125500_rms_independent_qr_menus.sql',import.meta.url),'utf8'))
 const q=(fn,...args)=>db.query(`select * from public.rms_extra_qr_${fn}(${args.map((_,i)=>'$'+(i+1)).join(',')})`,args).then(r=>r.rows)
 await db.exec(`set fixture.admin='yes';set role authenticated`)
 const [{rms_extra_qr_name:id}]=await q('name',null,'  Test menu  ')
 assert.equal((await q('list'))[0].name,'Test menu')
 assert.deepEqual(await q('published',id),[])
 const cat='cat:4bdd6c44-abc2-4b3a-b7a4-e016607ff248'
 const item='4bdd6c44-abc2-4b3a-b7a4-e016607ff249', hidden='4bdd6c44-abc2-4b3a-b7a4-e016607ff250'
 const row={kind:'new',category:cat,price_cents:650,copy:{names:{ru:'Тестовый кофе'}}}
 const doc={items:{[item]:row,[hidden]:{...row,hidden:true}},categories:{[cat]:{names:{ru:'Кофе'}}},offer:null}
 assert.equal((await q('save',id,0,JSON.stringify(doc),false))[0].rms_extra_qr_save,1)
 assert.deepEqual(await q('published',id),[])
 await assert.rejects(q('save',id,0,JSON.stringify(doc),true),/STALE/)
 await q('save',id,1,JSON.stringify(doc),true)
 assert.equal((await q('name',id,'New name'))[0].rms_extra_qr_name,id)
 await db.exec("reset role; set fixture.admin='no'; set role authenticated")
 await assert.rejects(q('name',null,'Denied test'),/FORBIDDEN/)
 assert.deepEqual(await q('list'),[])
 assert.deepEqual(await q('read',id),[])
 await db.exec("reset role; set role anon")
 const [pub]=await q('published',id)
 assert.equal(pub.branch_name,'New name')
 assert.deepEqual(Object.keys(pub.document.items),[item])
 assert.equal(qrBuilderOverlay([],pub.document,id,{allowNew:true})[0].price,6.5)
 await assert.rejects(q('read',id),/permission denied/)
 await db.exec('reset role')
 assert.deepEqual((await db.query('select * from public.rms_qr_builder_live')).rows,[{branch_code:'BC1',document:{original:true}}])
 console.log('PASS: isolated QR creation/rename, revision conflicts, private drafts, published projection, unchanged BC1.')
}finally{await db.close()}
