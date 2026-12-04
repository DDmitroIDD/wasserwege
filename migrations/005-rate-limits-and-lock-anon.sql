-- Migration: create rate_limits table and lock down direct anon inserts
-- IMPORTANT: Run this AFTER deploying the `submit-point` Edge Function and setting
-- TURNSTILE_SECRET_KEY in Supabase Secrets, plus setting YOUR_TURNSTILE_SITE_KEY in index.html.
-- Otherwise anonymous point submissions will stop working until the Edge Function is live.

-- 1. Rate-limit log table (accessible ONLY by service_role inside Edge Function)
CREATE TABLE IF NOT EXISTS public.rate_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_ip_created
  ON public.rate_limits (ip_hash, created_at DESC);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.rate_limits FROM anon, authenticated;

-- 2. Lock down direct anon INSERT on submitted_points and point-photos
-- Edge Function `submit-point` (service_role) becomes the only path for anonymous submissions.
DROP POLICY IF EXISTS "submitted_points_anon_insert" ON public.submitted_points;
DROP POLICY IF EXISTS "anon_upload_photos" ON storage.objects;
