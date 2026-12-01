-- Only trusted backup tooling may record a completed, verified full backup.
create schema if not exists rms_notification_private;
revoke all on schema rms_notification_private from public, anon, authenticated;
create table rms_notification_private.backup_monitor (
  singleton boolean primary key default true check (singleton),
  monitoring_since timestamptz not null default statement_timestamp(),
  last_verified_backup_at timestamptz
);
insert into rms_notification_private.backup_monitor default values;
alter table rms_notification_private.backup_monitor enable row level security;
revoke all on table rms_notification_private.backup_monitor from public, anon, authenticated;
-- No client write function. A controlled backup integration can update this timestamp
-- using a server-only connection after it verifies and durably saves the artifact.

create function public.rms_admin_notification_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  t timestamptz := statement_timestamp();
  b rms_notification_private.backup_monitor%rowtype;
  attempts_count bigint;
  blocked_count bigint;
  last_failed_at timestamptz;
  last_access_change_at timestamptz;
  access_changes_count bigint;
begin
  if auth.uid() is null or not (
    coalesce(public.rms_internal_current_is_admin(),false)
    or coalesce(public.rms_security_is_protected_admin(),false)
  ) then raise exception 'Administrator only' using errcode = '42501'; end if;

  select * into strict b from rms_notification_private.backup_monitor where singleton;
  -- The existing internal login guard stores active counters, not historical events.
  -- Never expose login hashes, names, IPs, audit payloads, or setting values.
  select coalesce(sum(attempts),0),count(*) filter (where locked_until>t),max(updated_at)
    into attempts_count,blocked_count,last_failed_at
  from public.rms_internal_auth_attempts
  where updated_at >= t-interval '24 hours' and attempts > 0;

  select max(created_at),count(*) into last_access_change_at,access_changes_count
  from public.rms_app_settings_audit
  where created_at >= t-interval '7 days'
    and setting_key in ('internal_users_v2','internal_permissions_v2');

  return jsonb_build_object(
    'checked_at',t,'last_backup_at',b.last_verified_backup_at,'monitoring_since',b.monitoring_since,
    'internal_attempts',attempts_count,'internal_locks',blocked_count,'last_failed_at',last_failed_at,
    'access_changes',access_changes_count,'last_access_change_at',last_access_change_at
  );
end; $$;
revoke all on function public.rms_admin_notification_summary() from public, anon, authenticated;
grant execute on function public.rms_admin_notification_summary() to authenticated;
