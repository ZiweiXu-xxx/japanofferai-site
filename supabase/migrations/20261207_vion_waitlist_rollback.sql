-- VION waitlist rollback
-- Date: 2026-12-07
-- Rolls back supabase/migrations/20261207_vion_waitlist.sql.
-- WARNING: drops the table and ALL waitlist emails in it. Back up first
-- (e.g. SELECT * FROM public.vion_waitlist) if the addresses are needed.

DROP TABLE IF EXISTS public.vion_waitlist;
