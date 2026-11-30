// 화면(브라우저)에서 쓰는 Supabase 연결. 담당: 휘성
// 화면 파일에서 직접 쓰지 말고 lib/db 함수 안에서만 씁니다. (명세서 2장)
// 일반 접속 키라 RLS(명세서 7장)가 권한을 막아 줍니다.

import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
