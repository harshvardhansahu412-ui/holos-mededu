# HOLOS MedGames Phase 2 — Solo Quiz Engine

## Included
- Playable Solo Practice screen connected to the existing MedGames home tab.
- Subject filters: All Subjects, Anatomy, Physiology, Biochemistry, Microbiology.
- Selectable question count (5/10/15; actual count capped by available questions).
- Randomized question order, answer selection, immediate correctness feedback and explanations.
- End-of-quiz score, accuracy and local practice points summary.
- Responsive layout for desktop and mobile.

## Data and security scope
- Uses a small starter question bank bundled in `src/medgames/SoloQuiz.jsx`.
- No database migrations, Supabase writes, auth changes, or changes to existing student records.
- Results and points are local display only; they are not persisted and are not official XP.
- Questions are sample educational content and should be reviewed by the HOLOS academic team before formal exam use.

## Run locally
1. Extract the project.
2. Run `npm ci` in the project directory.
3. Configure the existing environment variables using `.env.example` as a guide.
4. Run `npm run dev`.
5. Sign in and open the HOLOS MedGames tab, then choose Solo Practice.

## Verification
A production build was attempted in the execution environment, but dependency installation did not complete before the environment timeout. Run `npm ci` and `npm run build` in a normal development environment before deployment.
