HOLOS MedEdu Admin Workspace V5

Included:
- Owner-only platform settings stored through Supabase RPC.
- Payment transaction ledger foundation and read-only admin view.
- No fake payment/revenue records and no client-side payment insertion.
- Existing V4 modules and migrations retained.

Setup:
1. Back up your current project.
2. Merge/replace project files from this archive, preserving your local .env.
3. In Supabase SQL Editor, run supabase/migrations/005_v5_admin_settings_payments.sql.
4. Restart the app: npm run dev.
5. Open Admin Workspace > System Settings and save a harmless setting to verify persistence.
6. Open Payments & Revenue. It should show zero transactions until a verified server-side Razorpay integration is configured.

Security notes:
- Do not add Razorpay secret keys to the frontend or .env variables exposed to Vite.
- The payment_transactions table is intentionally not writable by authenticated clients. A trusted server/webhook using a server-side secret must verify payment signatures and insert captured/refunded records.
- Maintenance mode is currently a saved configuration flag only; it does not block student access app-wide.
- Settings export is JSON only. Full database backup/restore is not implemented; use Supabase's supported backup/export facilities.
