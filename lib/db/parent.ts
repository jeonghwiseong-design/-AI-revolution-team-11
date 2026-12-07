// 학부모 화면용 함수 (P1~P2). 담당: 건호 / 부르는 사람: 희찬 (명세서 8장 lib/db)

import type { Profile, WeeklyReport } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import { getMyId, toError } from "@/lib/db/_shared";

/** 연결된 자녀 (학부모 1명–자녀 1명). 연결 전이면 null */
export async function getChild(): Promise<Pick<Profile, "id" | "name"> | null> {
  const supabase = createClient();
  const myId = await getMyId(supabase);
  const { data: link, error } = await supabase
    .from("parent_links")
    .select("student_id")
    .eq("parent_id", myId)
    .maybeSingle();
  if (error) throw toError(error, "자녀 정보를 불러오지 못했어요");
  if (!link) return null;

  // parent_links는 profiles를 두 번(학부모·학생) 가리켜 묶어 읽기가 헷갈리므로 학생 이름은 따로 읽음
  const { data: child, error: childError } = await supabase
    .from("profiles")
    .select("id, name")
    .eq("id", link.student_id)
    .single();
  if (childError || !child) throw toError(childError, "자녀 정보를 불러오지 못했어요");
  return child as Pick<Profile, "id" | "name">;
}

/** P2 주간 리포트 목록 (최신 주가 먼저). 비어 있으면 '첫 리포트는 이번 주 일요일 21:00에 만들어져요' (P2-03) */
export async function getWeeklyReports(studentId: string): Promise<WeeklyReport[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("weekly_reports")
    .select("*")
    .eq("student_id", studentId)
    .order("week_start", { ascending: false });
  if (error) throw toError(error, "주간 리포트를 불러오지 못했어요");
  return (data ?? []) as WeeklyReport[];
}
