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

/** 그 날짜가 속한 주의 월요일 */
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

/** 수업 1회의 마감·현황 시각 (명세서 10장) */
export interface LessonTimes {
  /** 같은 반 시간표에서 바로 다음 수업 날 (= 숙제 마감일) */
  next_lesson_date: DateString;
  /** 회고 마감: 다음 수업 전날 21:30. 연속 요일이면 다음 수업 시작 3시간 30분 전 */
  reflect_deadline: Date;
  /** 반 현황 생성: 다음 수업 전날 22:00. 연속 요일이면 다음 수업 시작 3시간 전 */
  insight_at: Date;
}

/**
 * 수업 1회의 마감·현황 시각을 계산합니다. lessons 행이 없는(기록 전) 수업의 '마감' 판단에 씁니다.
 * DB 함수 lesson_times()와 결과가 같아야 합니다. 규칙을 바꾸면 두 곳을 같이 고칩니다.
 */
export function getLessonTimes(
  schedules: Pick<ClassSchedule, "weekday" | "start_time">[],
  lessonDate: DateString,
): LessonTimes {
  for (let i = 1; i <= 7; i++) {
    const day = addDays(lessonDate, i);
    const next = schedules.find((s) => s.weekday === weekdayOf(day));
    if (!next) continue;
    const nextStart = kstDateTime(day, next.start_time);
    const eve = addDays(day, -1);
    if (eve === lessonDate) {
      return {
        next_lesson_date: day,
        reflect_deadline: new Date(nextStart.getTime() - 3.5 * 60 * 60 * 1000),
        insight_at: new Date(nextStart.getTime() - 3 * 60 * 60 * 1000),
      };
    }
    return {
      next_lesson_date: day,
      reflect_deadline: kstDateTime(eve, "21:30"),
      insight_at: kstDateTime(eve, "22:00"),
    };
  }
  throw new Error("시간표가 비어 있어요");
}

/** 계획 기간 (S2-03): 계획을 세우는 날 ~ 다음 수업 전날. 전날이 지났으면 그날 하루 */
export function getPlanPeriod(homeworkDue: DateString, today: DateString = todayKst()): { from: DateString; to: DateString } {
  const eve = addDays(homeworkDue, -1);
  return { from: today, to: eve > today ? eve : today };
}

/** 리포트 기간 (P2·AI-07): 지난주 일요일 21:00 ~ 이번 주 일요일 21:00. now가 속한 기간의 '끝난 직전 기간'을 돌려줌 */
export function getLastReportPeriod(now: Date = new Date()): { week_start: DateString; start: Date; end: Date } {
  const today = toKstDate(now);
  let sunday = addDays(today, -weekdayOf(today));
  if (kstDateTime(sunday, "21:00").getTime() > now.getTime()) sunday = addDays(sunday, -7);
  return {
    week_start: addDays(sunday, -6),
    start: kstDateTime(addDays(sunday, -7), "21:00"),
    end: kstDateTime(sunday, "21:00"),
  };
}
