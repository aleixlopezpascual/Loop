# Gemini 3 Hackathon – Submission Guide

This document helps you submit **Loop** to the [Gemini 3 Hackathon](https://gemini3.devpost.com) and align with the official rules and judging criteria.

---

## 1. Devpost “Gemini Integration” write-up (~200 words)

Copy the text below into the submission field that asks you to **describe the Gemini integration** and **which Gemini 3 features were used and how they are central** to the application.

---

**Loop is built on the Gemini 3 API.** We use **Gemini 3 Flash** (`gemini-3-flash-preview`) as the main text and multimodal model for almost all AI features. Study material generation turns text, URLs, images, and video into structured study guides (outline, flashcards, quiz, activities) with strict JSON output via `responseSchema`; content is adapted to the class grade and learning style. **Gemini 3 thinking** is enabled (1024-token budget) in two places where deeper reasoning matters: when teachers create missions in Mission Builder, and when generating personalized student intervention suggestions from report data. Quiz explanations after each test use Gemini 3 to explain why the correct answer is right and, when the student was wrong, what to remember. Mission Builder uses Gemini 3 for “Suggest” buttons (mission title and evaluation criteria) from lesson context. **Ask Loop** combines **Gemini Live** (real-time two-way voice) with **Gemini 3 Flash** in text mode for chat Q&A with mission context. Translation, revision, activity grading, and class insights all use the same Gemini 3 model. Gemini is central: without it, Loop would have no study generation, no voice tutor, and no adaptive explanations.

---

## 2. Architecture diagram (for Presentation / documentation)

Judging criteria ask for **documentation or an architectural diagram**. Below is a Mermaid diagram you can render in GitHub/GitLab or export to PNG and attach to the Devpost submission or README.

```mermaid
flowchart LR
  subgraph Users
    Student[Student]
    Teacher[Teacher]
  end

  subgraph LoopApp["Loop (React + Vite)"]
    Generator[Generator]
    MissionBuilder[Mission Builder]
    LiveClass[Ask Loop]
    Quiz[Quiz]
    Toolkit[Toolkit]
    Notebook[Smart Notebook]
  end

  subgraph Gemini["Google Gemini 3 API"]
    G3Text[Gemini 3 Flash\nText & Multimodal]
    G3Thinking[Gemini 3 Thinking\nMission + Interventions]
    Live[Gemini Live\nReal-time Voice]
  end

  subgraph Data
    Supabase[(Supabase\nAuth, DB, Storage)]
  end

  Student --> Generator
  Student --> LiveClass
  Student --> Quiz
  Student --> Toolkit
  Student --> Notebook
  Teacher --> MissionBuilder
  Teacher --> LiveClass

  Generator --> G3Text
  MissionBuilder --> G3Text
  MissionBuilder --> G3Thinking
  LiveClass --> G3Text
  LiveClass --> Live
  Quiz --> G3Text
  Toolkit --> G3Text
  Notebook --> G3Text

  LoopApp --> Supabase
```

**Caption for judges:** Loop uses **Gemini 3 Flash** for all text/multimodal generation (study guides, quiz explanations, grading, insights). **Gemini 3 thinking** is used for mission creation and student interventions. **Gemini Live** powers real-time voice in Ask Loop. Auth and data are in Supabase.

---

## 3. Submission requirements checklist

Use this list when filling out the Devpost form.

| Requirement                         | What to provide                                                                                                                                                         |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Project built with Gemini 3 API** | Yes – `gemini-3-flash-preview` in `services/geminiService.ts` and Live in `LiveClass.tsx`.                                                                              |
| **~200 word Gemini integration**    | Use the write-up in **Section 1** above.                                                                                                                                |
| **Public project link**             | URL to your deployed app (e.g. Firebase Hosting or Vercel). Must be **publicly accessible**. If the app requires login, add **Testing instructions** (see below).       |
| **URL to public code repository**   | Required if you don’t use an AI Studio link. Example: `https://github.com/your-username/Loop`.                                                                          |
| **Demo video**                      | Max **3 minutes**; upload to **YouTube** (or Vimeo); set to **public**; in **English** or with English subtitles. Show the app functioning on the intended platform(s). |
| **English**                         | App supports English; all submission text and video in English.                                                                                                         |

### Testing instructions for judges (if app requires login)

If your deployed app is behind login, the rules allow you to **include login credentials in testing instructions**. Add something like this to the Devpost “Testing instructions” or “How to test” field:

- **Demo URL:** [your deployed URL]
- **To try the app:** Sign up with any email/password (e.g. `judge@test.com` / `DemoPass123`) or use: [if you create a shared demo account, list it here].
- **Recommended flows:** (1) **Generator** – paste a Wikipedia URL or short text, click Generate, then open Results and Toolkit. (2) **Ask Loop** – open a mission or go to Ask Loop, try Voice (mic) and Text tab. (3) **Quiz** – from Results or Toolkit open the Test/Quiz, complete it, then see “Review your answers” with AI explanations.

---

## 4. Judging criteria – how Loop scores and how to improve

| Criterion                   | Weight | How Loop addresses it                                                                                                                                                    | Quick improvements                                                                                                                                                                                                                            |
| --------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Technical Execution**     | 40%    | Gemini 3 Flash for all text/multimodal; thinking for missions and interventions; Live for voice; structured schemas; tests; TypeScript.                                  | In README or submission, explicitly name “Gemini 3 API” and “gemini-3-flash-preview”. Ensure repo is clean, README has “Run locally” and “Deploy” so judges can verify it runs.                                                               |
| **Potential Impact**        | 20%    | Helps students and teachers: personalized study from messy inputs, classroom missions, quiz explanations, voice tutor.                                                   | Add 1–2 sentences in the Devpost description: who benefits (K–12/college students, teachers, parents) and what problem you solve (e.g. “turning any material into grade-adapted study plans and live Q&A”).                                   |
| **Innovation / Wow Factor** | 30%    | Multimodal (text, image, video) → full study plan; real-time voice + text in one flow; thinking for quality; grade-adapted content; Mission Builder with AI suggestions. | In the video and write-up, **lead with** the most impressive flow: e.g. “Upload a video or photo of your textbook → get a full study guide and quiz with AI explanations,” and “Talk to Leko with your voice or type – same mission context.” |
| **Presentation / Demo**     | 10%    | Docs in `/docs`, MODELS.md, CODEBASE.md.                                                                                                                                 | Add this **architecture diagram** (Section 2) to the submission or README. Keep video under 3 min: problem (30 s), main flows (Generator, Ask Loop, Quiz, Mission Builder) (1.5–2 min), tech (Gemini 3 + Live) (30 s).                        |

---

## 5. Demo video outline (under 3 minutes)

- **0:00–0:30** – Problem: “Students and teachers need to turn notes, links, and videos into structured study plans and get help in real time.”
- **0:30–1:45** – Main flows: (1) Generator: paste URL or upload image/video → study plan with flashcards, quiz, activities. (2) Ask Loop: show Voice (speak, get spoken answer) and Text (type, get reply). (3) Quiz: complete a few questions → “Review your answers” with Gemini-generated explanations.
- **1:45–2:30** – Optional: Mission Builder (teacher creates mission, Suggest title/criteria), or Smart Notebook “Turn into study guide.”
- **2:30–3:00** – Tech: “Built with the Gemini 3 API – Gemini 3 Flash for all generation and Gemini Live for voice. Code and docs in the repo.”

---

## 6. Quick links

- **Run locally:** [README.md](../README.md) – `npm install`, `.env.local` with `GEMINI_API_KEY` and Supabase vars, `npm run dev`.
- **Deploy:** [HACKATHON-DEPLOY.md](HACKATHON-DEPLOY.md).
- **Gemini models and thinking:** [MODELS.md](MODELS.md).
- **Routes and AI usage:** [CODEBASE.md](CODEBASE.md).
