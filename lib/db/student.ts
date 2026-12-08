// 학생 화면용 함수 (S0~S4, 기록 보기). 담당: 건호 / 부르는 사람: 희찬 (명세서 8장 lib/db)

import type {
  Class,
  ClassSchedule,
  DateString,
  Execution,
  LessonForStudent,
  Plan,
  Problem,
  Reflection,
  ReviewMessage,
  ReviewSession,
  WriteBlockReason,
  WriteStep,
} from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import { getLessonTimes, getPlanPeriod, hasEnded, lessonsFromSchedules, toKstDate } from "@/lib/utils/time";
import { type DbClient, getMyId, toError } from "@/lib/db/_shared";

/**
 * 수업별 진행 상태 (명세서 10장 표, 위에서부터 먼저 맞는 것)
 * - done: 회고 저장함 → 기록 보기
 * - closed: 회고 마감 시각이 지남 (기록이 없었던 수업도 포함) → 기록 보기. lesson_id가 null이면 열리지 않음
 * - locked: 수업이 안 끝났거나 기록 전 → 열리지 않음
 * - reflect: 복습을 끝냄 → S4
 * - review: 계획이 있거나 '숙제 없음' 수업 → S3
 * - plan: 그 밖 → S2
 */
export type StudentLessonStatus = "done" | "closed" | "locked" | "reflect" | "review" | "plan";

export interface StudentCalendarItem {
  class_id: string;
  class_name: string;
  lesson_date: DateString;
  starts_at: string;
  ends_at: string;
  ended: boolean;
  /** 선생님이 기록했으면 lessons.id, 기록 전이면 null */
  lesson_id: string | null;
  /** 기록 후에만 있음. 기록 전이면 반 이름을 표시 */
  topic: string | null;
  status: StudentLessonStatus;
  /** 회고 마감 시각 (S0-01 '회고 남음'일 때 표시). 기록 전 수업은 getLessonTimes()로 계산 */
  reflect_deadline: string;
}

