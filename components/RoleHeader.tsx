"use client";

// 역할별 화면 상단 머리글 + 로그아웃 버튼 (COM-07). 담당: 희찬

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function RoleHeader({ home, label }: { home: string; label: string }) {
  const router = useRouter();

  async function logout() {
    await createClient().auth.signOut();
    router.replace("/login");
  }

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-3">
        <Link href={home} className="flex items-center gap-2">
          <span className="text-xl font-extrabold tracking-tight text-blue-500">이음</span>
          <span className="text-sm font-semibold text-gray-700">{label}</span>
        </Link>
        <button
          onClick={logout}
          className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-gray-600 transition hover:bg-gray-100"
        >
          로그아웃
        </button>
      </div>
    </header>
  );
}
