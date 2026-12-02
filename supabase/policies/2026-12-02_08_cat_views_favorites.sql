-- (8) 猫ごとの閲覧数・お気に入り数
-- ・cats.view_count     : increment_cat_view(p_cat_id) 経由でのみ +1（未ログインでも呼べる）
-- ・cats.favorite_count : cat_favorites への INSERT / DELETE をトリガーで増減
-- ・cat_favorites       : 本人の行だけ SELECT / INSERT / DELETE 可（UPDATE 不可）。誰が何をお気に入りにしたかは本人以外に見えない
-- ・view_count / favorite_count はアプリ・Web（anon / authenticated）から直接書き換えられない
--   （host が自分の猫を UPDATE できるポリシーがあっても、トリガーで元の値に戻す）
-- cats.id は integer 系のため cat_id / p_cat_id は bigint（int4 / int8 どちらの cats.id も参照可能）
begin;

-- ── 1. カウント列 ────────────────────────────────────────────
alter table public.cats
  add column if not exists view_count     integer not null default 0,
  add column if not exists favorite_count integer not null default 0;

-- ── 2. カウント列の直接書き換え防止 ──────────────────────────
-- SECURITY INVOKER（既定）で作成し、current_user で「API から直接か」を判定する。
-- 下の SECURITY DEFINER 関数・トリガーから更新した場合は current_user が関数の所有者になるため通過する。
create or replace function public.protect_cat_counters()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.view_count := 0;
      new.favorite_count := 0;
    else
      -- エラーにはせず元の値に戻す（編集フォームが古い値を送っても保存は失敗させない）
      new.view_count := old.view_count;
      new.favorite_count := old.favorite_count;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_cat_counters on public.cats;
create trigger protect_cat_counters
  before insert or update on public.cats
  for each row execute function public.protect_cat_counters();

-- ── 3. 閲覧数 +1 ─────────────────────────────────────────────
create or replace function public.increment_cat_view(p_cat_id bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.cats set view_count = view_count + 1 where id = p_cat_id;
$$;

revoke all on function public.increment_cat_view(bigint) from public;
grant execute on function public.increment_cat_view(bigint) to anon, authenticated;

-- ── 4. お気に入り ────────────────────────────────────────────
create table if not exists public.cat_favorites (
  id         uuid primary key default gen_random_uuid(),
  cat_id     bigint not null references public.cats(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (cat_id, user_id)
);

create index if not exists cat_favorites_user_id_idx on public.cat_favorites (user_id);

alter table public.cat_favorites enable row level security;

revoke all on public.cat_favorites from anon, authenticated;
grant select, insert, delete on public.cat_favorites to authenticated;

create policy "users can view own favorites" on public.cat_favorites
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "users can add own favorites" on public.cat_favorites
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "users can remove own favorites" on public.cat_favorites
  for delete to authenticated
  using (user_id = (select auth.uid()));
-- UPDATE ポリシーは作らない（権限も付与しない）

-- ── 5. favorite_count の増減 ─────────────────────────────────
create or replace function public.sync_cat_favorite_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.cats set favorite_count = favorite_count + 1 where id = new.cat_id;
    return new;
  else
    update public.cats set favorite_count = greatest(favorite_count - 1, 0) where id = old.cat_id;
    return old;
  end if;
end;
$$;

revoke all on function public.sync_cat_favorite_count() from public, anon, authenticated;

drop trigger if exists sync_cat_favorite_count on public.cat_favorites;
create trigger sync_cat_favorite_count
  after insert or delete on public.cat_favorites
  for each row execute function public.sync_cat_favorite_count();

commit;
