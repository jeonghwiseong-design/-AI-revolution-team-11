// POST /api/ai/hint — 다음 단계 힌트 (최대 3), hints_used 1 올림
// 기능 ID: S3-05, AI-03 / 담당: 휘성 (명세서 8장)
// 보내는 값: { problem_id }
// 돌려받는 값: { level, hint }

import { requireRole } from "@/lib/api/auth";
import { notImplemented } from "@/lib/api/response";

export async function POST() {
  const auth = await requireRole(["student"]);
  if (!auth.ok) return auth.response;

  // TODO(휘성):
  // 1. 문제가 내 것인지 확인, 그 수업으로 lib/api/student.ts requireStudentCanWrite(lesson_id, "review")
  // 2. hints_used가 3이면 HINT_LIMIT
  // 3. Storage에서 문제 사진 읽기, 수업 기록 전체와 그 문제에 앞서 준 힌트 모으기
  // 4. lib/ai nextHint() → 힌트 저장(review_messages kind=hint), hints_used + 1
  return notImplemented("S3-05, AI-03");
}
