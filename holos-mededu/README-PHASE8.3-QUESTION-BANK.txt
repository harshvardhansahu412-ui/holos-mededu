HOLOS MedGames Phase 8.3 – Secure Question Selection

Changes in this package:
- Secure Edge Function now selects question IDs on the server when create is called with questionCount and subject.
- Selection is random from active rows in public.medgames_questions.
- Server rejects a match if fewer active questions exist than requested.
- Match size is clamped to 10–50 questions.
- Rematch asks the server for a fresh selection instead of reusing the browser's five hardcoded IDs.
- Multiplayer setup offers 10, 15, 20, 25, 30, 40 and 50 questions.
- Frontend refreshes the authoritative question from the secure state response.

Important database status:
- The existing migration 010 seeds only five starter questions (one per subject).
- This package does NOT claim to include 250 medically reviewed MCQs. To play a 10-question match, at least 10 active questions must exist for the selected subject (or 10 across all subjects). Populate the question bank before testing larger match sizes.
- Existing migrations 008, 009, 010 and 011 must not be rerun if already applied. No new SQL migration is included in this update.

Deployment:
1. Preserve the existing .env file.
2. Install dependencies with npm ci (or npm install).
3. Run npm run build locally.
4. Deploy the updated function from the project root:
   supabase functions deploy medgames-secure-match
5. Test using two distinct signed-in accounts.

Verification note:
The source files were updated, but a full Vite build could not be completed in this environment because dependency installation timed out and vite was unavailable. Run the build locally before deployment.