/** S0 1주 달력: 반에 들어온 날 이후 내 수업 + 수업별 진행 상태 */
export async function getStudentCalendar(from: DateString, to: DateString): Promise<StudentCalendarItem[]> {
  const supabase = createClient();
  const myId = await getMyId(supabase);
  const fallback = "달력을 불러오지 못했어요";

  const { data: member, error: memberError } = await supabase
    .from("class_members")
    .select("class_id, created_at")
    .eq("student_id", myId)
    .maybeSingle();
  if (memberError) throw toError(memberError, fallback);
  if (!member) return [];

  const { data: cls, error: classError } = await supabase
    .from("classes")
    .select("id, name, created_at, schedules:class_schedules(class_id, weekday, start_time, end_time)")
    .eq("id", member.class_id)
    .single();
  if (classError || !cls) throw toError(classError, fallback);
  const myClass = cls as Pick<Class, "id" | "name" | "created_at"> & {
    schedules: Pick<ClassSchedule, "class_id" | "weekday" | "start_time" | "end_time">[];
  };

  // 기록된 수업 (뷰가 반에 들어온 날 이후 수업만 돌려줌)
  const { data: lessonRows, error: lessonError } = await supabase
    .from("lessons_for_students")
    .select("id, lesson_date, topic, homework, reflect_deadline")
    .eq("class_id", myClass.id)
    .gte("lesson_date", from)
    .lte("lesson_date", to);
  if (lessonError) throw toError(lessonError, fallback);
  const lessons = (lessonRows ?? []) as Pick<
    LessonForStudent,
    "id" | "lesson_date" | "topic" | "homework" | "reflect_deadline"
  >[];

  // 수업별 내 계획·복습·회고
  const ids = lessons.map((l) => l.id);
  const planned = new Set<string>();
  const reviewEnded = new Set<string>();
  const reflected = new Set<string>();
  if (ids.length > 0) {
    const [plans, sessions, reflections] = await Promise.all([
      supabase.from("plans").select("lesson_id").eq("student_id", myId).in("lesson_id", ids),
      supabase.from("review_sessions").select("lesson_id, ended_at").eq("student_id", myId).in("lesson_id", ids),
      supabase.from("reflections").select("lesson_id").eq("student_id", myId).in("lesson_id", ids),
    ]);
    for (const r of [plans, sessions, reflections]) if (r.error) throw toError(r.error, fallback);
    for (const p of plans.data ?? []) planned.add(p.lesson_id);
    for (const s of sessions.data ?? []) if (s.ended_at) reviewEnded.add(s.lesson_id);
    for (const r of reflections.data ?? []) reflected.add(r.lesson_id);
  }

  // 달력은 반을 만든 날과 반에 들어온 날(당일 포함) 중 늦은 날부터 (명세서 10장)
  const classDay = toKstDate(new Date(myClass.created_at));
  const joinedDay = toKstDate(new Date(member.created_at));
  const startDay = joinedDay > classDay ? joinedDay : classDay;
  const lessonOf = new Map(lessons.map((l) => [l.lesson_date, l]));
  const now = new Date();

  return lessonsFromSchedules(myClass.schedules, from, to, startDay).map((s) => {
    const lesson = lessonOf.get(s.lesson_date) ?? null;
    const ended = hasEnded(s.ends_at, now);
    // 기록 전 수업은 lessons 행이 없으므로 회고 마감 시각을 시간표로 계산
    const deadline = lesson
      ? new Date(lesson.reflect_deadline)
      : getLessonTimes(myClass.schedules, s.lesson_date).reflect_deadline;

    // 진행 상태: 위에서부터 먼저 맞는 것 (명세서 10장 표)
    let status: StudentLessonStatus;
    if (lesson && reflected.has(lesson.id)) status = "done";
    else if (now.getTime() >= deadline.getTime()) status = "closed";
    else if (!ended || !lesson) status = "locked";
    else if (reviewEnded.has(lesson.id)) status = "reflect";
    else if (planned.has(lesson.id) || lesson.homework === null) status = "review";
    else status = "plan";

    return {
      class_id: myClass.id,
      class_name: myClass.name,
      lesson_date: s.lesson_date,
      starts_at: s.starts_at.toISOString(),
      ends_at: s.ends_at.toISOString(),
      ended,
      lesson_id: lesson?.id ?? null,
      topic: lesson?.topic ?? null,
      status,
      reflect_deadline: deadline.toISOString(),
    };
  });
}

// student_can_write()의 이유 코드 → 화면 문장. 서버 API(lib/api/student.ts)와 같은 문장을 씀
const WRITE_BLOCK_MESSAGES: Record<WriteBlockReason, string> = {
  NOT_MEMBER: "내 반의 수업이 아니에요",
  NOT_UNLOCKED: "학부모 동의 후 사용할 수 있어요",
  NOT_ENDED: "수업이 끝난 뒤에 할 수 있어요",
  DEADLINE_PASSED: "회고 마감이 지나 잠겼어요",
  NO_HOMEWORK: "숙제가 없는 수업이라 계획을 세우지 않아요",
  PLAN_EXISTS: "이미 계획을 확정했어요",
  NO_PLAN: "계획을 먼저 세워 주세요",
  REVIEW_ENDED: "이미 끝낸 복습이에요",
  REVIEW_NOT_ENDED: "복습을 끝낸 뒤에 회고할 수 있어요",
  ALREADY_REFLECTED: "이미 회고를 저장했어요",
};

/**
 * 학생 쓰기 실패를 화면용 Error로 바꿈.
 * RLS가 막은 경우(42501)에는 이유가 오류에 없으므로 DB 함수 student_can_write()를 불러 이유 문장을 찾음
 */
async function toWriteError(
  supabase: DbClient,
  lessonId: string,
  step: WriteStep,
  error: { code?: string; message: string } | null,
  fallback: string,
): Promise<Error> {
  if (error?.code === "42501") {
    const { data } = await supabase.rpc("student_can_write", { p_lesson_id: lessonId, p_step: step });
    const message = data ? WRITE_BLOCK_MESSAGES[data as WriteBlockReason] : undefined;
    if (message) return new Error(message, { cause: error });
  }
  return toError(error, fallback);
}

