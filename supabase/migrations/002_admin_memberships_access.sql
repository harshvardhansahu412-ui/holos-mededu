-- HOLOS MedEdu V3.1: restore safe membership access for authenticated users.
-- Run this migration in the Supabase SQL Editor as project owner.
-- RLS remains enabled; students can read only their own row and admins can manage all rows.

begin;

alter table public.memberships enable row level security;

grant select, update on table public.memberships to authenticated;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "Users read own membership" on public.memberships;
drop policy if exists "Admins manage memberships" on public.memberships;
drop policy if exists "membership_select_own_or_admin" on public.memberships;
drop policy if exists "membership_update_admin_only" on public.memberships;

create policy "membership_select_own_or_admin"
on public.memberships
for select
to authenticated
using (user_id = auth.uid() or public.is_admin());

create policy "membership_update_admin_only"
on public.memberships
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

commit;
