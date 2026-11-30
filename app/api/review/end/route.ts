// POST /api/review/end — 복습 마치기, 요약·막힌 개념·ended_at 저장
// 기능 ID: S3-08, AI-05 / 담당: 휘성 (명세서 8장)
// 보내는 값: { session_id }
// 돌려받는 값: { ok }

import { requireRole } from "@/lib/api/auth";
import { notImplemented } from "@/lib/api/response";

export async function POST() {
  const auth = await requireRole(["student"]);
  if (!auth.ok) return auth.response;

  // TODO(휘성):
  // 1. session이 내 것인지 확인
  // 2. 대화·문제 기록 읽기 → lib/ai summarizeReview()
  // 3. review_sessions에 summary, stuck_concepts, ended_at 저장
  return notImplemented("S3-08, AI-05");
}
