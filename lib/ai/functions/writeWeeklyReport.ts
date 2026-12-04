// AI-07 주간 리포트. 담당: 문기 / 부르는 곳: /api/cron/weekly
// 받은 값만 가지고 답을 만듭니다. DB를 읽거나 쓰지 않습니다.

import "server-only";
import type { WeeklyReportInput, WeeklyReportOutput } from "@/lib/ai/types";
import { isMockMode } from "@/lib/ai/config";
import { mock } from "@/lib/ai/mock";

export async function writeWeeklyReport(input: WeeklyReportInput): Promise<WeeklyReportOutput> {
  if (isMockMode) return mock.writeWeeklyReport(input);

  // TODO(문기): 실제 AI 호출
  // 1. lib/ai/rules.ts의 COMMON_RULES + WEEKLY_REPORT_RULES + 이 기능의 지시문으로 프롬프트 만들기
  // 2. AI_MODELS.analysis 모델 호출 (키: process.env.ANTHROPIC_API_KEY, 라이브러리: @anthropic-ai/sdk)
  // 3. JSON으로 답하게 하고 WeeklyReportOutput 모양인지 검사. 틀리면 한 번 다시 요청, 그래도 틀리면 오류
  // 4. 돌려주기 전에 lib/ai/rules.ts의 passesSafetyFilter()로 거르기
  throw new Error("AI-07 writeWeeklyReport: 아직 만들지 않았어요 (AI_MOCK=true로 가짜 답을 쓸 수 있어요)");
}
