-- ============================================================================
-- 0004 — Editable track topics
--
-- Default curriculum lives in code (src/lib/tracks.ts) and is keyed by its
-- array index in topic_progress. These tables add the missing pieces without
-- disturbing that mapping:
--   • custom_topics        — extra topics a student adds
--   • hidden_topics        — default indices the student removed (progress kept)
--   • custom_topic_progress — completion for custom topics
--
-- Run in the Supabase SQL editor after 0001, 0002 and 0003. Safe to re-run.
-- ============================================================================

create table if not exists public.custom_topics (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  track      public.prep_track not null,
  name       text not null check (length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

create table if not exists public.hidden_topics (
  student_id  uuid not null references public.profiles(id) on delete cascade,
  track       public.prep_track not null,
  topic_index int not null check (topic_index >= 0),
  primary key (student_id, track, topic_index)
);

create table if not exists public.custom_topic_progress (
  student_id uuid not null references public.profiles(id) on delete cascade,
  topic_id   uuid not null references public.custom_topics(id) on delete cascade,
  primary key (student_id, topic_id)
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create unique index if not exists custom_topics_student_track_name_idx
  on public.custom_topics(student_id, track, lower(name));
create index if not exists custom_topics_student_track_idx
  on public.custom_topics(student_id, track, created_at);

-- ---------------------------------------------------------------------------
-- RLS — students only see and write their own topic customisations
-- ---------------------------------------------------------------------------
alter table public.custom_topics        enable row level security;
alter table public.hidden_topics        enable row level security;
alter table public.custom_topic_progress enable row level security;

drop policy if exists custom_topics_all_own on public.custom_topics;
create policy custom_topics_all_own on public.custom_topics for all to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());

drop policy if exists hidden_topics_all_own on public.hidden_topics;
create policy hidden_topics_all_own on public.hidden_topics for all to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());

drop policy if exists custom_topic_progress_all_own on public.custom_topic_progress;
create policy custom_topic_progress_all_own on public.custom_topic_progress for all to authenticated
  using (student_id = auth.uid())
  with check (
    student_id = auth.uid()
    and exists (
      select 1 from public.custom_topics t
      where t.id = custom_topic_progress.topic_id and t.student_id = auth.uid()
    )
  );
