// POST /api/ai/solution — 전체 풀이. hints_used = 3일 때만, solution_viewed 기록
// 기능 ID: S3-06, AI-04 / 담당: 휘성 (명세서 8장)
// 보내는 값: { problem_id }
// 돌려받는 값: { solution }

import { fullSolution } from "@/lib/ai";
import { requireRole } from "@/lib/api/auth";
import { loadProblemContext, type ProblemContext } from "@/lib/api/problem";
import { fail, ok } from "@/lib/api/response";

const MAX_HINT_LEVEL = 3;

type SolutionResponse = { solution: string };

export async function POST(request: Request) {
  const auth = await requireRole(["student"]);
  if (!auth.ok) return auth.response;

  // 1. 문제가 내 것인지, student_can_write(lesson_id, "review"), 수업 기록·문제 사진·앞선 힌트 모으기
  const ctx = await loadProblemContext(request, auth.user.id, "/api/ai/solution");
  if (!ctx.ok) return ctx.response;
  const { admin, problem } = ctx;

  // 2. 그 문제의 힌트 3단계를 모두 본 뒤에만 풀이
  if (problem.hints_used !== MAX_HINT_LEVEL) {
    return fail("HINT_LIMIT", "힌트 3단계를 모두 본 뒤에 풀이를 볼 수 있어요");
  }

  // 내부 처리(명세서 12장): 이미 풀이를 봤으면 AI를 다시 부르지 않고 저장된 풀이를 돌려줌 (풀이가 두 번 쌓이지 않게)
  if (problem.solution_viewed) {
    const saved = await savedSolution(admin, problem.id);
    if (saved) return ok<SolutionResponse>({ solution: saved });
  }

  // 3. AI-04 풀이 만들기
  let solution: string;
  try {
    const result = await fullSolution({
      lesson: ctx.lesson,
      image: ctx.image,
      previous_hints: ctx.previousHints,
    });
    solution = result.solution;
  } catch (e) {
    console.error("[/api/ai/solution] fullSolution 실패", e);
    return fail("AI_ERROR", "AI가 풀이를 만들지 못했어요. 잠시 후 다시 시도해 주세요");
  }

  // 4. 풀이 저장 (kind = solution)
  const { data: savedRow, error: saveError } = await admin
    .from("review_messages")
    .insert({ session_id: problem.session_id, sender: "ai", kind: "solution", problem_id: problem.id, content: solution })
    .select("id")
    .single<{ id: string }>();
  if (saveError || !savedRow) return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");

  // 5. solution_viewed = true
  const { error: updateError } = await admin.from("problems").update({ solution_viewed: true }).eq("id", problem.id);
  if (updateError) {
    // 내부 처리(명세서 12장): 기록을 남기지 못하면 저장한 풀이도 지워, 풀이는 있는데 '안 봄'으로 남지 않게 함
    await admin.from("review_messages").delete().eq("id", savedRow.id);
    return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  }

  return ok<SolutionResponse>({ solution });
}

/** 그 문제에 처음 저장된 풀이 */
async function savedSolution(admin: ProblemContext["admin"], problemId: string): Promise<string | null> {
  const { data } = await admin
    .from("review_messages")
    .select("content")
    .eq("problem_id", problemId)
    .eq("kind", "solution")
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(1)
    .maybeSingle<{ content: string }>();
  return data?.content ?? null;
}
