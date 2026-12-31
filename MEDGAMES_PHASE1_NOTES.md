# HOLOS MedGames — Phase 1 integration notes

## What changed
- Added `src/medgames/MedGamesHome.jsx` and `src/medgames/medgames.css`.
- Added a dedicated **HOLOS MedGames** navigation item to the signed-in student sidebar.
- Added the MedGames launch screen to the existing authenticated app shell.
- The page uses the existing `profile` and course data passed from `App.jsx`; it does not create a second login or touch existing learning data.

## What this phase does not do
- No Supabase schema or migration was added or applied.
- No multiplayer, score persistence, rewards, leaderboards, 3D assets, or question-bank writes are active.
- The game-mode cards are intentionally marked as coming soon.
- The uploaded repository contains a React + Vite web app. No Android/Flutter project directory was present in the archive, so native Android integration cannot be implemented from this source alone.

## Build verification
The build could not be completed in this environment because the archived `node_modules` lacked the platform-specific Rollup package (`@rollup/rollup-linux-x64-gnu`). Run `npm ci` in a clean environment, then `npm run build` to verify with freshly installed dependencies.

## Safety / repository hygiene
The uploaded archive included a root `.env` file and Git metadata. They were excluded from this deliverable. If `.env` contained any real credentials and was committed or shared, rotate the affected credentials (especially any secret/service-role key) and remove the file from repository history. Never place Supabase service-role keys in a browser app.
