-- Supabase schema for Leo Classroom
-- Run in Supabase SQL editor

create extension if not exists "pgcrypto";

-- Profiles table linked to auth.users
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  role text not null check (role in ('TEACHER', 'STUDENT', 'PARENT')),
  avatar text,
  created_at bigint not null
);

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  grade text,
  subject text,
  teacher_id uuid not null references public.users(id) on delete cascade,
  join_code text not null unique,
  created_at bigint not null
);

create table if not exists public.class_members (
  id text primary key,
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null check (role in ('TEACHER', 'STUDENT')),
  joined_at bigint not null,
  unique (class_id, user_id)
);

create table if not exists public.missions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  teacher_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  evaluation_criteria text,
  evaluation_files jsonb,
  status text not null check (status in ('DRAFT', 'ASSIGNED')),
  due_date text,
  created_at bigint not null,
  updated_at bigint not null,
  content jsonb not null,
  source_url text,
  source_notes text,
  source_files jsonb
);

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  student_id uuid not null references public.users(id) on delete cascade,
  score integer not null,
  total integer not null,
  concepts jsonb not null,
  completed_at bigint not null
);

create table if not exists public.activity_submissions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  student_id uuid not null references public.users(id) on delete cascade,
  activity_index integer not null,
  response text not null,
  score integer not null,
  feedback text not null,
  created_at bigint not null,
  unique (mission_id, student_id, activity_index)
);

create table if not exists public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  class_id uuid references public.classes(id) on delete set null,
  mission_id uuid references public.missions(id) on delete set null,
  topic text not null,
  duration_ms integer not null,
  started_at bigint not null,
  ended_at bigint not null,
  transcript text,
  summary text
);

create table if not exists public.mission_progress (
  id text primary key,
  class_id uuid not null references public.classes(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  student_id uuid not null references public.users(id) on delete cascade,
  completed_activities integer[] not null,
  updated_at bigint not null,
  unique (mission_id, student_id)
);

create index if not exists idx_classes_teacher_id on public.classes(teacher_id);
create index if not exists idx_classes_join_code on public.classes(join_code);
create index if not exists idx_class_members_class_id on public.class_members(class_id);
create index if not exists idx_class_members_user_id on public.class_members(user_id);
create index if not exists idx_missions_class_id on public.missions(class_id);
create index if not exists idx_missions_created_at on public.missions(created_at desc);
create index if not exists idx_submissions_class_mission on public.submissions(class_id, mission_id);
create index if not exists idx_submissions_student on public.submissions(student_id);
create index if not exists idx_mission_progress_mission_student on public.mission_progress(mission_id, student_id);
create index if not exists idx_activity_submissions_mission on public.activity_submissions(mission_id);
create index if not exists idx_activity_submissions_student on public.activity_submissions(student_id);
create index if not exists idx_live_sessions_user on public.live_sessions(user_id);
create index if not exists idx_live_sessions_mission on public.live_sessions(mission_id);

-- Parent-student link and consent (COPPA-style)
create table if not exists public.parent_students (
  parent_id uuid not null references public.users(id) on delete cascade,
  student_id uuid not null references public.users(id) on delete cascade,
  consented_at bigint,
  consent_policy_version text,
  created_at bigint not null,
  primary key (parent_id, student_id)
);
create index if not exists idx_parent_students_parent_id on public.parent_students(parent_id);
create index if not exists idx_parent_students_student_id on public.parent_students(student_id);

-- Planner events (Class / Extracurricular / Sick Day / Doctor) – role-scoped
create table if not exists public.planner_events (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.users(id) on delete cascade,
  student_id uuid references public.users(id) on delete cascade,
  class_id uuid references public.classes(id) on delete cascade,
  type text not null check (type in ('CLASS', 'EXTRACURRICULAR', 'SICK_DAY', 'DOCTOR_APPOINTMENT')),
  title text not null,
  day text not null,
  hour integer not null,
  end_hour integer,
  all_day boolean default false,
  event_date text,
  created_at bigint not null
);
create index if not exists idx_planner_events_creator on public.planner_events(creator_id);
create index if not exists idx_planner_events_event_date on public.planner_events(event_date);
create index if not exists idx_planner_events_student on public.planner_events(student_id);
create index if not exists idx_planner_events_class on public.planner_events(class_id);

-- Parent invite for child sign-up (parent-initiated)
create table if not exists public.parent_invites (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.users(id) on delete cascade,
  child_email text not null,
  token text not null unique,
  child_name text,
  created_at bigint not null
);
create index if not exists idx_parent_invites_token on public.parent_invites(token);
create index if not exists idx_parent_invites_parent_id on public.parent_invites(parent_id);

-- Parent-teacher chat
create table if not exists public.parent_teacher_threads (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.users(id) on delete cascade,
  teacher_id uuid not null references public.users(id) on delete cascade,
  student_id uuid references public.users(id) on delete set null,
  created_at bigint not null,
  updated_at bigint not null,
  unique (parent_id, teacher_id, student_id)
);
create index if not exists idx_parent_teacher_threads_parent on public.parent_teacher_threads(parent_id);
create index if not exists idx_parent_teacher_threads_teacher on public.parent_teacher_threads(teacher_id);

create table if not exists public.parent_teacher_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.parent_teacher_threads(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  body text not null,
  created_at bigint not null
);
create index if not exists idx_parent_teacher_messages_thread on public.parent_teacher_messages(thread_id);

-- Notebooks: per-user notes (title, content, attachments)
create table if not exists public.notebooks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  date text not null,
  content text not null default '',
  attachments jsonb not null default '[]',
  created_at bigint not null
);
create index if not exists idx_notebooks_user_id on public.notebooks(user_id);

