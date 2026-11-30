// POST /api/consents — 동의 저장
// 기능 ID: S1-01·02, P1-02·03 / 담당: 휘성 (명세서 8장)
// 보내는 값: { student_id, items: [{ type, agreed }] }
// 돌려받는 값: { unlocked }

import { requireRole } from "@/lib/api/auth";
import { notImplemented } from "@/lib/api/response";

export async function POST() {
  const auth = await requireRole(["student", "parent"]);
  if (!auth.ok) return auth.response;

  // TODO(휘성):
  // 1. 학생은 자기 student_id에 ai_notice·service·parent_report만 저장 가능
  // 2. 학부모는 연결된 자녀에 guardian·overseas_transfer·ai_improvement만 저장 가능
  // 3. consents에 저장(같은 type이면 덮어쓰기)
  // 4. DB 함수 is_student_unlocked(student_id) 결과를 unlocked로 돌려줌
  return notImplemented("S1-01·02, P1-02·03");
}
