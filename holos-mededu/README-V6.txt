HOLOS MedEdu Admin Workspace V6
================================

V6 adds subscription plan assignment (Free/Premium/Pro), duration choices (1, 3, 6, 12 months), expiry display, and subscription change history.

INSTALL
1. Back up your current project.
2. Extract this ZIP and replace the project files, preserving your real .env file.
3. In Supabase SQL Editor, run supabase/migrations/006_v6_subscriptions.sql.
   This migration expects V2/V3/V4/V5 migrations to have already been applied,
   including admin_record_activity from migration 004.
4. Restart: npm run dev.

IMPORTANT
- Paid plan assignment in this admin screen is a manual administrative grant.
  It does NOT collect or verify a payment. Do not use it as proof of payment.
- Razorpay checkout, server-side payment verification, automatic renewals,
  scheduled expiry jobs, and student-side plan enforcement are not included.
- Existing membership rows are retained. The plan check is expanded to include
  'pro'. The migration does not fabricate transaction or subscription history.
- Apply the migration in a test/staging project first and inspect SQL errors.
- Keep .env private. Never share Razorpay secrets or Supabase service-role keys.
