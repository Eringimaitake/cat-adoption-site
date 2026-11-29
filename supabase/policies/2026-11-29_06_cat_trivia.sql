-- (6) cat_trivia
-- 閲覧: 誰でも("anyone can read trivia" はそのまま) / 追加・編集・削除: admin のみ
begin;

drop policy if exists "authenticated can manage trivia" on public.cat_trivia;

create policy "admin can insert trivia" on public.cat_trivia
  for insert to authenticated
  with check (exists (select 1 from public.profiles
                      where profiles.id = (select auth.uid()) and profiles.role = 'admin'));

create policy "admin can update trivia" on public.cat_trivia
  for update to authenticated
  using      (exists (select 1 from public.profiles
                      where profiles.id = (select auth.uid()) and profiles.role = 'admin'))
  with check (exists (select 1 from public.profiles
                      where profiles.id = (select auth.uid()) and profiles.role = 'admin'));

create policy "admin can delete trivia" on public.cat_trivia
  for delete to authenticated
  using (exists (select 1 from public.profiles
                 where profiles.id = (select auth.uid()) and profiles.role = 'admin'));

commit;
