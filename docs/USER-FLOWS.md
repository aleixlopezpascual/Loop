# Leko – App user flows

High-level flows by role. Routes and components are in [CODEBASE.md](CODEBASE.md).

---

## Anonymous

- **Landing** (`/`) → “Enter Leko Classroom” → **Sign in** (`/auth`).
- **Sign in** (`/auth`) → Choose role (Teacher / Student / Parent), sign up or log in → redirect to role dashboard.
- **Parent invite** → Parent shares link `/#/auth?invite=<token>`. Child opens it → invite is loaded (email/name pre-filled), child signs up as Student → account is linked to parent in `parent_students`; redirect to `/student`.

---

## Teacher

- **Entry:** Log in → redirect to **Command Center** (`/teacher`).
- **Command Center:** List classes, create class, copy join codes. Open a class → **Class detail** (`/teacher/class/:classId`): missions, analytics.
- **New mission:** From class detail → “New mission” → **Mission builder** (`/teacher/class/:classId/mission/new`) → add concept, links, notes, files, or video as lesson material → generate and assign mission to class.
- **Student reports:** **Student reports** (`/teacher/reports`) → list students → **Report detail** (`/teacher/reports/student/:studentId`).
- **Chat with parents:** **Chat with parents** (`/teacher/chat`) → list threads (one per parent–teacher pair for a student) → open thread, send/receive messages.
- **Settings:** Profile, preferences (`/settings`).

---

## Student

- **Entry:** Log in (or complete parent invite sign-up) → redirect to **Mission Control** (`/student`).
- **Mission Control:** Join class (join code), list missions from joined classes. Open mission → **Mission detail** (`/student/mission/:missionId`) → start study (content, activities, progress).
- **Study tools:** **Toolkit** (flashcards, quiz, activities, etc.), **Notebook**, **Planner** (`/study-plan`), **Live** (voice), **Generator** (input → AI study guide) → **Results**.
- **Settings:** Profile, learning style (`/settings`).

---

## Parent

- **Entry:** Log in → redirect to **Parent dashboard** (`/parent`).
- **Dashboard:** “My children” list (linked students). **Add a child** → enter child email/name → create invite → copy/send link `/#/auth?invite=<token>`; child signs up and is linked.
- **Student reports:** **Student reports** (`/parent/reports`) → list linked children only → **Report detail** (`/parent/reports/student/:studentId`) (same page as teacher report, data scoped to parent’s children).
- **Chat with teachers:** **Chat with teachers** (`/parent/chat`) → list threads with teachers of linked students → open thread, send/receive messages.
- **Settings:** Profile (`/settings`).

---

## Summary

| Role    | Entry route | Main hubs                                                         |
| ------- | ----------- | ----------------------------------------------------------------- |
| Teacher | `/teacher`  | Classes, reports, parent chat                                     |
| Student | `/student`  | Missions, toolkit, notebook, planner, live, generator             |
| Parent  | `/parent`   | My children (+ invite), reports for linked children, teacher chat |

Cross-role: **Auth** handles sign-up, login, and parent-invite flow (token in URL → prefill → sign up as student → link to parent).
