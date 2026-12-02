"use client";

import { useEffect, useState } from "react";
import {
  fetchCatCounts,
  fetchMyFavoriteIds,
  recordCatView,
  setFavorite,
  FavoriteSessionError,
  type CatCounts,
} from "@/lib/catStats";

// 猫詳細ページの閲覧数・お気に入り数とお気に入りボタン。
// ページ本体は ISR でキャッシュされるため、加算と数値の取得はすべてブラウザ側で行う。
export default function CatStatsBar({ catId }: { catId: number }) {
  const [counts, setCounts] = useState<CatCounts | null>(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // 自分の閲覧を数えてから取得し、表示に今回の閲覧を含める
      await recordCatView(catId);
      try {
        const [countMap, favoriteIds] = await Promise.all([
          fetchCatCounts([catId]),
          fetchMyFavoriteIds([catId]),
        ]);
        if (cancelled) return;
        setCounts(countMap.get(catId) ?? { views: 0, favorites: 0 });
        setIsFavorite(favoriteIds.has(catId));
      } catch (e) {
        console.error("閲覧数・お気に入り数の取得に失敗しました:", e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [catId]);

  async function handleToggle() {
    if (saving) return;
    const next = !isFavorite;
    setSaving(true);
    setMessage(null);
    try {
      await setFavorite(catId, next);
      setIsFavorite(next);
      // お気に入り数は DB のトリガーで増減するので、最新値を取り直す
      const countMap = await fetchCatCounts([catId]);
      const latest = countMap.get(catId);
      if (latest) setCounts(latest);
    } catch (e) {
      console.error("お気に入りの更新に失敗しました:", e);
      setMessage(
        e instanceof FavoriteSessionError
          ? "お気に入りを登録できませんでした。時間をおいて再度お試しください。"
          : "お気に入りの更新に失敗しました。時間をおいて再度お試しください。"
      );
    } finally {
      setSaving(false);
    }
  }

  const format = (n: number | undefined) =>
    n === undefined ? "—" : n.toLocaleString("ja-JP");

  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1.5 text-sm text-latte-light" title="閲覧数">
          <span aria-hidden="true">👀</span>
          <span className="sr-only">閲覧数</span>
          <span className="font-semibold text-latte tabular-nums">{format(counts?.views)}</span>
        </span>

        <button
          type="button"
          onClick={handleToggle}
          disabled={saving || counts === null}
          aria-pressed={isFavorite}
          className={`inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-1.5 rounded-full border transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
            isFavorite
              ? "bg-pink-100 border-pink-300 text-pink-600 hover:bg-pink-50"
              : "bg-white border-caramel-light text-latte-light hover:border-pink-300 hover:text-pink-600"
          }`}
        >
          <span aria-hidden="true">{isFavorite ? "♥" : "♡"}</span>
          {isFavorite ? "お気に入り済み" : "お気に入り"}
          <span className="tabular-nums">{format(counts?.favorites)}</span>
        </button>
      </div>

      {message && (
        <p role="alert" className="text-xs text-red-600 mt-2">
          {message}
        </p>
      )}
    </div>
  );
}
