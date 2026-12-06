// 학생 화면용 함수 (S0~S4, 기록 보기). 담당: 건호 / 부르는 사람: 희찬 (명세서 8장 lib/db)

import type {
  DateString,
  Execution,
  LessonForStudent,
  Plan,
  Problem,
  Reflection,
  ReviewMessage,
  ReviewSession,
} from "@/types/database";
import { todo } from "@/lib/db/_todo";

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
  return todo("getStudentCalendar", { from, to });
}

/** S2·S3·S4 수업 정보 (lessons_for_students 뷰. 수업 내용·강조 포인트 없음) + 계획 기간 (getPlanPeriod) */
export async function getLessonForStudent(
  lessonId: string,
): Promise<LessonForStudent & { plan_from: DateString | null; plan_to: DateString | null }> {
  return todo("getLessonForStudent", { lessonId });
}

/** S2 계획 읽기 */
export async function getPlans(lessonId: string): Promise<Plan[]> {
  return todo("getPlans", { lessonId });
}

/**
 * S2-03 계획 확정. 여러 줄을 insert 한 번으로 저장합니다(한 번만 가능, 수정·삭제 불가).
 * 두 번째 저장, 계획 기간 밖의 날짜, '숙제 없음' 수업은 DB가 거부합니다.
 */
export async function savePlans(lessonId: string, plans: { plan_date: DateString; task: string }[]): Promise<Plan[]> {
  return todo("savePlans", { lessonId, plans });
}

/** S3에 들어올 때 부름. 복습이 없으면 만들고, 있으면 대화·문제 목록을 돌려줌 (S3-07 이어하기). 계획 전이면 DB가 거부 */
export async function openReview(
  lessonId: string,
): Promise<{ session: ReviewSession; messages: ReviewMessage[]; problems: Problem[] }> {
  return todo("openReview", { lessonId });
}

/** S3-04 사진(jpg·png, 10MB 이하)을 Storage problem-images/{내 id}/{문제 id}.{jpg|png}에 올리고 문제 만들기 */
export async function createProblem(sessionId: string, imageFile: File): Promise<Problem> {
  return todo("createProblem", { sessionId, fileName: imageFile.name });
}

export interface LessonHistory {
  plans: Plan[];
  /** 끝내지 못하고 마감된 복습도 포함. 복습을 시작하지 않았으면 null */
  review: { session: ReviewSession; messages: ReviewMessage[]; problems: (Problem & { image_url: string })[] } | null;
  reflection: Reflection | null;
}

/** 기록 보기(history)·S4-05 복습 대화 보기: 그 수업의 내 계획·복습·회고 (읽기 전용) */
export async function getLessonHistory(lessonId: string): Promise<LessonHistory> {
  return todo("getLessonHistory", { lessonId });
}

/** S4-02 회고 선택지용 강조 포인트 (DB 함수 get_reflection_points). 복습을 끝내기 전이면 null */
export async function getReflectionPoints(lessonId: string): Promise<string[] | null> {
  return todo("getReflectionPoints", { lessonId });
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

/** S4-04 회고 저장. 복습을 끝낸 뒤 회고 마감 전에 한 번만 가능하고 수정할 수 없음 */
export async function saveReflection(lessonId: string, reflection: ReflectionInput): Promise<Reflection> {
  return todo("saveReflection", { lessonId, reflection });
}
