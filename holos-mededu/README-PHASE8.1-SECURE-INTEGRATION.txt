HOLOS MedGames Phase 8.1 — Secure multiplayer integration
=========================================================

What changed
------------
- Added `src/medgames/secureMatchApi.js` for authenticated Edge Function calls.
- Multiplayer room creation and joining now register a secure match/player on the server.
- Added join-by-room-code support to `medgames-secure-match`.
- Start, answer scoring, and question advancement now call the secure Edge Function.
- Browser question data no longer contains correct-answer indexes. The answer key is returned only after a successful answer submission.
- Added server state refresh after score notifications.
- Added an additive starter question bank migration and answer-feedback migration.
- Rematches create a new secure match and copy the prior match participants.

Supabase steps
--------------
You previously applied migrations 008 and 009. Do NOT run them again.

1. Apply `supabase/migrations/010_medgames_starter_question_bank.sql`.
2. Apply `supabase/migrations/011_medgames_answer_feedback.sql`.
3. Deploy the updated Edge Function from the project root:

   supabase functions deploy medgames-secure-match

4. Keep your existing local `.env` file. Do not replace it with `.env.example`.
5. Install dependencies if needed, then run `npm run build` and test locally before deploying the web app.

Important scope / limitations
-----------------------------
- The current starter bank has five questions total: one each for Anatomy, Physiology,
  Biochemistry, Microbiology, and Pathology. A single-subject match therefore has one
  available question until more questions are seeded.
- The backend enforces scoring and answer acceptance. Realtime is used for notifications
  and lobby presence; authoritative scores are refreshed from the Edge Function.
- The existing `start` action is still a direct Edge Function update rather than a
  dedicated row-locking SQL RPC. For production-grade concurrency hardening, this should
  be upgraded before large public tournaments.
- Manual team assignment remains a Realtime/UI feature and is not yet persisted as a
  fully server-authoritative team-management operation.
- This update does not deploy anything to your Supabase project or Vercel automatically.
