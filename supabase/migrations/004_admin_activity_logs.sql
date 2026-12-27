-- HOLOS MedEdu V4: secure admin activity log.
-- Apply in Supabase SQL Editor after migrations 001-003.
begin;
create table if not exists public.admin_activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.admin_activity_logs enable row level security;
revoke all on public.admin_activity_logs from anon, authenticated;

create or replace function public.admin_record_activity(
  p_action text, p_entity_type text default null,
  p_entity_id text default null, p_details jsonb default '{}'::jsonb
) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if nullif(trim(p_action), '') is null then
    raise exception 'Action is required' using errcode = '22023';
  end if;
  insert into public.admin_activity_logs(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), left(trim(p_action),120), nullif(left(trim(coalesce(p_entity_type,'')),80),''), nullif(left(trim(coalesce(p_entity_id,'')),120),''), coalesce(p_details,'{}'::jsonb));
  return true;
end;
$$;

create or replace function public.admin_list_activity_logs()
returns table(id uuid, actor_id uuid, action text, entity_type text, entity_id text, details jsonb, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  return query select l.id,l.actor_id,l.action,l.entity_type,l.entity_id,l.details,l.created_at
  from public.admin_activity_logs l order by l.created_at desc limit 500;
end;
$$;
revoke all on function public.admin_record_activity(text,text,text,jsonb) from public,anon;
revoke all on function public.admin_list_activity_logs() from public,anon;
grant execute on function public.admin_record_activity(text,text,text,jsonb) to authenticated;
grant execute on function public.admin_list_activity_logs() to authenticated;
commit;
