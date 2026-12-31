# HOLOS MedGames Phase 7 — Secure Backend Foundation

## What this phase adds
- Additive SQL schema for a server-only question bank, authoritative match state, participants, and one-answer-per-player-per-question records.
- `medgames-secure-match` Supabase Edge Function. It validates the caller's Supabase JWT and uses the service-role key only on the server.
- Supported actions: `create`, `join`, `start`, `answer`, `advance`, and `state`.
- Server validates correct answers, answer deadlines, duplicate answers, host-only operations, room capacity (maximum 8), and match progression.
- Existing HOLOS tables and Phase 6 match history are not modified.

## Important integration status
This is a backend foundation, **not a completed frontend cutover**. The current `src/medgames/MultiplayerArena.jsx` still uses the earlier Realtime broadcast/client-scoring flow. Do not describe the live game as anti-cheat protected until the UI is migrated to call this Edge Function for all authoritative actions and realtime events are used only as notifications.

## Before deployment
1. Back up the Supabase project and current source repository.
2. Review `supabase/migrations/008_medgames_secure_match.sql`.
3. Populate `medgames_questions` with approved question content. The correct option is intentionally not returned by the `state` action.
4. Apply the migration in Supabase SQL Editor.
5. Deploy: `supabase functions deploy medgames-secure-match`.
6. Set Supabase function secrets through the Supabase CLI/dashboard; never put the service-role key in `.env` or browser code.
7. Test with two distinct authenticated accounts, including duplicate-answer, expired-deadline, non-host advance, room-full, and reconnect cases.

## Function request examples
All requests are POST JSON to `/functions/v1/medgames-secure-match` and must include the signed-in user's `Authorization: Bearer <access_token>` header. Do not share tokens.

- Create: `{ "action":"create", "roomCode":"ABC123", "questionIds":["<uuid>"], "settings":{"maxPlayers":8,"timerSeconds":15}, "displayName":"Player" }`
- Join: `{ "action":"join", "matchId":"<uuid>", "displayName":"Player 2" }`
- Start: `{ "action":"start", "matchId":"<uuid>" }`
- Answer: `{ "action":"answer", "matchId":"<uuid>", "selectedOption":1 }`
- Advance: `{ "action":"advance", "matchId":"<uuid>" }`
- State: `{ "action":"state", "matchId":"<uuid>" }`

## Known hardening work before competitive launch
- Add transactional SQL RPCs to avoid a race between answer insertion and score update.
- Add atomic compare-and-swap/locking for `advance` and `start` transitions.
- Add rate limits, room-code collision retry, reconnect grace windows, match expiry/cleanup, audit logs, and abuse monitoring.
- Implement the frontend cutover and secure match-history persistence from verified server results.
- Configure explicit CORS origins rather than `*` for production.
- Add automated tests and deploy to a staging Supabase project first.
