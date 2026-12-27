HOLOS MedEdu — MedBuddy AI backend setup

WHAT CHANGED
- The MedBuddy chat UI now sends authenticated requests to the Supabase Edge Function `medbuddy-chat`.
- The Edge Function verifies the signed-in Supabase user before calling the OpenAI Responses API.
- The OpenAI key is read only on the server from the Supabase function secret OPENAI_API_KEY. It is not stored in Vite/client files.
- Course, subject and requested language are included in the tutor instructions.
- Chat history is sent only for the current request (last 12 turns); the OpenAI request uses store:false.

REQUIREMENTS
- A deployed Supabase project with Auth configured and the same VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY already used by this app.
- An OpenAI API key with API billing/credits. ChatGPT subscription and API billing are separate.
- Supabase CLI installed and logged in, and the project linked to this local folder.

DEPLOY (from the project root)
1. Link the project if not already linked:
   supabase link --project-ref YOUR_SUPABASE_PROJECT_REF
2. Add the secret without putting it in frontend .env files:
   supabase secrets set OPENAI_API_KEY=YOUR_OPENAI_API_KEY
   Optional model override:
   supabase secrets set MEDBUDDY_MODEL=gpt-4.1-mini
3. Deploy the function:
   supabase functions deploy medbuddy-chat
4. Start/reload the app:
   npm install
   npm run dev
5. Sign in to HOLOS MedEdu, open MedBuddy and send a test academic question.

IMPORTANT SECURITY NOTES
- Never add OPENAI_API_KEY to .env, .env.local, VITE_* variables, source code, Git, or a browser console.
- Do not share the API key in ChatGPT. Enter it only in the Supabase secrets command/secret manager.
- The function requires an authenticated Supabase session. Anonymous requests are rejected.
- Add rate limits/usage quotas before public launch to control API spend. The function has basic message-count and length limits but is not a full abuse-prevention system.
- Medical learning only: MedBuddy is not a diagnostic or treatment service. Verify clinical decisions with qualified faculty/clinicians and current references.

TROUBLESHOOTING
- “MedBuddy AI is not configured yet”: set OPENAI_API_KEY in Supabase function secrets, then retry.
- “Please sign in”: sign in again; the function checks the Supabase access token.
- Function not found / 404: deploy `medbuddy-chat` to the same Supabase project configured in the app.
- Provider failure: check API billing, key validity, project limits and Supabase function logs.

The local frontend build was not verified in this environment because dependency installation timed out. Run `npm install` and `npm run build` locally before deploying the app.
