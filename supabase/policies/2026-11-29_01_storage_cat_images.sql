-- (1) storage: cat-images
-- 閲覧: 誰でも / アップロード: host・admin / 上書き・削除: アップロードした本人(owner_id)か admin
begin;

drop policy if exists "Allow Upload 1grqd73_0" on storage.objects;  -- INSERT  (誰でも)
drop policy if exists "Allow Upload 1grqd73_1" on storage.objects;  -- SELECT  (誰でも)
drop policy if exists "Allow Upload 1grqd73_2" on storage.objects;  -- UPDATE  (誰でも)
drop policy if exists "Allow Upload 1grqd73_3" on storage.objects;  -- DELETE  (誰でも)

create policy "cat-images: anyone can view" on storage.objects
  for select to public
  using (bucket_id = 'cat-images');

create policy "cat-images: host or admin can upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'cat-images'
    and exists (select 1 from public.profiles
                where profiles.id = (select auth.uid()) and profiles.role in ('host', 'admin'))
  );

create policy "cat-images: owner or admin can update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'cat-images'
    and (owner_id = (select auth.uid())::text
         or exists (select 1 from public.profiles
                    where profiles.id = (select auth.uid()) and profiles.role = 'admin'))
  )
  with check (
    bucket_id = 'cat-images'
    and (owner_id = (select auth.uid())::text
         or exists (select 1 from public.profiles
                    where profiles.id = (select auth.uid()) and profiles.role = 'admin'))
  );

create policy "cat-images: owner or admin can delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'cat-images'
    and (owner_id = (select auth.uid())::text
         or exists (select 1 from public.profiles
                    where profiles.id = (select auth.uid()) and profiles.role = 'admin'))
  );

commit;
