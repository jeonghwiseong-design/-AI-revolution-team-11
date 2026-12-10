// POST /api/ai/hint — 다음 단계 힌트 (최대 3), hints_used 1 올림
// 기능 ID: S3-05, AI-03 / 담당: 휘성 (명세서 8장)
// 보내는 값: { problem_id }
// 돌려받는 값: { level, hint }

import { nextHint } from "@/lib/ai";
import { requireRole } from "@/lib/api/auth";
import { loadProblemContext } from "@/lib/api/problem";
import { fail, ok } from "@/lib/api/response";

const MAX_HINT_LEVEL = 3;

type HintResponse = { level: 1 | 2 | 3; hint: string };

export async function POST(request: Request) {
  const auth = await requireRole(["student"]);
  if (!auth.ok) return auth.response;

  // 1. 문제가 내 것인지, student_can_write(lesson_id, "review"), 수업 기록·문제 사진·앞선 힌트 모으기
  const ctx = await loadProblemContext(request, auth.user.id, "/api/ai/hint");
  if (!ctx.ok) return ctx.response;
  const { admin, problem } = ctx;

  // 2. 힌트는 문제마다 3단계까지
  if (problem.hints_used >= MAX_HINT_LEVEL) {
    return fail("HINT_LIMIT", "힌트는 3단계까지 볼 수 있어요");
  }
  const level = (problem.hints_used + 1) as 1 | 2 | 3;

  // 3. AI-03 힌트 만들기
  let hint: string;
  try {
    const result = await nextHint({
      lesson: ctx.lesson,
      image: ctx.image,
      level,
      previous_hints: ctx.previousHints,
    });
    hint = result.hint;
  } catch (e) {
    console.error("[/api/ai/hint] nextHint 실패", e);
    return fail("AI_ERROR", "AI가 힌트를 만들지 못했어요. 잠시 후 다시 시도해 주세요");
  }

  // 4. hints_used + 1
  // 내부 처리(명세서 12장): 읽은 값과 같을 때만 올려, 버튼을 연달아 눌러도 같은 단계 힌트가 두 번 저장되지 않게 함
  const { data: updated, error: updateError } = await admin
    .from("problems")
    .update({ hints_used: level })
    .eq("id", problem.id)
    .eq("hints_used", problem.hints_used)
    .select("id");
  if (updateError) return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  if (!updated || updated.length === 0) {
    // 2단계에서 읽은 뒤 같은 문제의 다른 힌트 요청이 먼저 hints_used를 올린 경우(동시 요청 충돌, #100). /api/review/end와 같은 방식
    return fail("LOCKED", "힌트를 만드는 중이에요. 잠시 후 다시 시도해 주세요");
  }

  // 5. 힌트 저장 (kind = hint)
  const { error: saveError } = await admin
    .from("review_messages")
    .insert({ session_id: problem.session_id, sender: "ai", kind: "hint", problem_id: problem.id, content: hint });
  if (saveError) {
    // 내부 처리(명세서 12장): 힌트를 저장하지 못하면 단계도 되돌려, 학생이 같은 단계를 다시 받을 수 있게 함
    await admin.from("problems").update({ hints_used: problem.hints_used }).eq("id", problem.id).eq("hints_used", level);
    return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  }

  return ok<HintResponse>({ level, hint });
}
