# HOLOS MedGames Phase 6 — Cloud Match History

## Included
- Additive Supabase migration `007_medgames_match_history.sql`.
- Per-authenticated-user match history table with Row Level Security.
- Multiplayer result screen loads the signed-in player's latest 20 cloud records.
- Completed match results are upserted to cloud history; localStorage remains a fallback.

## Required setup
1. Back up the project and keep your existing `.env` file private.
2. In Supabase Dashboard → SQL Editor, review and run `supabase/migrations/007_medgames_match_history.sql`.
3. Do not add a service-role key to the frontend or `.env` exposed to Vite.
4. Run `npm ci`, `npm run build`, then `npm run dev`.
5. Complete a match while signed in, then sign in to the same account on another browser/device and verify recent match history.

## Scope and security note
RLS limits history reads/writes to the authenticated user's own rows. This is cloud history persistence only; it does NOT make score calculation server-authoritative and is NOT an anti-cheat implementation. Competitive score validation requires a trusted server/Edge Function and a reviewed match-state design.
