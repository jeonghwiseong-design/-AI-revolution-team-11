// AI-03 단계별 힌트. 담당: 문기 / 부르는 곳: /api/ai/hint
// 받은 값만 가지고 답을 만듭니다. DB를 읽거나 쓰지 않습니다.

import "server-only";
import type { NextHintInput, NextHintOutput } from "@/lib/ai/types";
import { isMockMode } from "@/lib/ai/config";
import { mock } from "@/lib/ai/mock";

export async function nextHint(input: NextHintInput): Promise<NextHintOutput> {
  if (isMockMode) return mock.nextHint(input);

  // TODO(문기): 실제 AI 호출
  // 1. lib/ai/rules.ts의 COMMON_RULES + 이 기능의 지시문으로 프롬프트 만들기
  // 2. AI_MODELS.chat 모델 호출 (키: process.env.AI_API_KEY)
  // 3. JSON으로 답하게 하고 NextHintOutput 모양인지 검사. 틀리면 한 번 다시 요청, 그래도 틀리면 오류
  throw new Error("AI-03 nextHint: 아직 만들지 않았어요 (AI_MOCK=true로 가짜 답을 쓸 수 있어요)");
}
