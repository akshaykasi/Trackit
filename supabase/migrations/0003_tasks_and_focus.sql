-- ============================================================================
-- 0003 — Plan: to-do tasks + Pomodoro focus sessions
--
-- Adds the two tables behind the Plan page. A task belongs to one student;
-- a focus session belongs to the student and optionally to one of their
-- tasks (deleting the task keeps the session, just unlinks it).
--
-- Run in the Supabase SQL editor after 0001 and 0002. Safe to re-run.
-- ============================================================================

do $$ begin
  create type public.task_priority as enum ('low','medium','high');
exception when duplicate_object then null; end $$;

create table if not exists public.tasks (
  id           uuid primary key default gen_random_uuid(),
  student_id   uuid not null references public.profiles(id) on delete cascade,
  title        text not null check (length(trim(title)) > 0),
  notes        text,
  priority     public.task_priority not null default 'medium',
  due_on       date,
  completed    boolean not null default false,
  completed_at timestamptz,
  created_at   timestamptz not null default now()
);

create table if not exists public.focus_sessions (
  id               uuid primary key default gen_random_uuid(),
  student_id       uuid not null references public.profiles(id) on delete cascade,
  task_id          uuid references public.tasks(id) on delete set null,
  duration_seconds int not null check (duration_seconds > 0),
  completed_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index if not exists tasks_student_idx
  on public.tasks(student_id, completed, due_on);
create index if not exists focus_sessions_student_idx
  on public.focus_sessions(student_id, completed_at desc);

-- ---------------------------------------------------------------------------
-- RLS — each student only sees and writes their own rows
-- ---------------------------------------------------------------------------
alter table public.tasks          enable row level security;
alter table public.focus_sessions enable row level security;

drop policy if exists tasks_all_own on public.tasks;
create policy tasks_all_own on public.tasks for all to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());

drop policy if exists focus_sessions_all_own on public.focus_sessions;
create policy focus_sessions_all_own on public.focus_sessions for all to authenticated
  using (student_id = auth.uid())
  with check (
    student_id = auth.uid()
    and (
      task_id is null
      or exists (
        select 1 from public.tasks t
        where t.id = focus_sessions.task_id and t.student_id = auth.uid()
      )
    )
  );
