-- JapanOffer AI — Daily briefing + daily suggestions tables
-- Date: 2026-12-06
-- Run in: Supabase Dashboard -> SQL Editor (once, on the production project)
--   supabase/migrations/20261206_daily_briefings.sql
--
-- Used by:
--   api/briefing.js       -> public.daily_briefings (one row per UTC day)
--   api/ai-suggestions.js -> public.daily_suggestions (one row per user per UTC day)
--
-- Idempotent: safe to run twice (IF NOT EXISTS everywhere).
-- No existing table is altered. No data is deleted.
-- If the tables do not exist yet, both APIs degrade to an in-memory
-- day cache instead of failing — but the cache is lost when the
-- serverless instance is recycled, so run this migration for the
-- once-a-day guarantee to hold.

-- ---------------------------------------------------------------------------
-- 1. One AI daily briefing per UTC day.
--    `content` holds the briefing JSON plus its sources:
--      { headline, bullets[], marketNote, generatedAt, sources[] }
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.daily_briefings (
  date date PRIMARY KEY,
  content jsonb NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT now()
);

-- Only the server (service role key) may read/write briefings. RLS is
-- enabled and no permissive policy is created on purpose: the service role
-- bypasses RLS, while the public anon key gets no access at all. This
-- follows the same pattern as supabase/migrations/20261127_stripe_billing.sql.
ALTER TABLE public.daily_briefings ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- 2. One set of AI personalised suggestions per user per UTC day.
--    `content` holds the suggestions JSON plus generation meta:
--      { suggestions[], meta{}, generatedAt }
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.daily_suggestions (
  user_id uuid NOT NULL,
  date date NOT NULL,
  content jsonb NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, date)
);

CREATE INDEX IF NOT EXISTS daily_suggestions_user_id_idx
  ON public.daily_suggestions (user_id);

-- Same RLS pattern as daily_briefings above: service role only, no
-- permissive policy.
ALTER TABLE public.daily_suggestions ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- Verification queries (run after applying, confirm the shape):
--   SELECT table_name FROM information_schema.tables
--     WHERE table_schema = 'public'
--     AND table_name IN ('daily_briefings', 'daily_suggestions');
--   SELECT count(*) FROM public.daily_briefings;
--   SELECT count(*) FROM public.daily_suggestions;
-- ---------------------------------------------------------------------------
