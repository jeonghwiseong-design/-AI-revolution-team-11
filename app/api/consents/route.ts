// POST /api/consents — 동의 저장
// 기능 ID: S1-01·02, P1-02·03 / 담당: 휘성 (명세서 8장)
// 보내는 값: { student_id, items: [{ type, agreed }] }
// 돌려받는 값: { unlocked }
// 학생은 자기 student_id에 ai_notice·service·parent_report만, 학부모는 연결된 자녀에 guardian·overseas_transfer·ai_improvement만 저장.
// ai_improvement(P1-03, 선택 동의)만 거부(false)할 수 있음. 같은 type은 덮어씀 (명세서 6장 consents)

import type { ConsentType, Role } from "@/types/database";
import { requireRole } from "@/lib/api/auth";
import { fail, ok } from "@/lib/api/response";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_TYPES: Record<Exclude<Role, "teacher">, ConsentType[]> = {
  student: ["ai_notice", "service", "parent_report"],
  parent: ["guardian", "overseas_transfer", "ai_improvement"],
};
const OPTIONAL_TYPE: ConsentType = "ai_improvement";

type ConsentItem = { type: ConsentType; agreed: boolean };

export async function POST(request: Request) {
  const auth = await requireRole(["student", "parent"]);
  if (!auth.ok) return auth.response;
  const { user, profile } = auth;
  const role = profile.role as "student" | "parent";

  // 1. 보낸 값 검사
  const body = await request.json().catch(() => null);
  const studentId: unknown = body?.student_id;
  const rawItems: unknown = body?.items;
  if (typeof studentId !== "string" || !studentId || !Array.isArray(rawItems) || rawItems.length === 0) {
    return fail("INVALID_INPUT", "동의 항목을 다시 확인해 주세요");
  }

  const allowed = ALLOWED_TYPES[role];
  const items: ConsentItem[] = [];
  for (const item of rawItems) {
    const type = item?.type;
    const agreed = item?.agreed;
    if (!allowed.includes(type) || typeof agreed !== "boolean") {
      return fail("INVALID_INPUT", "동의 항목을 다시 확인해 주세요");
    }
    if (items.some((it) => it.type === type)) {
      return fail("INVALID_INPUT", "같은 동의 항목이 두 번 들어 있어요");
    }
    if (!agreed && type !== OPTIONAL_TYPE) {
      return fail("INVALID_INPUT", "필수 동의 항목에 모두 동의해 주세요");
    }
    items.push({ type, agreed });
  }

  // 2. 대상 학생 확인: 학생은 자기 자신, 학부모는 연결된 자녀만
  const admin = createAdminClient();
  if (role === "student") {
    if (studentId !== user.id) return fail("FORBIDDEN", "본인의 동의만 저장할 수 있어요");
  } else {
    const { data: link, error } = await admin
      .from("parent_links")
      .select("student_id")
      .eq("parent_id", user.id)
      .eq("student_id", studentId)
      .maybeSingle();
    if (error) return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
    if (!link) return fail("FORBIDDEN", "연결된 자녀의 동의만 저장할 수 있어요");
  }

  // 3. consents 저장 (같은 사람·학생·type이면 덮어쓰기)
  const rows = items.map((it) => ({ user_id: user.id, student_id: studentId, type: it.type, agreed: it.agreed }));
  const { error: saveError } = await admin.from("consents").upsert(rows, { onConflict: "user_id,student_id,type" });
  if (saveError) return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");

  // 4. 잠금 해제 여부는 DB 함수 is_student_unlocked() 하나로만 판단 (로그인한 사람 권한으로 호출)
  const supabase = await createClient();
  const { data: unlocked, error: rpcError } = await supabase.rpc("is_student_unlocked", { p_student_id: studentId });
  if (rpcError) return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");

  return ok({ unlocked: unlocked === true });
}
