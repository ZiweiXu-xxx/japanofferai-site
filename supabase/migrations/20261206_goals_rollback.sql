-- JapanOffer AI — Rollback for 20261206_goals.sql (daily goals)
-- Date: 2026-12-06
-- Run in: Supabase Dashboard -> SQL Editor, ONLY with the user's explicit
-- approval and after a backup. This drops both tables the goals migration
-- added (daily_tasks and user_goals). All tasks and goals stored in them
-- are lost.
--
-- The frontend keeps working after this rollback: GET /api/goals returns
-- 200 { ok: false, reason: "goals-table-missing" } and the dashboard card
-- goes back to "暫未接入".

DROP TABLE IF EXISTS public.daily_tasks;
DROP TABLE IF EXISTS public.user_goals;
