// GET /api/cron/insights — 반 현황 만들기 (명세서 10장 예약 작업). Supabase pg_cron이 10분마다 부름
// 기능 ID: T2-02·04, AI-05·06 / 담당: 휘성 (명세서 8장). 실행 간격은 supabase/cron.sql (문기)
// 보내는 값: 없음 (Authorization: Bearer <CRON_SECRET>)
// 돌려받는 값: { processed } (처리한 수업 수)
//
// 할 일 (통일 명세서 10장 "예약 작업", 6장 class_insights):
// 1. insight_at <= 지금, class_insights 없음, created_at <= reflect_deadline(늦게 저장한 기록 제외)인 수업을 최대 2개 고르기
// 2. 그 수업의 끝내지 않은 복습(ended_at·summary 없음) 중 학생 메시지가 있는 것에 AI-05 summarizeReview()
//    → summary·stuck_concepts 저장 (ended_at은 그대로 빈 값)
// 3. 대상 학생(DB 함수 is_target_student)의 활동(plans 행, 학생 메시지가 있는 복습, reflections 행)이 없으면
//    class_insights에 has_activity = false로 저장하고 AI는 부르지 않음
// 4. 있으면 대상 학생별 요약·막힌 개념·힌트와 풀이 본 횟수·회고를 모아 AI-06 analyzeClass() (이름 대신 pseudonym_id)
//    → class_insights에 has_activity = true, stuck_concepts(3개 이하), suggestion 저장
// 이미 class_insights가 있는 수업은 건너뜀 (여러 번 돌아도 겹치지 않음)

import { analyzeClass, summarizeReview } from "@/lib/ai";
import type { AnalyzeClassInput, ChatTurn } from "@/lib/ai/types";
import { isCronRequest } from "@/lib/api/cron";
import { fail, ok } from "@/lib/api/response";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Lesson, MessageKind, MessageSender, Reflection, ReviewSession } from "@/types/database";

// 한 번에 처리하는 양을 제한해 Vercel 함수 실행 시간 안에 끝냄
export const maxDuration = 60;

/** 한 번에 처리하는 수업 수 (통일 명세서 10장). 남은 수업은 다음 실행(10분 뒤)에서 */
const MAX_LESSONS_PER_RUN = 2;
/** AI-06 막힌 개념은 3개 이하 (통일 명세서 6장 class_insights) */
const MAX_STUCK_CONCEPTS = 3;

type AdminClient = ReturnType<typeof createAdminClient>;

type CandidateLesson = Pick<
  Lesson,
  "id" | "class_id" | "topic" | "points" | "created_at" | "reflect_deadline" | "insight_at"
>;

type SessionRow = Pick<ReviewSession, "id" | "student_id" | "summary" | "stuck_concepts" | "ended_at"> & {
  review_messages: { sender: MessageSender; kind: MessageKind; content: string }[];
  problems: { hints_used: number; solution_viewed: boolean }[];
};

type ReflectionRow = Pick<Reflection, "student_id" | "execution" | "confused_points" | "confused_note" | "understanding">;

type MemberRow = { student_id: string; profiles: { pseudonym_id: string } | null };

