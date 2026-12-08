// AI-03 단계별 힌트. 담당: 문기 / 부르는 곳: /api/ai/hint
// 받은 값만 가지고 답을 만듭니다. DB를 읽거나 쓰지 않습니다. 문제 사진을 봅니다.

import "server-only";
import type { NextHintInput, NextHintOutput } from "@/lib/ai/types";
import { AI_MODELS, isMockMode } from "@/lib/ai/config";
import { mock } from "@/lib/ai/mock";
import { INSTRUCTIONS, MAX_TOKENS, SCHEMAS } from "@/lib/ai/prompts";
import { validate } from "@/lib/ai/validate";
import { generateJson } from "@/lib/ai/callModel";

export async function nextHint(input: NextHintInput): Promise<NextHintOutput> {
  if (isMockMode) return mock.nextHint(input);

  // 사진(base64)은 image로 따로 넘기고, 나머지만 글로 보낸다 (중복 방지).
  const { image, ...rest } = input;
  return generateJson<NextHintOutput>({
    model: AI_MODELS.chat,
    instruction: INSTRUCTIONS.nextHint,
    input: rest,
    image,
    maxTokens: MAX_TOKENS.nextHint,
    outputSchema: SCHEMAS.nextHint,
    validate: validate.nextHint,
  });
}
