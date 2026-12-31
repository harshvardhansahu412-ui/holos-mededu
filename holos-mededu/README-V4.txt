HOLOS MedEdu Admin Workspace V4

Included:
- Existing V3.1.2 admin workspace and student-facing app files preserved.
- Activity Logs now has a real Supabase-backed view (latest 500 records).
- Membership updates, announcement create/publish changes, and legacy note publish changes attempt to record an admin audit event.
- Payments & Revenue remains safely disabled until a payment provider and verified transaction backend are configured. No revenue is fabricated.
- System Settings remains informational; secret Supabase credentials must never be exposed in the browser.

IMPORTANT DATABASE STEP
1. Open Supabase Dashboard > SQL Editor.
2. Run supabase/migrations/004_admin_activity_logs.sql.
3. Refresh the app and open Admin Workspace > Activity Logs.

This migration creates only the admin_activity_logs table and two admin-only RPC functions. It does not modify existing student, course, note, MCQ, exam, or membership records.

Build verification: npm ci did not finish within the available execution window, so a successful production build is NOT claimed. Run `npm install` and `npm run build` locally.
