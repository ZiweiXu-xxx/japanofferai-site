-- VION waitlist migration
-- Date: 2026-12-07
-- Run in: Supabase Dashboard -> SQL Editor (once, on the production project)
-- DO NOT run blindly: review the statements and back up first.
--
-- What it adds: the `vion_waitlist` table for the GENESIS EDITION launch
-- notice — one row per email, collected from the homepage form on
-- index.html and written by POST /api/waitlist (lib/handlers/waitlist.js).
-- The API writes with the service-role key (which bypasses RLS); the table
-- is never exposed directly to browser code.
--
-- RLS: enabled. There is deliberately NO policy on this table — no
-- anonymous or authenticated client may read or write it; only the
-- service-role key (used by the API) can touch it. There is NO open /
-- USING (true) policy on this table.
--
-- Idempotent: safe to run twice (IF NOT EXISTS / CREATE UNIQUE INDEX
-- IF NOT EXISTS). No existing data is changed: this only adds a new table.
-- Duplicate emails are rejected case-insensitively by the unique index on
-- lower(email); the API reports them as "already on the list".

CREATE TABLE IF NOT EXISTS public.vion_waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  source text NOT NULL DEFAULT 'index',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS vion_waitlist_email_lower_idx
  ON public.vion_waitlist (lower(email));

ALTER TABLE public.vion_waitlist ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- Verification queries (run after applying, confirm the shape):
--   SELECT column_name, data_type, column_default
--     FROM information_schema.columns
--     WHERE table_schema = 'public'
--       AND table_name = 'vion_waitlist'
--     ORDER BY ordinal_position;
--   SELECT tablename, rowsecurity FROM pg_tables
--     WHERE schemaname = 'public' AND tablename = 'vion_waitlist';
--   SELECT indexname FROM pg_indexes
--     WHERE schemaname = 'public' AND tablename = 'vion_waitlist';
--   SELECT policyname, cmd FROM pg_policies
--     WHERE schemaname = 'public' AND tablename = 'vion_waitlist';
--   -- expect: 4 columns; rowsecurity = t; 1 unique index; 0 policies.
-- ---------------------------------------------------------------------------
