-- Preserve the existing audit trigger under hardened RPC search paths.
CREATE OR REPLACE FUNCTION public.audit_table_changes()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid;
  v_record_id uuid;
begin
  v_user := auth.uid();

  if tg_op = 'DELETE' then
    v_record_id := old.id;
    insert into public.audit_logs(user_id, action, table_name, record_id, old_data, new_data)
    values (v_user, 'delete', tg_table_name, v_record_id, to_jsonb(old), null);
    return old;
  elsif tg_op = 'UPDATE' then
    v_record_id := new.id;
    insert into public.audit_logs(user_id, action, table_name, record_id, old_data, new_data)
    values (v_user, 'update', tg_table_name, v_record_id, to_jsonb(old), to_jsonb(new));
    return new;
  elsif tg_op = 'INSERT' then
    v_record_id := new.id;
    insert into public.audit_logs(user_id, action, table_name, record_id, old_data, new_data)
    values (v_user, 'create', tg_table_name, v_record_id, null, to_jsonb(new));
    return new;
  end if;

  return null;
end;
$function$;
