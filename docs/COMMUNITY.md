# Community Feed

Students can share notebook entries to a **Community feed** that all users (students, teachers, parents) can view. Notes are stored in the database, sorted by like count, and viewers can open a note to read it in full, expand images, and generate a study guide from it.

---

## 1. Overview

| Who                    | Can do                                                                                                                                                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Students**           | See **My Notes** and **Community** tabs in Notebook (`/notebook`). Share a saved note to Community from My Notes ("Share to Community" button). View community notes, like/unlike (one like per note), open a note to read full content and generate a study guide. |
| **Teachers / Parents** | See only the **Community** feed at `/notebook` (no My Notes). View and like notes; open a note to read it and generate a study guide. Cannot create or share notes.                                                                                                 |

- **Share action:** In **My Notes**, the "Share to Community" button (replaces the old PDF option) opens a modal to add a description and optional tags; the note must be saved first.
- **Feed:** Loaded from Supabase; sorted by like count (desc), then by creation date. Search filters client-side by title, description, and tags.
- **Viewer:** Clicking a card opens a read-only modal with full description, attachments (expandable images), and note body. "Generate study guide from this note" creates a study guide (or reuses one from DB) and navigates to the Toolkit.

---

## 2. Database

### Tables

**`community_notes`**

| Column        | Type   | Description                                  |
| ------------- | ------ | -------------------------------------------- |
| `id`          | uuid   | Primary key.                                 |
| `notebook_id` | uuid   | FK → `notebooks.id` (the shared note).       |
| `user_id`     | uuid   | FK → `users.id` (author).                    |
| `title`       | text   | Display title (from notebook or overridden). |
| `description` | text   | Author-written summary for the feed.         |
| `tags`        | text[] | Optional tags (e.g. "Science", "Grade 8").   |
| `created_at`  | bigint | Creation timestamp.                          |

**`community_note_likes`**

| Column              | Type   | Description                |
| ------------------- | ------ | -------------------------- |
| `user_id`           | uuid   | FK → `users.id`.           |
| `community_note_id` | uuid   | FK → `community_notes.id`. |
| `created_at`        | bigint | When the like was added.   |

- Primary key: `(user_id, community_note_id)` so each user can like a note at most once.

### RLS

- **community_notes:** Authenticated users can `SELECT`; only the author can `INSERT` and `DELETE`.
- **community_note_likes:** Authenticated users can `SELECT`; users can `INSERT`/`DELETE` only their own rows (like/unlike).
- **notebooks (extra policy):** Authenticated users can `SELECT` a notebook if it appears in `community_notes` (so anyone can read the content of a shared note in the viewer).

### SQL to run in Supabase

If you already have `notebooks` and `users`, run this in the Supabase SQL editor:

```sql
-- Community: shared notebook entries
create table if not exists public.community_notes (
  id uuid primary key default gen_random_uuid(),
  notebook_id uuid not null references public.notebooks(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  tags text[] not null default '{}',
  created_at bigint not null
);
create index if not exists idx_community_notes_created_at on public.community_notes(created_at desc);
create index if not exists idx_community_notes_user_id on public.community_notes(user_id);

-- One like per user per community note
create table if not exists public.community_note_likes (
  user_id uuid not null references public.users(id) on delete cascade,
  community_note_id uuid not null references public.community_notes(id) on delete cascade,
  created_at bigint not null,
  primary key (user_id, community_note_id)
);
create index if not exists idx_community_note_likes_note_id on public.community_note_likes(community_note_id);

alter table public.community_notes enable row level security;
alter table public.community_note_likes enable row level security;

-- Policies for community_notes and community_note_likes (see supabase/schema.sql)
-- Plus: allow read on notebooks when shared to community:
create policy "Authenticated users can read shared community notebooks"
  on public.notebooks for select
  using (
    auth.uid() is not null
    and exists (
      select 1 from public.community_notes cn
      where cn.notebook_id = notebooks.id
    )
  );
```

Full schema including all RLS policies is in `supabase/schema.sql`.

---

## 3. Code

| File                           | Role                                                                                                                                                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `services/communityService.ts` | `getCommunityNotes(userId?)`, `shareNotebookToCommunity(...)`, `likeCommunityNote`, `unlikeCommunityNote`, `getNotebookByCommunityNoteId(communityNoteId)`.                                                                    |
| `pages/SmartNotebook.tsx`      | My Notes vs Community tabs (students); Community-only view (teachers/parents); Share to Community modal; feed, search, like; viewer modal with full description, expandable images, and "Generate study guide from this note". |
| `components/Layout.tsx`        | "Community" nav item for Teacher and Parent linking to `/notebook`.                                                                                                                                                            |
| `types.ts`                     | `CommunityNote` (id, notebookId, userId, authorName, title, description, tags, createdAt, likeCount, userLiked).                                                                                                               |

### Study guide from a community note

- When the user clicks "Generate study guide from this note" in the viewer, the app first checks for an existing study guide for the **current user** with `source_notebook_id` = the viewed note’s notebook id (`getStudyGuideByNotebookId`). If one exists, it is opened in the Toolkit without calling the API.
- If none exists, `generateStudyMaterial` is called with the note’s title, content, and attachments; the result is saved with `source_notebook_id` set to that notebook id so future opens reuse it.

---

## 4. Tests

- **`tests/services/communityService.test.ts`**  
  Unit tests (with mocked Supabase) for:
  - `getCommunityNotes`: empty feed, feed with authors/likes and sort order, error handling.
  - `shareNotebookToCommunity`: notebook not found, success and returned shape.
  - `likeCommunityNote`: idempotent like (unique violation 23505 ignored).
  - `unlikeCommunityNote`: delete with correct args.
  - `getNotebookByCommunityNoteId`: not found, success and returned Note shape.

Run: `npm test -- --run tests/services/communityService.test.ts`