/** S2·S3·S4 수업 정보 (lessons_for_students 뷰. 수업 내용·강조 포인트 없음) + 계획 기간 (getPlanPeriod) */
export async function getLessonForStudent(
  lessonId: string,
): Promise<LessonForStudent & { plan_from: DateString | null; plan_to: DateString | null }> {
  const supabase = createClient();
  const { data, error } = await supabase.from("lessons_for_students").select("*").eq("id", lessonId).maybeSingle();
  if (error) throw toError(error, "수업 정보를 불러오지 못했어요");
  if (!data) throw new Error("볼 수 없는 수업이에요");
  const lesson = data as LessonForStudent;
  // '숙제 없음' 수업은 계획을 세우지 않으므로 계획 기간이 없음
  const period = lesson.homework_due ? getPlanPeriod(lesson.homework_due) : null;
  return { ...lesson, plan_from: period?.from ?? null, plan_to: period?.to ?? null };
}

/** S2 계획 읽기 (날짜 순) */
export async function getPlans(lessonId: string): Promise<Plan[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("plans")
    .select("*")
    .eq("lesson_id", lessonId)
    .order("plan_date")
    .order("created_at");
  if (error) throw toError(error, "계획을 불러오지 못했어요");
  return (data ?? []) as Plan[];
}

/**
 * S2-03 계획 확정. 여러 줄을 insert 한 번으로 저장합니다(한 번만 가능, 수정·삭제 불가).
 * 두 번째 저장, 계획 기간 밖의 날짜, '숙제 없음' 수업은 DB가 거부합니다.
 */
export async function savePlans(lessonId: string, plans: { plan_date: DateString; task: string }[]): Promise<Plan[]> {
  const rows = plans.map((p) => ({ plan_date: p.plan_date, task: p.task.trim() }));
  // 빈 계획도 DB는 받지만, 그러면 계획이 없는 채로 확정되어 복습(S3)에 들어갈 수 없으므로 막음
  if (rows.length === 0) throw new Error("할 일을 하나 이상 넣어 주세요");
  if (rows.some((r) => r.task === "")) throw new Error("할 일 내용을 입력해 주세요");

  const supabase = createClient();
  const myId = await getMyId(supabase);
  // 한 번의 insert로 저장해야 함: DB의 '이미 계획 있음' 검사가 같은 insert 안의 다른 줄은 보지 않음
  const { data, error } = await supabase
    .from("plans")
    .insert(rows.map((r) => ({ student_id: myId, lesson_id: lessonId, ...r })))
    .select("*");
  if (error) throw await toWriteError(supabase, lessonId, "plan", error, "계획을 저장하지 못했어요");
  return ((data ?? []) as Plan[]).sort((a, b) => a.plan_date.localeCompare(b.plan_date));
}

