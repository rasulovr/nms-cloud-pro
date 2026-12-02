begin;

-- Only this verified admin path can change branch lifecycle from the RMS UI.
-- Historical operation rows and permissions on the branches table are unchanged.
create function public.rms_admin_set_branch_active(p_branch_id uuid,p_is_active boolean,p_previous_active boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_state boolean;
begin
  if auth.uid() is null or not (
    coalesce(public.rms_internal_current_is_admin(),false)
    or coalesce(public.rms_security_is_protected_admin(),false)
  ) then
    raise exception 'Administrator only' using errcode='42501';
  end if;
  if p_branch_id is null or p_is_active is null or p_previous_active is null then
    raise exception 'Branch and status required' using errcode='22023';
  end if;
  update public.branches b set is_active=p_is_active
  where b.id=p_branch_id and coalesce(b.is_active,true)=p_previous_active
  returning b.is_active into v_state;
  if not found then
    raise exception 'Branch state changed. Reload and try again.' using errcode='40001';
  end if;
  return v_state;
end;
$$;
revoke all on function public.rms_admin_set_branch_active(uuid,boolean,boolean) from public,anon,authenticated;
grant execute on function public.rms_admin_set_branch_active(uuid,boolean,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
