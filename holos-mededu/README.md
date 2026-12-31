# HOLOS MedEdu — Online V1 foundation

This is the React + Supabase starter for the HOLOS MedEdu platform. The initial subject library is intentionally limited to:
Anatomy, Physiology, Biochemistry, Pathology and Microbiology.

## 1. Requirements
- Node.js 20+
- A Supabase project
- npm

## 2. Configure Supabase
1. Open your Supabase project dashboard.
2. Open **SQL Editor** and run `supabase/migrations/001_initial_schema.sql`.
3. In **Project Settings → API**, copy the Project URL and publishable key.
4. Copy `.env.example` to `.env` and fill in:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (the publishable/anon key only)

Never put a service-role or secret key in a browser app.

## 3. Install and run
```bash
npm install
npm run dev
```
Open the local URL shown by Vite.

## 4. Create the first administrator
1. Sign up through the app using your own email.
2. In Supabase → Authentication → Users, find your user UUID.
3. In SQL Editor run:
```sql
update public.profiles
set role = 'admin'
where id = 'PASTE-YOUR-USER-UUID-HERE';
```
4. Sign out and sign back in. The Admin Panel navigation will appear.

Do not promote student accounts to admin unless you intend to grant content-management access.

## 5. Current build status
Included:
- HOLOS MedEdu branded responsive interface
- Student sign-up and sign-in
- Profile role lookup
- Five core subject sections
- Published PDF notes listing and signed PDF viewing
- Initial database schema and row-level security policies
- Private PDF storage bucket

Next implementation:
- Admin chapter and PDF upload forms
- MCQ authoring and timed quiz engine
- Attempt history and analytics
- Premium entitlements and payment integration

The app intentionally does not yet claim to provide live payment processing or a complete MCQ engine.
