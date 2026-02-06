# Parent–Teacher Chat

Parent–teacher messaging: parents can chat with teachers of their linked students, and teachers can chat with parents of students in their classes. Threads are one per parent–teacher pair (optionally scoped to a student). Conversations can be **deleted** with the same UI and confirmation flow as **My Notes** in Smart Notebook.

---

## 1. Routes and pages

| Route           | Component           | Role    | Purpose                                                                            |
| --------------- | ------------------- | ------- | ---------------------------------------------------------------------------------- |
| `/parent/chat`  | `ParentTeacherChat` | PARENT  | List conversations with teachers; open thread; send messages; delete conversation. |
| `/teacher/chat` | `TeacherParentChat` | TEACHER | List conversations with parents; open thread; send messages; delete conversation.  |

Both pages are behind `RequireRole` in `App.tsx`. Layout links: parents see “Chat with teachers”, teachers see “Chat with parents”.

---

## 2. Data model

### 2.1 Supabase tables

- **`parent_teacher_threads`**
  - `id` (uuid, PK), `parent_id`, `teacher_id`, `student_id` (nullable), `created_at`, `updated_at`.
  - One row per parent–teacher (and optional student) combination.

- **`parent_teacher_messages`**
  - `id` (uuid, PK), `thread_id` (FK → `parent_teacher_threads.id` **ON DELETE CASCADE**), `sender_id`, `body`, `created_at`.
  - Deleting a thread removes all its messages.

RLS is applied so parents see only their threads and teachers only theirs. See `supabase/schema.sql`.

### 2.2 Types (`types.ts`)

- **`ParentTeacherThread`** – id, parentId, teacherId, studentId, createdAt, updatedAt.
- **`ParentTeacherThreadWithNames`** – extends thread with `teacherName` / `parentName` and `studentName` (from user profiles).
- **`ParentTeacherMessage`** – id, threadId, senderId, body, createdAt.

---

## 3. Service API (`services/parentChatService.ts`)

| Function                                                 | Purpose                                                            |
| -------------------------------------------------------- | ------------------------------------------------------------------ |
| `getOrCreateThread({ parentId, teacherId, studentId? })` | Find existing thread or create one; returns `ParentTeacherThread`. |
| `getThreadsForParent(parentId)`                          | Threads for the parent with teacher/student names.                 |
| `getThreadsForTeacher(teacherId)`                        | Threads for the teacher with parent/student names.                 |
| `getMessages(threadId, limit?)`                          | Messages in a thread, ordered by `created_at`.                     |
| `sendMessage({ threadId, senderId, body })`              | Insert message and bump thread `updated_at`.                       |
| **`deleteThread(threadId)`**                             | Delete thread (messages removed by CASCADE).                       |

All functions require Supabase; they use `requireSupabase()` and throw if the client is missing or an operation fails.

---

## 4. UI behaviour

### 4.1 Conversation list

- Left column: “Conversations” and a **New** action to start a thread with a teacher (parent) or parent (teacher).
- List shows each thread with the other party’s name and optional “re: &lt;student&gt;”.
- **URL:** `?thread=<threadId>` selects the current conversation; clearing it shows the empty state.

### 4.2 Delete conversation (same as My Notes)

- **Trash icon:** Shown only **on hover** over the conversation row (`opacity-0 group-hover:opacity-100`), right-aligned; red trash icon (`Trash2`), same styling as Smart Notebook.
- **First click (trash):** Enters “pending delete” for that thread: trash hides and a confirmation row appears: **“Confirm delete?”** + **Delete** (red) + **Cancel**.
- **Delete:** Calls `deleteThread(threadId)`, removes the thread from local state, and if the deleted thread was selected, clears the URL and message list. Errors surface in the existing error banner.
- **Cancel:** Clears “pending delete”; trash icon reappears on hover again.

Implementation mirrors `pages/SmartNotebook.tsx` (History list): `pendingDeleteNoteId` / `pendingDeleteThreadId`, confirm row with small pill buttons, and a delete handler that clears state and selection when the current item is deleted.

### 4.3 Message view and sending

- Right column: selected thread’s header (other party + optional student), scrollable message list, and a send form (input + send button). Messages are aligned by sender (current user right, other left).

---

## 5. Tests

- **`tests/services/parentChatService.test.ts`**
  - `deleteThread`: asserts Supabase `from("parent_teacher_threads").delete().eq("id", threadId)` is called and that a Supabase error is re-thrown.

- **`tests/pages/ParentTeacherChat.test.tsx`**
  - Mocks `parentChatService` and `classroomService`; asserts that the **deleteThread** mock is invoked with the correct thread id when the delete flow is used.

- **`tests/pages/TeacherParentChat.test.tsx`**
  - Same idea for the teacher side: mocks and **deleteThread** invocation with the correct thread id.

Full component tests that render the chat pages and simulate hover/click/confirm were not added so far to avoid test-runner hangs; the service and mock-invocation tests cover the delete API and its usage.

---

## 6. Related docs

- [USER-FLOWS.md](USER-FLOWS.md) – Parent “Chat with teachers” and Teacher “Chat with parents” flows.
- [CODEBASE.md](CODEBASE.md) – Routes table and key files (including `parentChatService.ts`).
- [SMART-NOTEBOOK.md](SMART-NOTEBOOK.md) – My Notes delete UI and confirmation pattern that chat delete mirrors.
