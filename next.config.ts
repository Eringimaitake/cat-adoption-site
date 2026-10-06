import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Supabase Storage の画像は Vercel の画像最適化(Image Optimization Transformations)を
    // 使い切らないよう、各 <Image> に unoptimized を付けて直接配信している。
    // ここを空のままにしておくことで、unoptimized を付け忘れたリモート画像が
    // 静かに最適化回数を消費せず、400 Bad Request として明示的に失敗する。
    // 最適化を使う場合はここにホストを追加すること。
    remotePatterns: [],
    qualities: [60, 75, 85],
    minimumCacheTTL: 2678400, // 31日: /public のローカル画像はURLが変わらない限り内容が変わらないため長期キャッシュ
  },
};

export default nextConfig;
