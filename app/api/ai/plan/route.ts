// POST /api/ai/plan — 계획 질문과 선택지 만들기
// 기능 ID: S2-02, AI-01 / 담당: 휘성 (명세서 8장)
// 보내는 값: { lesson_id }
// 돌려받는 값: { question, plan_from, plan_to, options: [{ label, tasks: [{ plan_date, task }] }] }

import { requireRole } from "@/lib/api/auth";
import { notImplemented } from "@/lib/api/response";

export async function POST() {
  const auth = await requireRole(["student"]);
  if (!auth.ok) return auth.response;

  // TODO(휘성):
  // 1. lib/api/student.ts requireStudentCanWrite(lesson_id, "plan") — '숙제 없음' 수업이면 INVALID_INPUT으로 바꿔 돌려줌
  // 2. lessons에서 수업 기록 전체(topic, content, homework, homework_due, points) 읽기 (관리자 접속)
  // 3. 계획 기간 = lib/utils/time.ts getPlanPeriod(homework_due)
  // 4. lib/ai planQuestion() 호출, 실패하면 AI_ERROR
  return notImplemented("S2-02, AI-01");
}