-- Study guides: persisted LekoResponse from notebook or generator
create table if not exists public.study_guides (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  content jsonb not null,
  source_notebook_id uuid references public.notebooks(id) on delete set null,
  created_at bigint not null
);
create index if not exists idx_study_guides_user_id on public.study_guides(user_id);
create index if not exists idx_study_guides_source_notebook on public.study_guides(source_notebook_id) where source_notebook_id is not null;

-- Community: shared notebook entries (students share from My Notes)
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

alter table public.users enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.missions enable row level security;
alter table public.submissions enable row level security;
alter table public.mission_progress enable row level security;
alter table public.activity_submissions enable row level security;
alter table public.live_sessions enable row level security;
alter table public.parent_students enable row level security;
alter table public.parent_invites enable row level security;
alter table public.parent_teacher_threads enable row level security;
alter table public.parent_teacher_messages enable row level security;
alter table public.planner_events enable row level security;
alter table public.notebooks enable row level security;
alter table public.study_guides enable row level security;
alter table public.community_notes enable row level security;
alter table public.community_note_likes enable row level security;

-- Helpers to avoid RLS recursion (SECURITY DEFINER = no RLS on subqueries)
create or replace function public.parent_can_see_class(p_parent_id uuid, p_class_id uuid)
returns boolean language sql security definer stable set search_path = public
as $$
  select exists (
    select 1 from public.class_members cm
    join public.parent_students ps on ps.student_id = cm.user_id and ps.parent_id = p_parent_id
    where cm.class_id = p_class_id
  );
$$;

create or replace function public.teacher_can_see_student(p_teacher_id uuid, p_student_id uuid)
returns boolean language sql security definer stable set search_path = public
as $$
  select exists (
    select 1 from public.class_members cm
    join public.classes c on c.id = cm.class_id and c.teacher_id = p_teacher_id
    where cm.user_id = p_student_id
  );
$$;

create or replace function public.parent_can_see_student(p_parent_id uuid, p_student_id uuid)
returns boolean language sql security definer stable set search_path = public
as $$
  select exists (
    select 1 from public.parent_students ps
    where ps.parent_id = p_parent_id and ps.student_id = p_student_id
  );
