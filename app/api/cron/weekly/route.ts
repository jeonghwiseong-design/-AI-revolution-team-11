// GET /api/cron/weekly — 학부모 주간 리포트 만들기 (명세서 10장 예약 작업)
// Supabase pg_cron이 일요일 21:00~23:50(한국 시간) 10분마다 부름
// 기능 ID: P2, AI-07 / 담당: 휘성 (명세서 8장). 실행 간격은 supabase/cron.sql (문기)
// 보내는 값: 없음 (Authorization: Bearer <CRON_SECRET>)
// 돌려받는 값: { processed } (처리한 학생 수)
// 할 일: 이번 리포트 기간의 weekly_reports가 아직 없는 학생(반에 속한 모든 학생)을 최대 10명 골라
//   통계 계산 → 활동이 있으면 AI-07, 없으면 has_activity = false → 기간 안 선생님 코멘트 복사 → 저장

import type { WeeklyReportInput } from "@/lib/ai/types";
import { writeWeeklyReport } from "@/lib/ai";
import { isCronRequest } from "@/lib/api/cron";
import { fail, ok } from "@/lib/api/response";
import { createAdminClient } from "@/lib/supabase/admin";
import { getLastReportPeriod } from "@/lib/utils/time";
import type { Execution } from "@/types/database";

// 한 번에 처리하는 양을 제한해 Vercel 함수 실행 시간 안에 끝냄
export const maxDuration = 60;

/** 한 번에 처리하는 학생 수 (명세서 10장). 남은 학생은 다음 실행(10분 뒤)에서 */
const BATCH_SIZE = 10;

const EXECUTION_RATE: Record<Execution, number> = { done: 100, half: 50, none: 0 };

type MemberRow = { student_id: string; profiles: { pseudonym_id: string } | null };
type PlanRow = { student_id: string; plan_date: string; task: string };
type ReviewRow = { student_id: string; summary: string | null };
type ReflectionRow = {
  student_id: string;
  execution: Execution | null;
  confused_note: string | null;
  understanding: number;
};
type CommentRow = { student_id: string; comment: string; lessons: { lesson_date: string } | null };

type ReportRow = {
  student_id: string;
  week_start: string;
  period_start: string;
  period_end: string;
  has_activity: boolean;
  plan_rate: number | null;
  review_count: number;
  avg_understanding: number | null;
  ai_summary: string | null;
  comments: { lesson_date: string; comment: string }[];
};

