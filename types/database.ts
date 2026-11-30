// DB 테이블의 모양 (명세서 6장). 담당: 건호
// 지금은 손으로 쓴 초안입니다. Supabase 프로젝트가 준비되면 아래 명령으로 자동 생성한 타입으로 바꿀 수 있습니다.
//   npx supabase gen types typescript --project-id <프로젝트ID> > types/supabase.ts
// DB에서 온 데이터는 컬럼 이름(snake_case)을 바꾸지 않고 그대로 씁니다.

export type Role = "teacher" | "student" | "parent";
export type ConsentType =
  | "ai_notice"
  | "service"
  | "parent_report"
  | "guardian"
  | "overseas_transfer"
  | "ai_improvement";
export type Execution = "done" | "half" | "none";
export type MessageSender = "student" | "ai";
export type MessageKind = "chat" | "hint" | "solution";

/** ISO 날짜 문자열 'YYYY-MM-DD' (한국 날짜) */
export type DateString = string;
/** ISO 시각 문자열 (timestamptz) */
export type TimestampString = string;

export interface Profile {
  id: string;
  role: Role;
  name: string;
  link_code: string | null;
  pseudonym_id: string;
  created_at: TimestampString;
}

export interface Class {
  id: string;
  teacher_id: string;
  name: string;
  grade: string;
  invite_code: string;
  created_at: TimestampString;
}

export interface ClassSchedule {
  id: string;
  class_id: string;
  /** 0=일, 1=월 … 6=토 */
  weekday: number;
  /** 'HH:MM:SS' 한국 시간 */
  start_time: string;
  end_time: string;
  created_at: TimestampString;
}

export interface ClassMember {
  id: string;
  class_id: string;
  student_id: string;
  created_at: TimestampString;
}

export interface ParentLink {
  id: string;
  parent_id: string;
  student_id: string;
  created_at: TimestampString;
}

export interface Consent {
  id: string;
  user_id: string;
  student_id: string;
  type: ConsentType;
  agreed: boolean;
  created_at: TimestampString;
}

export interface Lesson {
  id: string;
  class_id: string;
  lesson_date: DateString;
  starts_at: TimestampString;
  ends_at: TimestampString;
  topic: string;
  content: string;
  points: string[];
  homework: string | null;
  homework_due: DateString | null;
  updated_at: TimestampString;
  created_at: TimestampString;
}

/** 학생이 읽는 뷰 lessons_for_students: 수업 내용(content)과 강조 포인트(points)가 없음 */
export type LessonForStudent = Pick<
  Lesson,
  "id" | "class_id" | "lesson_date" | "starts_at" | "ends_at" | "topic" | "homework" | "homework_due" | "updated_at"
>;

export interface Plan {
  id: string;
  student_id: string;
  lesson_id: string;
  plan_date: DateString;
  task: string;
  created_at: TimestampString;
}

export interface ReviewSession {
  id: string;
  student_id: string;
  lesson_id: string;
  summary: string | null;
  stuck_concepts: string[] | null;
  ended_at: TimestampString | null;
  created_at: TimestampString;
}

export interface Problem {
  id: string;
  session_id: string;
  image_path: string;
  hints_used: number;
  solution_viewed: boolean;
  created_at: TimestampString;
}

export interface ReviewMessage {
  id: string;
  session_id: string;
  sender: MessageSender;
  kind: MessageKind;
  problem_id: string | null;
  content: string;
  created_at: TimestampString;
}

export interface Reflection {
  id: string;
  student_id: string;
  lesson_id: string;
  execution: Execution;
  confused_points: string[];
  confused_note: string | null;
  /** 1~5 */
  understanding: number;
  created_at: TimestampString;
}

export interface StudentStatus {
  student_id: string;
  planned: boolean;
  reviewed: boolean;
  reflected: boolean;
  plan_rate: number | null;
  understanding: number | null;
}

export interface ClassInsight {
  id: string;
  lesson_id: string;
  plan_rate: number | null;
  review_count: number | null;
  avg_understanding: number | null;
  student_status: StudentStatus[];
  stuck_concepts: string[];
  suggestion: string | null;
  created_at: TimestampString;
}

export interface WeeklyReport {
  id: string;
  student_id: string;
  /** 그 주 월요일 */
  week_start: DateString;
  plan_rate: number | null;
  review_count: number | null;
  avg_understanding: number | null;
  ai_summary: string | null;
  created_at: TimestampString;
}

/** get_my_access() 결과 (proxy.ts에서 사용) */
export interface MyAccess {
  role: Role;
  student_unlocked: boolean | null;
  parent_ready: boolean | null;
}
