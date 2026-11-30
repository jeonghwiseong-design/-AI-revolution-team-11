// POST /api/ai/solution — 전체 풀이. hints_used = 3일 때만, solution_viewed 기록
// 기능 ID: S3-06, AI-04 / 담당: 휘성 (명세서 8장)
// 보내는 값: { problem_id }
// 돌려받는 값: { solution }

import { requireRole } from "@/lib/api/auth";
import { notImplemented } from "@/lib/api/response";

export async function POST() {
  const auth = await requireRole(["student"]);
  if (!auth.ok) return auth.response;

  // TODO(휘성):
  // 1. hints_used가 3이 아니면 HINT_LIMIT
  // 2. lib/ai fullSolution() → 풀이 저장(kind=solution), solution_viewed = true
  return notImplemented("S3-06, AI-04");
}
