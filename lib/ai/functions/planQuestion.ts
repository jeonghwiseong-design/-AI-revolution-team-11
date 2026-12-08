// AI-01 계획 질문. 담당: 문기 / 부르는 곳: /api/ai/plan
// 받은 값만 가지고 답을 만듭니다. DB를 읽거나 쓰지 않습니다.

import "server-only";
import type { PlanQuestionInput, PlanQuestionOutput } from "@/lib/ai/types";
import { AI_MODELS, isMockMode } from "@/lib/ai/config";
import { mock } from "@/lib/ai/mock";
import { INSTRUCTIONS, MAX_TOKENS, SCHEMAS } from "@/lib/ai/prompts";
import { validate, planDatesInRange } from "@/lib/ai/validate";
import { generateJson } from "@/lib/ai/callModel";

export async function planQuestion(input: PlanQuestionInput): Promise<PlanQuestionOutput> {
  if (isMockMode) return mock.planQuestion(input);

  return generateJson<PlanQuestionOutput>({
    model: AI_MODELS.chat,
    instruction: INSTRUCTIONS.planQuestion,
    input,
    maxTokens: MAX_TOKENS.planQuestion,
    outputSchema: SCHEMAS.planQuestion,
    // 모양 검사 + 모든 할 일 날짜가 계획 기간 안인지 검사 (벗어나면 한 번 다시 요청)
    validate: (v): v is PlanQuestionOutput =>
      validate.planQuestion(v) && planDatesInRange(v, input.plan_from, input.plan_to),
  });
}
