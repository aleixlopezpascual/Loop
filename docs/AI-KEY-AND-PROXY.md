# AI key and proxy (why the key is in the client)

This document explains why Loop uses the Gemini API key in the client instead of a server-side proxy, and what that means for this project.

## What changed

A **Supabase Edge Function** was previously used as a proxy so the Gemini API key stayed on the server. That proxy has been **deactivated**. The app no longer routes AI traffic through Supabase; there is no AI proxy Edge Function in the codebase (only the auth-related `update-linked-student-auth` function remains; see [EDGE-FUNCTION-SETUP.md](EDGE-FUNCTION-SETUP.md)).

## Why the proxy was deactivated

All AI traffic (request + response) was going through the Edge Function. That led to **high egress** and **rate limits** on the Supabase side. To avoid hitting those limits, the proxy was turned off. Gemini requests and responses now go directly between the browser and Google’s APIs.

## Implication: key in the client

The Gemini API key is now used in the **client**. It is supplied at build time via Vite (from `.env.local` as `GEMINI_API_KEY` or `VITE_GEMINI_API_KEY`) and injected into the bundle as `process.env.GEMINI_API_KEY`. The key is therefore **exposed** to anyone who inspects the deployed app (e.g. in the built JavaScript).

## Acceptance for this project

This is a **demo** app. The team intentionally uses **free-tier** keys only. The trade-off—exposed key, no server-side proxy—is accepted for that context. For production use with sensitive keys, you would want a backend or Edge Function proxy again (and to account for egress/rate limits in your hosting choice).

## How the key is supplied today

- **Local / build:** Put `GEMINI_API_KEY=your-key` (or `VITE_GEMINI_API_KEY`) in `.env.local`. Vite’s `define` in `vite.config.ts` injects it into the client bundle.
- **Setup details:** See [CODEBASE.md](CODEBASE.md) (Section 5 – AI / Gemini, Section 9 – Environment) and [HACKATHON-DEPLOY.md](HACKATHON-DEPLOY.md) for env vars and deploy steps.

## Text model fallbacks

All text/multimodal calls (study material, quiz explanations, translations, etc.) go through `services/geminiService.ts`, which uses a **list of models** instead of a single one. If the first model returns a **rate-limit** error (HTTP 429, `RESOURCE_EXHAUSTED`, or a message containing “rate limit” or “quota”), the service automatically retries with the next model in the list. Other errors are not retried.

**Order:** primary (see below) → `gemini-2.5-flash` → `gemini-2.5-flash-lite` → `gemma-3-27b-it`.

- **Primary model:** Set via `GEMINI_TEXT_MODEL` in `.env.local` (or `VITE_GEMINI_TEXT_MODEL`). Default is `gemini-3-flash-preview`. Only this first model is overridable; the fallback list is fixed in code.
- **When fallback is used:** Only when the API response is treated as a rate-limit error. A successful response from any model is returned; no fallback is tried.
- **When all fail:** If every model in the list returns a rate-limit error, the user sees: “The AI is temporarily rate limited. Please wait a few minutes and try again.”

This reduces failures when the primary model hits its free-tier RPM/TPM limits, since each model has its own quota in Google AI Studio.
