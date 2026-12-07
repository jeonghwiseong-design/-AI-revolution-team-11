// POST /api/ai/plan — 계획 질문과 선택지 만들기
// 기능 ID: S2-02, AI-01 / 담당: 휘성 (명세서 8장)
// 보내는 값: { lesson_id }
// 돌려받는 값: { question, plan_from, plan_to, options: [{ label, tasks: [{ plan_date, task }] }] }
// '숙제 없음' 수업이면 INVALID_INPUT (requireStudentCanWrite가 NO_HOMEWORK를 INVALID_INPUT으로 돌려줌)

import type { LessonContext, PlanOption } from "@/lib/ai/types";
import { planQuestion } from "@/lib/ai";
import { requireRole } from "@/lib/api/auth";
import { fail, ok } from "@/lib/api/response";
import { requireStudentCanWrite } from "@/lib/api/student";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlanPeriod, todayKst } from "@/lib/utils/time";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type PlanResponse = { question: string; plan_from: string; plan_to: string; options: PlanOption[] };

export async function POST(request: Request) {
  const auth = await requireRole(["student"]);
  if (!auth.ok) return auth.response;

  // 1. 보낸 값 검사
  const body = await request.json().catch(() => null);
  const lessonId: unknown = body?.lesson_id;
  if (typeof lessonId !== "string" || !UUID_RE.test(lessonId)) {
    return fail("INVALID_INPUT", "수업 정보를 다시 확인해 주세요");
  }

  // 2. 쓰기 조건 확인 (DB 함수 student_can_write, step plan)
  const check = await requireStudentCanWrite(lessonId, "plan");
  if (!check.ok) return check.response;

  // 3. 수업 기록 전체 읽기 (학생은 lessons를 직접 못 읽으므로 관리자 접속)
  const admin = createAdminClient();
  const { data: lesson, error } = await admin
    .from("lessons")
    .select("topic, content, homework, homework_due, points")
    .eq("id", lessonId)
    .maybeSingle<LessonContext>();
  if (error || !lesson) return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  // student_can_write가 숙제 있음을 확인했지만, 마감일이 비어 있으면 계획 기간을 만들 수 없음
  if (!lesson.homework_due) return fail("INVALID_INPUT", "숙제가 없는 수업이라 계획을 세우지 않아요");

  // 4. 계획 기간 = 오늘 ~ 다음 수업 전날 (lib/utils/time.ts)
  const today = todayKst();
  const period = getPlanPeriod(lesson.homework_due, today);

  // 5. AI-01 계획 질문
  try {
    const result = await planQuestion({
      lesson: {
        topic: lesson.topic,
        content: lesson.content,
        homework: lesson.homework,
        homework_due: lesson.homework_due,
        points: lesson.points ?? [],
      },
      today,
      plan_from: period.from,
      plan_to: period.to,
    });
    return ok<PlanResponse>({
      question: result.question,
      plan_from: period.from,
      plan_to: period.to,
      options: result.options,
    });
  } catch (e) {
    console.error("[/api/ai/plan] planQuestion 실패", e);
    return fail("AI_ERROR", "AI가 답하지 못했어요. 잠시 후 다시 시도해 주세요");
  }
}
