![Leko – Study smarter across tablet, phone, and desktop](assets/leko-hero.png)

# Leko

**Leko** is an AI-powered study application that **turns messy notes, photos, and textbooks into organized study plans** and clear, simple explanations. The app is built to be **personalized**: classroom content and explanations are **adapted to the class grade**, which the teacher sets when creating the class.

## What Leko can do

### AI Studio (input & processing)

You feed content into Leko in several ways: **paste a URL**, **paste text or notes**, **upload/scan a photo** (e.g. a notebook or textbook page), or **upload a video**. Leko then generates a **study plan** that includes:

- A **summary** and **structured outline**
- **Flashcards**
- **Mind map** (from the outline)
- **Practice quiz**
- **Activities** (hands-on tasks)
- Option to view the outline as a **presentation** (slide-by-slide)

All of this is tailored to the class grade (for classroom missions) and the chosen learning style.

### Study & customization tools

From the **Results** and **Toolkit** screens you can:

- **Translate** study material into another language
- **Share** (copy link) or **save for offline** use
- **Download** materials as PDFs: summary, flashcards, quiz, mind map, activities, or a **full guide** in one PDF
- For younger users: **Read aloud** (text-to-speech) for the summary
- Use the **Toolkit** to flip through flashcards, run the quiz, complete activities, or re-read the summary

### Smart Notebook

Besides AI-generated content, Leko has a **notebook** where you can:

- **Type** notes
- **Draw** (canvas with colors and brush sizes, then insert into the note)
- **Add photos** (camera or upload)
- **Record your voice** so the browser transcribes it into the note (when supported)
- **Move and resize** images and drawings in the note (drag to reposition, resize from the corners)

Notes **auto-save** after 2 seconds of no typing when you’re logged in and Supabase is configured (title, body, or attachments). You can also save manually, export as PDF, or (in the Community tab) share with others.

### Organization & focus

- **Weekly schedule (Planner):** Create **color-coded tasks** by subject and time. View by **day**, **week**, **month**, or **year**. **Drag and drop** tasks to reschedule (week view). Add and edit **subjects** (e.g. Math, Science) with custom colors.
- **Pomodoro timer:** Built into the layout (sidebar on desktop, header on mobile). Focus and break intervals; completed sessions are counted per day and can reward XP.

### Community

The **Community** section (inside the Notebook) lets you **browse notes shared by others**. You can share your own notes with a title and description (stored locally in this prototype).

### Ask Leko

**Ask Leko** is **voice or text Q&A** with Leko. In the **Voice** tab you ask questions out loud and get spoken answers (real-time with the Gemini Live API). In the **Text** tab you type questions and get replies from Gemini 3 Flash. Both use the current mission context. Voice sessions longer than 10 seconds are saved in your **Past Classes** history.

## How it works

1. **Set your profile** in **Settings**: name and email. Teachers set the **class grade** when creating a class, which drives how Leko adapts learning materials.
2. **Create study material** in **AI Studio** (Generator): paste a URL or text, upload/scan an image, or upload a video. Leko uses **Google Gemini** to produce the outline, flashcards, quiz, and activities.
3. **Use the Toolkit** to study: flashcards, mind map, quiz, activities, and summary. Download PDFs or open the **Presentation** view (teens and older).
4. **Plan your week** in the **Planner** and use the **Pomodoro** timer in the sidebar to stay focused.
5. **Take your own notes** in the **Notebook** (text, draw, photos, voice) and optionally share them in **Community**.
6. **Talk to Leko** in **Ask Leko** for voice or text Q&A.

## Run locally

**Prerequisites:** Node.js

1. **Install dependencies:**  
   `npm install`

2. **Set up Supabase (required for auth + database + storage):**
   - Create a Supabase project
   - Enable Email/Password auth and disable email confirmation
   - Create a public Storage bucket named `missions`
   - Run the schema in `supabase/schema.sql` from the SQL editor
   - Add Supabase env vars (see `.env.example`)

3. **Set your Gemini API key:**  
   Copy [.env.example](.env.example) to `.env.local` and add your key:

   ```bash
   GEMINI_API_KEY=your_key_here
   # Optional (if you prefer Vite-exposed env vars)
   VITE_GEMINI_API_KEY=
   # Optional override for the Live model
   GEMINI_LIVE_MODEL_ID=
   VITE_SUPABASE_URL=your_supabase_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   VITE_SUPABASE_STORAGE_BUCKET=missions
   ```

   Get a Gemini key at [Google AI Studio](https://aistudio.google.com/apikey) or, as an alternative, at [Google Cloud Console](https://console.cloud.google.com/) (enable Generative Language API, then create an API key).

4. **Start the app:**  
   `npm run dev`  
   Open [http://localhost:3000](http://localhost:3000).

## Deploy for a demo

To put Leko online quickly: use **Firebase Hosting** (recommended for Google hackathons), or **Vercel** / **Netlify**. Set `GEMINI_API_KEY` and Supabase env vars (for Firebase: build locally with `.env.local` then `firebase deploy`; for Vercel/Netlify: in the host's dashboard). Get a Gemini key from [Google AI Studio](https://aistudio.google.com/apikey) or [Google Cloud](https://console.cloud.google.com/) (Generative Language API → Credentials → API key). Full steps: **[docs/HACKATHON-DEPLOY.md](docs/HACKATHON-DEPLOY.md)**.

## Documentation

For developers and contributors: **architecture, routes, state, AI integration**, and conventions are documented in the **[docs](docs/)** folder.

- **[docs/CODEBASE.md](docs/CODEBASE.md)** – Architecture, routes, state, conventions (start here).
- **[docs/PARENT-TEACHER-CHAT.md](docs/PARENT-TEACHER-CHAT.md)** – Parent–teacher chat: threads, messages, delete conversation (same UI as My Notes), service API, and tests.
- **[docs/SMART-NOTEBOOK.md](docs/SMART-NOTEBOOK.md)** – Smart Notebook data model (Note, AttachmentItem), drag/resize of images and drawings, auto-save, and Community/study guide integration.
- **[docs/MODELS.md](docs/MODELS.md)** – Gemini models used (text and Live), env overrides, and fallback order.
- **[docs/LIVE-CLASS.md](docs/LIVE-CLASS.md)** – Ask Leko (voice and text) behavior and barge-in (interruption) handling.
