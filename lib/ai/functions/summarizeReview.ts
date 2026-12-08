// AI-05 복습 요약. 담당: 문기 / 부르는 곳: /api/review/end, /api/cron/insights (끝내지 않은 복습)
// 받은 값만 가지고 답을 만듭니다. DB를 읽거나 쓰지 않습니다.

import "server-only";
import type { SummarizeReviewInput, SummarizeReviewOutput } from "@/lib/ai/types";
import { AI_MODELS, isMockMode } from "@/lib/ai/config";
import { mock } from "@/lib/ai/mock";
import { INSTRUCTIONS, MAX_TOKENS, SCHEMAS } from "@/lib/ai/prompts";
import { validate } from "@/lib/ai/validate";
import { generateJson } from "@/lib/ai/callModel";

export async function summarizeReview(input: SummarizeReviewInput): Promise<SummarizeReviewOutput> {
  if (isMockMode) return mock.summarizeReview(input);

  return generateJson<SummarizeReviewOutput>({
    model: AI_MODELS.chat,
    instruction: INSTRUCTIONS.summarizeReview,
    input,
    maxTokens: MAX_TOKENS.summarizeReview,
    outputSchema: SCHEMAS.summarizeReview,
    validate: validate.summarizeReview,
  });
}
