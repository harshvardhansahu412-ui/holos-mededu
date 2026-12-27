HOLOS MedEdu — MedBuddy Tutor UI update

Added:
- MedBuddy AI Tutor navigation entry for signed-in students.
- Course, subject and explanation-language selectors.
- Professional responsive chat interface, quick prompt cards and clear conversation.
- Medical academic safety note.

Important limitation:
This update implements the interface only. It does NOT connect to an AI model or generate answers yet. The interface explicitly indicates "AI connection pending" and does not fabricate answers. To make it a real tutor, configure a secure server-side endpoint (Supabase Edge Function or trusted backend) that authenticates the user, enforces rate limits, and calls the chosen AI provider. Keep provider API keys server-side; never place them in Vite client environment variables.

Integration:
App.jsx imports MedBuddyTutor and adds a MedBuddy navigation item and render route.
No database migrations or existing student/admin data changes.
