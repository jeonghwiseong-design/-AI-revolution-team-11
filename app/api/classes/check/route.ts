// GET /api/classes/check — 학생 가입 전에 초대 코드가 있는지 확인 (로그인 없이 호출)
// 기능 ID: COM-01, COM-04 / 담당: 휘성 (명세서 8장)
// 보내는 값: 쿼리 ?invite_code=ABC234
// 돌려받는 값: { class_name }
// 반 참여 자체는 가입 트리거가 함: 가입 화면이 signUp({ options: { data: { role, name, invite_code } } })로 보냄 (명세서 6장)

import { fail, ok } from "@/lib/api/response";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  // 가입 트리거와 같은 방식으로 앞뒤 공백을 빼고 대문자로 바꿔 비교 (upper(trim(invite_code)))
  const inviteCode = new URL(request.url).searchParams.get("invite_code")?.trim().toUpperCase();
  if (!inviteCode) return fail("INVALID_INPUT", "초대 코드를 입력해 주세요");

  // 로그인 없이 부르므로 RLS를 건너뛰는 관리자 접속으로 찾고, 반 이름만 돌려줌
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("classes").select("name").eq("invite_code", inviteCode).maybeSingle();

  if (error) return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  if (!data) return fail("INVALID_CODE", "없는 초대 코드예요");

  return ok({ class_name: data.name as string });
}
