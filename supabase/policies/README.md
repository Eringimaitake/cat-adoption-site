# Supabase RLS ポリシー修正の記録

> **注意: ここにあるSQLは、すべて本番に適用済みです。記録として残しているもので、再実行するものではありません。**
>
> 各ファイルは古いポリシーを削除してから新しいポリシーを作成しますが、新しいポリシー自体の削除は含みません。
> そのため、もう一度実行すると「already exists」エラーで止まります(トランザクション内なので変更は残りません)。
> ポリシーを変更するときは、本番の現在の状態(`pg_policies`)を確認したうえで、新しいSQLを作成してください。

## 背景

アプリの里親申込で使っている匿名サインインのユーザーは、Postgres 上では `authenticated` ロールとして扱われます。
そのため `auth.role() = 'authenticated'` や「ログインしていれば誰でも」という条件では、匿名ユーザーも書き込めてしまっていました。
修正後は、管理者の判定に `profiles.role = 'admin'`、保護主の判定に `profiles.role = 'host'` を使っています(匿名ユーザーには profiles の行がありません)。

## 適用した順番と内容

各ファイル名の日付に本番に適用しました(00〜07 は 2026-11-29、08 は 2026-12-02)。

| ファイル | 修正内容 |
|---|---|
| `2026-11-29_00_qa_shop.sql` | qa の追加・編集・削除と、shop_products の閲覧・追加・編集・削除を admin のみに限定(qa の閲覧は誰でも可のまま) |
| `2026-11-29_01_storage_cat_images.sql` | Storage `cat-images`: 閲覧は誰でも、アップロードは host・admin、上書き・削除はアップロードした本人(owner)か admin のみに限定 |
| `2026-11-29_02_event_applications.sql` | 譲渡会の出展申込: 閲覧・更新は本人か admin、追加は host のみ(本人・pending)、status の変更は admin のみ(トリガー)、削除は本人の pending 申込か admin |
| `2026-11-29_03_api_usage_tracking.sql` | API 利用回数テーブルへの直接の追加・更新を禁止し、SECURITY DEFINER にした `check_and_increment_api_usage` 経由のみに。1日の上限30を関数内に固定 |
| `2026-11-29_04_chat_messages_read.sql` | チャットの更新を `is_read` 列のみ・相手のメッセージのみに限定し、送信時に `sender_id = auth.uid()` を必須に |
| `2026-11-29_05_cat_applications_insert.sql` | 里親申込の追加を、`applicant_id` が本人かつ `host_id` がその猫の登録者(`cats.created_by`)の場合のみに限定 |
| `2026-11-29_06_cat_trivia.sql` | 猫の豆知識の追加・編集・削除を admin のみに限定(閲覧は誰でも可のまま) |
| `2026-11-29_07_announcements.sql` | お知らせの作成・編集・削除の判定を、仮のメールアドレスから `profiles.role = 'admin'` に変更 |
| `2026-12-02_08_cat_views_favorites.sql` | 猫の閲覧数・お気に入り数を追加。`cats.view_count` は SECURITY DEFINER の `increment_cat_view` 経由でのみ +1(未ログインでも可)、`cats.favorite_count` は `cat_favorites` の追加・削除時にトリガーで増減。`cat_favorites` は本人の行のみ閲覧・追加・削除可(更新不可)。2つの数値は anon / authenticated からの直接書き換えをトリガーで元の値に戻す(host の自分の猫・admin も含む) |
