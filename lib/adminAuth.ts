"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

// 管理画面のアクセス判定。
// 「セッションがある」だけでは不十分: アプリの里親申込で使う匿名サインインのユーザーや
// 保護主 (host) もセッションを持つため、profiles.role === 'admin' を必ず確認する。
// ※ これは画面表示の制御であり、実際のデータ保護は Supabase の RLS ポリシーで行っている。
export async function getAdminUser(): Promise<User | null> {
  // getSession() はローカル保存値をそのまま返すため、getUser() で Auth サーバーに検証させる
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user || user.is_anonymous) return null;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || profile?.role !== "admin") return null;

  return user;
}

// 管理者でなければ /admin/login へリダイレクトする。
// 判定が終わるまで user は null。管理者と確認できたら user を返す。
export function useAdminGuard(): User | null {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      const admin = await getAdminUser();
      if (cancelled) return;
      if (!admin) {
        setUser(null);
        router.replace("/admin/login");
        return;
      }
      setUser(admin);
    }

    check();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") return;
      if (!session) {
        setUser(null);
        router.replace("/admin/login");
        return;
      }
      // 別ユーザーでのサインイン等。コールバック内で Supabase を await すると
      // デッドロックするため、次のタスクで再判定する。
      setTimeout(check, 0);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [router]);

  return user;
}