$$;

-- Users: self-access (teacher/parent visibility via helpers to avoid 500 on profile load)
create policy "Users can read own profile"
  on public.users for select
  using (auth.uid() = id);

create policy "Teachers can read student profiles in their classes"
  on public.users for select
  using (public.teacher_can_see_student(auth.uid(), id));

create policy "Parents can read linked student profiles"
  on public.users for select
  using (public.parent_can_see_student(auth.uid(), id));

create policy "Users can insert own profile"
  on public.users for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.users for update
  using (auth.uid() = id);

create policy "Parents can update linked student profiles"
  on public.users for update
  using (public.parent_can_see_student(auth.uid(), id))
  with check (public.parent_can_see_student(auth.uid(), id));

-- Classes: teachers manage, authenticated users read
create policy "Teachers can manage classes"
  on public.classes for all
  using (teacher_id = auth.uid())
  with check (teacher_id = auth.uid());

create policy "Authenticated users can read classes"
  on public.classes for select
  using (auth.uid() is not null);

create policy "Parents can read classes of linked students"
  on public.classes for select
  using (public.parent_can_see_class(auth.uid(), id));

-- Class members: students can join, teachers manage, students read own membership
create policy "Students can join classes"
  on public.class_members for insert
  with check (user_id = auth.uid());

create policy "Teachers can manage class members"
  on public.class_members for all
  using (
    exists (
      select 1 from public.classes
      where classes.id = class_members.class_id
      and classes.teacher_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.classes
      where classes.id = class_members.class_id
      and classes.teacher_id = auth.uid()
    )
  );

create policy "Students can read own memberships"
  on public.class_members for select
  using (user_id = auth.uid());

create policy "Parents can read class memberships of linked students"
  on public.class_members for select
  using (
    exists (
      select 1 from public.parent_students
      where parent_students.student_id = class_members.user_id
      and parent_students.parent_id = auth.uid()
    )
  );

-- Missions: teachers manage, members read
create policy "Teachers can manage missions"
  on public.missions for all
  using (teacher_id = auth.uid())
  with check (teacher_id = auth.uid());

create policy "Members can read missions"
  on public.missions for select
  using (
    exists (
      select 1 from public.class_members
      where class_members.class_id = missions.class_id
      and class_members.user_id = auth.uid()
    )
  );

create policy "Parents can read missions of linked students' classes"
  on public.missions for select
  using (public.parent_can_see_class(auth.uid(), missions.class_id));

-- Submissions: students manage own, teachers read
create policy "Students manage own submissions"
  on public.submissions for all
  using (student_id = auth.uid())
  with check (student_id = auth.uid());

create policy "Teachers read class submissions"
  on public.submissions for select
  using (
    exists (
      select 1 from public.classes
      where classes.id = submissions.class_id
      and classes.teacher_id = auth.uid()
    )
  );

create policy "Parents read linked students' submissions"
  on public.submissions for select
  using (
    exists (
      select 1 from public.parent_students
      where parent_students.student_id = submissions.student_id
      and parent_students.parent_id = auth.uid()
    )
  );

-- Mission progress: students manage own, teachers read
create policy "Students manage own progress"
  on public.mission_progress for all
  using (student_id = auth.uid())
  with check (student_id = auth.uid());

create policy "Teachers read class progress"
  on public.mission_progress for select
  using (
    exists (
      select 1 from public.classes
      where classes.id = mission_progress.class_id
      and classes.teacher_id = auth.uid()
    )
  );

create policy "Parents read linked students' progress"
  on public.mission_progress for select
  using (
    exists (
      select 1 from public.parent_students
      where parent_students.student_id = mission_progress.student_id
      and parent_students.parent_id = auth.uid()
    )
  );

-- Activity submissions: students manage own, teachers read
create policy "Students manage own activity submissions"
  on public.activity_submissions for all
  using (student_id = auth.uid())
  with check (student_id = auth.uid());

