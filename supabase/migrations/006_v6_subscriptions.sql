-- HOLOS MedEdu V6: subscription duration, plan assignment and auditable history.
-- Run after migrations 002, 003, 004 and 005. Does not delete or rewrite existing memberships.
begin;

alter table public.memberships drop constraint if exists memberships_plan_check;
alter table public.memberships add constraint memberships_plan_check check (plan in ('free','premium','pro'));

create table if not exists public.subscription_history (
  id uuid primary key default gen_random_uuid(),
  membership_id uuid,
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('plan_changed','activated','deactivated','status_changed')),
  plan text,
  status text,
  valid_until timestamptz,
  changed_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists subscription_history_user_created_idx
  on public.subscription_history(user_id, created_at desc);
alter table public.subscription_history enable row level security;
revoke all on public.subscription_history from anon, authenticated;

create or replace function public.admin_update_membership_v6(
  p_membership_id uuid,
  p_plan text default null,
  p_status text default null,
  p_duration_months integer default null
) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare old_row public.memberships%rowtype;
declare new_valid_until timestamptz;
declare action_name text;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_plan is not null and p_plan not in ('free','premium','pro') then
    raise exception 'Invalid membership plan' using errcode = '22023';
  end if;
  if p_status is not null and p_status not in ('active','inactive','expired') then
    raise exception 'Invalid membership status' using errcode = '22023';
  end if;
  if p_duration_months is not null and p_duration_months not in (1,3,6,12) then
    raise exception 'Duration must be 1, 3, 6 or 12 months' using errcode = '22023';
  end if;

  select * into old_row from public.memberships where id=p_membership_id for update;
  if not found then raise exception 'Membership not found' using errcode = 'P0002'; end if;
  new_valid_until := old_row.valid_until;
  if p_plan is not null and p_plan <> old_row.plan and p_plan <> 'free' then
    if p_duration_months is null then raise exception 'Choose a duration for paid plans' using errcode = '22023'; end if;
    new_valid_until := now() + make_interval(months => p_duration_months);
  elsif p_plan = 'free' then
    new_valid_until := null;
  end if;

  update public.memberships
     set plan=coalesce(p_plan,plan),
         status=coalesce(p_status,status),
         valid_until=new_valid_until
   where id=p_membership_id;

  action_name := case
    when p_plan is not null and p_plan <> old_row.plan then 'plan_changed'
    when p_status='active' and old_row.status<>'active' then 'activated'
    when p_status='inactive' and old_row.status<>'inactive' then 'deactivated'
    else 'status_changed' end;

  insert into public.subscription_history(membership_id,user_id,action,plan,status,valid_until,changed_by)
  values(p_membership_id,old_row.user_id,action_name,coalesce(p_plan,old_row.plan),
         coalesce(p_status,old_row.status),new_valid_until,auth.uid());

  perform public.admin_record_activity('subscription_'||action_name,'membership',p_membership_id,
    jsonb_build_object('plan',coalesce(p_plan,old_row.plan),'status',coalesce(p_status,old_row.status),'valid_until',new_valid_until));
  return true;
end;
$$;

create or replace function public.admin_list_subscription_history()
returns table(id uuid,membership_id uuid,user_id uuid,action text,plan text,status text,valid_until timestamptz,changed_by uuid,created_at timestamptz)
language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null or not public.is_admin() then
   raise exception 'Admin access required' using errcode='42501';
 end if;
 return query select h.id,h.membership_id,h.user_id,h.action,h.plan,h.status,h.valid_until,h.changed_by,h.created_at
 from public.subscription_history h order by h.created_at desc limit 500;
end;
$$;

revoke all on function public.admin_update_membership_v6(uuid,text,text,integer) from public,anon;
revoke all on function public.admin_list_subscription_history() from public,anon;
grant execute on function public.admin_update_membership_v6(uuid,text,text,integer) to authenticated;
grant execute on function public.admin_list_subscription_history() to authenticated;
commit;
