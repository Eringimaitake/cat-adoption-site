-- qa / shop_products の書き込み(shop_products は閲覧も)を profiles.role = 'admin' のみに限定する。
-- 匿名サインインのユーザーも authenticated ロールになるため auth.role() 判定は使わない。
-- 匿名ユーザーには profiles 行が無く、host は role = 'host' なので、どちらも弾かれる。
begin;

-- ── qa ──(qa_public_read: SELECT 誰でも可 はそのまま)
drop policy if exists qa_auth_insert on public.qa;
drop policy if exists qa_auth_update on public.qa;
drop policy if exists qa_auth_delete on public.qa;

create policy "admin can insert qa" on public.qa
  for insert to authenticated
  with check (exists (select 1 from public.profiles
                      where profiles.id = (select auth.uid()) and profiles.role = 'admin'));

create policy "admin can update qa" on public.qa
  for update to authenticated
  using      (exists (select 1 from public.profiles
                      where profiles.id = (select auth.uid()) and profiles.role = 'admin'))
  with check (exists (select 1 from public.profiles
                      where profiles.id = (select auth.uid()) and profiles.role = 'admin'));

create policy "admin can delete qa" on public.qa
  for delete to authenticated
  using (exists (select 1 from public.profiles
                 where profiles.id = (select auth.uid()) and profiles.role = 'admin'));

-- ── shop_products ──
drop policy if exists "authenticated can view products"   on public.shop_products;
drop policy if exists "authenticated can insert products" on public.shop_products;
drop policy if exists "authenticated can update products" on public.shop_products;
drop policy if exists "authenticated can delete products" on public.shop_products;

create policy "admin can view products" on public.shop_products
  for select to authenticated
  using (exists (select 1 from public.profiles
                 where profiles.id = (select auth.uid()) and profiles.role = 'admin'));

create policy "admin can insert products" on public.shop_products
  for insert to authenticated
  with check (exists (select 1 from public.profiles
                      where profiles.id = (select auth.uid()) and profiles.role = 'admin'));

create policy "admin can update products" on public.shop_products
  for update to authenticated
  using      (exists (select 1 from public.profiles
                      where profiles.id = (select auth.uid()) and profiles.role = 'admin'))
  with check (exists (select 1 from public.profiles
                      where profiles.id = (select auth.uid()) and profiles.role = 'admin'));

create policy "admin can delete products" on public.shop_products
  for delete to authenticated
  using (exists (select 1 from public.profiles
                 where profiles.id = (select auth.uid()) and profiles.role = 'admin'));

commit;
