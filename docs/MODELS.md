# Gemini models and fallbacks

Leko uses **Google Gemini** for all AI features. This document describes which models are used, how to override them, and the fallback behavior.

---

## 1. Text / multimodal model

Used for study material generation, translation, grading, class insights, student interventions, summaries, revisions, **Ask Leko text mode** (chat Q&A with mission context), and **Mission Builder autosuggest** (mission title and evaluation criteria in Step 2). Study material generation accepts **video input** in addition to text, URL, and images: teachers can add video in **Mission Builder**, and users can upload video in **Generator**. Video is sent as inline data; supported formats include `video/mp4` and `video/webm`. Very large videos may need the Gemini Files API or URL-based input in the future (inline limits are on the order of tens of MB).

| Setting      | Default                  | Override (env)      |
| ------------ | ------------------------ | ------------------- |
| **Model ID** | `gemini-3-flash-preview` | `GEMINI_TEXT_MODEL` |

- **Where it’s used:** `services/geminiService.ts` (all `generateContent` calls use this model).
- **No fallback list:** A single model ID is used. If the API rejects it (e.g. wrong name or quota), the call fails and the app shows the error.

---

## 2. Live (real-time voice) model

Used for the **Ask Leko** feature (voice mode): real-time two-way voice with Leko.

| Setting      | Default / fallbacks      | Override (env)         |
| ------------ | ------------------------ | ---------------------- |
| **Model ID** | See fallback order below | `GEMINI_LIVE_MODEL_ID` |

### Fallback order

The Live connection tries models in this order until one connects successfully:

1. **Env override** – `GEMINI_LIVE_MODEL_ID` (if set).
2. **`gemini-2.5-flash-native-audio-preview-12-2025`**
3. **`gemini-2.5-flash-native-audio-preview-09-2025`**
4. **`gemini-live-2.5-flash-native-audio`**

If the first model fails to connect (e.g. not available in your region or for your API key), the app automatically retries with the next candidate. If all fail, the user sees a connection error.

- **Where it’s defined:** `pages/LiveClass.tsx` → `getLiveModelCandidates()`.
- **Config:** Live uses `responseModalities: [AUDIO]` and a speech config (e.g. voice name). The same config is used for every candidate; only the model ID changes.

---

## 3. Gemini 3 thinking

**Gemini 3** supports extended “thinking” (reasoning) via a token budget. Leko enables a **small thinking budget** only for two flows where deeper reasoning improves quality:

| Flow                             | Where                                                                 | Budget      |
| -------------------------------- | --------------------------------------------------------------------- | ----------- |
| **Teacher creates mission**      | Mission Builder → `generateStudyMaterial(..., { useThinking: true })` | 1024 tokens |
| **Student report interventions** | Teacher/Parent report detail → `generateStudentInterventions(...)`    | 1024 tokens |

- **Constant:** `THINKING_BUDGET_SMALL = 1024` in `services/geminiService.ts`. All other `generateContent` calls use `thinkingBudget: 0` (thinking disabled).
- **Study material:** Thinking is enabled only when the **teacher** creates a mission in Mission Builder. The standalone Generator and SmartNotebook “Turn into study guide” do not pass `useThinking`, so they keep fast, non-thinking behavior.
- **Student interventions:** Personalized trend summary and intervention suggestions for a student always use the thinking budget so the model can reason over the report data.

---

## 4. Environment variables summary

| Variable               | Purpose                                                            | Required |
| ---------------------- | ------------------------------------------------------------------ | -------- |
| `GEMINI_API_KEY`       | API key for Gemini (AI Studio + Live)                              | Yes      |
| `GEMINI_TEXT_MODEL`    | Override text/multimodal model (default: `gemini-3-flash-preview`) | No       |
| `GEMINI_LIVE_MODEL_ID` | Preferred Live model; first in fallback list                       | No       |

See `.env.example` for a minimal template.

---

## 5. References

- **Text model usage:** `services/geminiService.ts` (constant `TEXT_MODEL`, all `ai.models.generateContent` calls).
- **Live model list and connection:** `pages/LiveClass.tsx` (`getLiveModelCandidates`, `connectWithModel`, `ai.live.connect`).
- **Build:** `vite.config.ts` injects the env vars above into the client build where needed.