/** S3에 들어올 때 부름. 복습이 없으면 만들고, 있으면 대화·문제 목록을 돌려줌 (S3-07 이어하기). 계획 전이면 DB가 거부 */
export async function openReview(
  lessonId: string,
): Promise<{ session: ReviewSession; messages: ReviewMessage[]; problems: Problem[] }> {
  const supabase = createClient();
  const myId = await getMyId(supabase);
  const fallback = "복습을 열지 못했어요";

  const findSession = () =>
    supabase.from("review_sessions").select("*").eq("student_id", myId).eq("lesson_id", lessonId).maybeSingle();
  const found = await findSession();
  if (found.error) throw toError(found.error, fallback);
  let row = found.data;

  if (!row) {
    const created = await supabase
      .from("review_sessions")
      .insert({ student_id: myId, lesson_id: lessonId })
      .select("*")
      .single();
    if (!created.error) return { session: created.data as ReviewSession, messages: [], problems: [] };
    // 같은 복습을 거의 동시에 두 번 열면(예: 개발 모드에서 화면이 두 번 실행) 한쪽이 중복으로 실패하므로 다시 읽음
    if (created.error.code !== "23505") {
      throw await toWriteError(supabase, lessonId, "review", created.error, fallback);
    }
    const again = await findSession();
    if (again.error || !again.data) throw toError(again.error, fallback);
    row = again.data;
  }

  const session = row as ReviewSession;
  const [messages, problems] = await Promise.all([
    supabase.from("review_messages").select("*").eq("session_id", session.id).order("created_at").order("id"),
    supabase.from("problems").select("*").eq("session_id", session.id).order("created_at").order("id"),
  ]);
  if (messages.error) throw toError(messages.error, fallback);
  if (problems.error) throw toError(problems.error, fallback);
  return { session, messages: (messages.data ?? []) as ReviewMessage[], problems: (problems.data ?? []) as Problem[] };
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png" };

/** S3-04 사진(jpg·png, 10MB 이하)을 Storage problem-images/{내 id}/{문제 id}.{jpg|png}에 올리고 문제 만들기 */
export async function createProblem(sessionId: string, imageFile: File): Promise<Problem> {
  const ext = IMAGE_EXTENSIONS[imageFile.type];
  if (!ext) throw new Error("jpg·png 사진만 올릴 수 있어요");
  if (imageFile.size > MAX_IMAGE_BYTES) throw new Error("사진은 10MB 이하만 올릴 수 있어요");

  const supabase = createClient();
  const myId = await getMyId(supabase);
  const fallback = "문제 사진을 올리지 못했어요";

  // 사진을 올리기 전에 쓸 수 있는지 먼저 확인: 사진을 올린 뒤 문제 저장이 거부되면 학생은 그 사진을 지울 수 없음
  const { data: session, error } = await supabase
    .from("review_sessions")
    .select("lesson_id")
    .eq("id", sessionId)
    .maybeSingle();
  if (error) throw toError(error, fallback);
  if (!session) throw new Error("내 복습이 아니에요");
  const { data: reason, error: checkError } = await supabase.rpc("student_can_write", {
    p_lesson_id: session.lesson_id,
    p_step: "review",
  });
  if (checkError) throw toError(checkError, fallback);
  if (reason) throw new Error(WRITE_BLOCK_MESSAGES[reason as WriteBlockReason] ?? fallback);

  // 사진 경로에 문제 id가 들어가므로 id를 여기서 먼저 만들고, 사진 → 문제 행 순서로 저장
  const problemId = crypto.randomUUID();
  const imagePath = `${myId}/${problemId}.${ext}`;
  const upload = await supabase.storage
    .from("problem-images")
    .upload(imagePath, imageFile, { contentType: imageFile.type });
  if (upload.error) throw new Error(fallback, { cause: upload.error });

  const { data, error: insertError } = await supabase
    .from("problems")
    .insert({ id: problemId, session_id: sessionId, image_path: imagePath })
    .select("*")
    .single();
  if (insertError || !data) {
    throw await toWriteError(supabase, session.lesson_id, "review", insertError, fallback);
  }
  return data as Problem;
}

export interface LessonHistory {
  plans: Plan[];
  /** 끝내지 못하고 마감된 복습도 포함. 복습을 시작하지 않았으면 null */
  review: { session: ReviewSession; messages: ReviewMessage[]; problems: (Problem & { image_url: string })[] } | null;
  reflection: Reflection | null;
}

/** 문제 사진 주소가 열려 있는 시간(초). 비공개 버킷이라 서명된 주소로만 볼 수 있음 */
const IMAGE_URL_SECONDS = 60 * 60;

/** 기록 보기(history)·S4-05 복습 대화 보기: 그 수업의 내 계획·복습·회고 (읽기 전용) */
export async function getLessonHistory(lessonId: string): Promise<LessonHistory> {
  const supabase = createClient();
  const myId = await getMyId(supabase);
  const fallback = "기록을 불러오지 못했어요";

  const [plans, sessionResult, reflectionResult] = await Promise.all([
    getPlans(lessonId),
    supabase.from("review_sessions").select("*").eq("student_id", myId).eq("lesson_id", lessonId).maybeSingle(),
    supabase.from("reflections").select("*").eq("student_id", myId).eq("lesson_id", lessonId).maybeSingle(),
  ]);
  if (sessionResult.error) throw toError(sessionResult.error, fallback);
  if (reflectionResult.error) throw toError(reflectionResult.error, fallback);
  const reflection = (reflectionResult.data as Reflection | null) ?? null;
  if (!sessionResult.data) return { plans, review: null, reflection };

  // 끝내지 못하고 마감된 복습도 그대로 보여 줌 (ended_at이 비어 있어도 포함)
  const session = sessionResult.data as ReviewSession;
  const [messages, problems] = await Promise.all([
    supabase.from("review_messages").select("*").eq("session_id", session.id).order("created_at").order("id"),
    supabase.from("problems").select("*").eq("session_id", session.id).order("created_at").order("id"),
  ]);
  if (messages.error) throw toError(messages.error, fallback);
  if (problems.error) throw toError(problems.error, fallback);
  const problemRows = (problems.data ?? []) as Problem[];

  const urlOf = new Map<string, string>();
  if (problemRows.length > 0) {
    const signed = await supabase.storage
      .from("problem-images")
      .createSignedUrls(problemRows.map((p) => p.image_path), IMAGE_URL_SECONDS);
    if (signed.error) throw new Error(fallback, { cause: signed.error });
    for (const s of signed.data) if (s.path && s.signedUrl) urlOf.set(s.path, s.signedUrl);
  }

  return {
    plans,
    review: {
      session,
      messages: (messages.data ?? []) as ReviewMessage[],
      problems: problemRows.map((p) => ({ ...p, image_url: urlOf.get(p.image_path) ?? "" })),
    },
    reflection,
  };
}

/** S4-02 회고 선택지용 강조 포인트 (DB 함수 get_reflection_points). 복습을 끝내기 전이면 null */
export async function getReflectionPoints(lessonId: string): Promise<string[] | null> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("get_reflection_points", { p_lesson_id: lessonId });
  if (error) throw toError(error, "강조 포인트를 불러오지 못했어요");
  return (data as string[] | null) ?? null;
}

