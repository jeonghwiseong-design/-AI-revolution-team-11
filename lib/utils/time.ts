// 날짜·시간 공통 함수 (명세서 10장). 담당: 휘성
// 규칙: DB에는 UTC로 저장하고, 화면 표시와 날짜 계산은 한국 시간(Asia/Seoul, UTC+9, 서머타임 없음)으로 합니다.
// 날짜 계산은 각자 만들지 말고 이 파일의 함수만 씁니다.

import type { ClassSchedule, DateString } from "@/types/database";

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 한국 시간 기준 'YYYY-MM-DD' */
export function toKstDate(date: Date = new Date()): DateString {
  return new Date(date.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** 오늘 날짜 (한국 시간) */
export function todayKst(): DateString {
  return toKstDate(new Date());
}

/** 'YYYY-MM-DD'에 일 수를 더한 날짜 */
export function addDays(day: DateString, days: number): DateString {
  const t = Date.parse(`${day}T00:00:00Z`) + days * DAY_MS;
  return new Date(t).toISOString().slice(0, 10);
}

/** 요일 0=일 … 6=토 */
export function weekdayOf(day: DateString): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay();
}

/** 그 날짜가 속한 주의 월요일 (weekly_reports.week_start) */
export function weekStartOf(day: DateString): DateString {
  const w = weekdayOf(day);
  return addDays(day, w === 0 ? -6 : 1 - w);
}

/** 한국 날짜 + 한국 시각('HH:MM' 또는 'HH:MM:SS') → 실제 시각(Date) */
export function kstDateTime(day: DateString, time: string): Date {
  const hhmmss = time.length === 5 ? `${time}:00` : time;
  return new Date(`${day}T${hhmmss}+09:00`);
}

/** 화면 표시용: '11월 24일 (화)' */
export function formatKstDay(day: DateString): string {
  const [, m, d] = day.split("-").map(Number);
  const names = ["일", "월", "화", "수", "목", "금", "토"];
  return `${m}월 ${d}일 (${names[weekdayOf(day)]})`;
}

/** 화면 표시용: '19:00' (한국 시간) */
export function formatKstTime(date: Date | string): string {
  const t = typeof date === "string" ? new Date(date) : date;
  return new Date(t.getTime() + KST_OFFSET_MS).toISOString().slice(11, 16);
}

/** 시간표로 계산한 수업 1회 (아직 lessons 행이 없을 수도 있음) */
export interface ScheduledLesson {
  class_id: string;
  lesson_date: DateString;
  starts_at: Date;
  ends_at: Date;
}

/**
 * 시간표(class_schedules)로 기간 안의 수업을 계산합니다. (달력 T0·S0용)
 * - 반을 만든 날(classCreatedDay)부터 시작
 * - 한 반은 하루에 수업 1번이므로 (class_id, lesson_date)로 수업을 구분
 */
export function lessonsFromSchedules(
  schedules: Pick<ClassSchedule, "class_id" | "weekday" | "start_time" | "end_time">[],
  from: DateString,
  to: DateString,
  classCreatedDay?: DateString,
): ScheduledLesson[] {
  const result: ScheduledLesson[] = [];
  const start = classCreatedDay && classCreatedDay > from ? classCreatedDay : from;
  for (let day = start; day <= to; day = addDays(day, 1)) {
    const w = weekdayOf(day);
    for (const s of schedules) {
      if (s.weekday !== w) continue;
      result.push({
        class_id: s.class_id,
        lesson_date: day,
        starts_at: kstDateTime(day, s.start_time),
        ends_at: kstDateTime(day, s.end_time),
      });
    }
  }
  return result.sort((a, b) => a.starts_at.getTime() - b.starts_at.getTime());
}

/** 수업이 끝났는지 */
export function hasEnded(endsAt: Date | string, now: Date = new Date()): boolean {
  return new Date(endsAt).getTime() <= now.getTime();
}