create policy "Teachers read activity submissions"
  on public.activity_submissions for select
  using (
    exists (
      select 1 from public.classes
      where classes.id = activity_submissions.class_id
      and classes.teacher_id = auth.uid()
    )
  );

create policy "Parents read linked students' activity submissions"
  on public.activity_submissions for select
  using (
    exists (
      select 1 from public.parent_students
      where parent_students.student_id = activity_submissions.student_id
      and parent_students.parent_id = auth.uid()
    )
  );

-- Live sessions: users manage own sessions
create policy "Users manage own live sessions"
  on public.live_sessions for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Notebooks: users manage own notebooks
create policy "Users manage own notebooks"
  on public.notebooks for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Notebooks: anyone authenticated can read a notebook that is shared to community
create policy "Authenticated users can read shared community notebooks"
  on public.notebooks for select
  using (
    auth.uid() is not null
    and exists (
      select 1 from public.community_notes cn
      where cn.notebook_id = notebooks.id
    )
  );

-- Study guides: users manage own study guides
create policy "Users manage own study guides"
  on public.study_guides for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Community notes: anyone authenticated can read; only author can insert/delete
create policy "Authenticated users can read community notes"
  on public.community_notes for select
  using (auth.uid() is not null);

create policy "Authors can insert own community notes"
  on public.community_notes for insert
  with check (user_id = auth.uid());

create policy "Authors can delete own community notes"
  on public.community_notes for delete
  using (user_id = auth.uid());

-- Community note likes: anyone authenticated can read; users manage own likes
create policy "Authenticated users can read community note likes"
  on public.community_note_likes for select
  using (auth.uid() is not null);

create policy "Users can insert own likes"
  on public.community_note_likes for insert
  with check (user_id = auth.uid());

create policy "Users can delete own likes"
  on public.community_note_likes for delete
  using (user_id = auth.uid());

-- Parent students: parents manage own links
create policy "Parents manage own parent_students"
  on public.parent_students for all
  using (parent_id = auth.uid())
  with check (parent_id = auth.uid());

-- Teachers can read parent_students for students in their classes (helper avoids recursion with class_members)
create policy "Teachers read parent_students for class students"
  on public.parent_students for select
  using (public.teacher_can_see_student(auth.uid(), student_id));

-- Planner events: students read events for themselves (student_id = me)
create policy "Students read own planner events"
  on public.planner_events for select
  using (student_id = auth.uid());

-- Students read class-level planner events for their classes
create policy "Students read planner events for their classes"
  on public.planner_events for select
  using (
    class_id is not null
    and exists (select 1 from public.class_members where class_members.class_id = planner_events.class_id and class_members.user_id = auth.uid())
  );

-- Teachers: select events for their classes, insert with own creator_id and class in their classes, update/delete own
create policy "Teachers select planner events for their classes"
  on public.planner_events for select
  using (
    class_id is not null
    and exists (select 1 from public.classes where classes.id = planner_events.class_id and classes.teacher_id = auth.uid())
  );

-- Teachers can also read events for students in their classes (e.g. parent-created events)
create policy "Teachers select planner events for their class students"
  on public.planner_events for select
  using (
    student_id is not null
    and exists (
      select 1 from public.class_members cm
      join public.classes c on c.id = cm.class_id
      where c.teacher_id = auth.uid() and cm.user_id = planner_events.student_id
    )
  );

create policy "Teachers insert planner events for their classes"
  on public.planner_events for insert
  with check (
    creator_id = auth.uid()
    and class_id is not null
    and exists (select 1 from public.classes where classes.id = planner_events.class_id and classes.teacher_id = auth.uid())
  );

create policy "Teachers update own planner events"
  on public.planner_events for update
  using (creator_id = auth.uid())
  with check (creator_id = auth.uid());

create policy "Teachers delete own planner events"
  on public.planner_events for delete
  using (creator_id = auth.uid());

