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
    <header className="flex items-center justify-between border-b px-4 py-3">
      <Link href={home} className="font-bold">
        이음 <span className="text-sm font-normal text-gray-500">{label}</span>
      </Link>
      <button onClick={logout} className="rounded border px-3 py-1 text-sm">
        로그아웃
      </button>
    </header>
  );
}
