// POST /api/review/end — 복습 끝내기, 요약·막힌 개념·ended_at 저장
// 기능 ID: S3-08, AI-05 / 담당: 휘성 (명세서 8장)
// 보내는 값: { session_id }
// 돌려받는 값: { ok }

import { requireRole } from "@/lib/api/auth";
import { notImplemented } from "@/lib/api/response";

export async function POST() {
  const auth = await requireRole(["student"]);
  if (!auth.ok) return auth.response;

  // TODO(휘성):
  // 1. session이 내 것인지 확인, 그 수업으로 lib/api/student.ts requireStudentCanWrite(lesson_id, "review")
  // 2. 학생 메시지(sender=student, kind=chat)가 1개 이상인지 확인, 없으면 INVALID_INPUT
  //    (대화는 항상 AI의 정리 질문으로 시작하므로 학생의 첫 메시지가 정리 질문에 대한 답)
  // 3. 대화·문제 기록 읽기 → lib/ai summarizeReview()
  // 4. review_sessions에 summary, stuck_concepts, ended_at 저장 (관리자 접속)
  return notImplemented("S3-08, AI-05");
}
