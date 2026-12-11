// 선생님 화면용 함수 (T0~T3). 담당: 건호 / 부르는 사람: 희찬 (명세서 8장 lib/db)

import type {
  Class,
  ClassInsight,
  ClassSchedule,
  DateString,
  Lesson,
  LessonOverview,
  Profile,
  StudentLessonDetail,
  TeacherComment,
  TimestampString,
} from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import { hasEnded, lessonsFromSchedules, toKstDate } from "@/lib/utils/time";
import { getMyId, toError } from "@/lib/db/_shared";

export interface TeacherCalendarItem {
  class_id: string;
  class_name: string;
  lesson_date: DateString;
  starts_at: string;
  ends_at: string;
  /** 수업이 끝났는지 */
  ended: boolean;
  /** 기록했으면 lessons.id, 기록 전이면 null */
  lesson_id: string | null;
  /** 반 현황(class_insights 행)이 있는지. T0-03 '반 학습 현황' 버튼은 이 값이 true일 때만 켜짐 */
  has_insight: boolean;
}

/** T0 2주 달력: 시간표로 계산한 내 반들의 수업 + 수업별 끝남·기록·현황 여부 (lib/utils/time.ts의 lessonsFromSchedules 사용) */
export async function getTeacherCalendar(from: DateString, to: DateString): Promise<TeacherCalendarItem[]> {
  const classes = await getMyClasses();
  if (classes.length === 0) return [];

  const supabase = createClient();
  const { data: lessons, error } = await supabase
    .from("lessons")
    .select("id, class_id, lesson_date")
    .in("class_id", classes.map((c) => c.id))
    .gte("lesson_date", from)
    .lte("lesson_date", to);
  if (error) throw toError(error, "달력을 불러오지 못했어요");
  const recorded = (lessons ?? []) as Pick<Lesson, "id" | "class_id" | "lesson_date">[];

  const insightIds = new Set<string>();
  if (recorded.length > 0) {
    const { data: insights, error: insightError } = await supabase
      .from("class_insights")
      .select("lesson_id")
      .in("lesson_id", recorded.map((l) => l.id));
    if (insightError) throw toError(insightError, "달력을 불러오지 못했어요");
    for (const i of insights ?? []) insightIds.add(i.lesson_id);
  }

  // 기록된 수업은 (반, 날짜)로 찾음: 한 반은 하루에 수업 1번
  const lessonIdOf = new Map(recorded.map((l) => [`${l.class_id}|${l.lesson_date}`, l.id]));
  const now = new Date();
  return classes
    .flatMap((c) =>
      // 반을 만든 날(한국 날짜)부터 시간표대로 반복 (명세서 10장)
      lessonsFromSchedules(c.schedules, from, to, toKstDate(new Date(c.created_at))).map((s) => {
        const lessonId = lessonIdOf.get(`${c.id}|${s.lesson_date}`) ?? null;
        return {
          class_id: c.id,
          class_name: c.name,
          lesson_date: s.lesson_date,
          starts_at: s.starts_at.toISOString(),
          ends_at: s.ends_at.toISOString(),
          ended: hasEnded(s.ends_at, now),
          lesson_id: lessonId,
          has_insight: lessonId !== null && insightIds.has(lessonId),
        };
      }),
    )
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

/** T1 그 날 수업 기록. 기록 전이면 null */
export async function getLessonRecord(classId: string, date: DateString): Promise<Lesson | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("lessons")
    .select("*")
    .eq("class_id", classId)
    .eq("lesson_date", date)
    .maybeSingle();
  if (error) throw toError(error, "수업 기록을 불러오지 못했어요");
  return (data as Lesson | null) ?? null;
}

/** T1 입력값. 시각 값(시작·끝·숙제 마감·회고 마감·현황 시각)은 보내지 않음: DB 트리거가 계산 */
export interface LessonRecordInput {
  /** 필수, 최대 40자 */
  topic: string;
  /** 최대 300자, 비워도 됨 */
  content: string | null;
  /** 1~3개, 태그마다 최대 20자 */
  points: string[];
  /** 교재명·쪽수. '숙제 없음'이면 null */
  homework: string | null;
}

/** 글자 수 (DB의 char_length와 같게 문자 단위로 셈) */
const charLength = (s: string) => [...s].length;

/**
 * T1 수업 기록 저장. 처음이면 lessons 행을 만들고, 있으면 수정 (T1-05)
 * 수업 전, 수업 요일이 아님, 반을 만들기 전 날짜, 태그 20자 초과는 DB 트리거가 거부하고 그 문장을 그대로 던짐
 */
export async function saveLessonRecord(classId: string, date: DateString, record: LessonRecordInput): Promise<Lesson> {
  // 길이·개수는 DB 값 제약(명세서 6장)도 막지만, 그 오류는 영어라 여기서 먼저 한국어로 검사
  const topic = record.topic.trim();
  const content = record.content?.trim() || null;
  const homework = record.homework === null ? null : record.homework.trim();
  const points = record.points.map((p) => p.trim());
  if (charLength(topic) < 1 || charLength(topic) > 40) throw new Error("수업 주제는 1~40자로 써 주세요");
  if (content && charLength(content) > 300) throw new Error("수업 내용은 300자까지 쓸 수 있어요");
  if (homework === "") throw new Error("숙제 범위를 쓰거나 '숙제 없음'을 골라 주세요");
  if (points.length < 1 || points.length > 3) throw new Error("강조 포인트는 1~3개 넣어 주세요");

  // 시각 값(시작·끝·숙제 마감·회고 마감·현황 시각)은 보내지 않음: DB 트리거가 계산
  const fields = { topic, content, points, homework };
  const supabase = createClient();
  const existing = await getLessonRecord(classId, date);
  const { data, error } = existing
    ? await supabase.from("lessons").update(fields).eq("id", existing.id).select("*").single()
    : await supabase
        .from("lessons")
        .insert({ class_id: classId, lesson_date: date, ...fields })
        .select("*")
        .single();
  if (error || !data) throw toError(error, "수업 기록을 저장하지 못했어요");
  return data as Lesson;
}

