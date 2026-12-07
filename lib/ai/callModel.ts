// 모든 AI 함수가 쓰는 공용 호출 창구.
// 공통 규칙(rules.ts) + 기능 지시문(prompts.ts)으로 프롬프트를 만들고, AI에게 JSON을 받아
// types.ts 모양인지 검사한다. 틀리면 한 번 다시 요청, 그래도 틀리면 AiError. (명세서 9장)
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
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

// Anthropic 클라이언트는 한 번만 만들어 재사용한다. 키가 없으면 그때 명확히 알린다.
let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new AiError(
        "ANTHROPIC_API_KEY가 설정되지 않았어요. .env.local을 확인해 주세요.",
        "AI_NO_KEY",
      );
    }
    client = new Anthropic({ apiKey, timeout: 60000, maxRetries: 1 });
  }
  return client;
}

// 실제 AI에 요청해 텍스트 답을 받는 '유일한' 지점. (키: process.env.ANTHROPIC_API_KEY)
async function callRaw(
  model: string,
  system: string,
  messages: Anthropic.MessageParam[],
  maxTokens: number,
): Promise<string> {
  try {
    const res = await getClient().messages.create({
      model,
      max_tokens: maxTokens,
      system,
      messages,
    });
    // 텍스트 블록만 모아 하나의 문자열로 (thinking 등 다른 블록은 제외)
    return res.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
  } catch (e) {
    if (e instanceof AiError) throw e;
    throw new AiError(
      `AI 호출에 실패했어요: ${e instanceof Error ? e.message : String(e)}`,
      "AI_CALL_FAILED",
    );
  }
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

  const userContent: Anthropic.ContentBlockParam[] = [];
  if (image) {
    userContent.push({
      type: "image",
      source: { type: "base64", media_type: image.mediaType, data: image.base64 },
    });
  }
  userContent.push({ type: "text", text: JSON.stringify(input) });
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: userContent }];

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
        // 명세서(§9)의 오류 코드는 AI_ERROR 하나로 통일한다.
        throw new AiError("AI 답에 부적절한 내용이 있어 돌려줄 수 없어요.");
      }
      return parsed;
    }
  }
  throw new AiError("AI 응답 형식이 올바르지 않아요. 잠시 뒤 다시 시도해 주세요.");
}
