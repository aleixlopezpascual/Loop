<div align="center">
<img src="assets/leko-hero.png" alt="Leko – Study smarter across tablet, phone, and desktop" width="800" />
</div>

# Leko

**Leko** is an AI-powered study application that **turns messy notes, photos, and textbooks into organized study plans** and clear, simple explanations. The app is built to be **personalized**: content and explanations are **adapted to the user’s age group**, which you set during initial setup (Child 5–10, Preteen 11–14, Teen 15–18, Young Adult 18–25, or Adult).

## What Leko can do

### AI Studio (input & processing)

You feed content into Leko in three ways: **paste a URL**, **paste text or notes**, or **upload/scan a photo** (e.g. a notebook or textbook page). Leko then generates a **study plan** that includes:

- A **summary** and **structured outline**
- **Flashcards**
- **Mind map** (from the outline)
- **Practice quiz**
- **Activities** (hands-on tasks)
- Option to view the outline as a **presentation** (slide-by-slide)

All of this is tailored to the age group and learning style you chose in Settings.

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

Notes can be saved, exported as PDF, or (in the Community tab) shared with others.

### Organization & focus

- **Weekly schedule (Planner):** Create **color-coded tasks** by subject and time. View by **day**, **week**, **month**, or **year**. **Drag and drop** tasks to reschedule (week view). Add and edit **subjects** (e.g. Math, Science) with custom colors.
- **Pomodoro timer:** Built into the layout (sidebar on desktop, header on mobile). Focus and break intervals; completed sessions are counted per day and can reward XP.

### Community

The **Community** section (inside the Notebook) lets you **browse notes shared by others**, filtered by your age group. You can share your own notes with a title and description (stored locally in this prototype).

### Live Class

**Live Class** is a **real-time voice chat** with Leko. You ask questions out loud and get spoken answers from the AI. Sessions longer than 10 seconds are saved in your **Past Classes** history. Useful for quick explanations or practice.

## How it works

1. **Set your profile** in **Settings**: name, email, and **age group**. The age group drives how Leko writes (e.g. simpler language and more visuals for children, exam-style for teens).
2. **Create study material** in **AI Studio** (Generator): paste a URL or text, or upload/scan an image. Leko uses **Google Gemini** to produce the outline, flashcards, quiz, and activities.
3. **Use the Toolkit** to study: flashcards, mind map, quiz, activities, and summary. Download PDFs or open the **Presentation** view (teens and older).
4. **Plan your week** in the **Planner** and use the **Pomodoro** timer in the sidebar to stay focused.
5. **Take your own notes** in the **Notebook** (text, draw, photos, voice) and optionally share them in **Community**.
6. **Talk to Leko** in **Live Class** for real-time voice Q&A.

## Run locally

**Prerequisites:** Node.js

1. **Install dependencies:**  
   `npm install`

2. **Set your Gemini API key:**  
   Copy [.env.example](.env.example) to `.env.local` and add your key:

   ```bash
   GEMINI_API_KEY=your_key_here
   ```

   Get a key at [Google AI Studio](https://aistudio.google.com/apikey).

3. **Start the app:**  
   `npm run dev`  
   Open [http://localhost:3000](http://localhost:3000).

## Run in Google AI Studio

You can also run or deploy this app from [Google AI Studio](https://ai.studio/apps/drive/1WlA--ka7b3nfB386T4kTMmMqwC0dYitK).

<div align="center">
<img width="800" height="317" alt="Leko banner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

## Documentation

For developers and contributors: **architecture, routes, state, AI integration**, and conventions are documented in the **[docs](docs/)** folder. Start with **[docs/CODEBASE.md](docs/CODEBASE.md)** (open that path in your editor if the link doesn’t work).
