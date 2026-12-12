// 모든 AI 함수가 쓰는 공용 호출 창구.
// 공통 규칙(rules.ts) + 기능 지시문(prompts.ts)으로 프롬프트를 만들고, AI에게 JSON을 받아
// types.ts 모양인지 검사한다. 틀리면 한 번 다시 요청, 그래도 틀리면 AiError. (명세서 9장)
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { AI_EFFORT } from "@/lib/ai/config";
import { COMMON_RULES, passesSafetyFilter, stripMarkdown } from "@/lib/ai/rules";
import type { ProblemImage } from "@/lib/ai/types";

/**
 * AI 호출 실패를 알리는 오류.
 * code는 로그·디버그용 내부 구분값일 뿐이고, 서버 API가 화면에 돌려주는 오류는 항상 AI_ERROR다.
 */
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
  /** 구조화 출력 스키마 (prompts.ts의 SCHEMAS). 있으면 AI가 이 JSON 모양으로만 답하도록 강제 */
  outputSchema?: Anthropic.JSONOutputFormat;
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
  outputSchema?: Anthropic.JSONOutputFormat,
): Promise<string> {
  // 생각의 깊이(effort)를 설정하고, 스키마가 있으면 그 JSON 형식을 강제한다.
  const output_config: Anthropic.OutputConfig = { effort: AI_EFFORT };
  if (outputSchema) output_config.format = outputSchema;

  let res: Anthropic.Message;
  try {
    res = await getClient().messages.create({
      model,
      max_tokens: maxTokens,
      system,
      messages,
      output_config,
    });
  } catch (e) {
    if (e instanceof AiError) throw e;
    throw new AiError(
      `AI 호출에 실패했어요: ${e instanceof Error ? e.message : String(e)}`,
      "AI_CALL_FAILED",
    );
  }

  // 왜 멈췄는지 확인한다: 안전상 거절, 또는 길이 초과로 잘린 경우를 명확히 알린다.
  if (res.stop_reason === "refusal") {
    const why = res.stop_details?.explanation ? ` (${res.stop_details.explanation})` : "";
    throw new AiError(`AI가 안전상 답변을 거절했어요.${why}`);
  }
  if (res.stop_reason === "max_tokens" || res.stop_reason === "model_context_window_exceeded") {
    throw new AiError(
      "AI 답이 너무 길어 중간에 잘렸어요. lib/ai/prompts.ts의 max_tokens를 늘려 주세요.",
    );
  }

  // 텍스트 블록만 모아 하나의 문자열로 (thinking 등 다른 블록은 제외)
  return res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}

export async function generateJson<O>({
  model,
  instruction,
  input,
  image,
  maxTokens,
  validate,
  extraRules,
  outputSchema,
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

  // JSON 받기 → 마크다운 기호 걷기 → 모양 검사 → 유해 표현 거르기 → 틀리면 한 번 더(최대 2번).
  let unsafe = false;
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await callRaw(model, system, messages, maxTokens, outputSchema);
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      continue;
    }
    // 화면은 AI 글을 일반 글자로 보여 주므로 섞여 온 **·# 같은 기호를 걷어 낸다 (#115)
    parsed = mapStrings(parsed, stripMarkdown);
    if (!validate(parsed)) continue;
    // 화면에 나갈 글(JSON 안의 모든 문자열 값)만 모아 검사한다. 걸리면 한 번 다시 요청.
    if (!passesSafetyFilter(collectStrings(parsed).join("\n"))) {
      unsafe = true;
      continue;
    }
    return parsed;
  }
  // 명세서(§9)대로 서버 API 응답은 AI_ERROR 하나. 아래 문구는 로그용 구분이다.
  if (unsafe) throw new AiError("AI 답에 부적절한 내용이 있어 돌려줄 수 없어요.");
  throw new AiError("AI 응답 형식이 올바르지 않아요. 잠시 뒤 다시 시도해 주세요.");
}

/** JSON 값 안의 문자열 값마다 fn을 적용한 새 값을 만든다 (키 이름은 그대로) */
function mapStrings(v: unknown, fn: (s: string) => string): unknown {
  if (typeof v === "string") return fn(v);
  if (Array.isArray(v)) return v.map((x) => mapStrings(x, fn));
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mapStrings(x, fn)]));
  }
  return v;
}

/** JSON 값 안의 문자열을 전부 모은다 (키 이름은 빼고 값만) */
function collectStrings(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(collectStrings);
  if (v && typeof v === "object") return Object.values(v).flatMap(collectStrings);
  return [];
}
