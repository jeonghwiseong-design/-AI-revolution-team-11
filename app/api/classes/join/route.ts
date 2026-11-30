// POST /api/classes/join — 초대 코드로 반 참여 (가입 직후 호출)
// 기능 ID: COM-04 / 담당: 휘성 (명세서 8장)
// 보내는 값: { invite_code }
// 돌려받는 값: { class_id }

import { requireRole } from "@/lib/api/auth";
import { notImplemented } from "@/lib/api/response";

export async function POST() {
  const auth = await requireRole(["student"]);
  if (!auth.ok) return auth.response;

  // TODO(휘성):
  // 1. 코드로 반 찾기, 없으면 INVALID_CODE
  // 2. 이미 반이 있으면 INVALID_INPUT (학생 1명은 반 1개)
  // 3. class_members 저장
  return notImplemented("COM-04");
}
