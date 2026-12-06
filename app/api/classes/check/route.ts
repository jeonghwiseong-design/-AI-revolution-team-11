// GET /api/classes/check — 학생 가입 전에 초대 코드가 있는지 확인 (로그인 없이 호출)
// 기능 ID: COM-01, COM-04 / 담당: 휘성 (명세서 8장)
// 보내는 값: 쿼리 ?invite_code=ABC234
// 돌려받는 값: { class_name }
// 반 참여 자체는 가입 트리거가 함: 가입 화면이 signUp({ options: { data: { role, name, invite_code } } })로 보냄 (명세서 6장)

import { fail, notImplemented } from "@/lib/api/response";

export async function GET(request: Request) {
  const inviteCode = new URL(request.url).searchParams.get("invite_code");
  if (!inviteCode) return fail("INVALID_INPUT", "초대 코드를 입력해 주세요");

  // TODO(휘성):
  // 1. 관리자 접속(createAdminClient)으로 classes에서 invite_code 찾기
  // 2. 없으면 fail("INVALID_CODE", "없는 초대 코드예요")
  // 3. 있으면 ok({ class_name })
  return notImplemented("COM-01, COM-04");
}
