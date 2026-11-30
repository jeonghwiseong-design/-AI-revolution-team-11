// 선생님 화면용 함수 (T0~T3). 담당: 건호 / 부르는 사람: 희찬

import type { Class, ClassInsight, ClassSchedule, DateString, Lesson, Profile } from "@/types/database";
import { todo } from "@/lib/db/_todo";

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
  /** 반 학습 현황(class_insights)이 만들어졌는지 */
  has_insight: boolean;
}

/** T0 2주 달력: 시간표로 계산한 내 반들의 수업 + 수업별 끝남·기록·현황 여부 (lib/utils/time.ts의 lessonsFromSchedules 사용) */
export async function getTeacherCalendar(from: DateString, to: DateString): Promise<TeacherCalendarItem[]> {
  return todo("getTeacherCalendar", { from, to });
}

/** T1 그 날 수업 기록. 기록 전이면 null */
export async function getLessonRecord(classId: string, date: DateString): Promise<Lesson | null> {
  return todo("getLessonRecord", { classId, date });
}

export interface LessonRecordInput {
  topic: string;
  /** 최대 300자 */
  content: string;
  /** 1~3개 */
  points: string[];
  /** '숙제 없음'이면 둘 다 null */
  homework: string | null;
  homework_due: DateString | null;
}

/** T1 수업 기록 저장. 처음이면 lessons 행을 만들고(시작·끝 시각은 시간표에서 계산), 있으면 수정 */
export async function saveLessonRecord(classId: string, date: DateString, record: LessonRecordInput): Promise<Lesson> {
  return todo("saveLessonRecord", { classId, date, record });
}

/** T2 반 학습 현황. 아직 만들어지지 않았으면 null. student_names: 학생 id → 이름 */
export async function getInsight(
  lessonId: string,
): Promise<(ClassInsight & { student_names: Record<string, string> }) | null> {
  return todo("getInsight", { lessonId });
}

/** T3 내 반 목록, 시간표, 초대 코드 */
export async function getMyClasses(): Promise<(Class & { schedules: ClassSchedule[] })[]> {
  return todo("getMyClasses");
}

/** T3-03 반 학생 목록 */
export async function getClassStudents(classId: string): Promise<Pick<Profile, "id" | "name">[]> {
  return todo("getClassStudents", { classId });
}
