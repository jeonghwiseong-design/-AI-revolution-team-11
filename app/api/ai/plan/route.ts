// POST /api/ai/plan — 계획 질문과 선택지 만들기
// 기능 ID: S2-02, AI-01 / 담당: 휘성 (명세서 8장)
// 보내는 값: { lesson_id }
// 돌려받는 값: { question, options }

import { requireRole } from "@/lib/api/auth";
import { notImplemented } from "@/lib/api/response";

export async function POST() {
  const auth = await requireRole(["student"]);
  if (!auth.ok) return auth.response;

  // TODO(휘성):
  // 1. can_student_use_lesson 확인, 안 되면 LOCKED
  // 2. lessons에서 주제·숙제 읽기
  // 3. lib/ai planQuestion() 호출, 실패하면 AI_ERROR
  return notImplemented("S2-02, AI-01");
}
