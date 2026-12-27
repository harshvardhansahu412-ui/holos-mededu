HOLOS MedEdu - Payments & Revenue module update

Included:
- Live payment ledger loaded through admin_list_payment_transactions RPC.
- Revenue total based only on captured ledger records.
- Pending/authorized, failed and refunded transaction counts.
- Search by student ID, payment ID, order ID or transaction ID.
- Status filtering and filtered CSV export.
- Responsive toolbar and payment status badges.

Backend:
- This update uses the existing migration:
  supabase/migrations/005_v5_admin_settings_payments.sql
- If migration 005 has already been applied, no additional SQL is required for this UI update.
- The existing admin_list_payment_transactions RPC is used. No client-side insert/update/delete access to payment_transactions is added.
- No fake transactions are created. No Razorpay checkout is activated.
- Live payments still require a trusted server/Edge Function to create orders, verify Razorpay signatures, and record verified transactions.

Build verification:
- npm run build could not be completed in this environment because dependency installation did not finish and the local vite executable was unavailable.
- After extracting, run: npm install
- Then run: npm run build
