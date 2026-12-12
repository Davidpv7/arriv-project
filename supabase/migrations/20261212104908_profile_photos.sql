-- Profile photos (12 Dec 2026): people can now add, change and remove their photo.
-- Deleting a file through the storage API first looks it up, so owners need to be able to
-- read their own files' records. Without this, "Remove photo" cleared the profile but left
-- the file, still reachable by its public link. Photos stay public to view through their
-- link (as before); this only lets the owner see the list of their own files.
create policy "avatars: owner reads own files"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
