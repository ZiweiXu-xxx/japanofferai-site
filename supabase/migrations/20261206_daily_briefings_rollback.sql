-- JapanOffer AI — Rollback for 20261206_daily_briefings.sql
-- Date: 2026-12-06
-- Run in: Supabase Dashboard -> SQL Editor, ONLY with the user's explicit
-- approval and after a backup. This drops the two tables the 2026-12-06
-- migration added. Any stored briefings and suggestions are lost.
--
-- Note: dropping the tables does not break the APIs — api/briefing.js
-- and api/ai-suggestions.js degrade to their in-memory day caches when
-- the tables are missing (they regenerate at most once per serverless
-- instance per day instead of once per day globally). The Dashboard
-- cards keep working either way.

DROP TABLE IF EXISTS public.daily_suggestions;
DROP TABLE IF EXISTS public.daily_briefings;
