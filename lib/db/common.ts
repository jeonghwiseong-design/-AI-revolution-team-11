// 공통 조회 함수 (명세서 8장 lib/db). 담당: 건호 / 부르는 사람: 희찬(화면)
// 화면은 Supabase를 직접 부르지 않고 이 함수만 부릅니다. 안에서는 lib/supabase/client.ts를 씁니다.

import type { Consent, ConsentType, Profile } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import { getMyId, toError } from "@/lib/db/_shared";

/** 내 역할·이름·연결 코드 (공통, S1-03 연결 코드 표시) */
export async function getMyProfile(): Promise<Profile> {
  const supabase = createClient();
  const myId = await getMyId(supabase);
  const { data, error } = await supabase.from("profiles").select("*").eq("id", myId).single();
  if (error || !data) throw toError(error, "내 정보를 불러오지 못했어요");
  return data as Profile;
}

export interface ConsentStatus {
  /** 학생 본인 S1-01·02 동의 완료 */
  student_done: boolean;
  /** 학부모 P1-02 동의 완료 */
  guardian_done: boolean;
  /** 앱 사용 잠금 해제 (위 둘 다 완료) */
  unlocked: boolean;
  /** P1-03 AI 개선 활용 동의 (선택). 아직 답하지 않았으면 null */
  ai_improvement: boolean | null;
}

const STUDENT_TYPES: ConsentType[] = ["ai_notice", "service", "parent_report"];
const GUARDIAN_TYPES: ConsentType[] = ["guardian", "overseas_transfer"];

/** 동의 여부와 잠금 상태 (S1, P1) */
export async function getConsentStatus(studentId: string): Promise<ConsentStatus> {
  const supabase = createClient();
  // 잠금 해제는 DB 함수 is_student_unlocked 하나로만 판단 (명세서 6장 consents). 나머지 칸은 동의 행으로 계산
  const [consents, unlocked] = await Promise.all([
    supabase.from("consents").select("user_id, type, agreed").eq("student_id", studentId),
    supabase.rpc("is_student_unlocked", { p_student_id: studentId }),
  ]);
  if (consents.error) throw toError(consents.error, "동의 상태를 불러오지 못했어요");
  if (unlocked.error) throw toError(unlocked.error, "동의 상태를 불러오지 못했어요");

  const rows = (consents.data ?? []) as Pick<Consent, "user_id" | "type" | "agreed">[];
  // 학생 본인 동의는 user_id가 학생, 학부모 동의는 user_id가 학생이 아닌 행 (학부모 1명–학생 1명)
  const byStudent = rows.filter((r) => r.user_id === studentId);
  const byParent = rows.filter((r) => r.user_id !== studentId);
  const agreedAll = (list: typeof rows, types: ConsentType[]) =>
    types.every((t) => list.some((r) => r.type === t && r.agreed));

  return {
    student_done: agreedAll(byStudent, STUDENT_TYPES),
    guardian_done: agreedAll(byParent, GUARDIAN_TYPES),
    unlocked: unlocked.data === true,
    ai_improvement: byParent.find((r) => r.type === "ai_improvement")?.agreed ?? null,
  };
}
