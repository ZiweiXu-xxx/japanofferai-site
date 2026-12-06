-- JapanOffer AI — Daily goals migration (Global Dashboard "今日目標" card)
-- Date: 2026-12-06
-- Run in: Supabase Dashboard -> SQL Editor (once, on the production project)
-- DO NOT run blindly: review the statements and back up first.
--
-- What it adds: two new tables for the dashboard's daily-goals feature.
--   daily_tasks — one row per user + day + task (tickable checklist)
--   user_goals  — one row per user + longer-term goal (optional target date)
--
-- The API (api/goals.js) reads/writes both tables through the service-role
-- key only. Until this file is run, GET /api/goals returns
-- 200 { ok: false, reason: "goals-table-missing" } and the frontend keeps
-- the card as "暫未接入" — nothing breaks.
--
-- Idempotent: safe to run twice (IF NOT EXISTS everywhere).
-- No existing table is altered. No data is deleted.
--
-- RLS: both tables are user-scoped (user_id = auth.uid()). Only the server
-- (service role key) may read/write them. RLS is enabled and no permissive
-- policy is created on purpose: the service role bypasses RLS, while the
-- public anon key gets no access at all. Same pattern as the Stripe billing
-- migration (supabase/migrations/20261127_stripe_billing.sql).

-- ---------------------------------------------------------------------------
-- 1. daily_tasks: today's checklist items.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.daily_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  task_date date NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- List one user's tasks for one day, in creation order.
CREATE INDEX IF NOT EXISTS daily_tasks_user_date_idx
  ON public.daily_tasks (user_id, task_date);

ALTER TABLE public.daily_tasks ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- 2. user_goals: longer-term goals (optional target date).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  target_date date,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.user_goals ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- Verification queries (run after applying, confirm the shape):
--   SELECT table_name, column_name, data_type, column_default
--     FROM information_schema.columns
--     WHERE table_schema = 'public'
--       AND table_name IN ('daily_tasks', 'user_goals')
--     ORDER BY table_name, ordinal_position;
--   SELECT tablename, rowsecurity FROM pg_tables
--     WHERE schemaname = 'public'
--       AND tablename IN ('daily_tasks', 'user_goals');
--   SELECT count(*) FROM public.daily_tasks;
--   SELECT count(*) FROM public.user_goals;
-- ---------------------------------------------------------------------------
