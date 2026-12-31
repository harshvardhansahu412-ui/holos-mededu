-- HOLOS MedGames Phase 6: per-user cloud match history.
-- Safe additive migration: does not modify existing HOLOS tables or student data.
create table if not exists public.medgames_match_history (
  id uuid primary key default gen_random_uuid(),
  match_id text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  played_at timestamptz not null default now(),
  room_code text not null,
  battle_mode text not null check (battle_mode in ('Team Battle', 'Free for All')),
  subject text not null,
  question_count integer not null check (question_count > 0),
  score integer not null default 0 check (score >= 0),
  result text not null check (result in ('Win', 'Loss', 'Draw')),
  created_at timestamptz not null default now(),
  unique (match_id, user_id)
);

create index if not exists medgames_match_history_user_played_idx
  on public.medgames_match_history (user_id, played_at desc);

alter table public.medgames_match_history enable row level security;

drop policy if exists "Players read own MedGames history" on public.medgames_match_history;
create policy "Players read own MedGames history"
  on public.medgames_match_history for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Players insert own MedGames history" on public.medgames_match_history;
create policy "Players insert own MedGames history"
  on public.medgames_match_history for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Players update own MedGames history" on public.medgames_match_history;
create policy "Players update own MedGames history"
  on public.medgames_match_history for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
