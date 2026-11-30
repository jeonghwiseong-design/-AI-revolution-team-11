// 서버 API(app/api)에서 "로그인한 사람"으로 Supabase에 접속. 담당: 휘성
// RLS가 적용됩니다. 로그인한 사람이 누구인지 확인할 때 씁니다.

import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // 쿠키를 쓸 수 없는 곳에서 불린 경우. 세션 갱신은 proxy.ts가 맡으므로 무시해도 됨
          }
        },
      },
    },
  );
}
