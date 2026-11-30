// 서버 API에서 로그인·역할을 확인하는 함수 (명세서 8장). 담당: 휘성
// 모든 API는 처음에 이걸 불러서 로그인과 역할을 먼저 확인합니다. (/api/classes/check, 예약 작업 제외)
//
// 사용 예:
//   const auth = await requireRole(["student"]);
//   if (!auth.ok) return auth.response;
//   const { user, profile } = auth;

import "server-only";
import type { User } from "@supabase/supabase-js";
import type { Profile, Role } from "@/types/database";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/api/response";

type AuthResult =
  | { ok: true; user: User; profile: Profile }
  | { ok: false; response: ReturnType<typeof fail> };

export async function requireRole(roles: Role[]): Promise<AuthResult> {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return { ok: false, response: fail("UNAUTHORIZED", "로그인이 필요해요") };
  }

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", userData.user.id).single<Profile>();
  if (!profile || !roles.includes(profile.role)) {
    return { ok: false, response: fail("FORBIDDEN", "이 기능을 쓸 수 없는 계정이에요") };
  }

  return { ok: true, user: userData.user, profile };
}
