# HOLOS MedGames — Real-time Multiplayer Beta

## What is included
- The existing HOLOS MedEdu `HOLOS MedGames` navigation entry opens the game section.
- A new Multiplayer Battle card opens the private-room arena.
- A signed-in student can create a six-character room code or join a friend's code.
- Supabase Realtime Presence displays connected players; Broadcast synchronizes match start, question progression, and score updates.
- The first beta is a two-player, five-question medical quiz duel.
- No new npm dependency, database table, migration, paid service, or secret key was added.

## Supabase setup
1. Open the existing Supabase project used by HOLOS MedEdu.
2. Confirm Realtime is enabled for the project.
3. Keep the existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` environment variables in the local `.env` file. Do not commit `.env` or share secret/service-role keys.
4. Both test players must sign in to HOLOS MedEdu. For a meaningful test, use two different student accounts in separate browsers/devices.

## Local test
```bash
npm ci
npm run dev
```
1. Sign in as Student A and open **HOLOS MedGames → Multiplayer Battle → Create room**.
2. Share the six-character code with Student B.
3. Sign in as Student B in another browser/device and choose **Join a room**.
4. Student A starts the battle when both players appear in the lobby.
5. Both players answer the same questions; Student A controls the next-question/finish action in this beta.

## Phase 3.2 improvements
- Each question now carries a shared `deadlineAt` timestamp, so both clients calculate remaining time against the same deadline rather than starting independent 15-second timers.
- The host advances the room when the shared deadline expires.
- The host can start a rematch from the result screen without requiring both players to leave and recreate the room.

## Important beta limitations
- This is a functional Realtime proof-of-concept, not production-ranked multiplayer.
- Scores are currently reported by clients through Realtime Broadcast and are not server-authoritative. A modified client could cheat; do not award redeemable or ranked rewards from these scores.
- The current question set is a small bundled demo bank, not the production/admin-managed question bank.
- Match history, XP, coins, achievements, rematch, public matchmaking, 2v2, tournaments, anti-cheat, reconnect recovery, and moderation are not implemented yet.
- A private room code is not persisted or verified in a database. Joining a mistyped code can create an empty Realtime channel; check the code carefully.
- Supabase free-tier Realtime limits apply. This beta is intended for small-scale testing.

## Safety and compatibility
- Existing authentication is reused through the current Supabase client.
- No existing tables or student records are changed.
- The module is mounted inside the current MedGames tab; no separate application or Android shell is introduced.

## Verification note
- Source changes for synchronized deadlines and rematch are included in this archive.
- `npm ci` was attempted in the current environment but did not complete before the execution time limit, so a production build has not been verified here.
- Run `npm ci` and `npm run build` locally before deploying.
