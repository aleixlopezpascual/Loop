# Deploy Loop for a Hackathon Demo

Quick guide to get Loop live on your preferred host.

## 1. Get a Gemini API key

The app needs a **Gemini API key**. You can get one from [Google AI Studio](https://aistudio.google.com/apikey) or, as an alternative, from **Google Cloud**:

1. Go to [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a project.
3. Enable **Generative Language API**:  
   [Enable API](https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com) → open the link → **Enable**.
4. Create an API key:  
   **APIs & Services** → **Credentials** → **Create credentials** → **API key**.
5. (Optional) Restrict the key to “Generative Language API” and to your deploy URL for the demo.

Use this key as `GEMINI_API_KEY` below. The key is used in the client (see [AI-KEY-AND-PROXY.md](AI-KEY-AND-PROXY.md)).

## 2. Deploy to Firebase Hosting (recommended for Google hackathons)

You can host the app on **Firebase Hosting** (same Google account as Cloud/Gemini). Auth and data stay on **Supabase**; Firebase is only used to serve the static files.

1. **Install Firebase CLI** (one-time):  
   `npm install -g firebase-tools`  
   Then log in: `firebase login`.

2. **Initialize Hosting** (if not already):  
   In the project root run `firebase init hosting`.
   - “What do you want to use as your public directory?” → **dist**
   - “Single-page app?” → **No** (HashRouter doesn’t need rewrite rules)
   - “Overwrite index.html?” → **No**  
     The repo already includes a `firebase.json` that points to `dist`.

3. **Build with your env vars**  
   Firebase Hosting doesn’t inject env vars at build time, so build **locally** with your keys in `.env.local`:

   ```bash
   # .env.local already has GEMINI_API_KEY, VITE_SUPABASE_*, etc.
   npm run build
   ```

4. **Deploy**
   ```bash
   firebase deploy
   ```
   You’ll get a URL like `https://<project-id>.web.app`.

**Tip:** To avoid committing secrets, never commit `.env.local`. Use a separate key (e.g. a “demo” Gemini key) and keep `.env.local` only on your machine or in a secure CI secret if you add a deploy workflow later.

## 3. Alternative: Vercel

1. **Push your code to GitHub** (if you haven’t already).

2. **Import the project in Vercel**
   - Go to [vercel.com](https://vercel.com) and sign in (e.g. with GitHub).
   - **Add New** → **Project** → import your Loop repo.
   - Vercel will detect Vite; keep the default **Build Command** and **Output Directory** (`dist`).

3. **Set environment variables** (before or right after first deploy)  
   In the project → **Settings** → **Environment Variables**, add:

   | Name                           | Value                     | Notes                                     |
   | ------------------------------ | ------------------------- | ----------------------------------------- |
   | `GEMINI_API_KEY`               | Your Gemini API key       | Required for Generator, Ask Loop, etc.    |
   | `VITE_SUPABASE_URL`            | Your Supabase project URL | Required for auth and data                |
   | `VITE_SUPABASE_ANON_KEY`       | Your Supabase anon key    | Required                                  |
   | `VITE_SUPABASE_STORAGE_BUCKET` | `missions`                | If you use storage (e.g. Mission Builder) |

   Use the same values as in your local `.env.local`.  
   **Important:** Redeploy after adding or changing env vars (Vite bakes them at build time).

4. **Deploy**
   - Click **Deploy**. After the build, you get a URL like `https://loop-xxx.vercel.app`.
   - The app uses **HashRouter**, so all routes work under that URL (e.g. `https://loop-xxx.vercel.app/#/generator`).

**CLI option:** Install [Vercel CLI](https://vercel.com/docs/cli), run `vercel` in the project root, and add the same env vars when prompted or in the dashboard.

## 4. Alternative: Netlify

1. Push to GitHub, then go to [netlify.com](https://netlify.com) → **Add new site** → **Import an existing project**.
2. Build settings:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
3. Add the same env vars in **Site settings** → **Environment variables**:  
   `GEMINI_API_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_STORAGE_BUCKET`.
4. Deploy. Your site will be at `https://your-site-name.netlify.app`.

## 5. Demo checklist

- [ ] Gemini API key set (`GEMINI_API_KEY`) — from AI Studio or Google Cloud.
- [ ] Supabase env vars set so login and classrooms work.
- [ ] One redeploy after changing any env var.
- [ ] Test **Generator** (paste text or URL) and **Ask Loop** (voice and text) before the demo.
- [ ] If you use **Mission Builder** with uploads, ensure the `missions` storage bucket exists in Supabase and `VITE_SUPABASE_STORAGE_BUCKET=missions` is set.

## 6. If something breaks

- **“Missing Gemini API key”**  
  Env var not set or not available at build time. Set `GEMINI_API_KEY` in the host’s env and trigger a new deploy.

- **Auth or DB errors**  
  Check `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` and that your Supabase project is running and the app URL is allowed in Supabase Auth (e.g. in URL redirect list) if you use redirects.

- **AI Studio vs Google Cloud key**  
  Both work with this app. Section 1 describes the Google Cloud option; you can use either.