export interface ReflectionInput {
  /** '숙제 없음' 수업이면 null */
  execution: Execution | null;
  /** 강조 포인트 중에서 여러 개. 빈 배열 = '없음' */
  confused_points: string[];
  /** 최대 100자, 비워도 됨 */
  confused_note: string | null;
  /** 1~5 */
  understanding: number;
}

/**
 * S4-04 회고 저장. 복습을 끝낸 뒤 회고 마감 전에 한 번만 가능하고 수정할 수 없음
 * 숙제 유무와 실행 정도가 맞지 않거나, 강조 포인트에 없는 태그는 DB 트리거가 거부하고 그 문장을 그대로 던짐
 */
export async function saveReflection(lessonId: string, reflection: ReflectionInput): Promise<Reflection> {
  // 이해도·짧은 글 길이는 DB 값 제약도 막지만, 그 오류는 영어라 여기서 먼저 한국어로 검사
  const note = reflection.confused_note?.trim() || null;
  const { understanding } = reflection;
  if (!Number.isInteger(understanding) || understanding < 1 || understanding > 5) {
    throw new Error("이해도를 1~5점 중에서 골라 주세요");
  }
  if (note && [...note].length > 100) throw new Error("헷갈린 곳은 100자까지 쓸 수 있어요");

  const supabase = createClient();
  const myId = await getMyId(supabase);
  const { data, error } = await supabase
    .from("reflections")
    .insert({
      student_id: myId,
      lesson_id: lessonId,
      execution: reflection.execution,
      confused_points: reflection.confused_points,
      confused_note: note,
      understanding,
    })
    .select("*")
    .single();
  if (error || !data) throw await toWriteError(supabase, lessonId, "reflect", error, "회고를 저장하지 못했어요");
  return data as Reflection;
}