export async function GET(request: Request) {
  if (!isCronRequest(request)) return fail("UNAUTHORIZED", "예약 작업만 호출할 수 있어요");

  const admin = createAdminClient();

  // 1. 반 현황을 만들 수업 고르기 (class_insights가 없는 수업만: 이미 만든 수업은 건너뜀)
  // 내부 처리(명세서 12장): '늦게 저장한 기록'(created_at > reflect_deadline)은 컬럼끼리 비교라 조회 조건으로 못 걸어서
  // 가벼운 칸만 읽은 뒤 코드에서 거름. 늦게 저장한 수업은 class_insights가 영영 안 생기므로,
  // 조회에 개수 제한을 걸면 그 수업들이 앞자리를 차지해 다른 수업이 밀릴 수 있어 개수 제한은 거른 뒤에 검
  const { data: rows, error: lessonsError } = await admin
    .from("lessons")
    .select("id, class_id, topic, points, created_at, reflect_deadline, insight_at, class_insights(id)")
    .lte("insight_at", new Date().toISOString())
    .is("class_insights", null)
    .order("insight_at", { ascending: true })
    .returns<(CandidateLesson & { class_insights: unknown })[]>();
  if (lessonsError) {
    console.error("[/api/cron/insights] 수업 조회 실패", lessonsError);
    return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  }

  const lessons = (rows ?? [])
    .filter((l) => new Date(l.created_at).getTime() <= new Date(l.reflect_deadline).getTime())
    .slice(0, MAX_LESSONS_PER_RUN);

  // 2~4. 수업마다 처리
  // 내부 처리(명세서 12장): 한 수업에서 실패해도 다른 수업은 계속 처리. 실패한 수업은 class_insights를 만들지 않아
  // 다음 실행에서 다시 시도됨 (반 현황은 한 번 만들면 바뀌지 않으므로, 빠진 요약이 있는 채로 저장하지 않음)
  let processed = 0;
  for (const lesson of lessons) {
    try {
      if (await buildInsight(admin, lesson)) processed += 1;
    } catch (e) {
      console.error(`[/api/cron/insights] 수업 ${lesson.id} 처리 실패`, e);
    }
  }

  return ok({ processed });
}

