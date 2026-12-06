-- JapanOffer AI — Rollback for 20261206_learning_progress.sql
-- Date: 2026-12-06
-- Run in: Supabase Dashboard -> SQL Editor, ONLY with the user's explicit
-- approval and after a backup. This drops the learning_progress table
-- (its per-user RLS policies go with it). All synced English progress is
-- lost from the cloud; progress still kept in each browser's localStorage
-- on the english-3000 site is unaffected, and the main-site Dashboard
-- "学习进度" card goes back to "暂未接入" (the API answers ok:false,
-- reason "no-progress-yet").

DROP TABLE IF EXISTS public.learning_progress;
