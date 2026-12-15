# Backend configuration

The wallet assistant uses Groq's OpenAI-compatible Chat Completions API from
the backend. Set `GROQ_API_KEY` in the backend environment (never in the mobile
app) and optionally set `GROQ_MODEL`. See `.env.example` for the variable names.

The assistant uses the authenticated user's ID to query wallet data. It only
answers questions; it does not initiate transactions or change wallet data.
