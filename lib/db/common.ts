// 공통 조회 함수 (명세서 8장 lib/db). 담당: 건호 / 부르는 사람: 희찬(화면)
// 화면은 Supabase를 직접 부르지 않고 이 함수만 부릅니다. 안에서는 lib/supabase/client.ts를 씁니다.

import type { Profile } from "@/types/database";
import { todo } from "@/lib/db/_todo";

/** 내 역할·이름·연결 코드 (공통, S1-03 연결 코드 표시) */
export async function getMyProfile(): Promise<Profile> {
  return todo("getMyProfile");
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

/** 동의 여부와 잠금 상태 (S1, P1) */
export async function getConsentStatus(studentId: string): Promise<ConsentStatus> {
  return todo("getConsentStatus", { studentId });
}
