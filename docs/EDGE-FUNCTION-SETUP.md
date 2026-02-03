# Edge Function setup via Supabase Dashboard

This guide walks you through creating the **update-linked-student-auth** Edge Function using the Supabase Dashboard (no CLI).

## 1. Open Edge Functions

1. Go to [Supabase Dashboard](https://supabase.com/dashboard) and select your project.
2. In the left sidebar, click **Edge Functions**.

## 2. Create a new function

1. Click **Create a new function**.
2. **Name:** `update-linked-student-auth` (must match exactly – the app calls this name).
3. Click **Create function**.

## 3. Paste the code

1. In the editor, **delete any default code**.
2. Open this file in your repo:  
   `supabase/functions/update-linked-student-auth/index-dashboard.ts`
3. **Copy the entire file** (from the first comment to the last `});`).
4. Paste it into the Dashboard editor.
5. Save (e.g. **Deploy** or **Save** depending on the UI).

## 4. Add the secret (required)

The function needs the **service role** key to update a child’s auth email/password.

1. In the left sidebar go to **Project Settings** (gear icon).
2. Open **API**.
3. Under **Project API keys**, find **service_role** (secret). Click **Reveal** and copy it.
4. Go back to **Edge Functions**.
5. Open the **Secrets** tab (or **Project Settings → Edge Functions → Secrets**).
6. Add a secret:
   - **Name:** `SERVICE_ROLE_KEY` (do not use `SUPABASE_SERVICE_ROLE_KEY` – that prefix is reserved).
   - **Value:** the service_role key you copied.
7. Save.

`SUPABASE_URL` is usually provided automatically by Supabase for deployed functions. If your function fails with “SUPABASE_URL not set”, add a secret `SUPABASE_URL` with value `https://YOUR_PROJECT_REF.supabase.co`.

## 5. Deploy

1. In the Edge Function page, click **Deploy** (or **Save and deploy**).
2. Wait until the status is **Deployed** / **Active**.

## 6. Optional: custom JWT issuer

If you use a custom JWT issuer, add a secret:

- **Name:** `SB_JWT_ISSUER`
- **Value:** your issuer URL (e.g. `https://YOUR_PROJECT_REF.supabase.co/auth/v1`).

Otherwise you can skip this.

---

After this, the parent Settings flow (change child email/password) will call this function. No CLI needed.
