// 학부모 화면용 함수 (P1~P2). 담당: 건호 / 부르는 사람: 희찬 (명세서 8장 lib/db)

import type { Profile, WeeklyReport } from "@/types/database";
import { todo } from "@/lib/db/_todo";

/** 연결된 자녀 (학부모 1명–자녀 1명). 연결 전이면 null */
export async function getChild(): Promise<Pick<Profile, "id" | "name"> | null> {
  return todo("getChild");
}

/** P2 주간 리포트 목록 (최신 주가 먼저). 비어 있으면 '첫 리포트는 이번 주 일요일 21:00에 만들어져요' (P2-03) */
export async function getWeeklyReports(studentId: string): Promise<WeeklyReport[]> {
  return todo("getWeeklyReports", { studentId });
}
