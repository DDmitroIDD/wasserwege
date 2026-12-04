-- Migration: atomic and idempotent point approval via RPC
-- Run manually in Supabase Dashboard -> SQL Editor (or via Supabase migrations).

ALTER TABLE public.access_points
  ADD COLUMN IF NOT EXISTS submitted_id UUID REFERENCES public.submitted_points(id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_access_points_submitted_id
  ON public.access_points(submitted_id);

CREATE OR REPLACE FUNCTION public.approve_point(p_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  UPDATE public.submitted_points
  SET status = 'approved'
  WHERE id = p_id AND status = 'pending';

  INSERT INTO public.access_points (name, lat, lng, photo_path, submitted_id)
  SELECT name, lat, lng, photo_path, id
  FROM public.submitted_points
  WHERE id = p_id AND status = 'approved'
  ON CONFLICT (submitted_id) DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_point(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_point(UUID) TO authenticated;
