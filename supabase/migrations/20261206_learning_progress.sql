-- JapanOffer AI — Learning progress migration
-- Date: 2026-12-06
-- Run in: Supabase Dashboard -> SQL Editor (once, on the production project)
-- DO NOT run blindly: review the statements and back up first.
--
-- What it adds: one row per user holding the whole english-3000 progress
-- object (mastered / unknown / studied / reviewed / day), synced from the
-- english-3000 site and read by the main site's GET /api/learning-progress
-- for the Global Dashboard "学习进度" card.
--
-- One row per user, upsert whole row (last-write-wins). The english-3000
-- site writes with the publishable (anon) key as the logged-in user; the
-- main-site API reads with the service-role key (which bypasses RLS).
--
-- RLS: enabled. Policies are strictly per-user (auth.uid() = user_id) —
-- a user can only ever read or write their own row. There is NO open /
-- USING (true) policy on this table.
--
-- Idempotent: safe to run twice (IF NOT EXISTS / DROP POLICY IF EXISTS).
-- No existing data is changed: this only adds a new table.
-- user_id references auth.users so deleting a user removes their row.

CREATE TABLE IF NOT EXISTS public.learning_progress (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  state jsonb NOT NULL,
  streak int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.learning_progress ENABLE ROW LEVEL SECURITY;

-- Each user may only touch their own row (select / insert / update).
DROP POLICY IF EXISTS learning_progress_select_own ON public.learning_progress;
CREATE POLICY learning_progress_select_own
  ON public.learning_progress FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS learning_progress_insert_own ON public.learning_progress;
CREATE POLICY learning_progress_insert_own
  ON public.learning_progress FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS learning_progress_update_own ON public.learning_progress;
CREATE POLICY learning_progress_update_own
  ON public.learning_progress FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Verification queries (run after applying, confirm the shape):
--   SELECT column_name, data_type, column_default
--     FROM information_schema.columns
--     WHERE table_schema = 'public'
--       AND table_name = 'learning_progress'
--     ORDER BY ordinal_position;
--   SELECT tablename, rowsecurity FROM pg_tables
--     WHERE schemaname = 'public' AND tablename = 'learning_progress';
--   SELECT policyname, cmd FROM pg_policies
--     WHERE schemaname = 'public' AND tablename = 'learning_progress';
-- ---------------------------------------------------------------------------