/** 수업 하나의 반 현황을 만들어 저장. 저장했으면 true, 그사이 다른 실행이 먼저 저장했으면 false */
async function buildInsight(admin: AdminClient, lesson: CandidateLesson): Promise<boolean> {
  // 그 수업의 복습(대화·문제 포함)·계획·회고와 반 학생 읽기
  const [sessionsResult, plansResult, reflectionsResult, membersResult] = await Promise.all([
    admin
      .from("review_sessions")
      .select(
        "id, student_id, summary, stuck_concepts, ended_at, review_messages(sender, kind, content), problems(hints_used, solution_viewed)",
      )
      .eq("lesson_id", lesson.id)
      // 복습 대화 전체를 시간 순서로 (같은 시각이면 id로 순서 고정, /api/review/end와 같은 방식)
      .order("created_at", { referencedTable: "review_messages", ascending: true })
      .order("id", { referencedTable: "review_messages", ascending: true })
      .returns<SessionRow[]>(),
    admin.from("plans").select("student_id").eq("lesson_id", lesson.id).returns<{ student_id: string }[]>(),
    admin
      .from("reflections")
      .select("student_id, execution, confused_points, confused_note, understanding")
      .eq("lesson_id", lesson.id)
      .returns<ReflectionRow[]>(),
    admin
      .from("class_members")
      .select("student_id, profiles(pseudonym_id)")
      .eq("class_id", lesson.class_id)
      .returns<MemberRow[]>(),
  ]);
  if (sessionsResult.error) throw sessionsResult.error;
  if (plansResult.error) throw plansResult.error;
  if (reflectionsResult.error) throw reflectionsResult.error;
  if (membersResult.error) throw membersResult.error;
  const sessions = sessionsResult.data ?? [];
  const plans = plansResult.data ?? [];
  const reflections = reflectionsResult.data ?? [];
  const members = membersResult.data ?? [];

  const hasStudentMessage = (s: SessionRow) => s.review_messages.some((m) => m.sender === "student");

  // 3. 대상 학생 고르기 (판단은 DB 함수 is_target_student 하나로만)
  // 내부 처리(명세서 12장): 2단계보다 먼저 골라, 대상이 아닌 학생의 복습에는 AI-05를 부르지 않음 (AI-06에도 안 들어감)
  const targetChecks = await Promise.all(
    members.map(async (m) => {
      const { data, error } = await admin.rpc("is_target_student", {
        p_lesson_id: lesson.id,
        p_student_id: m.student_id,
      });
      if (error) throw error;
      return data === true;
    }),
  );
  const targets = members.filter((_, i) => targetChecks[i]);
  const targetIds = new Set(targets.map((t) => t.student_id));

  // 2. 대상 학생의 끝내지 않은 복습 중 학생 메시지가 있는 것에 AI-05 (ended_at은 빈 값 그대로: 복습 참여로 세지 않음)
  for (const s of sessions) {
    if (!targetIds.has(s.student_id)) continue;
    if (s.ended_at !== null || s.summary !== null || !hasStudentMessage(s)) continue;

    // 복습 대화 전체를 시간 순서로 (힌트·풀이 보기 기록 포함, 기능 명세서 6장 AI-05). 순서는 조회에서 정렬함
    const messages: ChatTurn[] = s.review_messages.map((m) => ({ sender: m.sender, content: m.content }));
    const result = await summarizeReview({ topic: lesson.topic, messages, problems: s.problems });

    // 내부 처리(명세서 12장): 그사이 /api/review/end가 요약을 저장했으면 덮어쓰지 않음
    const { error } = await admin
      .from("review_sessions")
      .update({ summary: result.summary, stuck_concepts: result.stuck_concepts })
      .eq("id", s.id)
      .is("ended_at", null)
      .is("summary", null);
    if (error) throw error;
    s.summary = result.summary;
    s.stuck_concepts = result.stuck_concepts;
  }

  // 활동 = plans 행, 학생 메시지가 1개 이상인 복습, reflections 행 중 하나라도 있음 (통일 명세서 6장 class_insights)
  const sessionByStudent = new Map(sessions.map((s) => [s.student_id, s]));
  const reflectionByStudent = new Map(reflections.map((r) => [r.student_id, r]));
  const plannedStudents = new Set(plans.map((p) => p.student_id));
  const hasActivity = targets.some((t) => {
    const s = sessionByStudent.get(t.student_id);
    return (
      plannedStudents.has(t.student_id) ||
      (s !== undefined && hasStudentMessage(s)) ||
      reflectionByStudent.has(t.student_id)
    );
  });

  if (!hasActivity) {
    return saveInsight(admin, { lesson_id: lesson.id, has_activity: false, stuck_concepts: [], suggestion: null });
  }

  // 4. 대상 학생별 재료를 모아 AI-06 (학생 이름은 보내지 않고 pseudonym_id만)
  const students: AnalyzeClassInput["students"] = targets.map((t) => {
    if (!t.profiles) throw new Error(`학생 ${t.student_id}의 pseudonym_id가 없어요`);
    const s = sessionByStudent.get(t.student_id);
    const r = reflectionByStudent.get(t.student_id);
    return {
      pseudonym_id: t.profiles.pseudonym_id,
      summary: s?.summary ?? null,
      stuck_concepts: s?.stuck_concepts ?? [],
      hints_used_total: s ? s.problems.reduce((sum, p) => sum + p.hints_used, 0) : 0,
      solutions_viewed: s ? s.problems.filter((p) => p.solution_viewed).length : 0,
      reflection: r
        ? {
            execution: r.execution,
            confused_points: r.confused_points,
            confused_note: r.confused_note,
            understanding: r.understanding,
          }
        : null,
    };
  });

  const result = await analyzeClass({ topic: lesson.topic, points: lesson.points, students });
  return saveInsight(admin, {
    lesson_id: lesson.id,
    has_activity: true,
    stuck_concepts: result.stuck_concepts.slice(0, MAX_STUCK_CONCEPTS),
    suggestion: result.suggestion,
  });
}

/** class_insights 저장. lesson_id는 중복 불가라, 다른 실행이 먼저 저장했으면 건너뜀 */
async function saveInsight(
  admin: AdminClient,
  row: { lesson_id: string; has_activity: boolean; stuck_concepts: string[]; suggestion: string | null },
): Promise<boolean> {
  const { data, error } = await admin
    .from("class_insights")
    .upsert(row, { onConflict: "lesson_id", ignoreDuplicates: true })
    .select("id");
  if (error) throw error;
  return (data ?? []).length > 0;
}
