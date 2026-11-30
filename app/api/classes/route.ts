// POST /api/classes — 반·시간표 저장, 초대 코드 생성
// 기능 ID: T3-01, COM-03 / 담당: 휘성 (명세서 8장)
// 보내는 값: { name, grade, schedules: [{ weekday, start_time, end_time }] }
// 돌려받는 값: { class_id, invite_code }

import { requireRole } from "@/lib/api/auth";
import { notImplemented } from "@/lib/api/response";

export async function POST() {
  const auth = await requireRole(["teacher"]);
  if (!auth.ok) return auth.response;

  // TODO(휘성):
  // 1. 값 검사: 요일 0~6, 같은 요일 중복 없음, 끝 시각 > 시작 시각
  // 2. DB 함수 generate_code()로 겹치지 않는 초대 코드 만들기
  // 3. classes, class_schedules 저장 (관리자 접속)
  return notImplemented("T3-01, COM-03");
}