export interface InsightView {
  /** AI-06 결과 (T2-02·04). has_activity가 false면 '아직 학생 기록이 없어요' */
  insight: ClassInsight | null;
  /** T2-01·03: DB 함수 get_lesson_overview 결과 (대상 학생만, 화면을 열 때 계산) */
  overview: LessonOverview;
  /** T2-05 학생별 코멘트: 학생 id → 코멘트 */
  comments: Record<string, TeacherComment>;
  /** 반 현황 생성 시각(lessons.insight_at). insight가 null일 때 '반 현황은 {M월 D일 HH:mm}에 만들어져요'에 씀 */
  insight_at: TimestampString;
}

/** T2 반 학습 현황 */
export async function getInsight(lessonId: string): Promise<InsightView> {
  const supabase = createClient();
  const fallback = "반 학습 현황을 불러오지 못했어요";
  const [insight, overview, comments, lesson] = await Promise.all([
    supabase.from("class_insights").select("*").eq("lesson_id", lessonId).maybeSingle(),
    supabase.rpc("get_lesson_overview", { p_lesson_id: lessonId }),
    supabase.from("teacher_comments").select("*").eq("lesson_id", lessonId),
    supabase.from("lessons").select("insight_at").eq("id", lessonId).maybeSingle(),
  ]);
  if (insight.error) throw toError(insight.error, fallback);
  if (overview.error) throw toError(overview.error, fallback);
  if (comments.error) throw toError(comments.error, fallback);
  if (lesson.error) throw toError(lesson.error, fallback);
  // get_lesson_overview는 그 반 선생님이 아니거나 없는 수업이면 null. lessons도 RLS로 그 반 선생님만 읽힘
  if (!overview.data || !lesson.data) throw new Error("이 수업의 현황을 볼 수 없어요");

  return {
    insight: (insight.data as ClassInsight | null) ?? null,
    overview: overview.data as LessonOverview,
    comments: Object.fromEntries(((comments.data ?? []) as TeacherComment[]).map((c) => [c.student_id, c])),
    insight_at: (lesson.data as Pick<Lesson, "insight_at">).insight_at,
  };
}

/** T2-03 학생 팝업: 그 학생의 계획과 회고 내용 (DB 함수 get_student_lesson_detail). 대화 원문은 없음 */
export async function getStudentLessonDetail(lessonId: string, studentId: string): Promise<StudentLessonDetail> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("get_student_lesson_detail", {
    p_lesson_id: lessonId,
    p_student_id: studentId,
  });
  if (error) throw toError(error, "학생 기록을 불러오지 못했어요");
  // 그 반 선생님이 아니거나 내 반 학생이 아니면 null
  if (!data) throw new Error("이 학생의 기록을 볼 수 없어요");
  return data as StudentLessonDetail;
}

/** T2-05 선생님 코멘트 저장·수정 (1~300자). 학생·수업마다 1개 */
export async function saveTeacherComment(lessonId: string, studentId: string, comment: string): Promise<TeacherComment> {
  // 길이는 DB 값 제약도 막지만, 그 오류는 영어라 여기서 먼저 한국어로 검사
  const text = comment.trim();
  if (charLength(text) < 1 || charLength(text) > 300) throw new Error("코멘트는 1~300자로 써 주세요");

  const supabase = createClient();
  const myId = await getMyId(supabase);
  // (lesson_id, student_id)가 같으면 고쳐 씀. 쓴 선생님·저장 시각(updated_at)은 DB 트리거가 채움
  const { data, error } = await supabase
    .from("teacher_comments")
    .upsert({ lesson_id: lessonId, student_id: studentId, teacher_id: myId, comment: text }, {
      onConflict: "lesson_id,student_id",
    })
    .select("*")
    .single();
  if (error || !data) throw toError(error, "코멘트를 저장하지 못했어요");
  return data as TeacherComment;
}

/** T3 내 반 목록(만든 순서), 시간표(월요일부터), 초대 코드 */
export async function getMyClasses(): Promise<(Class & { schedules: ClassSchedule[] })[]> {
  const supabase = createClient();
  const myId = await getMyId(supabase);
  const { data, error } = await supabase
    .from("classes")
    .select("*, schedules:class_schedules(*)")
    .eq("teacher_id", myId)
    .order("created_at");
  if (error) throw toError(error, "반 목록을 불러오지 못했어요");

  // 한 주는 월요일부터 (명세서 10장): 월(1)…토(6), 일(0) 순서로 정렬
  const weekOrder = (s: ClassSchedule) => (s.weekday + 6) % 7;
  return ((data ?? []) as (Class & { schedules: ClassSchedule[] })[]).map((c) => ({
    ...c,
    schedules: [...c.schedules].sort((a, b) => weekOrder(a) - weekOrder(b)),
  }));
}

/** T3-03 반 학생 목록 (이름 순) */
export async function getClassStudents(classId: string): Promise<Pick<Profile, "id" | "name">[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("class_members")
    .select("profiles(id, name)")
    .eq("class_id", classId);
  if (error) throw toError(error, "반 학생 목록을 불러오지 못했어요");

  const rows = (data ?? []) as unknown as { profiles: Pick<Profile, "id" | "name"> | null }[];
  return rows
    .flatMap((r) => (r.profiles ? [r.profiles] : []))
    .sort((a, b) => a.name.localeCompare(b.name, "ko"));
}
