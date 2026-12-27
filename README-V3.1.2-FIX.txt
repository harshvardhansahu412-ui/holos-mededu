HOLOS MedEdu V3.1.2 membership RPC wiring fix

Root cause found in V3.1.1: the SQL migration created admin_list_memberships() and admin_update_membership(), but the React component still queried public.memberships directly. Therefore the new RPC migration was never used by the UI.

This update changes Analytics, Subscriptions, and Membership CSV export to call the admin RPC functions.

Required one-time Supabase setup:
1. Run supabase/migrations/003_admin_membership_rpcs.sql in the SAME Supabase project used by the app.
2. Ensure the logged-in account has profiles.role = 'admin'.
3. Sign out and sign back in, then hard refresh the app.

Do not disable RLS or expose service-role keys in the browser.

Note: Build has not been verified in this environment. Other modules retain their existing behavior.
