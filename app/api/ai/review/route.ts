// POST /api/ai/review — 복습 대화 한 번(정리 답변이나 자유 질문). message가 비어 있고 대화가 없으면 AI의 첫 질문을 돌려줌. 대화가 없는데 message가 있으면 INVALID_INPUT
// 기능 ID: S3-02·03·09, AI-02 / 담당: 휘성 (명세서 8장)
// 보내는 값: { session_id, message? }
// 돌려받는 값: { reply }

import type { ChatTurn, LessonContext } from "@/lib/ai/types";
import type { ReviewSession } from "@/types/database";
import { reviewReply } from "@/lib/ai";
import { requireRole } from "@/lib/api/auth";
import { fail, ok } from "@/lib/api/response";
import { requireStudentCanWrite } from "@/lib/api/student";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ReviewResponse = { reply: string };

export async function POST(request: Request) {
  const auth = await requireRole(["student"]);
  if (!auth.ok) return auth.response;

  // 1. 보낸 값 검사
  const body = await request.json().catch(() => null);
  const sessionId: unknown = body?.session_id;
  const rawMessage: unknown = body?.message;
  if (typeof sessionId !== "string" || !UUID_RE.test(sessionId)) {
    return fail("INVALID_INPUT", "복습 정보를 다시 확인해 주세요");
  }
  if (rawMessage !== undefined && rawMessage !== null && typeof rawMessage !== "string") {
    return fail("INVALID_INPUT", "보낸 메시지를 다시 확인해 주세요");
  }
  const message = typeof rawMessage === "string" ? rawMessage.trim() : "";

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

  // 3. 쓰기 조건 확인 (DB 함수 student_can_write, step review: 동의·수업 끝남·마감 전·계획·끝낸 복습)
  const check = await requireStudentCanWrite(session.lesson_id, "review");
  if (!check.ok) return check.response;

  // 4. 수업 기록 전체·지금까지 대화 읽기 (학생은 lessons를 직접 못 읽으므로 관리자 접속)
  const [lessonResult, messagesResult] = await Promise.all([
    admin
      .from("lessons")
      .select("topic, content, homework, homework_due, points")
      .eq("id", session.lesson_id)
      .maybeSingle<LessonContext>(),
    // 정리 대화·자유 질문(kind = chat)만 대화 기록으로 넘김. 힌트·풀이는 문제 사진에 딸린 기록이라 넣지 않음
    admin
      .from("review_messages")
      .select("sender, content")
      .eq("session_id", session.id)
      .eq("kind", "chat")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .returns<ChatTurn[]>(),
  ]);
  const lesson = lessonResult.data;
  const history = messagesResult.data;
  if (lessonResult.error || !lesson || messagesResult.error || !history) {
    return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  }

  // message가 비어 있으면 대화가 없을 때만 AI의 첫 질문을 만듦. 대화가 이미 있으면 보낼 메시지가 필요함
  if (!message && history.length > 0) {
    return fail("INVALID_INPUT", "메시지를 입력해 주세요");
  }
  // 대화는 항상 AI의 정리 질문으로 시작함(명세서 8장). 첫 질문 전에 온 메시지는 저장하지 않고 거절
  if (message && history.length === 0) {
    return fail("INVALID_INPUT", "먼저 AI 질문을 받아 주세요");
  }

  // 5. 학생 메시지 저장 (kind = chat)
  let studentMessageId: string | null = null;
  if (message) {
    const { data: saved, error: saveError } = await admin
      .from("review_messages")
      .insert({ session_id: session.id, sender: "student", kind: "chat", content: message })
      .select("id")
      .single<{ id: string }>();
    if (saveError || !saved) return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
    studentMessageId = saved.id;
  }

  // 6. AI-02 답 만들기
  let reply: string;
  try {
    const result = await reviewReply({
      lesson: {
        topic: lesson.topic,
        content: lesson.content,
        homework: lesson.homework,
        homework_due: lesson.homework_due,
        points: lesson.points ?? [],
      },
      history,
      ...(message ? { message } : {}),
    });
    reply = result.reply;
  } catch (e) {
    console.error("[/api/ai/review] reviewReply 실패", e);
    // 내부 처리(명세서 12장): AI 답이 없으면 학생 메시지도 되돌려, 다시 보낼 때 같은 메시지가 두 번 쌓이지 않게 함
    if (studentMessageId) await admin.from("review_messages").delete().eq("id", studentMessageId);
    return fail("AI_ERROR", "AI가 답하지 못했어요. 잠시 후 다시 시도해 주세요");
  }

  // 7. AI 답 저장 (kind = chat)
  const { error: replyError } = await admin
    .from("review_messages")
    .insert({ session_id: session.id, sender: "ai", kind: "chat", content: reply });
  if (replyError) {
    if (studentMessageId) await admin.from("review_messages").delete().eq("id", studentMessageId);
    return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  }

  return ok<ReviewResponse>({ reply });
}
