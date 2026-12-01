// AI-04 풀이 보기. 담당: 문기 / 부르는 곳: /api/ai/solution
// 받은 값만 가지고 답을 만듭니다. DB를 읽거나 쓰지 않습니다. 문제 사진을 봅니다.

import "server-only";
import type { FullSolutionInput, FullSolutionOutput } from "@/lib/ai/types";
import { AI_MODELS, isMockMode } from "@/lib/ai/config";
import { mock } from "@/lib/ai/mock";
import { INSTRUCTIONS, MAX_TOKENS } from "@/lib/ai/prompts";
import { validate } from "@/lib/ai/validate";
import { generateJson } from "@/lib/ai/callModel";

export async function fullSolution(input: FullSolutionInput): Promise<FullSolutionOutput> {
  if (isMockMode) return mock.fullSolution(input);

  return generateJson<FullSolutionOutput>({
    model: AI_MODELS.chat,
    instruction: INSTRUCTIONS.fullSolution,
    input: { grade: input.lesson.grade, topic: input.lesson.topic },
    image: input.image,
    maxTokens: MAX_TOKENS.fullSolution,
    validate: validate.fullSolution,
  });
}
