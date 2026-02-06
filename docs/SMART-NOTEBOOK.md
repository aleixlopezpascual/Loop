# Smart Notebook

The **Smart Notebook** (`/notebook`) is where users take personal notes with text, drawings, and images. Notes auto-save to Supabase when the user is logged in. Users can turn a note into a study guide (Gemini) or share it to the **Community** feed. This document describes the data model, editor behavior, and integration points.

---

## 1. Data model

### Note (`types.ts`)

- **id:** string (UUID from Supabase or generated for in-memory notes).
- **title:** string.
- **date:** string (e.g. `"Feb 6"`).
- **content:** string (plain text body).
- **attachments:** `AttachmentItem[]` (images and drawings, with optional position and size).

### AttachmentItem (`types.ts`)

Each attachment is an object (not a plain data URL) so the editor can store layout:

- **src:** string (data URL, e.g. `data:image/png;base64,...`).
- **width?:** number (pixels, used in editor).
- **height?:** number (pixels).
- **x?:** number (position from left, px).
- **y?:** number (position from top, px).

When `x`, `y`, `width`, or `height` are missing, the editor applies defaults (see below). Legacy notes stored as `attachments: string[]` in the database are normalized on read to `AttachmentItem[]` with only `src` set.

### Persistence

- **Table:** `notebooks` (Supabase). Columns: `id`, `user_id`, `title`, `date`, `content`, `attachments` (JSONB), `created_at`.
- **Read:** `notebookService.getNotebooks(userId)` and `communityService.getNotebookByCommunityNoteId(communityNoteId)` both normalize `attachments` (string or object with `src`) to `AttachmentItem[]`.
- **Write:** `createNotebook` and `updateNotebook` accept `attachments: AttachmentItem[]` and persist the array as JSON. No schema migration is required; existing `string[]` rows remain valid and are normalized when loaded.

---

## 2. Editor behavior (My Notes)

### Inputs

- **Title:** single-line text at the top.
- **Attachments:** drawings (canvas “Insert to Note”) and photos (camera or file upload). Each new attachment is appended with default size (200×200 px) and a default position so multiple items don’t overlap (simple grid: index → `x = (index % 3) * 220`, `y = Math.floor(index / 3) * 220`).
- **Body:** a large textarea below the attachments area.

### Drag and resize

- Each image/drawing is rendered inside a **react-rnd** box: draggable and resizable.
- **Position:** from `item.x` / `item.y`, or default by index if missing.
- **Size:** from `item.width` / `item.height`, or 200×200 if missing.
- **Constraints:** min 80×80 px, max 600×400 px; drag is bounded to the attachment container (`bounds="parent"`).
- **Callbacks:** `onDragStop` and `onResizeStop` update the attachment at that index in state (and thus in the next auto-save).

### Container height

The attachment area has no fixed minimum height. Its height is computed from the bounding box of all items: `max(item.y + item.height)` plus a small margin (16 px), so the textarea starts directly under the content and there is no large gap.

### Other actions

- **Rotate:** rotates the image 90° and updates `item.src` (dimensions unchanged).
- **Delete:** removes the attachment from the array.
- **Click (expand):** opens a fullscreen overlay with the image.

### Auto-save

When the user is logged in and Supabase is configured, changes to title, content, or attachments are debounced (2 s); then the note is either created or updated via `notebookService`. The payload always sends `attachments: AttachmentItem[]`.

---

## 3. Study guide generation

- **From current note:** “Turn into study guide” uses `title`, `content`, and `attachments.map(a => a.src)` to build the request. Only the data URLs are sent to Gemini; position/size are editor-only.
- **From viewed community note:** Same idea: `viewedNoteContent.attachments` is `AttachmentItem[]`; the code maps to `.src` before calling `dataUrlToAttachment` and `generateStudyMaterial`. Existing study guides for that notebook (by `source_notebook_id`) are reused when available.

---

## 4. Community

- **Sharing:** User saves the note, then uses “Share to Community” (modal: description, tags). The shared note is the one in the DB, including its `attachments` (full `AttachmentItem[]`).
- **Viewing:** When opening a community note, the app loads the notebook via `getNotebookByCommunityNoteId`. Attachments are normalized to `AttachmentItem[]` but displayed in a **simple grid** (no drag/resize). Images use `item.src`; expand and “Generate study guide from this note” work as above.

---

## 5. Files

| File                           | Role                                                                                                                             |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `types.ts`                     | `Note`, `AttachmentItem`.                                                                                                        |
| `services/notebookService.ts`  | getNotebooks, createNotebook, updateNotebook, deleteNotebook; normalizes attachments in `rowToNote`.                             |
| `services/communityService.ts` | getNotebookByCommunityNoteId; normalizes attachments when building the returned `Note`.                                          |
| `pages/SmartNotebook.tsx`      | Editor state (`AttachmentItem[]`), Rnd layout, default position/size, rotate/delete, auto-save, study guide and community flows. |

---

## 6. Dependencies

- **react-rnd** is used for draggable and resizable attachment boxes in the personal note editor only.
