// DB 테이블의 모양 (명세서 6장, 테이블 15개). 담당: 건호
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
  /** 학생만. 학부모 연결 코드 (영문 대문자+숫자 6자리) */
  link_code: string | null;
  pseudonym_id: string;
  created_at: TimestampString;
}

/** 과목(수학)·학년(고2)은 고정이라 저장하지 않음 */
export interface Class {
  id: string;
  teacher_id: string;
  name: string;
  /** 영문 대문자+숫자 6자리, 만료 없음 */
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
  /** 반에 들어온 시각. 학생이 볼 수 있는 수업과 T2 대상 학생의 기준 */
  created_at: TimestampString;
}

/** 학부모 1명–학생 1명 */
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
  /** 시간표에서 DB 트리거가 계산 */
  starts_at: TimestampString;
  ends_at: TimestampString;
  /** 최대 40자, 학생에게 보임 */
  topic: string;
  /** 최대 300자, 빈 값 가능, 학생에게 안 보임 */
  content: string | null;
  /** 1~3개, 태그마다 최대 20자. 학생에게는 회고 화면에서만 */
  points: string[];
  /** '숙제 없음'이면 null */
  homework: string | null;
  /** 숙제 마감일 = 다음 수업 날. DB 트리거가 계산 */
  homework_due: DateString | null;
  /** 회고 마감 시각. DB 트리거가 계산 (명세서 10장) */
  reflect_deadline: TimestampString;
  /** 반 현황 생성 시각. DB 트리거가 계산 (명세서 10장) */
  insight_at: TimestampString;
  updated_at: TimestampString;
  created_at: TimestampString;
}

/** 학생이 읽는 뷰 lessons_for_students: 수업 내용(content)과 강조 포인트(points)가 없음 */
export type LessonForStudent = Pick<
  Lesson,
  | "id"
  | "class_id"
  | "lesson_date"
  | "starts_at"
  | "ends_at"
  | "topic"
  | "homework"
  | "homework_due"
  | "reflect_deadline"
  | "updated_at"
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
  /** '복습 끝내기'를 누른 시각. 예약 작업이 대신 요약한 복습은 null */
  ended_at: TimestampString | null;
  created_at: TimestampString;
}

export interface Problem {
  id: string;
  session_id: string;
  image_path: string;
  /** 0~3, 문제마다 따로 */
  hints_used: number;
  solution_viewed: boolean;
  created_at: TimestampString;
}

export interface ReviewMessage {
  id: string;
  session_id: string;
  sender: MessageSender;
  /** chat = 정리 대화·자유 질문 */
  kind: MessageKind;
  problem_id: string | null;
  content: string;
  created_at: TimestampString;
}

export interface Reflection {
  id: string;
  student_id: string;
  lesson_id: string;
  /** '숙제 없음' 수업이면 null */
  execution: Execution | null;
  /** 그 수업 강조 포인트 중에서. 빈 배열이면 '없음'을 고른 것 */
  confused_points: string[];
  /** 최대 100자 */
  confused_note: string | null;
  /** 1~5 */
  understanding: number;
  created_at: TimestampString;
}

/** 선생님 코멘트 (T2-05). 학생·수업마다 1개 */
export interface TeacherComment {
  id: string;
  lesson_id: string;
  student_id: string;
  teacher_id: string;
  /** 1~300자. AI에 보내지 않음 */
  comment: string;
  /** 어느 주 리포트에 들어갈지 정하는 기준 */
  updated_at: TimestampString;
  created_at: TimestampString;
}

/** AI-06 반 분석 (T2-02·04). 행이 있으면 T0 '반 학습 현황' 버튼이 켜짐 */
export interface ClassInsight {
  id: string;
  lesson_id: string;
  /** false면 AI를 부르지 않았고 T2에 '아직 학생 기록이 없어요' 표시 */
  has_activity: boolean;
  /** 3개 이하 */
  stuck_concepts: string[];
  suggestion: string | null;
  created_at: TimestampString;
}

/** get_lesson_overview()의 학생 1명 (T2-03). 값이 없으면 null('–' 표시) */
export interface StudentStatus {
  student_id: string;
  name: string;
  planned: boolean;
  reviewed: boolean;
  reflected: boolean;
  plan_rate: number | null;
  understanding: number | null;
}

/** get_lesson_overview() 결과: T2-01 수업 요약 + T2-03 학생별 현황 (대상 학생만) */
export interface LessonOverview {
  target_count: number;
  review_count: number;
  plan_rate: number | null;
  avg_understanding: number | null;
  students: StudentStatus[];
}

/** get_student_lesson_detail() 결과 (T2-03 학생 팝업). 대화 원문은 없음 */
export interface StudentLessonDetail {
  plans: Pick<Plan, "plan_date" | "task">[];
  reflection: Pick<Reflection, "execution" | "confused_points" | "confused_note" | "understanding"> | null;
}

/** 학부모 주간 리포트 (P2). 만든 뒤에는 바뀌지 않음 */
export interface WeeklyReport {
  id: string;
  student_id: string;
  /** 리포트 기간이 끝나는 일요일이 속한 주의 월요일 */
  week_start: DateString;
  /** 지난주 일요일 21:00 */
  period_start: TimestampString;
  /** 이번 주 일요일 21:00 */
  period_end: TimestampString;
  /** false면 P2에 '이번 주 기록이 없어요' 표시 */
  has_activity: boolean;
  /** 계산할 회고가 없으면 null('–') */
  plan_rate: number | null;
  review_count: number;
  avg_understanding: number | null;
  ai_summary: string | null;
  /** 선생님 코멘트 복사본 (P2-01, AI 표시 없음) */
  comments: { lesson_date: DateString; comment: string }[];
  created_at: TimestampString;
}

/** student_can_write()의 결과. null이면 쓸 수 있음. NOT_MEMBER는 FORBIDDEN, 나머지는 LOCKED */
export type WriteBlockReason =
  | "NOT_MEMBER"
  | "NOT_UNLOCKED"
  | "NOT_ENDED"
  | "DEADLINE_PASSED"
  | "NO_HOMEWORK"
  | "PLAN_EXISTS"
  | "NO_PLAN"
  | "REVIEW_ENDED"
  | "REVIEW_NOT_ENDED"
  | "ALREADY_REFLECTED";
export type WriteStep = "plan" | "review" | "reflect";

/** get_my_access() 결과 (proxy.ts에서 사용) */
export interface MyAccess {
  role: Role;
  student_unlocked: boolean | null;
  parent_ready: boolean | null;
}
