-- (2) event_applications / event_cat_applications
-- 閲覧・更新: 本人(user_id = auth.uid())か admin / 追加: host のみ(user_id = auth.uid()、status は pending)
-- status の変更: admin のみ(トリガーで強制。本人の UPDATE ポリシーは status 以外の列の編集用)
begin;

-- ── event_applications ──
drop policy if exists "authenticated can insert applications" on public.event_applications;
drop policy if exists "authenticated can view applications"   on public.event_applications;
drop policy if exists "authenticated can update applications" on public.event_applications;

create policy "owner or admin can view event applications" on public.event_applications
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (select 1 from public.profiles
               where profiles.id = (select auth.uid()) and profiles.role = 'admin')
  );

create policy "host can insert own event application" on public.event_applications
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and exists (select 1 from public.profiles
                where profiles.id = (select auth.uid()) and profiles.role = 'host')
  );

create policy "owner or admin can update event applications" on public.event_applications
  for update to authenticated
  using (
    user_id = (select auth.uid())
    or exists (select 1 from public.profiles
               where profiles.id = (select auth.uid()) and profiles.role = 'admin')
  )
  with check (
    user_id = (select auth.uid())   -- 本人は user_id を他人に付け替えられない
    or exists (select 1 from public.profiles
               where profiles.id = (select auth.uid()) and profiles.role = 'admin')
  );

-- status の変更は admin のみ。
-- アプリ(anon / authenticated ロール)からの変更だけを制限し、
-- Supabase ダッシュボードや service_role からの変更は従来どおり許可する。
create or replace function public.event_applications_guard_status()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.status is distinct from old.status
     and current_user in ('anon', 'authenticated')
     and not exists (select 1 from public.profiles
                     where profiles.id = auth.uid() and profiles.role = 'admin') then
    raise exception 'status can only be changed by admin'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists event_applications_guard_status on public.event_applications;
create trigger event_applications_guard_status
  before update on public.event_applications
  for each row execute function public.event_applications_guard_status();

-- ── event_cat_applications ──(親の event_applications の本人か admin)
drop policy if exists "applicant can insert"          on public.event_cat_applications;
drop policy if exists "applicant or admin can view"   on public.event_cat_applications;
drop policy if exists "applicant or admin can update" on public.event_cat_applications;
drop policy if exists "applicant can delete"          on public.event_cat_applications;

create policy "owner or admin can view event cat applications" on public.event_cat_applications
  for select to authenticated
  using (
    exists (select 1 from public.event_applications ea
            where ea.id = event_cat_applications.application_id and ea.user_id = (select auth.uid()))
    or exists (select 1 from public.profiles
               where profiles.id = (select auth.uid()) and profiles.role = 'admin')
  );

create policy "host can insert own event cat applications" on public.event_cat_applications
  for insert to authenticated
  with check (
    exists (select 1 from public.event_applications ea
            where ea.id = event_cat_applications.application_id and ea.user_id = (select auth.uid()))
    and exists (select 1 from public.profiles
                where profiles.id = (select auth.uid()) and profiles.role = 'host')
  );

create policy "owner or admin can update event cat applications" on public.event_cat_applications
  for update to authenticated
  using (
    exists (select 1 from public.event_applications ea
            where ea.id = event_cat_applications.application_id and ea.user_id = (select auth.uid()))
    or exists (select 1 from public.profiles
               where profiles.id = (select auth.uid()) and profiles.role = 'admin')
  )
  with check (
    exists (select 1 from public.event_applications ea
            where ea.id = event_cat_applications.application_id and ea.user_id = (select auth.uid()))
    or exists (select 1 from public.profiles
               where profiles.id = (select auth.uid()) and profiles.role = 'admin')
  );

-- 削除は従来どおり本人のみ(ロールを public → authenticated に絞るだけ)
create policy "owner can delete event cat applications" on public.event_cat_applications
  for delete to authenticated
  using (
    exists (select 1 from public.event_applications ea
            where ea.id = event_cat_applications.application_id and ea.user_id = (select auth.uid()))
  );

-- ── 追加: event_applications の削除 ──
-- 本人は status = 'pending' の自分の申込のみ、admin はすべて削除可能。
-- 紐づく event_cat_applications は外部キーの ON DELETE CASCADE で一緒に消える。
create policy "owner (pending only) or admin can delete event applications" on public.event_applications
  for delete to authenticated
  using (
    (user_id = (select auth.uid()) and status = 'pending')
    or exists (select 1 from public.profiles
               where profiles.id = (select auth.uid()) and profiles.role = 'admin')
  );

commit;
