// GET /api/cron/weekly — 일요일: 학부모 리포트 생성 (명세서 10장)
// 기능 ID: T2-05, P2, AI-07 / 담당: 휘성 (명세서 8장)
// 보내는 값: 없음 (Vercel Cron이 Authorization 헤더와 함께 호출)
// 돌려받는 값: { reports }

import { isCronRequest } from "@/lib/api/cron";
import { fail, notImplemented } from "@/lib/api/response";

export async function GET(request: Request) {
  if (!isCronRequest(request)) return fail("UNAUTHORIZED", "예약 작업만 호출할 수 있어요");

  // TODO(휘성):
  // 1. 반에 속한 모든 학생에 대해 이번 주(월~일) 계획·복습·회고 모으기
  // 2. lib/ai writeWeeklyReport() (이름 대신 pseudonym_id)
  // 3. weekly_reports에 저장 (week_start = 그 주 월요일, 이미 있으면 덮어쓰기)
  return notImplemented("T2-05, P2, AI-07");
}
