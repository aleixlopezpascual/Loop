# Leko – Codebase Documentation

This document helps developers and AI assistants work effectively in the Leko codebase. It describes architecture, patterns, key files, and conventions.

---

## 1. Project Overview

**Leko** is an AI-powered study companion that turns notes, URLs, and images into structured study guides (outlines, flashcards, quizzes, activities). The app now supports **teacher-led classrooms** and **student missions**. Classroom content adapts to the **grade assigned to the class** when teachers create it.

- **Origin:** Prototype from [Google AI Studio](https://ai.studio/apps/drive/1WlA--ka7b3nfB386T4kTMmMqwC0dYitK).
- **Stack:** React 19, TypeScript, Vite 6, React Router 7, Tailwind (CDN), **Supabase** (Auth, Postgres, Storage), **Google Gemini** (`@google/genai`), jsPDF, html2canvas, lucide-react.
- **Run:** `npm install` → set `GEMINI_API_KEY` + Supabase env vars in `.env.local` → `npm run dev` (port 3000).

---

## 2. Architecture Summary

| Layer           | Description                                                                                                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **State**       | Single React Context (`AppContext`) in `App.tsx`. No Redux/Zustand.                                                         |
| **Routing**     | `HashRouter` (AI Studio–friendly). Routes defined in `App.tsx`.                                                             |
| **Auth + DB**   | Supabase Auth + Postgres via `context/AuthContext.tsx` and `services/classroomService.ts`.                                  |
| **Layout**      | `Layout.tsx` wraps all routes: sidebar (desktop), bottom nav (mobile), Pomodoro widget.                                     |
| **AI**          | `services/geminiService.ts` – generate study material, translate; uses structured JSON schema.                              |
| **Persistence** | `localStorage` for profile, subjects, Pomodoro count/date. In-memory for history (notes, decks, AI results, live sessions). |

---

## 3. Routes and Pages (Active)

Only these routes are registered in `App.tsx`:

| Path                                  | Component           | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                   | `Home`              | Landing; CTA to auth or dashboards.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `/auth`                               | `Auth`              | Email/password signup & login with role selection.                                                                                                                                                                                                                                                                                                                                                                                                   |
| `/teacher`                            | `TeacherDashboard`  | Teacher command center (classes + join codes).                                                                                                                                                                                                                                                                                                                                                                                                       |
| `/teacher/class/:classId`             | `ClassDetail`       | Missions + analytics for a class.                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `/teacher/class/:classId/mission/new` | `MissionBuilder`    | Generate mission pack and assign to class (inputs: concept, URL, notes, files, or video).                                                                                                                                                                                                                                                                                                                                                            |
| `/student`                            | `StudentDashboard`  | Join class + mission list.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `/student/mission/:missionId`         | `MissionDetail`     | Mission summary + start study.                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `/generator`                          | `Generator`         | Input: text, URL, image, or video → calls Gemini → redirects to Results.                                                                                                                                                                                                                                                                                                                                                                             |
| `/results`                            | `Results`           | Displays `currentResult` (title, summary, outline, quick links to Toolkit/Presentation). Age-based UI (e.g. child "picture notes", teen+ outline, Read Aloud for kids, Export for YA).                                                                                                                                                                                                                                                               |
| `/toolkit`                            | `Toolkit`           | Hub for current/history study material: Flashcards, Mind Map, Test (quiz), Activities, Resume (summary). Share, Download (PDFs). Can open with `state: { tab: 'CARDS' \| 'MINDMAP' \| 'TEST' \| 'ACTIVITIES' \| 'SUMMARY' }`.                                                                                                                                                                                                                        |
| `/notebook`                           | `SmartNotebook`     | Personal notes (text, voice, draw, camera); images and drawings are **draggable and resizable**. **Auto-save** (debounced 2s) when logged in + Supabase; "Turn into study guide" and "Share to Community" from My Notes. **Community feed** (DB-backed): view shared notes, like, open to read full note and generate study guide. Teachers/parents see only Community. See [COMMUNITY.md](COMMUNITY.md) and [SMART-NOTEBOOK.md](SMART-NOTEBOOK.md). |
| `/live`                               | `LiveClass`         | Ask Leko: voice (Gemini Live API) or text (Gemini 3 Flash) Q&A with mission context; voice sessions saved to `liveHistory` if >10s.                                                                                                                                                                                                                                                                                                                  |
| `/study-plan`                         | `StudyPlan`         | Weekly planner: subjects (CRUD), tasks (day/hour), drag-drop (week view), Day/Week/Month/Year views.                                                                                                                                                                                                                                                                                                                                                 |
| `/quiz`                               | `Quiz`              | Standalone quiz from `currentResult.quiz`; after completion shows score and **Review your answers** with brief explanations generated by **Gemini 3** (`explainQuizResults`). Redirects if no current result.                                                                                                                                                                                                                                        |
| `/presentation`                       | `Presentation`      | Slide show from `currentResult.outline`; fullscreen.                                                                                                                                                                                                                                                                                                                                                                                                 |
| `/settings`                           | `Settings`          | Profile (name, email), learning style, offline toggle (UI only).                                                                                                                                                                                                                                                                                                                                                                                     |
| `/parent/chat`                        | `ParentTeacherChat` | Parents: list conversations with teachers, open thread, send messages; **delete conversation** (trash on hover, confirm/cancel, same as My Notes). See [PARENT-TEACHER-CHAT.md](PARENT-TEACHER-CHAT.md).                                                                                                                                                                                                                                             |
| `/teacher/chat`                       | `TeacherParentChat` | Teachers: list conversations with parents, open thread, send messages; **delete conversation** (same UI and flow as parent chat). See [PARENT-TEACHER-CHAT.md](PARENT-TEACHER-CHAT.md).                                                                                                                                                                                                                                                              |
| `*`                                   | `Navigate to "/"`   | Fallback.                                                                                                                                                                                                                                                                                                                                                                                                                                            |

**Unused pages (not in router):** `Activities.tsx`, `Community.tsx` (redirects to `/notebook`), `Creative.tsx`, `Flashcards.tsx`, `StudyTools.tsx`. Equivalent or richer functionality lives in **Toolkit** (Activities, Flashcards, Quiz) and **SmartNotebook** (Community tab).

---

## 4. State and Context

### 4.1 App state (`types.ts` → `AppState`)

- **userProfile:** name, email, avatar, age (drives age-based UI).
- **learningStyle:** VISUAL | PLAYFUL | STRUCTURED (passed to Gemini).
- **currentResult:** `LekoResponse | null` – latest AI study guide; drives Results, Quiz, Presentation, Toolkit content.
- **activeMission:** `Mission | null` – mission selected from class flows (student study).
- **isGenerating:** boolean for Generator loading.
- **aiHistory:** `LekoResponse[]` – past generations (Generator sidebar, Toolkit sidebar).
- **notebookHistory:** `Note[]`.
- **flashcardsHistory:** `FlashcardDeck[]` (mock data in initial state; not heavily used in current flows).
- **studyPlan:** `StudyTask[]` – planner tasks.
- **subjects:** `Subject[]` – used in StudyPlan (color + name).
- **liveHistory:** `LiveSession[]`.
- **gamification:** xp, level, streak, challenges, **pet** (PetState – name, stage, mood).
- **pomodoro:** timeLeft, isActive, mode (FOCUS/BREAK), completedCount.

### 4.2 Context API (`App.tsx`)

- **Consume:** `const { state, setResult, addNote, ... } = useContext(AppContext);`
- **Exports:** `AppContext` and default `App`. All setters and domain actions (add/delete note, task, subject, live session, Pomodoro, etc.) are on the context value.
- **Persistence:** `useEffect` hooks sync `userProfile`, `subjects`, Pomodoro count/date to `localStorage`. Keys: `leko_profile`, `leko_subjects`, `leko_pomodoro_date`, `leko_pomodoro_count`.

### 4.3 Important types (`types.ts`)

- **LekoResponse:** id, title, summary, outline (OutlinePoint[]), flashcards, studyPlan (day/tasks), activities, quiz?, timestamp.
- **OutlinePoint:** point, subpoints, visualKeyword (for child image placeholders).
- **AttachmentItem:** src (data URL), optional width, height, x, y (for Smart Notebook layout). See [SMART-NOTEBOOK.md](SMART-NOTEBOOK.md).
- **Note:** id, title, date, content, attachments (AttachmentItem[]).
- **CommunityNote:** id, notebookId, userId, authorName, title, description, tags, createdAt, likeCount, userLiked (feed item from DB).
- **StudyTask:** id, title, day, hour, subject, completed.
- **Subject:** name, color.

---

## 5. AI / Gemini Integration

- **File:** `services/geminiService.ts`.
- **API key:** From `process.env.GEMINI_API_KEY`/`process.env.API_KEY` (Vite injects from `.env.local`, supports `GEMINI_API_KEY` or `VITE_GEMINI_API_KEY`). The key is used in the client; there is no server-side proxy. See [AI-KEY-AND-PROXY.md](AI-KEY-AND-PROXY.md) for why the proxy was deactivated and the implications.
- **Model:** Gemini 3 for text/multimodal: `gemini-3-flash-preview` (override via `GEMINI_TEXT_MODEL`). Live (real-time voice) uses the Live API with a fallback list of Gemini 2.5 native-audio models; override via `GEMINI_LIVE_MODEL_ID`. **See [docs/MODELS.md](MODELS.md) for full model IDs, env vars, and fallback order.**
- **Gemini 3 thinking:** A small thinking budget (1024 tokens) is used only for **teacher mission creation** (Mission Builder calls `generateStudyMaterial` with `useThinking: true`) and **student report interventions** (`generateStudentInterventions`). All other flows use `thinkingBudget: 0`. See [MODELS.md](MODELS.md#3-gemini-3-thinking).
- **Main function:** `generateStudyMaterial(content, grade, learningStyle, imageBase64?)`:
  - Builds a system instruction that adapts to the provided class grade (tone, depth, vocabulary).
  - Sends text (+ optional image); returns parsed JSON matching `RESPONSE_SCHEMA` (title, summary, outline, flashcards, studyPlan, activities, quiz).
- **Translation:** `translateStudyMaterial(currentResult, targetLanguage)` – same schema, translated values.
- **Quiz explanations:** `explainQuizResults(questions, userAnswers)` – after the student completes a quiz, called with the quiz questions and the student’s chosen answers; returns one brief explanation per question (why the correct answer is correct, and optionally why a wrong choice was incorrect). Used on the Quiz page and in the Toolkit and StudyTools Test tabs. See [QUIZ-RESULTS.md](QUIZ-RESULTS.md).
- **Mission autosuggest:** In Mission Builder **Step 2 (Define evaluation)**, teachers see **Suggest** buttons next to **Mission name** and **Evaluation criteria**. `suggestMissionTitle(context)` and `suggestEvaluationCriteria(context)` use the same text model (no thinking) to return plain-text suggestions from lesson context (generated material or raw inputs from Step 1). Buttons are disabled when there is no context; errors surface via `stepError`.
- **Schema:** Strict `Type.OBJECT` with required fields; see `RESPONSE_SCHEMA` in file. Any new AI response shape should align with `LekoResponse` and this schema.

---

## 6. UI / Styling Conventions

- **Tailwind:** Via CDN in `index.html`; custom theme (leko colors, accent, fonts, keyframes).
- **Design tokens:**
  - Primary dark: `#001d3d` (nav, buttons, headings).
  - Brown/text: `#3e2723`.
  - Backgrounds: white, `#f0f2f5` (sidebars), `#f8fafc`.
  - Accent: yellow `#fbbf24`, green, purple in theme.
- **Fonts:** Inter (sans), Fredoka (display), Lora (serif) – from Google Fonts.
- **Layout:** Mobile-first; `md:` for sidebar, bottom "liquid glass" nav on mobile; main content in `max-w-6xl` or `max-w-3xl` where appropriate.
- **Components:** Reusable only `Layout.tsx` and `Pet.tsx`. Pet is the owl mascot (SVG); sizes xs/sm/md/lg/xl; mood HAPPY/SLEEPING/TALKING (beak animation when TALKING).

---

## 7. Key Files Quick Reference

| File                            | Role                                                                                                                                                                                                                                                                                            |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `App.tsx`                       | Context provider, initial state, persistence effects, all context actions, route list.                                                                                                                                                                                                          |
| `types.ts`                      | All shared TypeScript types and enums.                                                                                                                                                                                                                                                          |
| `components/Layout.tsx`         | Shell: sidebar nav, mobile bottom nav, Pomodoro widget, main content area.                                                                                                                                                                                                                      |
| `components/Pet.tsx`            | Owl avatar SVG.                                                                                                                                                                                                                                                                                 |
| `services/supabase.ts`          | Supabase client initialization.                                                                                                                                                                                                                                                                 |
| `services/communityService.ts`  | Community feed: getCommunityNotes, shareNotebookToCommunity, like/unlike, getNotebookByCommunityNoteId. See [COMMUNITY.md](COMMUNITY.md).                                                                                                                                                       |
| `services/classroomService.ts`  | Supabase Postgres access for classes, missions, submissions, progress.                                                                                                                                                                                                                          |
| `services/parentChatService.ts` | Parent–teacher threads and messages: getOrCreateThread, getThreadsForParent/Teacher, getMessages, sendMessage, deleteThread. See [PARENT-TEACHER-CHAT.md](PARENT-TEACHER-CHAT.md).                                                                                                              |
| `services/geminiService.ts`     | Gemini generate, translate, quiz-result explanations, and mission autosuggest (title + evaluation criteria); response schemas.                                                                                                                                                                  |
| `pages/MissionBuilder.tsx`      | Teacher mission creation: Step 1 (materials + generate), Step 2 (mission name, deadline, evaluation criteria; **Suggest** buttons call `suggestMissionTitle` / `suggestEvaluationCriteria`), Step 3 (review/edit), Step 4 (assign).                                                             |
| `pages/Generator.tsx`           | Form (URL, text, file/camera); calls `generateStudyMaterial`; pushes to history and navigates to Results.                                                                                                                                                                                       |
| `pages/Results.tsx`             | Renders currentResult; age-based layout (via `userProfile.age`); links to Toolkit tabs, Presentation; Translate, Share, Offline, Read Aloud (child), Export (YA).                                                                                                                               |
| `pages/Toolkit.tsx`             | Tabs: Flashcards, Mind Map, Test, Activities, Resume; history + offline docs; PDF downloads (summary, flashcards, quiz, mindmap, activities, full guide).                                                                                                                                       |
| `pages/SmartNotebook.tsx`       | Personal notes (voice, draw, camera); images/drawings **drag and resize** (react-rnd); **auto-save** (2s debounce) to Supabase; "Turn into study guide" and "Share to Community". Community feed (DB): view, like, open note, generate study guide. See [SMART-NOTEBOOK.md](SMART-NOTEBOOK.md). |
| `pages/LiveClass.tsx`           | Ask Leko: voice (Gemini Live, mic, playback, barge-in), text (Gemini 3 Flash chat); mission context; voice sessions appended to liveHistory if duration >10s. See [LIVE-CLASS.md](LIVE-CLASS.md).                                                                                               |
| `pages/StudyPlan.tsx`           | Subjects CRUD, tasks CRUD, calendar views, drag-drop.                                                                                                                                                                                                                                           |
| `vite.config.ts`                | Port 3000, host 0.0.0.0, env for API key, `@` alias to project root.                                                                                                                                                                                                                            |
| `index.html`                    | Tailwind script + config, import map for ESM, fonts.                                                                                                                                                                                                                                            |

---

## 8. Data Flow Highlights

1. **Create study guide:** Generator → `generateStudyMaterial()` → `setResult(result)` + push to `aiHistory` → navigate to Results.
2. **View/use content:** Results and Toolkit read `currentResult` or `activeItem` (Toolkit can use history item or offline doc). Quiz/Presentation use `currentResult` only.
3. **Planner:** StudyPlan uses `studyPlan` and `subjects` from context; add/edit/delete via context actions.
4. **Notes:** SmartNotebook uses `notebookHistory`; add/delete via context; **auto-save** (create or update) after 2s when user is logged in and Supabase is configured. **Community:** feed and likes from Supabase (`communityService`); share from My Notes; open note to read and generate study guide (reused from DB when available).
5. **Parent–teacher chat:** ParentTeacherChat / TeacherParentChat use `parentChatService` (threads, messages, **deleteThread**); conversation list with delete-on-hover and confirm/cancel, same pattern as My Notes. See [PARENT-TEACHER-CHAT.md](PARENT-TEACHER-CHAT.md).
6. **Ask Leko:** LiveClass uses Gemini Live (voice) or Gemini 3 Flash (text); on voice disconnect, optionally `addLiveSession()` with duration/topic.

---

## 9. Environment and Config

- **Env:** `.env.local` with `GEMINI_API_KEY` or `VITE_GEMINI_API_KEY`. Not committed (gitignore `*.local`). The Gemini key is client-exposed by design for this demo; see [AI-KEY-AND-PROXY.md](AI-KEY-AND-PROXY.md).
- **Supabase:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_STORAGE_BUCKET`.
- **Schema:** run `supabase/schema.sql` in the Supabase SQL editor to create tables + RLS.
- **Vite:** `define` injects `process.env.GEMINI_API_KEY`, `process.env.API_KEY`, and `process.env.GEMINI_LIVE_MODEL_ID` for client bundle.
- **metadata.json / requestFramePermissions:** Microphone, camera, geolocation (e.g. for AI Studio / embedding).

---

## 10. Guidelines for Future Work

- **New page:** Add route in `App.tsx` and nav item in `Layout.tsx` (`navItems`). Prefer existing patterns (context, Tailwind, mobile nav).
- **New state:** Prefer extending `AppState` and context in `App.tsx`; persist via `localStorage` in `useEffect` if needed.
- **New AI endpoint:** Add function in `geminiService.ts`; keep schema aligned with `types.ts` and existing response shape.
- **New type:** Add to `types.ts` and use across components/services.
- **Age-specific UI:** Use `state.userProfile.age` where needed (e.g. Results: child vs teen+ layout; Read Aloud for child; Export for YA).
- **Unused pages:** Activities, Community, Creative, Flashcards, StudyTools are not routed; use Toolkit and SmartNotebook as the source of truth for features, or refactor/remove the unused files.

This documentation should be updated when adding major features, new routes, or changing state shape or AI contract.
