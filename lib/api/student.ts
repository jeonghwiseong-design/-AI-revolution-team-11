// 학생용 서버 API에서 "이 수업에 쓸 수 있는가"를 확인하는 함수 (명세서 6장 DB 함수, 8장). 담당: 휘성
// 판단은 DB 함수 student_can_write() 하나로만 합니다. RLS도 같은 함수를 쓰므로 API와 DB의 판단이 어긋나지 않습니다.
//
// 사용 예 (/api/ai/hint):
//   const check = await requireStudentCanWrite(lessonId, "review");
//   if (!check.ok) return check.response;

import "server-only";
import type { WriteBlockReason, WriteStep } from "@/types/database";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/api/response";

const MESSAGES: Record<WriteBlockReason, string> = {
  NOT_MEMBER: "내 반의 수업이 아니에요",
  NOT_UNLOCKED: "학부모 동의 후 사용할 수 있어요",
  NOT_ENDED: "수업이 끝난 뒤에 할 수 있어요",
  DEADLINE_PASSED: "회고 마감이 지나 잠겼어요",
  NO_HOMEWORK: "숙제가 없는 수업이라 계획을 세우지 않아요",
  PLAN_EXISTS: "이미 계획을 확정했어요",
  NO_PLAN: "계획을 먼저 세워 주세요",
  REVIEW_ENDED: "이미 끝낸 복습이에요",
  REVIEW_NOT_ENDED: "복습을 끝낸 뒤에 회고할 수 있어요",
  ALREADY_REFLECTED: "이미 회고를 저장했어요",
};

type CheckResult = { ok: true } | { ok: false; response: ReturnType<typeof fail> };

/** 로그인한 학생(세션)의 권한으로 DB 함수 student_can_write(lesson_id, step)를 부름 */
export async function requireStudentCanWrite(lessonId: string, step: WriteStep): Promise<CheckResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("student_can_write", { p_lesson_id: lessonId, p_step: step });
  if (error) return { ok: false, response: fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요") };
  if (data === null) return { ok: true };

  const reason = data as WriteBlockReason;
  // 소속이 아니면 FORBIDDEN, '숙제 없음' 수업에 계획 요청(step plan)이면 INVALID_INPUT, 나머지는 LOCKED (명세서 8장)
  const code = reason === "NOT_MEMBER" ? "FORBIDDEN" : reason === "NO_HOMEWORK" ? "INVALID_INPUT" : "LOCKED";
  return { ok: false, response: fail(code, MESSAGES[reason] ?? "지금은 할 수 없어요") };
}
