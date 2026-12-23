-- شغّله مرة واحدة في SQL Editor بعد supabase_complete.sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-images','profile-images',false,5242880,array['image/png','image/jpeg','image/webp','image/gif']) on conflict (id) do nothing;
drop policy if exists profile_images_read on storage.objects;
create policy profile_images_read on storage.objects for select to authenticated
using (bucket_id = 'profile-images' and ((storage.foldername(name))[1] = auth.uid()::text
  or public.shares_active_session(((storage.foldername(name))[1])::uuid)));
drop policy if exists profile_images_add on storage.objects;
create policy profile_images_add on storage.objects for insert to authenticated
with check (bucket_id = 'profile-images' and (storage.foldername(name))[1] = auth.uid()::text);
grant update (avatar_path, cover_path) on public.profiles to authenticated;
