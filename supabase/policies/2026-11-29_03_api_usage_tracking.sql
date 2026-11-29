-- (3) api_usage_tracking
-- テーブルへの直接の追加・更新を禁止し、check_and_increment_api_usage 経由でのみ加算する。
-- 現状この関数は SECURITY INVOKER(呼び出し元の権限で動く)ため、SECURITY DEFINER に変更する。
begin;

drop policy if exists "anyone can insert usage" on public.api_usage_tracking;
drop policy if exists "anyone can update usage" on public.api_usage_tracking;
-- "anyone can read usage"(SELECT)はそのまま

revoke insert, update, delete, truncate on public.api_usage_tracking from anon, authenticated;

alter function public.check_and_increment_api_usage(text, integer)
  security definer
  set search_path = public, pg_temp;

-- アプリは未ログイン(anon)でも動物病院検索を呼ぶため、実行権限は anon / authenticated に残す
revoke execute on function public.check_and_increment_api_usage(text, integer) from public;
grant  execute on function public.check_and_increment_api_usage(text, integer) to anon, authenticated, service_role;

-- ── 追加: 1日の上限値を関数内に固定(30) ──
-- 引数 p_daily_limit はアプリとの互換のため残すが、値は無視する。
create or replace function public.check_and_increment_api_usage(p_api_name text, p_daily_limit integer)
returns table(allowed boolean, current_count integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  c_daily_limit constant integer := 30;  -- 引数の p_daily_limit は使わない
  v_count integer;
begin
  insert into public.api_usage_tracking (api_name, usage_date, request_count)
  values (p_api_name, current_date, 0)
  on conflict (api_name, usage_date) do nothing;

  update public.api_usage_tracking
  set request_count = request_count + 1,
      updated_at = now()
  where api_name = p_api_name
    and usage_date = current_date
    and request_count < c_daily_limit
  returning request_count into v_count;

  if v_count is null then
    select request_count into v_count
    from public.api_usage_tracking
    where api_name = p_api_name and usage_date = current_date;
    return query select false, v_count;
  else
    return query select true, v_count;
  end if;
end;
$function$;

-- create or replace では権限は維持されるが、念のため再設定
revoke execute on function public.check_and_increment_api_usage(text, integer) from public;
grant  execute on function public.check_and_increment_api_usage(text, integer) to anon, authenticated, service_role;

commit;
