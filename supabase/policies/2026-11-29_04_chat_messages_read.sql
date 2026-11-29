-- (4) chat_messages の既読処理
-- 参加者が UPDATE できるのは is_read 列だけ(列単位の権限)。
-- さらに既読にできるのは「自分以外が送ったメッセージ」だけに絞る(アプリの markRoomRead と同じ条件)。
begin;

revoke update on public.chat_messages from anon, authenticated;
grant  update (is_read) on public.chat_messages to authenticated;

drop policy if exists "room participants can mark messages read" on public.chat_messages;

create policy "room participants can mark others' messages read" on public.chat_messages
  for update to authenticated
  using (
    sender_id is distinct from (select auth.uid())
    and exists (select 1 from public.chat_rooms
                where chat_rooms.id = chat_messages.room_id
                  and (chat_rooms.applicant_id = (select auth.uid()) or chat_rooms.host_id = (select auth.uid())))
  )
  with check (
    sender_id is distinct from (select auth.uid())
    and exists (select 1 from public.chat_rooms
                where chat_rooms.id = chat_messages.room_id
                  and (chat_rooms.applicant_id = (select auth.uid()) or chat_rooms.host_id = (select auth.uid())))
  );

-- ── 追加: メッセージ送信時の sender_id なりすまし防止 ──
drop policy if exists "room participants can insert messages" on public.chat_messages;

create policy "room participants can send messages as themselves" on public.chat_messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and exists (select 1 from public.chat_rooms
                where chat_rooms.id = chat_messages.room_id
                  and (chat_rooms.host_id = (select auth.uid()) or chat_rooms.applicant_id = (select auth.uid())))
  );

commit;
