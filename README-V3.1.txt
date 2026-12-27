HOLOS MedEdu Admin Workspace V3.1

IMPORTANT: The frontend code change alone cannot grant Supabase access.
The screenshot error `permission denied for table memberships` is a database privilege/RLS issue.

1. Back up your current project folder.
2. Extract this ZIP over a copy of your current project.
3. Keep your existing .env file. Do not replace it with .env.example.
4. In Supabase Dashboard -> SQL Editor, run:
   supabase/migrations/002_admin_memberships_access.sql
5. Confirm your signed-in profile has role = 'admin'. Do not expose the service_role key in the browser.
6. Restart Vite: Ctrl+C, then `npm run dev`.

The migration grants SELECT and UPDATE only to authenticated users, with RLS:
- a student can SELECT only their own membership;
- an admin (public.is_admin()) can SELECT all memberships and UPDATE memberships.
It does not disable RLS and does not create fake payment/revenue records.

Frontend change:
- Analytics no longer hides all other live statistics when memberships access alone fails.
- It shows a clear membership-specific warning and still renders the other successfully fetched counts.
- Subscription management and membership CSV export will work after the SQL migration is applied and the logged-in profile is admin.

Payments, audit logs and system backup remain unimplemented until a real payment transaction/audit schema and secure server-side backup process are configured.
\n\nV3.1.1 membership RPC fix\n-------------------------\nRun supabase/migrations/003_admin_membership_rpcs.sql in the Supabase SQL Editor as project owner.\nThe frontend now uses admin_list_memberships and admin_update_membership RPCs for admin membership operations and membership CSV export. RLS remains enabled.\n