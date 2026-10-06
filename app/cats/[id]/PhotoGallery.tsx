"use client";

import Image from "next/image";
import { useState } from "react";
import Lightbox from "@/components/Lightbox";
import { coverFocusStyle } from "@/lib/supabase";

// Gradient classes listed explicitly so Tailwind's scanner includes them
const COLOR_THEMES: Record<string, { from: string; to: string }> = {
  orange:      { from: "from-orange-100", to: "to-peach-light" },
  sky:         { from: "from-sky-100",    to: "to-sage-light"  },
  blue:        { from: "from-blue-50",    to: "to-paw-light"   },
  amber:       { from: "from-amber-100",  to: "to-orange-50"   },
  pink:        { from: "from-pink-100",   to: "to-paw-light"   },
  rose:        { from: "from-rose-100",   to: "to-peach-light" },
  yellow:      { from: "from-yellow-100", to: "to-orange-50"   },
  amber_light: { from: "from-amber-50",   to: "to-yellow-50"   },
};

type Props = {
  images: string[];
  catName: string;
  emoji: string;
  colorTheme: string;
  // 保護主が指定したカバー写真の焦点。1枚目(カバー写真)にだけ効かせる。
  coverFocusX: number | null;
  coverFocusY: number | null;
};

export default function PhotoGallery({
  images,
  catName,
  emoji,
  colorTheme,
  coverFocusX,
  coverFocusY,
}: Props) {
  const [current, setCurrent] = useState(0);
  // クリックされた写真から拡大表示を開始するため index を保持する (null = 閉じている)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const { from, to } = COLOR_THEMES[colorTheme] ?? COLOR_THEMES.orange;
  const hasImages = images.length > 0;
  const hasMultiple = images.length > 1;

  // Clamp so the index never goes out of bounds if images array is shorter
  const idx = hasImages ? Math.min(current, images.length - 1) : 0;

  // 焦点は1枚目(カバー写真)のサムネイルのみに効かせる。
  // メインビューアは object-contain で写真全体を表示しており切り抜きが起きないため、
  // object-position を指定すると余白の中で画像が寄るだけになるので適用しない。
  // 2枚目以降のギャラリー画像も中央基準のまま。
  const coverFocus = coverFocusStyle(coverFocusX, coverFocusY);

  return (
    <div className="w-full">
      {/* ── Main viewer ────────────────────────────────────────────── */}
      <div
        className={`
          relative h-56 sm:h-72 lg:h-96
          bg-gradient-to-br ${from} ${to}
          rounded-3xl overflow-hidden
          flex items-center justify-center
          shadow-sm
        `}
      >
        {hasImages ? (
          <>
            {/*
             * idx === 0 の場合はアニメーションなし:
             *   - SSR → opacity:0 スタートのアニメーションがあると Chrome が LCP 候補と
             *     みなすのをアニメーション完了まで待つ(最大 ~2.5s の遅延)
             *   - hydration で key={0} が remount されると opacity:0 から再スタートし
             *     JS ロード時間(~2s) + アニメーション(0.25s) ≈ 2.3s の遅延が生じる
             * idx > 0 のギャラリー切り替え時はフェードで滑らかに見せる。
             */}
            <Image
              key={idx}
              fill
              src={images[idx]}
              alt={`${catName} の写真 ${idx + 1}`}
              className={`object-contain${idx === 0 ? "" : " animate-photo-fade"}`}
              sizes="(max-width: 768px) calc(100vw - 32px), 736px"
              preload={idx === 0}
              loading="eager"
              quality={60}
              unoptimized
            />
            {/* Invisible button covering the image — opens lightbox on click */}
            <button
              type="button"
              className="absolute inset-0 z-[1] cursor-zoom-in"
              onClick={() => setLightboxIndex(idx)}
              aria-label="写真を拡大表示"
            />
          </>
        ) : (
          /* Emoji fallback when no image_url is stored */
          <span className="text-[9rem] drop-shadow-lg select-none">{emoji}</span>
        )}

        {/* Prev / Next arrows — z-[2] to sit above the lightbox trigger */}
        {hasMultiple && (
          <>
            <button
              onClick={() =>
                setCurrent((c) => (c - 1 + images.length) % images.length)
              }
              className="
                absolute left-3 top-1/2 -translate-y-1/2 z-[2]
                w-10 h-10 rounded-full
                bg-white/75 hover:bg-white
                text-latte text-2xl
                flex items-center justify-center
                shadow-md transition-colors duration-150
              "
              aria-label="前の写真"
            >
              ‹
            </button>
            <button
              onClick={() =>
                setCurrent((c) => (c + 1) % images.length)
              }
              className="
                absolute right-3 top-1/2 -translate-y-1/2 z-[2]
                w-10 h-10 rounded-full
                bg-white/75 hover:bg-white
                text-latte text-2xl
                flex items-center justify-center
                shadow-md transition-colors duration-150
              "
              aria-label="次の写真"
            >
              ›
            </button>
          </>
        )}

        {/* Photo count badge */}
        {hasMultiple && (
          <div className="
            absolute bottom-3 right-3 z-[2]
            bg-black/40 backdrop-blur-sm
            text-white text-xs font-medium
            px-2.5 py-1 rounded-full
          ">
            {idx + 1} / {images.length}
          </div>
        )}
      </div>

      {/* ── Thumbnail strip ─────────────────────────────────────────── */}
      {/*
       * Shown only when there are 2+ images.
       * onMouseEnter switches the main viewer instantly on hover;
       * onClick works as a fallback for touch/keyboard users.
       * サムネイルは Next.js Image のデフォルト遅延読み込みで配信する。
       */}
      {hasMultiple && (
        <div className="flex gap-2.5 mt-3 overflow-x-auto scrollbar-none pb-1">
          {images.map((src, i) => (
            <button
              key={i}
              onClick={() => setCurrent(i)}
              onMouseEnter={() => setCurrent(i)}
              aria-label={`写真 ${i + 1}を表示`}
              className={`
                relative flex-shrink-0 rounded-2xl overflow-hidden
                w-20 h-20 sm:w-24 sm:h-24
                border-2 transition-all duration-200
                ${
                  i === idx
                    ? "border-peach shadow-md scale-105"
                    : "border-transparent opacity-60 hover:opacity-100 hover:scale-105 hover:shadow-md"
                }
              `}
            >
              <Image
                fill
                src={src}
                alt={`${catName} ${i + 1}`}
                className="object-cover"
                style={i === 0 ? coverFocus : undefined}
                sizes="96px"
                unoptimized
              />
            </button>
          ))}
        </div>
      )}

      {/* Lightbox overlay */}
      {lightboxIndex !== null && (
        <Lightbox
          images={images}
          alt={`${catName} の写真`}
          startIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  );
}
