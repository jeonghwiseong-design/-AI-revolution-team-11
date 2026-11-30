// 서버 API 전용 관리자 접속 (명세서 7장 추가 규칙). 담당: 휘성
// 관리자 키는 RLS를 건너뜁니다. 그래서 이걸 쓰는 API는 로그인한 사람의 권한을 직접 확인해야 합니다.
// 'server-only' 때문에 화면 코드에서 불러오면 빌드 오류가 납니다. (비밀키 유출 방지)

import "server-only";
import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
