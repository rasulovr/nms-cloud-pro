-- Service-only failure registration. A successful login resets the transient
-- lock counter but does not remove the 24-hour security history.
create table if not exists rms_notification_private.login_failure_minutes (
  minute timestamptz primary key,
  failed bigint not null check (failed > 0),
  last_failed_at timestamptz not null
);
alter table rms_notification_private.login_failure_minutes enable row level security;
revoke all on rms_notification_private.login_failure_minutes from public, anon, authenticated;

create table rms_notification_private.login_events (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default clock_timestamp(),
  kind text not null check(kind in ('login_success','login_failure','login_lock','login_reset')),
  actor uuid
);
create index on rms_notification_private.login_events(occurred_at desc);
alter table rms_notification_private.login_events enable row level security;
revoke all on rms_notification_private.login_events from public,anon,authenticated;

create function public.rms_admin_reset_login_lock(p_key text)
returns boolean language plpgsql security definer set search_path='' as $$
declare changed boolean;
begin
  if auth.uid() is null or not (
    coalesce(public.rms_internal_current_is_admin(),false)
    or coalesce(public.rms_security_is_protected_admin(),false)
  ) then raise exception 'Administrator only' using errcode='42501'; end if;
  if p_key is null or p_key !~ '^[0-9a-f]{64}$' then raise exception 'Invalid key'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_key,0));
  delete from public.rms_internal_auth_attempts where login_hash=p_key;
  changed := found;
  if changed then
    insert into rms_notification_private.login_events(kind,actor) values('login_reset',auth.uid());
  end if;
  return changed;
end $$;
revoke all on function public.rms_admin_reset_login_lock(text) from public,anon,authenticated;
grant execute on function public.rms_admin_reset_login_lock(text) to authenticated;

create function public.rms_record_server_login_success(p_key text,p_actor uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  if p_key is null or p_key !~ '^[0-9a-f]{64}$' or p_actor is null then raise exception 'Invalid event'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_key,0));
  delete from public.rms_internal_auth_attempts where login_hash=p_key;
  insert into rms_notification_private.login_events(kind,actor) values('login_success',p_actor);
  delete from rms_notification_private.login_events where occurred_at<statement_timestamp()-interval '30 days';
end $$;
revoke all on function public.rms_record_server_login_success(text,uuid) from public,anon,authenticated;
grant execute on function public.rms_record_server_login_success(text,uuid) to service_role;

