// AI-02 정리 대화·자유 질문 (S3-02·03·09). 담당: 문기 / 부르는 곳: /api/ai/review
// 받은 값만 가지고 답을 만듭니다. DB를 읽거나 쓰지 않습니다.

import "server-only";
import type { ReviewReplyInput, ReviewReplyOutput } from "@/lib/ai/types";
import { AI_MODELS, isMockMode } from "@/lib/ai/config";
import { mock } from "@/lib/ai/mock";
import { INSTRUCTIONS, MAX_TOKENS, SCHEMAS } from "@/lib/ai/prompts";
import { validate } from "@/lib/ai/validate";
import { generateJson } from "@/lib/ai/callModel";

export async function reviewReply(input: ReviewReplyInput): Promise<ReviewReplyOutput> {
  if (isMockMode) return mock.reviewReply(input);

  return generateJson<ReviewReplyOutput>({
    model: AI_MODELS.chat,
    instruction: INSTRUCTIONS.reviewReply,
    input,
    maxTokens: MAX_TOKENS.reviewReply,
    outputSchema: SCHEMAS.reviewReply,
    validate: validate.reviewReply,
  });
}
