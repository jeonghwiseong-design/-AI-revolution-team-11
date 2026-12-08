// 힌트·풀이 API(/api/ai/hint, /api/ai/solution)가 같이 쓰는 준비 단계 (명세서 8장·9장). 담당: 휘성
// 문제가 내 것인지 확인 → student_can_write(lesson_id, "review") → 수업 기록 전체·문제 사진·그 문제에 앞서 준 힌트를 모음.
//
// 사용 예:
//   const ctx = await loadProblemContext(request, auth.user.id);
//   if (!ctx.ok) return ctx.response;

import "server-only";
import type { LessonContext, ProblemImage } from "@/lib/ai/types";
import type { Problem, ReviewSession } from "@/types/database";
import { fail } from "@/lib/api/response";
import { requireStudentCanWrite } from "@/lib/api/student";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PROBLEM_IMAGES_BUCKET = "problem-images";

type AdminClient = ReturnType<typeof createAdminClient>;

export type ProblemContext = {
  ok: true;
  admin: AdminClient;
  problem: Pick<Problem, "id" | "session_id" | "image_path" | "hints_used" | "solution_viewed">;
  lesson: LessonContext;
  image: ProblemImage;
  /** 그 문제에 앞서 준 힌트 (1단계부터 순서대로) */
  previousHints: string[];
};

type LoadResult = ProblemContext | { ok: false; response: ReturnType<typeof fail> };

const serverError = () => ({ ok: false as const, response: fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요") });

export async function loadProblemContext(request: Request, userId: string, route: string): Promise<LoadResult> {
  // 1. 보낸 값 검사
  const body = await request.json().catch(() => null);
  const problemId: unknown = body?.problem_id;
  if (typeof problemId !== "string" || !UUID_RE.test(problemId)) {
    return { ok: false, response: fail("INVALID_INPUT", "문제 정보를 다시 확인해 주세요") };
  }

  // 2. 문제가 내 것인지 확인 (관리자 접속이라 RLS 대신 직접 확인: 문제 → 복습 → 학생)
  const admin = createAdminClient();
  const { data: problem, error: problemError } = await admin
    .from("problems")
    .select("id, session_id, image_path, hints_used, solution_viewed")
    .eq("id", problemId)
    .maybeSingle<ProblemContext["problem"]>();
  if (problemError) return serverError();
  if (!problem) return { ok: false, response: fail("FORBIDDEN", "내 문제가 아니에요") };

  const { data: session, error: sessionError } = await admin
    .from("review_sessions")
    .select("id, student_id, lesson_id")
    .eq("id", problem.session_id)
    .maybeSingle<Pick<ReviewSession, "id" | "student_id" | "lesson_id">>();
  if (sessionError) return serverError();
  if (!session || session.student_id !== userId) {
    return { ok: false, response: fail("FORBIDDEN", "내 문제가 아니에요") };
  }
  // image_path는 학생이 직접 넣는 값이고 RLS가 경로를 확인하지 않으므로, 관리자 접속으로 남의 사진을 읽지 않게 `{내 id}/{파일}`인지 직접 확인
  if (!isOwnImagePath(problem.image_path, userId)) {
    return { ok: false, response: fail("FORBIDDEN", "내 문제가 아니에요") };
  }

  // 3. 쓰기 조건 확인 (DB 함수 student_can_write, step review: 동의·수업 끝남·마감 전·계획·끝낸 복습)
  const check = await requireStudentCanWrite(session.lesson_id, "review");
  if (!check.ok) return check;

  // 4. 수업 기록 전체·앞선 힌트·문제 사진 읽기 (학생은 lessons를 직접 못 읽으므로 관리자 접속)
  const [lessonResult, hintsResult, imageResult] = await Promise.all([
    admin
      .from("lessons")
      .select("topic, content, homework, homework_due, points")
      .eq("id", session.lesson_id)
      .maybeSingle<LessonContext>(),
    admin
      .from("review_messages")
      .select("content")
      .eq("problem_id", problem.id)
      .eq("kind", "hint")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .returns<{ content: string }[]>(),
    admin.storage.from(PROBLEM_IMAGES_BUCKET).download(problem.image_path),
  ]);
  const lesson = lessonResult.data;
  const hints = hintsResult.data;
  if (lessonResult.error || !lesson || hintsResult.error || !hints) return serverError();

  if (imageResult.error || !imageResult.data) {
    console.error(`[${route}] 문제 사진을 읽지 못함`, imageResult.error);
    return serverError();
  }
  const mediaType = imageMediaType(imageResult.data.type, problem.image_path);
  if (!mediaType) {
    console.error(`[${route}] jpg·png가 아닌 문제 사진`, problem.image_path);
    return serverError();
  }
  const base64 = Buffer.from(await imageResult.data.arrayBuffer()).toString("base64");

  return {
    ok: true,
    admin,
    problem,
    lesson: {
      topic: lesson.topic,
      content: lesson.content,
      homework: lesson.homework,
      homework_due: lesson.homework_due,
      points: lesson.points ?? [],
    },
    image: { mediaType, base64 },
    previousHints: hints.map((h) => h.content),
  };
}

/** 경로 규칙 `{학생 id}/{문제 id}.jpg`: 첫 폴더가 이 학생 id이고 파일 이름 하나만 있어야 함 (`..`·`\`·하위 폴더 막음) */
function isOwnImagePath(path: string, userId: string): boolean {
  if (typeof path !== "string" || path.includes("\\")) return false;
  const parts = path.split("/");
  if (parts.length !== 2) return false;
  const [folder, file] = parts;
  return folder === userId && file !== "" && file !== "." && file !== "..";
}

/** Storage가 알려 준 형식을 먼저 보고, 없으면 파일 확장자로 판단 (버킷은 jpg·png만 받음) */
function imageMediaType(blobType: string, path: string): ProblemImage["mediaType"] | null {
  if (blobType === "image/jpeg" || blobType === "image/png") return blobType;
  const ext = path.split(".").pop()?.toLowerCase();
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "png") return "image/png";
  return null;
}
