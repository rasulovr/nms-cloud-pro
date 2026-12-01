import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {backupHealth} from '../src/rmsSystemNotifications.mjs'

const start='2026-12-01T00:00:00Z', t=Date.parse(start), day=86400000;
assert.equal(backupHealth(start,start,t+3*day).severity,'success');
assert.equal(backupHealth(start,start,t+3*day+1).severity,'warning');
assert.equal(backupHealth(start,start,t+7*day).severity,'warning');
assert.equal(backupHealth(start,start,t+7*day+1).severity,'critical');
assert.equal(backupHealth(null,start,t).severity,'info');
assert.equal(backupHealth(null,start,t+7*day+1).known,false);
assert.equal(backupHealth(new Date(t+7*day).toISOString(), start, t+8*day).severity,'success');

const db = new PGlite();
try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('app.uid', true),'')::uuid $$;
    create function public.rms_internal_current_is_admin() returns boolean language sql stable as $$
    select current_setting('app.role',true)='admin' $$;
    create function public.rms_security_is_protected_admin() returns boolean language sql stable as $$
    select current_setting('app.role',true)='protected' $$;
    create table public.rms_internal_auth_attempts(login_hash text,attempts integer,locked_until timestamptz,updated_at timestamptz);
    create table public.rms_app_settings_audit(setting_key text,created_at timestamptz);
  `);
  await db.exec(await readFile(new URL('../supabase/migrations/20261201183000_rms_admin_notifications.sql', import.meta.url), 'utf8'));
  await db.exec(`
    insert into public.rms_internal_auth_attempts values
      ('secret-id',5,now()+interval '5 minutes',now()),('old',4,null,now()-interval '2 days');
    insert into public.rms_app_settings_audit values ('internal_users_v2',now()),('not_a_reportable_key',now());
    set role anon;
  `);
  await assert.rejects(db.query('select public.rms_admin_notification_summary()'),e=>e.code==='42501');
  await db.exec("reset role; set role authenticated; set app.uid='821fb458-0303-4c00-a58f-07a3d1b61b21'; set app.role='staff'");
  await assert.rejects(db.query('select public.rms_admin_notification_summary()'),e=>e.code==='42501');
  await db.exec("set app.role='admin'");
  const summary = async()=> (await db.query('select public.rms_admin_notification_summary() as status')).rows[0].status;
  const first=await summary();
  assert.equal(first.last_backup_at,null);
  assert.equal(first.internal_attempts,5);
  assert.equal(first.internal_locks,1);
  assert.equal(first.access_changes,1);
  assert.ok(!JSON.stringify(first).includes('secret-id'));
  await assert.rejects(db.query('update rms_notification_private.backup_monitor set last_verified_backup_at=now()'),e=>e.code==='42501');
  await db.exec('reset role; update rms_notification_private.backup_monitor set last_verified_backup_at=now(); set role authenticated; set app.role=\'protected\'');
  assert.ok((await summary()).last_backup_at);
} finally {await db.close()}
console.log('RMS admin notifications: 3/7-day thresholds, verified recovery, role isolation, safe aggregates passed');