export async function GET(request: Request) {
  if (!isCronRequest(request)) return fail("UNAUTHORIZED", "예약 작업만 호출할 수 있어요");

  const admin = createAdminClient();

  // 1. 리포트 기간 (지난주 일요일 21:00 ~ 이번 주 일요일 21:00)
  //    시작은 포함, 끝은 제외 [start, end): 끝 시각 정각에 저장된 기록이 두 주 리포트에 겹쳐 들어가지 않게 함
  const period = getLastReportPeriod();
  const from = period.start.toISOString();
  const to = period.end.toISOString();

  // 2. 반에 속한 모든 학생 중 이번 기간 리포트가 아직 없는 학생을 최대 10명
  const [membersRes, doneRes] = await Promise.all([
    admin.from("class_members").select("student_id, profiles(pseudonym_id)").order("student_id"),
    admin.from("weekly_reports").select("student_id").eq("week_start", period.week_start),
  ]);
  if (membersRes.error || doneRes.error) {
    console.error("[/api/cron/weekly] 학생 목록 읽기 실패", membersRes.error ?? doneRes.error);
    return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  }
  const done = new Set((doneRes.data as { student_id: string }[]).map((r) => r.student_id));
  const targets = (membersRes.data as unknown as MemberRow[])
    .filter((m) => !done.has(m.student_id) && m.profiles)
    .slice(0, BATCH_SIZE);
  if (targets.length === 0) return ok({ processed: 0 });
  const ids = targets.map((t) => t.student_id);

  // 3. 기간 안의 계획(created_at)·끝낸 복습(ended_at)·회고(created_at)·선생님 코멘트(updated_at)를 한 번에 읽기
  const [plansRes, reviewsRes, reflectionsRes, commentsRes] = await Promise.all([
    admin
      .from("plans")
      .select("student_id, plan_date, task")
      .in("student_id", ids)
      .gte("created_at", from)
      .lt("created_at", to)
      .order("plan_date"),
    admin
      .from("review_sessions")
      .select("student_id, summary")
      .in("student_id", ids)
      .not("ended_at", "is", null)
      .gte("ended_at", from)
      .lt("ended_at", to)
      .order("ended_at"),
    admin
      .from("reflections")
      .select("student_id, execution, confused_note, understanding")
      .in("student_id", ids)
      .gte("created_at", from)
      .lt("created_at", to)
      .order("created_at"),
    admin
      .from("teacher_comments")
      .select("student_id, comment, lessons(lesson_date)")
      .in("student_id", ids)
      .gte("updated_at", from)
      .lt("updated_at", to),
  ]);
  const readError = plansRes.error ?? reviewsRes.error ?? reflectionsRes.error ?? commentsRes.error;
  if (readError) {
    console.error("[/api/cron/weekly] 기록 읽기 실패", readError);
    return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  }
  const plans = plansRes.data as PlanRow[];
  const reviews = reviewsRes.data as ReviewRow[];
  const reflections = reflectionsRes.data as ReflectionRow[];
  const comments = commentsRes.data as unknown as CommentRow[];

  // 4. 학생마다 통계 계산 + AI-07. AI 호출이 오래 걸리므로 10명을 동시에 처리해 60초 안에 끝냄
  const results = await Promise.allSettled(
    targets.map(async (t): Promise<ReportRow> => {
      const myPlans = plans.filter((p) => p.student_id === t.student_id);
      const myReviews = reviews.filter((r) => r.student_id === t.student_id);
      const myReflections = reflections.filter((r) => r.student_id === t.student_id);
      const myComments = comments
        .filter((c) => c.student_id === t.student_id && c.lessons)
        .map((c) => ({ lesson_date: c.lessons!.lesson_date, comment: c.comment }))
        .sort((a, b) => a.lesson_date.localeCompare(b.lesson_date));

      // 명세서 8장 지표 계산식. 계산할 회고가 없으면 null('–')
      // 계획 실행률: 다 함 100 · 절반 50 · 못 함 0의 평균. '숙제 없음'(execution 빈 값) 회고는 뺌
      const rated = myReflections.filter((r) => r.execution !== null);
      const plan_rate = rated.length
        ? Math.round(rated.reduce((s, r) => s + EXECUTION_RATE[r.execution!], 0) / rated.length)
        : null;
      // 평균 이해도: DB 칸이 numeric(3,2)라 소수 둘째 자리까지 저장 (화면은 첫째 자리까지 표시)
      const avg_understanding = myReflections.length
        ? Math.round((myReflections.reduce((s, r) => s + r.understanding, 0) / myReflections.length) * 100) / 100
        : null;
      const review_count = myReviews.length;
      const has_activity = myPlans.length > 0 || review_count > 0 || myReflections.length > 0;

      // 활동이 없으면 AI를 부르지 않음 (P2-03)
      let ai_summary: string | null = null;
      if (has_activity) {
        const input: WeeklyReportInput = {
          pseudonym_id: t.profiles!.pseudonym_id, // 이름은 AI에 보내지 않음
          stats: { plan_rate, review_count, avg_understanding },
          plans: myPlans.map((p) => ({ plan_date: p.plan_date, task: p.task })),
          summaries: myReviews.map((r) => r.summary).filter((s): s is string => Boolean(s)),
          reflections: myReflections.map((r) => ({
            execution: r.execution,
            confused_note: r.confused_note,
            understanding: r.understanding,
          })),
        };
        ai_summary = (await writeWeeklyReport(input)).ai_summary;
      }

      return {
        student_id: t.student_id,
        week_start: period.week_start,
        period_start: from,
        period_end: to,
        has_activity,
        plan_rate,
        review_count,
        avg_understanding,
        ai_summary,
        comments: myComments,
      };
    }),
  );

  // AI가 실패한 학생은 저장하지 않고 건너뜀 → 리포트 행이 없으므로 다음 실행(10분 뒤)에서 다시 시도
  const rows: ReportRow[] = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") rows.push(r.value);
    else console.error("[/api/cron/weekly] writeWeeklyReport 실패", targets[i].student_id, r.reason);
  });
  if (rows.length === 0) return ok({ processed: 0 });

  // 5. 저장. 실행이 겹쳐 이미 만든 행이 있으면 (student_id, week_start) 중복은 건너뜀 (리포트는 만든 뒤 바뀌지 않음)
  const { data: saved, error: saveError } = await admin
    .from("weekly_reports")
    .upsert(rows, { onConflict: "student_id,week_start", ignoreDuplicates: true })
    .select("id");
  if (saveError) {
    console.error("[/api/cron/weekly] weekly_reports 저장 실패", saveError);
    return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  }

  return ok({ processed: saved?.length ?? 0 });
}