-- Parents: select/insert/update/delete events for linked children where they are creator
create policy "Parents select planner events for linked children"
  on public.planner_events for select
  using (public.parent_can_see_student(auth.uid(), student_id));

-- Parents read class-level planner events for classes their linked children belong to
create policy "Parents read planner events for linked children classes"
  on public.planner_events for select
  using (
    class_id is not null
    and public.parent_can_see_class(auth.uid(), planner_events.class_id)
  );

create policy "Parents insert planner events for linked children"
  on public.planner_events for insert
  with check (creator_id = auth.uid() and public.parent_can_see_student(auth.uid(), student_id));

create policy "Parents update own planner events for linked children"
  on public.planner_events for update
  using (creator_id = auth.uid() and (student_id is null or public.parent_can_see_student(auth.uid(), student_id)))
  with check (creator_id = auth.uid());

create policy "Parents delete own planner events"
  on public.planner_events for delete
  using (creator_id = auth.uid());

-- Parent invites: parents manage own invites
create policy "Parents manage own parent_invites"
  on public.parent_invites for all
  using (parent_id = auth.uid())
  with check (parent_id = auth.uid());

-- Look up invite by token for child sign-up flow (unauthenticated). Use this instead of direct select.
drop function if exists public.get_parent_invite_by_token(text);
create or replace function public.get_parent_invite_by_token(invite_token text)
returns table (
  id uuid,
  parent_id uuid,
  parent_email text,
  child_email text,
  child_name text,
  created_at bigint
) language sql security definer set search_path = public
as $$
  select i.id, i.parent_id, u.email, i.child_email, i.child_name, i.created_at
  from public.parent_invites i
  left join public.users u on u.id = i.parent_id
  where i.token = invite_token;
$$;

-- Let the signed-in child complete the link (bypasses RLS; child cannot insert as parent).
create or replace function public.complete_parent_invite(invite_token text)
returns void language plpgsql security definer set search_path = public
as $$
declare
  v_parent_id uuid;
  v_student_id uuid;
  v_now bigint;
begin
  v_student_id := auth.uid();
  if v_student_id is null then
    raise exception 'Must be signed in to complete invite';
  end if;
  select i.parent_id into v_parent_id
  from public.parent_invites i
  where i.token = invite_token
  limit 1;
  if v_parent_id is null then
    raise exception 'Invalid or expired invite';
  end if;
  v_now := (extract(epoch from now()) * 1000)::bigint;
  insert into public.parent_students (parent_id, student_id, consented_at, consent_policy_version, created_at)
  values (v_parent_id, v_student_id, v_now, null, v_now)
  on conflict (parent_id, student_id) do update set consented_at = v_now;
end;
$$;

-- Parent-teacher threads: parent and teacher can read/write their threads
create policy "Parents manage own threads"
  on public.parent_teacher_threads for all
  using (parent_id = auth.uid())
  with check (parent_id = auth.uid());

create policy "Teachers manage threads where they are teacher"
  on public.parent_teacher_threads for all
  using (teacher_id = auth.uid())
  with check (teacher_id = auth.uid());

-- Parent-teacher messages: read/write if user can access thread
create policy "Parents manage messages in own threads"
  on public.parent_teacher_messages for all
  using (
    exists (
      select 1 from public.parent_teacher_threads
      where parent_teacher_threads.id = parent_teacher_messages.thread_id
      and parent_teacher_threads.parent_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.parent_teacher_threads
      where parent_teacher_threads.id = parent_teacher_messages.thread_id
      and parent_teacher_threads.parent_id = auth.uid()
    )
  );

create policy "Teachers manage messages in their threads"
  on public.parent_teacher_messages for all
  using (
    exists (
      select 1 from public.parent_teacher_threads
      where parent_teacher_threads.id = parent_teacher_messages.thread_id
      and parent_teacher_threads.teacher_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.parent_teacher_threads
      where parent_teacher_threads.id = parent_teacher_messages.thread_id
      and parent_teacher_threads.teacher_id = auth.uid()
    )
  );
