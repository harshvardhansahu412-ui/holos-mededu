-- HOLOS MedEdu V3.1.1
-- Admin-only SECURITY DEFINER RPCs for membership reads/updates.
-- These functions avoid exposing the memberships table directly to the browser.
-- RLS remains enabled. Only authenticated admins may call the admin list/update RPCs.

begin;

create or replace function public.admin_list_memberships()
returns table (
  id uuid,
  user_id uuid,
  plan text,
  status text,
  valid_until timestamptz,
  created_at timestamptz,
  full_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  return query
  select m.id, m.user_id, m.plan, m.status, m.valid_until, m.created_at,
         p.full_name::text
  from public.memberships as m
  left join public.profiles as p on p.id = m.user_id
  order by m.created_at desc;
end;
$$;

create or replace function public.admin_update_membership(
  p_membership_id uuid,
  p_plan text default null,
  p_status text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  if p_plan is not null and p_plan not in ('free', 'premium') then
    raise exception 'Invalid membership plan' using errcode = '22023';
  end if;
  if p_status is not null and p_status not in ('active', 'inactive', 'expired') then
    raise exception 'Invalid membership status' using errcode = '22023';
  end if;
  if p_plan is null and p_status is null then
    raise exception 'No membership changes supplied' using errcode = '22023';
  end if;

  update public.memberships
  set plan = coalesce(p_plan, plan),
      status = coalesce(p_status, status)
  where id = p_membership_id;

  if not found then
    raise exception 'Membership not found' using errcode = 'P0002';
  end if;
  return true;
end;
$$;

revoke all on function public.admin_list_memberships() from public, anon;
revoke all on function public.admin_update_membership(uuid, text, text) from public, anon;
grant execute on function public.admin_list_memberships() to authenticated;
grant execute on function public.admin_update_membership(uuid, text, text) to authenticated;

commit;
