// 猫ごとの閲覧数・お気に入り数（ブラウザ側専用）
//
// 猫詳細ページは ISR（1時間キャッシュ）、一覧ページもサーバー描画のため、
// 数値の取得・閲覧数の加算・お気に入りの ON/OFF はすべてブラウザ側で行う。
// DB 側の定義は supabase/policies/2026-12-02_08_cat_views_favorites.sql を参照。
import { supabase } from "@/lib/supabase";
import { getAdminUser } from "@/lib/adminAuth";

export type CatCounts = { views: number; favorites: number };

// ── 数値の取得 ──────────────────────────────────────────────

/** 指定した猫の閲覧数・お気に入り数を1回のクエリでまとめて取得する */
export async function fetchCatCounts(catIds: number[]): Promise<Map<number, CatCounts>> {
  const result = new Map<number, CatCounts>();
  if (catIds.length === 0) return result;

  const { data, error } = await supabase
    .from("cats")
    .select("id, view_count, favorite_count")
    .in("id", catIds);
  if (error) throw error;

  for (const row of data ?? []) {
    result.set(Number(row.id), {
      views: row.view_count ?? 0,
      favorites: row.favorite_count ?? 0,
    });
  }
  return result;
}

/**
 * 自分がお気に入りにしている猫の ID を返す。
 * セッションが無い（＝まだ一度もお気に入りにしていない）場合は、匿名ログインせずに空を返す。
 */
export async function fetchMyFavoriteIds(catIds: number[]): Promise<Set<number>> {
  const ids = new Set<number>();
  if (catIds.length === 0) return ids;

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return ids;

  const { data, error } = await supabase
    .from("cat_favorites")
    .select("cat_id")
    .in("cat_id", catIds);
  if (error) throw error;

  for (const row of data ?? []) ids.add(Number(row.cat_id));
  return ids;
}

// ── 閲覧数の加算 ────────────────────────────────────────────

// 検索エンジンのクローラー等は JavaScript を実行するため、開くたびに数える方式では
// 巡回でも数字が増えてしまう。User-Agent に次の語を含む場合は数えない。
// （Googlebot・bingbot・AhrefsBot・Twitterbot など多くは "bot" を含む）
const BOT_USER_AGENT = /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|bingpreview/i;

function isBot(): boolean {
  try {
    return BOT_USER_AGENT.test(window.navigator.userAgent);
  } catch {
    return false;
  }
}

/**
 * 猫詳細ページの閲覧を1回数える。詳細ページを開くたび（再読み込みを含む）に呼ぶ。
 * - 管理者としてログイン中は数えない
 * - クローラー（User-Agent に bot / crawler / spider 等を含む）は数えない
 * 数えた場合は true を返す。失敗してもページ表示は止めない。
 *
 * 同じページ内で同時に呼ばれても1回だけ数える（開発時の React Strict Mode で
 * 効果が2回実行されても、1回の表示で2回数えないため）。
 */
const pendingViews = new Map<number, Promise<boolean>>();

export function recordCatView(catId: number): Promise<boolean> {
  const pending = pendingViews.get(catId);
  if (pending) return pending;
  const promise = doRecordCatView(catId).finally(() => pendingViews.delete(catId));
  pendingViews.set(catId, promise);
  return promise;
}

async function doRecordCatView(catId: number): Promise<boolean> {
  if (isBot()) return false;

  try {
    // セッションがある場合だけ管理者かどうかを確認する（未ログインの訪問者は通信を増やさない）
    const { data: { session } } = await supabase.auth.getSession();
    if (session && (await getAdminUser())) return false;

    const { error } = await supabase.rpc("increment_cat_view", { p_cat_id: catId });
    if (error) throw error;

    return true;
  } catch (e) {
    console.error("閲覧数の記録に失敗しました:", e);
    return false;
  }
}

// ── お気に入りの ON/OFF ─────────────────────────────────────

/** 匿名ログインに失敗したなど、セッションを用意できなかったときのエラー */
export class FavoriteSessionError extends Error {}

/**
 * セッションが無ければ匿名ログインする。
 * 匿名ユーザーには profiles の行が無いため、/admin・/shop には入れない（lib/adminAuth.ts）。
 */
async function ensureSession(): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (session) return;

  const { error } = await supabase.auth.signInAnonymously();
  if (error) throw new FavoriteSessionError(error.message);
}

/** お気に入りを ON（favorite = true）/ OFF にする */
export async function setFavorite(catId: number, favorite: boolean): Promise<void> {
  await ensureSession();

  if (favorite) {
    // user_id は DB の既定値 auth.uid() で入る
    const { error } = await supabase.from("cat_favorites").insert({ cat_id: catId });
    // 23505 = 既にお気に入り済み（別タブで追加済みなど）。目的の状態なので成功扱い
    if (error && error.code !== "23505") throw error;
  } else {
    // RLS で自分の行しか見えないため、cat_id の指定だけで自分のお気に入りだけが消える
    const { error } = await supabase.from("cat_favorites").delete().eq("cat_id", catId);
    if (error) throw error;
  }
}
