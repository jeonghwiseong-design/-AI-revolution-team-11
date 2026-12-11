// AI-06 반 분석·수업 제안. 담당: 문기 / 부르는 곳: /api/cron/insights
// 받은 값만 가지고 답을 만듭니다. DB를 읽거나 쓰지 않습니다.

import "server-only";
import type { AnalyzeClassInput, AnalyzeClassOutput } from "@/lib/ai/types";
import { AI_MODELS, isMockMode } from "@/lib/ai/config";
import { mock } from "@/lib/ai/mock";
import { INSTRUCTIONS, MAX_TOKENS, SCHEMAS } from "@/lib/ai/prompts";
import { validate } from "@/lib/ai/validate";
import { generateJson } from "@/lib/ai/callModel";
import { CLASS_ANALYSIS_RULES } from "@/lib/ai/rules";

export async function analyzeClass(input: AnalyzeClassInput): Promise<AnalyzeClassOutput> {
  if (isMockMode) return mock.analyzeClass(input);

  return generateJson<AnalyzeClassOutput>({
    model: AI_MODELS.analysis,
    instruction: INSTRUCTIONS.analyzeClass,
    input,
    maxTokens: MAX_TOKENS.analyzeClass,
    outputSchema: SCHEMAS.analyzeClass,
    validate: validate.analyzeClass,
    extraRules: CLASS_ANALYSIS_RULES,
  });
}
