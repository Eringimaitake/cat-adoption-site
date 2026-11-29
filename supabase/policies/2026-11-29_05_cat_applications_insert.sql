-- (5) cat_applications の追加
-- applicant_id = auth.uid() かつ host_id = その猫の cats.created_by の場合のみ許可。
-- 追加後の .select('id') は既存の "applicant can view own application"(applicant_id = auth.uid())で通る。
begin;

drop policy if exists "anyone can submit adoption application" on public.cat_applications;

create policy "applicant can submit own adoption application" on public.cat_applications
  for insert to authenticated
  with check (
    applicant_id = (select auth.uid())
    and exists (select 1 from public.cats
                where cats.id = cat_applications.cat_id
                  and cats.created_by = cat_applications.host_id)
  );

commit;
