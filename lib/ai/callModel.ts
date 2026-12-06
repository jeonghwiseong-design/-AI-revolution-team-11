// 모든 AI 함수가 쓰는 공용 호출 창구.
// 공통 규칙(rules.ts) + 기능 지시문(prompts.ts)으로 프롬프트를 만들고, AI에게 JSON을 받아
// types.ts 모양인지 검사한다. 틀리면 한 번 다시 요청, 그래도 틀리면 AiError. (명세서 9장)
import "server-only";
import { COMMON_RULES, passesSafetyFilter } from "@/lib/ai/rules";
import type { ProblemImage } from "@/lib/ai/types";

/** AI 호출 실패를 알리는 오류. 서버 API는 이 code로 AI_ERROR 응답을 만든다. */
export class AiError extends Error {
  code: string;
  constructor(message: string, code = "AI_ERROR") {
    super(message);
    this.name = "AiError";
    this.code = code;
  }
}

interface GenerateArgs<O> {
  model: string;
  instruction: string;
  input: unknown;
  image?: ProblemImage;
  maxTokens: number;
  validate: (v: unknown) => v is O;
  /** 공통 규칙 뒤에 더 붙일 규칙 (예: AI-07의 WEEKLY_REPORT_RULES) */
  extraRules?: string;
}

// 실제 AI에 요청해 텍스트 답을 받는 '유일한' 지점.
// TODO(문기): @anthropic-ai/sdk 설치 + ANTHROPIC_API_KEY 설정이 끝나면 이 함수 안을 실제 호출로 바꾼다.
//   import Anthropic from "@anthropic-ai/sdk";  (파일 맨 위에서)
//   const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 60000, maxRetries: 0 });
//   const res = await client.messages.create({ model, max_tokens: maxTokens, system, messages });
//   return res.content.filter((b) => b.type === "text").map((b) => b.text).join("");
async function callRaw(
  model: string,
  system: string,
  messages: unknown[],
  maxTokens: number,
): Promise<string> {
  // 연결 전 안전장치: 준비된 요청 정보를 담아 명확한 오류를 던진다.
  const prepared = { model, maxTokens, blocks: messages.length, systemChars: system.length };
  throw new AiError(
    `AI가 아직 연결되지 않았어요 (요청 준비됨: ${JSON.stringify(prepared)}). ` +
      "@anthropic-ai/sdk 설치 + ANTHROPIC_API_KEY 설정 후 연결하세요. 지금은 AI_MOCK=true로 가짜 답을 쓰세요.",
  );
}

export async function generateJson<O>({
  model,
  instruction,
  input,
  image,
  maxTokens,
  validate,
  extraRules,
}: GenerateArgs<O>): Promise<O> {
  if (!model) {
    throw new AiError("AI 모델이 아직 정해지지 않았어요. lib/ai/config.ts에서 모델을 정해 주세요.");
  }

  const rules = extraRules ? `${COMMON_RULES}\n\n${extraRules}` : COMMON_RULES;
  const system = `${rules}\n\n[이번 작업]\n${instruction}\n\n반드시 위 형식의 JSON 하나로만 답한다. 다른 말을 덧붙이지 않는다.`;

  const userContent: unknown[] = [];
  if (image) {
    userContent.push({
      type: "image",
      source: { type: "base64", media_type: image.mediaType, data: image.base64 },
    });
  }
  userContent.push({ type: "text", text: JSON.stringify(input) });
  const messages = [{ role: "user", content: userContent }];

  // JSON 받기 → 모양 검사 → 유해 표현 거르기 → 틀리면 한 번 더(최대 2번).
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await callRaw(model, system, messages, maxTokens);
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      continue;
    }
    if (validate(parsed)) {
      if (!passesSafetyFilter(text)) {
        throw new AiError("AI 답에 부적절한 내용이 있어 돌려줄 수 없어요.", "AI_UNSAFE");
      }
      return parsed;
    }
  }
  throw new AiError("AI 응답 형식이 올바르지 않아요. 잠시 뒤 다시 시도해 주세요.");
}
