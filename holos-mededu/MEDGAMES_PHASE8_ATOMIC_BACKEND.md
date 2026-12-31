# HOLOS MedGames Phase 8 — Atomic Backend Hardening

## What changed
- Added `009_medgames_atomic_match_ops.sql` with row-locked PostgreSQL functions for answer submission and question advancement.
- Answer insertion and score increment now happen in one database transaction. Duplicate answers are rejected by the existing unique key and cannot increment the score twice.
- Match advancement locks the match row and checks host identity, active state, and server deadline before changing the question index.
- Updated `medgames-secure-match` Edge Function `answer` and `advance` actions to call the atomic SQL functions.
- Existing HOLOS auth/student tables and Phase 6 history schema are not modified.

## Apply to a staging Supabase project first
1. Back up the project.
2. Apply migrations in order if Phase 7 migration `008_medgames_secure_match.sql` has not already been applied.
3. Apply `009_medgames_atomic_match_ops.sql` in Supabase SQL Editor.
4. Deploy the updated function: `supabase functions deploy medgames-secure-match`.
5. Confirm Edge Function secrets are configured server-side: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. Never expose the service role key in Vite/browser `.env`.

## Verification cases
- Submit one correct answer: score increases by 100.
- Submit a second answer for the same question: rejected; score does not change.
- Submit an invalid option: rejected.
- Submit after deadline: rejected.
- Non-host calls `advance`: rejected.
- Host calls `advance` before deadline: rejected.
- Host advances after deadline: exactly one question transition.

## Scope and limitations
This phase hardens the backend operations only. It does **not** complete the frontend cutover: `src/medgames/MultiplayerArena.jsx` still contains the legacy client-side broadcast/scoring flow and must be migrated before the live UI can be called anti-cheat protected. Room creation/join capacity and start transitions also need their own atomic RPCs, and CORS is still permissive in the existing Edge Function. Do not enable rewards or trust competitive rankings until those items and staging tests are complete.

No production migration has been run by this package. No Supabase credentials are included.
