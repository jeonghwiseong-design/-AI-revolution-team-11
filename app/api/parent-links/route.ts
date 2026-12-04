// POST /api/parent-links — 연결 코드로 자녀 연결 (학부모 1명–자녀 1명)
// 기능 ID: COM-05, P1-01 / 담당: 휘성 (명세서 8장)
// 보내는 값: { link_code }
// 돌려받는 값: { student_id, student_name }

import { requireRole } from "@/lib/api/auth";
import { notImplemented } from "@/lib/api/response";

export async function POST() {
  const auth = await requireRole(["parent"]);
  if (!auth.ok) return auth.response;

  // TODO(휘성):
  // 1. profiles에서 link_code로 학생 찾기, 없으면 INVALID_CODE
  // 2. 그 학생이 이미 학부모와 연결됐거나, 이 학부모가 이미 자녀와 연결됐으면 ALREADY_LINKED
  // 3. parent_links 저장 (관리자 접속)
  return notImplemented("COM-05, P1-01");
}
