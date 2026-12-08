// POST /api/parent-links — 연결 코드로 자녀 연결 (학부모 1명–자녀 1명)
// 기능 ID: COM-05, P1-01 / 담당: 휘성 (명세서 8장)
// 보내는 값: { link_code }
// 돌려받는 값: { student_id, student_name }
// 학생 1명–학부모 1명만 연결(1:1). 이미 연결된 코드이거나 이미 자녀가 있는 학부모면 ALREADY_LINKED (명세서 6장 parent_links)

import type { Profile } from "@/types/database";
import { requireRole } from "@/lib/api/auth";
import { fail, ok } from "@/lib/api/response";
import { createAdminClient } from "@/lib/supabase/admin";

const UNIQUE_VIOLATION = "23505";

export async function POST(request: Request) {
  const auth = await requireRole(["parent"]);
  if (!auth.ok) return auth.response;
  const { user } = auth;

  // 1. 보낸 값 검사 (앞뒤 공백은 지우고 대문자로 맞춤: 코드는 영문 대문자+숫자 6자리)
  const body = await request.json().catch(() => null);
  const rawCode: unknown = body?.link_code;
  const linkCode = typeof rawCode === "string" ? rawCode.trim().toUpperCase() : "";
  if (!linkCode) return fail("INVALID_INPUT", "연결 코드를 입력해 주세요");

  // 2. profiles에서 link_code로 학생 찾기 (다른 사람의 행이라 관리자 접속)
  const admin = createAdminClient();
  const { data: student, error: findError } = await admin
    .from("profiles")
    .select("id, name")
    .eq("role", "student")
    .eq("link_code", linkCode)
    .maybeSingle<Pick<Profile, "id" | "name">>();
  if (findError) return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  if (!student) return fail("INVALID_CODE", "없는 연결 코드예요");

  // 3. 이 학생이 이미 학부모와 연결됐거나, 이 학부모가 이미 자녀와 연결됐으면 ALREADY_LINKED
  const { data: existing, error: linkError } = await admin
    .from("parent_links")
    .select("parent_id, student_id")
    .or(`parent_id.eq.${user.id},student_id.eq.${student.id}`)
    .limit(1);
  if (linkError) return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  if (existing && existing.length > 0) {
    return existing[0].parent_id === user.id
      ? fail("ALREADY_LINKED", "이미 연결된 자녀가 있어요")
      : fail("ALREADY_LINKED", "이미 다른 학부모와 연결된 코드예요");
  }

  // 4. parent_links 저장. 동시에 연결해 중복 제약에 걸리면 ALREADY_LINKED
  const { error: saveError } = await admin.from("parent_links").insert({ parent_id: user.id, student_id: student.id });
  if (saveError) {
    if (saveError.code === UNIQUE_VIOLATION) return fail("ALREADY_LINKED", "이미 연결된 코드이거나 연결된 자녀가 있어요");
    return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  }

  return ok({ student_id: student.id, student_name: student.name });
}
