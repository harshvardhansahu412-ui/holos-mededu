# HOLOS MedGames Phase 4 – First implementation

## Included
- Multiplayer setup UI for Free for All and Team Battle.
- Room player limit selector (2–8) and 8-player lobby slots.
- Subject selector for the five subjects currently present in the starter question bank, plus All Subjects.
- Question count selector constrained to the current available question pool (1–5).
- Timer selector (10, 15, 20, 30, 45, 60 seconds).
- Team count selector (2–4) and automatic balanced team assignment at match start.
- Match setup, selected question order and team assignments are sent in the `game-start` broadcast.
- Existing HOLOS auth and Supabase Realtime channel are retained.

## Important limitations / not yet production-ready
- The project currently has only five hardcoded sample questions in `src/medgames/MultiplayerArena.jsx`. Therefore this first implementation deliberately limits question count to the available pool; 10–50 question matches require a larger approved question bank and database integration.
- Subject selector currently exposes only subjects represented in those five sample questions.
- Team assignment is automatic in this first implementation. Manual host assignment UI is still pending.
- Supabase Presence/Broadcast is still client-coordinated. Competitive score validation, room ownership, host authority, reconnect recovery and anti-cheat need server-side implementation before ranked/rewarded use.
- The configured maximum player count is represented in the lobby UI and match setup; the underlying Presence room hard ceiling is 8. For strict per-room admission enforcement, add a server-side room registry / RPC before public launch.
- Existing schema and student data were not modified. No database migration was added.

## Local setup
1. Keep your existing `.env` file private; it is not included in this ZIP.
2. Run `npm ci` in the `holos-mededu` directory on Windows.
3. Run `npm run dev`.
4. Test with separate signed-in accounts in separate browser profiles.

## Build verification
The source was updated, but a production build could not be verified in this environment because the uploaded `node_modules` did not include the Linux Rollup optional dependency (`@rollup/rollup-linux-x64-gnu`). Run `npm ci` on your Windows machine and then `npm run build` to verify locally.


## Phase 4.1 – Manual team assignment upgrade
- Added a Team Assignment selector: Automatic Balance or Manual by Host.
- In Team Battle lobby, host can assign each connected player to Team 1–4 (based on configured team count).
- Team assignment changes are broadcast to connected players.
- Host's initial room settings are broadcast so joining players receive the selected battle mode and team configuration.
- Automatic team assignment remains available.

## Verification status
- Source changes were applied to `src/medgames/MultiplayerArena.jsx` and `src/medgames/multiplayer.css`.
- `npm run build` was attempted but could not run in this Linux environment because the uploaded dependencies are missing `@rollup/rollup-linux-x64-gnu`. Reinstall dependencies on the target Windows machine with `npm ci`, then run `npm run build`.
- Manual multiplayer testing is still required with separate signed-in accounts.
