// POST /api/ai/review — 복습 대화 한 번(정리 답변이나 자유 질문). message가 비어 있고 대화가 없으면 AI의 첫 질문을 돌려줌
// 기능 ID: S3-02·03·09, AI-02 / 담당: 휘성 (명세서 8장)
// 보내는 값: { session_id, message? }
// 돌려받는 값: { reply }

import { requireRole } from "@/lib/api/auth";
import { notImplemented } from "@/lib/api/response";

export async function POST() {
  const auth = await requireRole(["student"]);
  if (!auth.ok) return auth.response;

  // TODO(휘성):
  // 1. session이 내 것인지 확인, 그 수업으로 lib/api/student.ts requireStudentCanWrite(lesson_id, "review")
  // 2. 수업 기록 전체(topic, content, homework, homework_due, points)·지금까지 대화 읽기 (관리자 접속)
  // 3. 학생 메시지 저장(kind=chat) → lib/ai reviewReply() → AI 답 저장 (review_messages)
  return notImplemented("S3-02·03·09, AI-02");
}
