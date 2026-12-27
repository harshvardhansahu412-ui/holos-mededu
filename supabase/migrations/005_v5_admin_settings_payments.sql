-- HOLOS MedEdu V5: owner-only settings and verified payment ledger foundation.
-- Run in Supabase SQL Editor. Does not alter existing student or membership records.
create table if not exists public.admin_platform_settings (
  id boolean primary key default true check (id = true),
  settings jsonb not null default '{"platform_name":"HOLOS MedEdu","tagline":"Simplifying Medical Sciences","support_email":"","maintenance_mode":false,"free_plan_label":"Free","premium_plan_label":"Premium","pro_plan_label":"Pro"}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
insert into public.admin_platform_settings(id) values(true) on conflict(id) do nothing;
alter table public.admin_platform_settings enable row level security;
revoke all on public.admin_platform_settings from anon, authenticated;

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  provider text not null check(provider in ('razorpay')),
  provider_order_id text,
  provider_payment_id text unique,
  amount bigint not null check(amount >= 0), -- smallest currency unit (paise)
  currency text not null default 'INR',
  status text not null check(status in ('created','authorized','captured','failed','refunded')),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.payment_transactions enable row level security;
revoke all on public.payment_transactions from anon, authenticated;

create or replace function public.admin_get_platform_settings()
returns jsonb language plpgsql security definer set search_path=public,auth as $$
begin
 if not public.is_admin() then raise exception 'Admin access required'; end if;
 return (select settings from public.admin_platform_settings where id=true);
end; $$;
create or replace function public.admin_save_platform_settings(p_settings jsonb)
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare clean jsonb;
begin
 if not public.is_admin() then raise exception 'Admin access required'; end if;
 clean := jsonb_build_object(
  'platform_name',coalesce(nullif(trim(p_settings->>'platform_name'),''),'HOLOS MedEdu'),
  'tagline',coalesce(p_settings->>'tagline',''),
  'support_email',coalesce(p_settings->>'support_email',''),
  'maintenance_mode',coalesce((p_settings->>'maintenance_mode')::boolean,false),
  'free_plan_label',coalesce(p_settings->>'free_plan_label','Free'),
  'premium_plan_label',coalesce(p_settings->>'premium_plan_label','Premium'),
  'pro_plan_label',coalesce(p_settings->>'pro_plan_label','Pro'));
 update public.admin_platform_settings set settings=clean,updated_at=now(),updated_by=auth.uid() where id=true;
 perform public.admin_record_activity('platform_settings_updated','platform_settings',null,jsonb_build_object('maintenance_mode',clean->'maintenance_mode'));
 return clean;
end; $$;
create or replace function public.admin_list_payment_transactions()
returns setof public.payment_transactions language plpgsql security definer set search_path=public,auth as $$
begin
 if not public.is_admin() then raise exception 'Admin access required'; end if;
 return query select * from public.payment_transactions order by created_at desc limit 1000;
end; $$;
revoke all on function public.admin_get_platform_settings() from public,anon;
revoke all on function public.admin_save_platform_settings(jsonb) from public,anon;
revoke all on function public.admin_list_payment_transactions() from public,anon;
grant execute on function public.admin_get_platform_settings() to authenticated;
grant execute on function public.admin_save_platform_settings(jsonb) to authenticated;
grant execute on function public.admin_list_payment_transactions() to authenticated;
