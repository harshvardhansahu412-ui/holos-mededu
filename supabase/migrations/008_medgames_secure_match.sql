-- HOLOS MedGames Phase 7: additive secure-match foundation.
-- Does not alter existing HOLOS student/auth tables or Phase 6 history.
create table if not exists public.medgames_questions (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) >= 2),
  correct_option smallint not null check (correct_option >= 0),
  explanation text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (correct_option < jsonb_array_length(options))
);

create table if not exists public.medgames_secure_matches (
  id uuid primary key default gen_random_uuid(),
  room_code text not null,
  host_user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'lobby' check (status in ('lobby','active','finished','cancelled')),
  question_ids uuid[] not null default '{}',
  question_index integer not null default 0 check (question_index >= 0),
  deadline_at timestamptz,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists medgames_secure_matches_active_room_idx
  on public.medgames_secure_matches(room_code) where status in ('lobby','active');

create table if not exists public.medgames_secure_players (
  match_id uuid not null references public.medgames_secure_matches(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default 'Medical Explorer',
  score integer not null default 0 check (score >= 0),
  team_name text,
  joined_at timestamptz not null default now(),
  primary key(match_id,user_id)
);

create table if not exists public.medgames_secure_answers (
  match_id uuid not null,
  user_id uuid not null,
  question_index integer not null,
  selected_option smallint not null,
  is_correct boolean not null,
  points integer not null default 0 check (points in (0,100)),
  answered_at timestamptz not null default now(),
  primary key(match_id,user_id,question_index),
  foreign key(match_id,user_id) references public.medgames_secure_players(match_id,user_id) on delete cascade
);

alter table public.medgames_questions enable row level security;
alter table public.medgames_secure_matches enable row level security;
alter table public.medgames_secure_players enable row level security;
alter table public.medgames_secure_answers enable row level security;

-- No direct client reads/writes to the answer key or authoritative match state.
-- The Edge Function uses the service role only after validating the caller JWT.
revoke all on public.medgames_questions from anon, authenticated;
revoke all on public.medgames_secure_matches from anon, authenticated;
revoke all on public.medgames_secure_players from anon, authenticated;
revoke all on public.medgames_secure_answers from anon, authenticated;

comment on table public.medgames_questions is 'Server-only question bank. Never expose correct_option to browser clients.';
comment on table public.medgames_secure_matches is 'Server-authoritative match state managed by medgames-secure-match Edge Function.';
