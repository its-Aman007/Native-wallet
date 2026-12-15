# Backend configuration

The wallet assistant uses Groq's OpenAI-compatible Chat Completions API from
the backend. Set `GROQ_API_KEY` in the backend environment (never in the mobile
app) and optionally set `GROQ_MODEL`. See `.env.example` for the variable names.

The backend also needs `CLERK_SECRET_KEY` and a Clerk publishable key. It reads
`CLERK_PUBLISHABLE_KEY`, or falls back to the mobile app's
`EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`.

The assistant uses the authenticated user's ID to query wallet data. It only
answers questions; it does not initiate transactions or change wallet data.
