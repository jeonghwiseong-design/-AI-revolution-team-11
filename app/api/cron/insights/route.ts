// GET /api/cron/insights — 반 현황 만들기 (명세서 10장 예약 작업). Supabase pg_cron이 10분마다 부름
// 기능 ID: T2-02·04, AI-05·06 / 담당: 휘성 (명세서 8장). 실행 간격은 supabase/cron.sql (문기)
// 보내는 값: 없음 (Authorization: Bearer <CRON_SECRET>)
// 돌려받는 값: { processed } (처리한 수업 수)

import { isCronRequest } from "@/lib/api/cron";
import { fail, notImplemented } from "@/lib/api/response";

// 한 번에 처리하는 양을 제한해 Vercel 함수 실행 시간 안에 끝냄
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!isCronRequest(request)) return fail("UNAUTHORIZED", "예약 작업만 호출할 수 있어요");

  // TODO(휘성): 관리자 접속으로
  // 1. insight_at <= 지금, class_insights 없음, created_at <= reflect_deadline(늦게 저장한 기록 제외)인 수업을 최대 2개 고르기
  // 2. 그 수업의 끝내지 않은 복습(ended_at·summary 없음) 중 학생 메시지가 있는 것에 lib/ai summarizeReview() → summary·stuck_concepts 저장 (ended_at은 그대로 빈 값)
  // 3. 대상 학생(DB 함수 is_target_student)의 활동(plans 행, 학생 메시지가 있는 복습, reflections 행)이 없으면
  //    class_insights에 has_activity = false로 저장하고 AI는 부르지 않음
  // 4. 있으면 대상 학생별 요약·막힌 개념·힌트와 풀이 본 횟수·회고를 모아 lib/ai analyzeClass() (이름 대신 pseudonym_id)
  //    → class_insights에 has_activity = true, stuck_concepts(3개 이하), suggestion 저장
  // 이미 class_insights가 있는 수업은 건너뜀 (여러 번 돌아도 겹치지 않음)
  return notImplemented("T2-02·04, AI-05·06");
}
