// 학생 화면용 함수 (S0~S4). 담당: 건호 / 부르는 사람: 희찬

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

export interface StudentCalendarItem {
  class_id: string;
  class_name: string;
  lesson_date: DateString;
  starts_at: string;
  ends_at: string;
  ended: boolean;
  /** 선생님이 기록했으면 lessons.id, 기록 전이면 null (기록 전 수업은 들어갈 수 없음) */
  lesson_id: string | null;
  /** 기록 후에만 있음. 기록 전이면 반 이름을 표시 */
  topic: string | null;
  planned: boolean;
  reviewed: boolean;
  reflected: boolean;
}

/** S0 1주 달력: 시간표로 계산한 내 수업 + 수업별 끝남·기록·계획·복습·회고 여부 */
export async function getStudentCalendar(from: DateString, to: DateString): Promise<StudentCalendarItem[]> {
  return todo("getStudentCalendar", { from, to });
}

/** S2·S3 날짜·주제·숙제 (lessons_for_students 뷰에서. 수업 내용·강조 포인트 없음) */
export async function getLessonForStudent(lessonId: string): Promise<LessonForStudent> {
  return todo("getLessonForStudent", { lessonId });
}

/** S2 계획 읽기 */
export async function getPlans(lessonId: string): Promise<Plan[]> {
  return todo("getPlans", { lessonId });
}

/** S2-03 계획 저장. 이 수업의 기존 계획을 지우고 새로 저장 */
export async function savePlans(lessonId: string, plans: { plan_date: DateString; task: string }[]): Promise<Plan[]> {
  return todo("savePlans", { lessonId, plans });
}

/** S3에 들어올 때 부름. 복습이 없으면 만들고, 있으면 대화·문제 목록을 돌려줌 (S3-07 이어하기) */
export async function openReview(
  lessonId: string,
): Promise<{ session: ReviewSession; messages: ReviewMessage[]; problems: Problem[] }> {
  return todo("openReview", { lessonId });
}

/** S3-04 사진을 Storage problem-images/{내 id}/{문제 id}.jpg에 올리고 문제 만들기 */
export async function createProblem(sessionId: string, imageFile: File): Promise<Problem> {
  return todo("createProblem", { sessionId, fileName: imageFile.name });
}

/** S4-02 회고 선택지용 강조 포인트 (DB 함수 get_reflection_points). 복습을 마치기 전이면 null */
export async function getReflectionPoints(lessonId: string): Promise<string[] | null> {
  return todo("getReflectionPoints", { lessonId });
}

export interface ReflectionInput {
  execution: Execution;
  confused_points: string[];
  confused_note: string | null;
  /** 1~5 */
  understanding: number;
}

/** S4-04 회고 저장. 한 번만 가능하고 수정할 수 없음 */
export async function saveReflection(lessonId: string, reflection: ReflectionInput): Promise<Reflection> {
  return todo("saveReflection", { lessonId, reflection });
}
