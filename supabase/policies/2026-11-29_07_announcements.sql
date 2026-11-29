-- (7) announcements
-- 仮メールアドレスでの判定をやめ、profiles.role = 'admin' で判定する。
-- 閲覧("お知らせは誰でも閲覧可能")はそのまま。service_role は RLS を通らないので条件に含める必要はない。
begin;

drop policy if exists "お知らせの作成・変更は管理者のみ" on public.announcements;

create policy "admin can insert announcements" on public.announcements
  for insert to authenticated
  with check (exists (select 1 from public.profiles
                      where profiles.id = (select auth.uid()) and profiles.role = 'admin'));

create policy "admin can update announcements" on public.announcements
  for update to authenticated
  using      (exists (select 1 from public.profiles
                      where profiles.id = (select auth.uid()) and profiles.role = 'admin'))
  with check (exists (select 1 from public.profiles
                      where profiles.id = (select auth.uid()) and profiles.role = 'admin'));

create policy "admin can delete announcements" on public.announcements
  for delete to authenticated
  using (exists (select 1 from public.profiles
                 where profiles.id = (select auth.uid()) and profiles.role = 'admin'));

commit;
