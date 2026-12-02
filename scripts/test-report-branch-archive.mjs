import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'
import {archiveReportBranchLabel,reportArchivePeriod,readArchiveBranchEvidence,reportOperationBranches} from '../src/report-branch-archive.mjs'

const fixture=[{id:'live',name:'Live',is_active:true},{id:'old',name:'Old',is_active:false},{id:'empty',name:'Empty',is_active:false},{id:'cost',name:'Cost',is_active:false}]
const sources={daily_revenue_entries:[{branch_id:'old',revenue_date:'2026-11-17',deleted_at:null},{branch_id:'empty',revenue_date:'2026-11-17',deleted_at:'2026-11-18'}],daily_revenue:[{branch_id:'old',revenue_date:'2026-10-28',deleted_at:null}],daily_expenses:[{branch_id:'cost',expense_date:'2026-11-21',deleted_at:null}]}
const db={from(name){let found=sources[name]??[];return {select(){return this},eq(k,v){found=found.filter(r=>r[k]===v);return this},is(k,v){return this.eq(k,v)},gte(k,v){found=found.filter(r=>r[k]>=v);return this},lte(k,v){found=found.filter(r=>r[k]<=v);return this},limit(n){return Promise.resolve({data:found.slice(0,n)})}}}}
const list=(time,tab)=>readArchiveBranchEvidence(db,fixture,tab,time)
assert.deepEqual(reportOperationBranches(fixture,await list(reportArchivePeriod('2026-11'),'overview')).map(x=>x.id),['live','old','cost'])
assert.deepEqual(await list(reportArchivePeriod('2026-12'),'overview'),[])
assert.deepEqual(await list(reportArchivePeriod('2026-10'),'revenue'),['old'])
assert.deepEqual(await list(reportArchivePeriod('year:2026'),'revenue'),['old'])
assert.deepEqual(await list(reportArchivePeriod('2026-11','2026-11-18','2026-11-22'),'overview'),['cost'])
assert.deepEqual(await list(reportArchivePeriod('all'),'import'),[])
assert.equal(archiveReportBranchLabel(fixture[1]),'Old · Архив')

const testDb=new PGlite()
const id='de9ba2ed-dee3-4375-b2b2-a7d36c0d77fe'
try{
  await testDb.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql as $$select nullif(current_setting('example.actor',true),'')::uuid$$;
    create function public.rms_internal_current_is_admin() returns boolean language sql as $$select current_setting('example.role',true)='admin'$$;
    create function public.rms_security_is_protected_admin() returns boolean language sql as $$select false$$;
    create table public.branches(id uuid primary key,is_active boolean);
    create table public.daily_history(branch_id uuid references public.branches(id), amount integer);
    insert into public.branches values('${id}',true);
    insert into public.daily_history values('${id}',5);
  `)
  await testDb.exec(readFileSync(new URL('../supabase/migrations/20261202070000_admin_branch_archive.sql',import.meta.url),'utf8'))
  const queryActive=(now,was)=>testDb.query('select public.rms_admin_set_branch_active($1,$2,$3) as state',[id,now,was])
  await testDb.exec("set role anon")
  await assert.rejects(queryActive(false,true),/permission denied/i)
  await testDb.exec("set role authenticated; set example.actor = '25ce66b6-212f-4483-9014-10debdb82aca'; set example.role = 'staff';")
  await assert.rejects(queryActive(false,true),/Administrator only/)
  await testDb.exec("set example.role = 'admin'")
  assert.equal((await queryActive(false,true)).rows[0].state,false)
  await assert.rejects(queryActive(true,true),/state changed/i)
  assert.equal((await queryActive(true,false)).rows[0].state,true)
  await testDb.exec("reset role")
  assert.deepEqual((await testDb.query("select * from public.daily_history")).rows,[{branch_id:id,amount:5}])
}finally{await testDb.close()}
console.log('PASS archive selections, authorized lifecycle, stale writes, and retained history')
