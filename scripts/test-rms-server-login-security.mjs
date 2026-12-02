import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

const main = readFileSync('src/main.parts/part-00.jsxpart','utf8')
const guard = main.slice(main.indexOf('async function rmsReadSharedLoginGuard()'), main.indexOf('async function persistInternalUsersShared'))
const ctx = vm.createContext({
  RMS_LOGIN_GUARD_SETTING:'guard', RMS_LOGIN_MAX_FAILED_ATTEMPTS:5, RMS_LOGIN_LOCK_MS:300000,
  readRmsAppSetting:async()=>({}),writeRmsAppSetting:async()=>({error:{message:'test: storage denied'}}),
  rmsLoginGuardLoginKey:x=>x.toLowerCase(), rmsReadLoginGuard:()=>ctx.local,
  rmsWriteLoginGuard:x=>{ctx.local=x}, parseNum:x=>Number(x)||0, local:{},
})
vm.runInContext(guard,ctx)
for(let n=1;n<=5;n++){
 const f=await ctx.rmsRegisterSharedFailedLogin('test')
 assert.equal(f.attempts,n)
 assert.equal(f.locked,n===5)
}
assert.equal((await ctx.rmsGetSharedLoginGuardState('test')).locked,true)
await ctx.rmsClearSharedLoginGuard('test')
assert.equal((await ctx.rmsGetSharedLoginGuardState('test')).attempts,0)

const db = new PGlite()
await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth;
  create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
  create function public.rms_internal_current_is_admin() returns boolean language sql as $$ select current_setting('test.admin',true)='yes' $$;
  create function public.rms_security_is_protected_admin() returns boolean language sql as $$ select false $$;
  create table public.rms_internal_auth_attempts(login_hash text primary key,attempts int,window_started_at timestamptz,locked_until timestamptz,updated_at timestamptz);
  create table public.rms_internal_auth_accounts (auth_user_id uuid,login text);
  create table public.user_profiles (id uuid,full_name text);
  create table public.audit_logs(created_at timestamptz,user_id uuid,action text,table_name text);
  insert into public.audit_logs values(now(),null,'update','daily_expenses'),(now(),null,'update','credentials');
  create table public.rms_app_settings_audit(created_at timestamptz,setting_key text);
`)
await db.exec(readFileSync('supabase/migrations/20261201183000_rms_admin_notifications.sql','utf8'))
await db.exec(readFileSync('supabase/migrations/20261202160500_rms_server_login_notifications.sql','utf8'))
const key = 'a'.repeat(64)
await db.exec('set role anon')
await assert.rejects(db.query('select public.rms_record_server_login_failure($1)',[key]),/permission denied/)
await db.exec('reset role; set role service_role')
for(let n=1;n<=5;n++){
 const {rows}= await db.query('select public.rms_record_server_login_failure($1) state',[key])
 assert.equal(rows[0].state.attempts_remaining,5-n)
 assert.equal(rows[0].state.blocked,n===5)
}
await db.exec("reset role; set role authenticated; set test.uid='17a56a66-21af-4055-a040-5eb85e856711'; set test.admin='no'")
await assert.rejects(db.query('select public.rms_admin_notification_summary()'), /Administrator only/)
await db.exec("set test.admin='yes'")
const state=async()=> (await db.query('select public.rms_admin_notification_summary() status')).rows[0].status
assert.deepEqual((await state()).business_changes.map(x=>x.area),['daily_expenses'])
assert.equal((await state()).internal_attempts,5)
assert.equal((await state()).internal_locks,1)
await db.exec('reset role; set role service_role')
await db.query('select public.rms_record_server_login_success($1,$2)',[key,'17a56a66-21af-4055-a040-5eb85e856711'])
await db.exec('reset role; set role authenticated')
assert.equal((await state()).security_events[0].kind,'login_success')
assert.equal((await state()).security_events.filter(x=>x.kind==='login_failure').length,4)
assert.equal((await state()).security_events.filter(x=>x.kind==='login_lock').length,1)
assert.equal((await state()).internal_attempts,5)
assert.equal((await state()).internal_locks,0)
assert.equal((await state()).security_failures_15m,5)
await db.close()
console.log('Login security: increasing counters, lock reset, journal retained after success, admin-only summary and service-only recording')
