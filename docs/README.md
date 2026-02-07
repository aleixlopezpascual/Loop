# Leko docs

Documentation for the Leko codebase. [Back to main README](../README.md)

If the link does not open, open `README.md` at the repo root.

**Path:** `docs/CODEBASE.md` (open this file in your editor).

| Document                                           | Description                                                                                                    |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| [CODEBASE.md](CODEBASE.md)                         | Architecture, routes, state, AI integration, UI conventions, and guidelines for future work.                   |
| [AI-KEY-AND-PROXY.md](AI-KEY-AND-PROXY.md)         | Why the AI proxy was deactivated (rate limits/egress), client-exposed key, and demo/free-tier acceptance.      |
| [PARENT-TEACHER-CHAT.md](PARENT-TEACHER-CHAT.md)   | Parent–teacher messaging: threads, messages, delete conversation (same UI as My Notes), service API, tests.    |
| [MODELS.md](MODELS.md)                             | Gemini models, env overrides, fallbacks, and Gemini 3 thinking (mission generation and student interventions). |
| [USER-FLOWS.md](USER-FLOWS.md)                     | App user flows by role (anonymous, teacher, student, parent).                                                  |
| [QUIZ-RESULTS.md](QUIZ-RESULTS.md)                 | Quiz completion flow: score, review your answers, and Gemini 3–generated explanations.                         |
| [HACKATHON-DEPLOY.md](HACKATHON-DEPLOY.md)         | Deploy for a demo (Firebase, Vercel, Netlify); env vars and checklist.                                         |
| [HACKATHON-SUBMISSION.md](HACKATHON-SUBMISSION.md) | Gemini 3 Hackathon: Devpost write-up, architecture diagram, submission checklist, judging tips.                |
| [supabase/schema.sql](../supabase/schema.sql)      | Supabase tables, indexes, and RLS policies for Leko Classroom.                                                 |
