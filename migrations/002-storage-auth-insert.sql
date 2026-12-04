-- APPLIED MANUALLY via Supabase (apply_migration: point_photos_auth_insert_policy). Kept here for the record.
-- For a fresh project: run in Supabase Dashboard -> SQL Editor after 001-storage-policy.sql.
-- Allows logged-in moderators (role authenticated) to upload photos via the submission form.

begin;

create policy "point-photos auth insert"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'point-photos');

commit;

-- Rollback:
-- drop policy "point-photos auth insert" on storage.objects;
