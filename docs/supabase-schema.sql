-- Supabase schema for Leo Classroom
-- Run in Supabase SQL editor

create extension if not exists "pgcrypto";

-- Profiles table linked to auth.users
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  role text not null check (role in ('TEACHER', 'STUDENT')),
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

alter table public.users enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.missions enable row level security;
alter table public.submissions enable row level security;
alter table public.mission_progress enable row level security;
alter table public.activity_submissions enable row level security;
alter table public.live_sessions enable row level security;

-- Users: self-access
create policy "Users can read own profile"
  on public.users for select
  using (auth.uid() = id);

create policy "Teachers can read student profiles in their classes"
  on public.users for select
  using (
    exists (
      select 1
      from public.class_members
      join public.classes on classes.id = class_members.class_id
      where class_members.user_id = users.id
      and classes.teacher_id = auth.uid()
    )
  );

create policy "Users can insert own profile"
  on public.users for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.users for update
  using (auth.uid() = id);

-- Classes: teachers manage, authenticated users read
create policy "Teachers can manage classes"
  on public.classes for all
  using (teacher_id = auth.uid())
  with check (teacher_id = auth.uid());

create policy "Authenticated users can read classes"
  on public.classes for select
  using (auth.uid() is not null);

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

-- Live sessions: users manage own sessions
create policy "Users manage own live sessions"
  on public.live_sessions for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
