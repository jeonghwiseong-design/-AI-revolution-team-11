// POST /api/review/end — 복습 끝내기, 요약·막힌 개념·ended_at 저장
// 기능 ID: S3-08, AI-05 / 담당: 휘성 (명세서 8장)
// 보내는 값: { session_id }
// 돌려받는 값: { ok }

import type { ChatTurn } from "@/lib/ai/types";
import type { Problem, ReviewSession } from "@/types/database";
import { summarizeReview } from "@/lib/ai";
import { requireRole } from "@/lib/api/auth";
import { fail, ok } from "@/lib/api/response";
import { requireStudentCanWrite } from "@/lib/api/student";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type EndResponse = { ok: true };

export async function POST(request: Request) {
  const auth = await requireRole(["student"]);
  if (!auth.ok) return auth.response;

  // 1. 보낸 값 검사
  const body = await request.json().catch(() => null);
  const sessionId: unknown = body?.session_id;
  if (typeof sessionId !== "string" || !UUID_RE.test(sessionId)) {
    return fail("INVALID_INPUT", "복습 정보를 다시 확인해 주세요");
  }

  // 2. 세션이 내 것인지 확인 (관리자 접속이라 RLS 대신 직접 확인)
  const admin = createAdminClient();
  const { data: session, error: sessionError } = await admin
    .from("review_sessions")
    .select("id, student_id, lesson_id")
    .eq("id", sessionId)
    .maybeSingle<Pick<ReviewSession, "id" | "student_id" | "lesson_id">>();
  if (sessionError) return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  if (!session || session.student_id !== auth.user.id) {
    return fail("FORBIDDEN", "내 복습이 아니에요");
  }

  // 3. 쓰기 조건 확인 (DB 함수 student_can_write, step review: 동의·수업 끝남·마감 전·계획·이미 끝낸 복습이면 LOCKED)
  const check = await requireStudentCanWrite(session.lesson_id, "review");
  if (!check.ok) return check.response;

  // 4. 수업 주제·대화 전체·문제 기록 읽기 (학생은 lessons를 직접 못 읽으므로 관리자 접속)
  const [lessonResult, messagesResult, problemsResult] = await Promise.all([
    admin.from("lessons").select("topic").eq("id", session.lesson_id).maybeSingle<{ topic: string }>(),
    // AI-05는 "복습 대화 전체(힌트·풀이 보기 기록 포함)"를 받으므로 kind = chat·hint·solution을 모두 시간 순서로 넘김
    admin
      .from("review_messages")
      .select("sender, kind, content")
      .eq("session_id", session.id)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .returns<(ChatTurn & { kind: "chat" | "hint" | "solution" })[]>(),
    admin
      .from("problems")
      .select("hints_used, solution_viewed")
      .eq("session_id", session.id)
      .order("created_at", { ascending: true })
      .returns<Pick<Problem, "hints_used" | "solution_viewed">[]>(),
  ]);
  const lesson = lessonResult.data;
  const messages = messagesResult.data;
  const problems = problemsResult.data;
  if (lessonResult.error || !lesson || messagesResult.error || !messages || problemsResult.error || !problems) {
    return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  }

  // 5. 학생 메시지(sender = student, kind = chat)가 1개 이상이어야 함 (대화는 AI의 정리 질문으로 시작하므로 그 답)
  if (!messages.some((m) => m.sender === "student" && m.kind === "chat")) {
    return fail("INVALID_INPUT", "정리 질문에 한 번 이상 답한 뒤 끝낼 수 있어요");
  }

  // 6. AI-05 복습 요약 (학생 이름은 넘기지 않음)
  let summary: string;
  let stuckConcepts: string[];
  try {
    const result = await summarizeReview({
      topic: lesson.topic,
      messages: messages.map(({ sender, content }) => ({ sender, content })),
      problems: problems.map(({ hints_used, solution_viewed }) => ({ hints_used, solution_viewed })),
    });
    summary = result.summary;
    stuckConcepts = result.stuck_concepts;
  } catch (e) {
    console.error("[/api/review/end] summarizeReview 실패", e);
    return fail("AI_ERROR", "AI가 복습을 정리하지 못했어요. 잠시 후 다시 시도해 주세요");
  }

  // 7. 요약·막힌 개념·ended_at 저장
  // 내부 처리(명세서 12장): ended_at이 빈 값일 때만 저장해, 버튼을 연달아 눌러도 먼저 끝낸 요약·시각을 덮어쓰지 않게 함
  const { data: updated, error: updateError } = await admin
    .from("review_sessions")
    .update({ summary, stuck_concepts: stuckConcepts, ended_at: new Date().toISOString() })
    .eq("id", session.id)
    .is("ended_at", null)
    .select("id");
  if (updateError) return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  if (!updated || updated.length === 0) {
    // 3단계 확인 뒤 다른 요청이 먼저 끝낸 경우. student_can_write의 REVIEW_ENDED와 같은 응답
    return fail("LOCKED", "이미 끝낸 복습이에요");
  }

  return ok<EndResponse>({ ok: true });
}
