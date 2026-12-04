// GET /api/cron/weekly — 학부모 주간 리포트 만들기 (명세서 10장 예약 작업)
// Supabase pg_cron이 일요일 21:00~23:50(한국 시간) 10분마다 부름
// 기능 ID: P2, AI-07 / 담당: 휘성 (명세서 8장). 실행 간격은 supabase/cron.sql (문기)
// 보내는 값: 없음 (Authorization: Bearer <CRON_SECRET>)
// 돌려받는 값: { processed } (처리한 학생 수)

import { isCronRequest } from "@/lib/api/cron";
import { fail, notImplemented } from "@/lib/api/response";

// 한 번에 처리하는 양을 제한해 Vercel 함수 실행 시간 안에 끝냄
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!isCronRequest(request)) return fail("UNAUTHORIZED", "예약 작업만 호출할 수 있어요");

  // TODO(휘성): 관리자 접속으로
  // 1. 리포트 기간 = lib/utils/time.ts getLastReportPeriod() (지난주 일요일 21:00 ~ 이번 주 일요일 21:00)
  // 2. 반에 속한 모든 학생 중 이번 기간 weekly_reports가 아직 없는 학생을 최대 10명 고르기
  // 3. 기간 안의 계획(created_at)·끝낸 복습(ended_at)·회고(created_at)로 통계 계산 (명세서 8장 계산식, 값 없으면 null)
  // 4. 활동이 있으면 lib/ai writeWeeklyReport() (이름 대신 pseudonym_id), 없으면 has_activity = false (AI 안 부름)
  // 5. 기간 안에 저장된(updated_at) 선생님 코멘트를 comments에 [{ lesson_date, comment }]로 복사
  // 6. weekly_reports 저장 (week_start, period_start, period_end 포함). 이미 있으면 건너뜀
  return notImplemented("P2, AI-07");
}
