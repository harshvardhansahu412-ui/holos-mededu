-- HOLOS MedEdu V1.0 database foundation
-- Run this in Supabase SQL Editor. Creates the five initial subjects.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'student' check (role in ('student','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  title text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique(subject_id, title)
);

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  title text not null,
  description text,
  file_path text not null,
  is_premium boolean not null default false,
  is_published boolean not null default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.mcqs (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  question text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  correct_option int not null check (correct_option between 0 and 3),
  explanation text,
  is_premium boolean not null default false,
  is_published boolean not null default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.mcq_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  mcq_id uuid not null references public.mcqs(id) on delete cascade,
  selected_option int not null check (selected_option between 0 and 3),
  is_correct boolean not null,
  attempted_at timestamptz not null default now()
);

create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','premium')),
  status text not null default 'active' check (status in ('active','inactive','expired')),
  valid_until timestamptz,
  created_at timestamptz not null default now()
);

insert into public.subjects(name,slug) values
 ('Anatomy','anatomy'),
 ('Physiology','physiology'),
 ('Biochemistry','biochemistry'),
 ('Pathology','pathology'),
 ('Microbiology','microbiology')
on conflict (slug) do nothing;

-- Create a profile and free membership whenever a user signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name','Student'))
  on conflict (id) do nothing;
  insert into public.memberships(user_id, plan, status)
  values (new.id, 'free', 'active')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.chapters enable row level security;
alter table public.notes enable row level security;
alter table public.mcqs enable row level security;
alter table public.mcq_attempts enable row level security;
alter table public.memberships enable row level security;

create policy "Users read own profile" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "Users update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and role = (select p.role from public.profiles p where p.id = auth.uid()));
create policy "Admins manage profiles" on public.profiles for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Authenticated users read active subjects" on public.subjects for select to authenticated using (is_active or public.is_admin());
create policy "Admins manage subjects" on public.subjects for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Authenticated users read chapters" on public.chapters for select to authenticated using (true);
create policy "Admins manage chapters" on public.chapters for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Read published notes" on public.notes for select to authenticated using (is_published or public.is_admin());
create policy "Admins manage notes" on public.notes for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Read published MCQs" on public.mcqs for select to authenticated using (is_published or public.is_admin());
create policy "Admins manage MCQs" on public.mcqs for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Users read own attempts" on public.mcq_attempts for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "Users add own attempts" on public.mcq_attempts for insert to authenticated with check (user_id = auth.uid());
create policy "Admins read attempts" on public.mcq_attempts for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Users read own membership" on public.memberships for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "Admins manage memberships" on public.memberships for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Private bucket for PDFs. Use signed URLs in the app rather than public URLs.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('medical-notes','medical-notes',false,20971520,array['application/pdf'])
on conflict (id) do nothing;

create policy "Signed-in users can read published note files"
on storage.objects for select to authenticated
using (bucket_id = 'medical-notes' and (
  public.is_admin() or exists (
    select 1 from public.notes n
    where n.file_path = name and n.is_published = true
  )
));

create policy "Admins upload medical PDFs"
on storage.objects for insert to authenticated
with check (bucket_id = 'medical-notes' and public.is_admin());

create policy "Admins update medical PDFs"
on storage.objects for update to authenticated
using (bucket_id = 'medical-notes' and public.is_admin())
with check (bucket_id = 'medical-notes' and public.is_admin());

create policy "Admins delete medical PDFs"
on storage.objects for delete to authenticated
using (bucket_id = 'medical-notes' and public.is_admin());

-- After your own account signs up, promote it to admin using:
-- update public.profiles set role = 'admin' where id = 'YOUR_AUTH_USER_UUID';
