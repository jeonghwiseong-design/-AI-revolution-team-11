// AI-04 풀이 보기. 담당: 문기 / 부르는 곳: /api/ai/solution
// 받은 값만 가지고 답을 만듭니다. DB를 읽거나 쓰지 않습니다. 문제 사진을 봅니다.

import "server-only";
import type { FullSolutionInput, FullSolutionOutput } from "@/lib/ai/types";
import { AI_MODELS, isMockMode } from "@/lib/ai/config";
import { mock } from "@/lib/ai/mock";
import { INSTRUCTIONS, MAX_TOKENS, SCHEMAS } from "@/lib/ai/prompts";
import { validate } from "@/lib/ai/validate";
import { generateJson } from "@/lib/ai/callModel";

export async function fullSolution(input: FullSolutionInput): Promise<FullSolutionOutput> {
  if (isMockMode) return mock.fullSolution(input);

  // 사진(base64)은 image로 따로 넘기고, 나머지만 글로 보낸다 (중복 방지).
  const { image, ...rest } = input;
  return generateJson<FullSolutionOutput>({
    model: AI_MODELS.chat,
    instruction: INSTRUCTIONS.fullSolution,
    input: rest,
    image,
    maxTokens: MAX_TOKENS.fullSolution,
    outputSchema: SCHEMAS.fullSolution,
    validate: validate.fullSolution,
  });
}
