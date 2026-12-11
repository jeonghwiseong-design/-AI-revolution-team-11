// AI-07 주간 리포트. 담당: 문기 / 부르는 곳: /api/cron/weekly
// 받은 값만 가지고 답을 만듭니다. DB를 읽거나 쓰지 않습니다.

import "server-only";
import type { WeeklyReportInput, WeeklyReportOutput } from "@/lib/ai/types";
import { AI_MODELS, isMockMode } from "@/lib/ai/config";
import { mock } from "@/lib/ai/mock";
import { INSTRUCTIONS, MAX_TOKENS, SCHEMAS } from "@/lib/ai/prompts";
import { validate } from "@/lib/ai/validate";
import { generateJson } from "@/lib/ai/callModel";
import { WEEKLY_REPORT_RULES } from "@/lib/ai/rules";

export async function writeWeeklyReport(input: WeeklyReportInput): Promise<WeeklyReportOutput> {
  if (isMockMode) return mock.writeWeeklyReport(input);

  return generateJson<WeeklyReportOutput>({
    model: AI_MODELS.analysis,
    instruction: INSTRUCTIONS.writeWeeklyReport,
    input,
    maxTokens: MAX_TOKENS.writeWeeklyReport,
    outputSchema: SCHEMAS.writeWeeklyReport,
    validate: validate.writeWeeklyReport,
    extraRules: WEEKLY_REPORT_RULES,
  });
}