create function public.rms_record_server_login_failure(p_key text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t timestamptz := clock_timestamp(); r public.rms_internal_auth_attempts%rowtype;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{64}$' then raise exception 'Invalid key'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_key,0));
  insert into public.rms_internal_auth_attempts as a(login_hash,attempts,window_started_at,locked_until,updated_at)
  values (p_key,1,t,null,t)
  on conflict (login_hash) do update set
    attempts=case when a.locked_until>t then a.attempts
                  when a.locked_until<=t or a.window_started_at<=t-interval '15 minutes' then 1
                  else a.attempts+1 end,
    window_started_at=case when a.locked_until>t then a.window_started_at
                           when a.locked_until<=t or a.window_started_at<=t-interval '15 minutes' then t
                           else a.window_started_at end,
    locked_until=case when a.locked_until>t then a.locked_until
                      when a.locked_until<=t or a.window_started_at<=t-interval '15 minutes' then null
                      when a.attempts+1>=5 then t+interval '5 minutes' else null end,
    updated_at=t
  returning * into r;
  insert into rms_notification_private.login_events(kind,occurred_at)
    values(case when r.locked_until=t+interval '5 minutes' then 'login_lock' else 'login_failure' end,t);
  delete from rms_notification_private.login_events where occurred_at<t-interval '30 days';
  insert into rms_notification_private.login_failure_minutes as m(minute,failed,last_failed_at)
    values(date_trunc('minute',t),1,t)
    on conflict(minute) do update set failed=m.failed+1,last_failed_at=greatest(m.last_failed_at,excluded.last_failed_at);
  delete from rms_notification_private.login_failure_minutes where minute<t-interval '7 days';
  return jsonb_build_object('attempts_remaining',greatest(0,5-r.attempts),'blocked',coalesce(r.locked_until>t,false),
    'retry_after_seconds',coalesce(greatest(0,ceil(extract(epoch from r.locked_until-t)))::int,0));
end $$;
revoke all on function public.rms_record_server_login_failure(text) from public, anon, authenticated;
grant execute on function public.rms_record_server_login_failure(text) to service_role;

create or replace function public.rms_admin_notification_summary()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  t timestamptz := statement_timestamp();
  b rms_notification_private.backup_monitor%rowtype;
  failed_count bigint;
  recent_count bigint;
  blocked_count bigint;
  last_failed_at timestamptz;
  last_access_change_at timestamptz;
  access_changes_count bigint;
  security_events jsonb;
  business_changes jsonb;
begin
  if auth.uid() is null or not (
    coalesce(public.rms_internal_current_is_admin(),false)
    or coalesce(public.rms_security_is_protected_admin(),false)
  ) then raise exception 'Administrator only' using errcode='42501'; end if;
  select * into strict b from rms_notification_private.backup_monitor where singleton;
  select coalesce(sum(failed),0),coalesce(sum(failed) filter(where minute>=date_trunc('minute',t)-interval '14 minutes'),0),max(m.last_failed_at)
    into failed_count,recent_count,last_failed_at
    from rms_notification_private.login_failure_minutes m
    where m.minute>=date_trunc('minute',t)-interval '1439 minutes';
  select count(*) into blocked_count from public.rms_internal_auth_attempts where locked_until>t;
  select max(created_at),count(*) into last_access_change_at,access_changes_count
    from public.rms_app_settings_audit where created_at>=t-interval '7 days'
      and setting_key in('internal_users_v2','internal_permissions_v2');
  select coalesce(jsonb_agg(to_jsonb(e) order by e.at desc),'[]'::jsonb) into security_events
  from (
    select * from (
      select v.occurred_at at,v.kind,left(coalesce(a.login,p.full_name),80) actor
      from rms_notification_private.login_events v
      left join public.rms_internal_auth_accounts a on a.auth_user_id=v.actor
      left join public.user_profiles p on p.id=v.actor
      where v.occurred_at>=t-interval '30 days'
      union all
      select created_at,'access_change',null::text
      from public.rms_app_settings_audit
      where created_at>=t-interval '30 days'
        and setting_key in('internal_users_v2','internal_permissions_v2')
    ) x order by at desc limit 25
  ) e;
  -- Project audit already registers these objects; never expose old/new values.
  select coalesce(jsonb_agg(to_jsonb(e) order by e.at desc),'[]'::jsonb) into business_changes
  from (
    select d.created_at at,d.action::text action,d.table_name area,left(coalesce(a.login,p.full_name),80) actor
    from public.audit_logs d
    left join public.user_profiles p on p.id=d.user_id
    left join public.rms_internal_auth_accounts a on a.auth_user_id=d.user_id
    where d.created_at>=t-interval '30 days'
      and d.table_name in ('daily_revenue','daily_revenue_entries','daily_expenses','salary_periods','salary_payments',
      'supplier_purchases','supplier_payments','suppliers','employees','branches','menu_items')
    order by d.created_at desc limit 25
  ) e;
  return jsonb_build_object('checked_at',t,'last_backup_at',b.last_verified_backup_at,'monitoring_since',b.monitoring_since,
    'internal_attempts',failed_count,'internal_locks',blocked_count,'last_failed_at',last_failed_at,
    'security_server_history',true,'security_failures_15m',recent_count,'security_events',security_events,'business_changes',business_changes,
    'access_changes',access_changes_count,'last_access_change_at',last_access_change_at);
end $$;
