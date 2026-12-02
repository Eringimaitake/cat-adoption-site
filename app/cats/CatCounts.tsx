"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { fetchCatCounts, type CatCounts } from "@/lib/catStats";

// 猫一覧ページの閲覧数・お気に入り数。
// 表示中の猫の数値を1回のクエリでまとめて取得し、各カードに配る。
const CatCountsContext = createContext<Map<number, CatCounts> | null>(null);

export function CatCountsProvider({
  catIds,
  children,
}: {
  catIds: number[];
  children: React.ReactNode;
}) {
  const [counts, setCounts] = useState<Map<number, CatCounts> | null>(null);
  // 配列は描画ごとに別物になるため、中身の文字列で依存を判定する
  const key = catIds.join(",");

  useEffect(() => {
    let cancelled = false;
    const ids = key ? key.split(",").map(Number) : [];
    fetchCatCounts(ids)
      .then((map) => {
        if (!cancelled) setCounts(map);
      })
      .catch((e) => console.error("閲覧数・お気に入り数の取得に失敗しました:", e));
    return () => {
      cancelled = true;
    };
  }, [key]);

  return <CatCountsContext.Provider value={counts}>{children}</CatCountsContext.Provider>;
}

/** 猫カード内の「👀 閲覧数 ♥ お気に入り数」。取得前は — を表示する */
export function CatCardCounts({ catId }: { catId: number }) {
  const counts = useContext(CatCountsContext)?.get(catId);
  const format = (n: number | undefined) =>
    n === undefined ? "—" : n.toLocaleString("ja-JP");

  return (
    <div className="flex items-center gap-3 text-xs text-latte-light mb-2">
      <span className="inline-flex items-center gap-1" title="閲覧数">
        <span aria-hidden="true">👀</span>
        <span className="sr-only">閲覧数</span>
        <span className="tabular-nums">{format(counts?.views)}</span>
      </span>
      <span className="inline-flex items-center gap-1" title="お気に入り数">
        <span aria-hidden="true" className="text-pink-500">♥</span>
        <span className="sr-only">お気に入り数</span>
        <span className="tabular-nums">{format(counts?.favorites)}</span>
      </span>
    </div>
  );
}
