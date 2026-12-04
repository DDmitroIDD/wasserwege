-- Migration: full idempotent RLS and Storage policies for wasserwege
-- Matches scripts/rls-expected.md.
-- Run manually in Supabase Dashboard -> SQL Editor (take a DB backup first if data exists).

-- 1. Enable RLS on all public tables
ALTER TABLE public.submitted_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_waterways ENABLE ROW LEVEL SECURITY;

-- 2. Revoke dangerous table privileges from anon and authenticated
REVOKE TRUNCATE, TRIGGER, REFERENCES ON public.submitted_points, public.access_points, public.custom_waterways FROM anon, authenticated;

-- 3. submitted_points policies
-- anon: INSERT only with status = 'pending' (submission form); no SELECT/UPDATE/DELETE
-- authenticated: SELECT and UPDATE (moderation); no INSERT/DELETE
DROP POLICY IF EXISTS "submitted_points_anon_insert" ON public.submitted_points;
CREATE POLICY "submitted_points_anon_insert"
  ON public.submitted_points
  FOR INSERT
  TO anon
  WITH CHECK (status = 'pending');

DROP POLICY IF EXISTS "submitted_points_auth_select" ON public.submitted_points;
CREATE POLICY "submitted_points_auth_select"
  ON public.submitted_points
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "submitted_points_auth_update" ON public.submitted_points;
CREATE POLICY "submitted_points_auth_update"
  ON public.submitted_points
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 4. access_points policies
-- anon: SELECT only (public map)
-- authenticated: full CRUD
DROP POLICY IF EXISTS "access_points_anon_select" ON public.access_points;
CREATE POLICY "access_points_anon_select"
  ON public.access_points
  FOR SELECT
  TO anon
  USING (true);

DROP POLICY IF EXISTS "access_points_auth_select" ON public.access_points;
CREATE POLICY "access_points_auth_select"
  ON public.access_points
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "access_points_auth_insert" ON public.access_points;
CREATE POLICY "access_points_auth_insert"
  ON public.access_points
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "access_points_auth_update" ON public.access_points;
CREATE POLICY "access_points_auth_update"
  ON public.access_points
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "access_points_auth_delete" ON public.access_points;
CREATE POLICY "access_points_auth_delete"
  ON public.access_points
  FOR DELETE
  TO authenticated
  USING (true);

-- 5. custom_waterways policies
-- anon: SELECT only (public map)
-- authenticated: full CRUD
DROP POLICY IF EXISTS "custom_waterways_anon_select" ON public.custom_waterways;
CREATE POLICY "custom_waterways_anon_select"
  ON public.custom_waterways
  FOR SELECT
  TO anon
  USING (true);

DROP POLICY IF EXISTS "custom_waterways_auth_select" ON public.custom_waterways;
CREATE POLICY "custom_waterways_auth_select"
  ON public.custom_waterways
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "custom_waterways_auth_insert" ON public.custom_waterways;
CREATE POLICY "custom_waterways_auth_insert"
  ON public.custom_waterways
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "custom_waterways_auth_update" ON public.custom_waterways;
CREATE POLICY "custom_waterways_auth_update"
  ON public.custom_waterways
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "custom_waterways_auth_delete" ON public.custom_waterways;
CREATE POLICY "custom_waterways_auth_delete"
  ON public.custom_waterways
  FOR DELETE
  TO authenticated
  USING (true);

-- 6. Storage policies for private bucket point-photos
-- anon: INSERT only (submission form)
-- authenticated: SELECT (signed URLs in admin) and INSERT (submission form when logged in)
DROP POLICY IF EXISTS "anon_upload_photos" ON storage.objects;
CREATE POLICY "anon_upload_photos"
  ON storage.objects
  FOR INSERT
  TO anon
  WITH CHECK (bucket_id = 'point-photos');

DROP POLICY IF EXISTS "point-photos auth select" ON storage.objects;
CREATE POLICY "point-photos auth select"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'point-photos');

DROP POLICY IF EXISTS "point-photos auth insert" ON storage.objects;
CREATE POLICY "point-photos auth insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'point-photos');
