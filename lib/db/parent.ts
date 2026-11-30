// 학부모 화면용 함수 (P1~P2). 담당: 건호 / 부르는 사람: 희찬

import type { Profile, WeeklyReport } from "@/types/database";
import { todo } from "@/lib/db/_todo";

/** 연결된 자녀 목록 */
export async function getChildren(): Promise<Pick<Profile, "id" | "name">[]> {
  return todo("getChildren");
}

/** P2 주간 리포트 목록 (최신 주가 먼저) */
export async function getWeeklyReports(studentId: string): Promise<WeeklyReport[]> {
  return todo("getWeeklyReports", { studentId });
}
