// GET /api/cron/daily — 매일: 내일 수업이 있는 반 분석 (명세서 10장)
// 기능 ID: T2, AI-06 / 담당: 휘성 (명세서 8장)
// 보내는 값: 없음 (Vercel Cron이 Authorization 헤더와 함께 호출)
// 돌려받는 값: { analyzed }

import { isCronRequest } from "@/lib/api/cron";
import { fail, notImplemented } from "@/lib/api/response";

export async function GET(request: Request) {
  if (!isCronRequest(request)) return fail("UNAUTHORIZED", "예약 작업만 호출할 수 있어요");

  // TODO(휘성):
  // 1. 내일(한국 날짜) 시간표에 수업이 있는 반 찾기
  // 2. 각 반의 기록된 수업 중 아직 분석이 없는 가장 최근 수업 고르기
  // 3. 학생별 복습 요약·힌트·풀이 횟수·회고를 모아 lib/ai analyzeClass() (이름 대신 pseudonym_id)
  // 4. 통계와 결과를 class_insights에 저장 (이미 있으면 덮어쓰기)
  return notImplemented("T2, AI-06");
}
